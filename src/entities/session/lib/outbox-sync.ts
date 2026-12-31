import type { OutboxEntity, OutboxMutation } from "@/shared/db/local-db";

const ENTITY_FK_PRIORITY: Record<OutboxEntity, number> = {
  exercises: 1,
  programs: 2,
  workout_templates: 3,
  workout_sessions: 4,
  workout_sets: 5,
  training_limitations: 6,
  body_metrics: 7,
  coach_clients: 8,
};

export interface OutboxBatchPushResult {
  ackedMutationIds: string[];
  failed: Array<{ mutationId: string; error: string }>;
}

export interface OutboxSyncTransport {
  pushBatch(batch: OutboxMutation[]): Promise<OutboxBatchPushResult>;
}

export interface PreparedOutboxBatch {
  batch: OutboxMutation[];
  /** IDs de mutaciones anteriores fusionadas dentro del ganador `winnerId` que deben borrarse al confirmarse el ganador. */
  supersededByWinnerId: Record<string, string[]>;
}

/**
 * Ordena mutaciones en orden seguro para claves foráneas (FK) y fusiona
 * upserts consecutivos sobre el mismo (entidad, payload.id) conservando
 * el último payload, su client_mutation_id idempotente y el rastro de IDs
 * reemplazados para que no queden huérfanos en syncOutbox.
 */
export function prepareOutboxBatchWithSuperseded(
  mutations: readonly OutboxMutation[],
  maxBatchSize = 50,
): PreparedOutboxBatch {
  const ordered = [...mutations].sort((a, b) => {
    const prioDiff =
      (ENTITY_FK_PRIORITY[a.entity] ?? 99) - (ENTITY_FK_PRIORITY[b.entity] ?? 99);
    if (prioDiff !== 0) {
      return prioDiff;
    }
    return a.createdAt - b.createdAt;
  });

  const coalesced: OutboxMutation[] = [];
  const supersededPerSlot: string[][] = [];
  const upsertIndexByKey = new Map<string, number>();

  for (const mutation of ordered) {
    const recordId =
      typeof mutation.payload.id === "string" ? mutation.payload.id : null;

    if (recordId && mutation.operation === "upsert") {
      const key = `${mutation.entity}:${recordId}`;
      const existingIdx = upsertIndexByKey.get(key);
      if (existingIdx !== undefined) {
        const previous = coalesced[existingIdx];
        if (previous) {
          supersededPerSlot[existingIdx]?.push(previous.id);
        }
        coalesced[existingIdx] = mutation;
        continue;
      }
      upsertIndexByKey.set(key, coalesced.length);
      coalesced.push(mutation);
      supersededPerSlot.push([]);
      continue;
    }

    if (recordId && mutation.operation === "delete") {
      const key = `${mutation.entity}:${recordId}`;
      const existingIdx = upsertIndexByKey.get(key);
      const carriedSuperseded: string[] = [];
      if (existingIdx !== undefined) {
        const previous = coalesced[existingIdx];
        if (previous) {
          carriedSuperseded.push(previous.id);
        }
        const priorSuperseded = supersededPerSlot[existingIdx];
        if (priorSuperseded && priorSuperseded.length > 0) {
          carriedSuperseded.push(...priorSuperseded);
          priorSuperseded.length = 0;
        }
        // Remove superseded upsert slot so delete runs cleanly without resurrecting before deletion
        coalesced.splice(existingIdx, 1);
        supersededPerSlot.splice(existingIdx, 1);
        upsertIndexByKey.delete(key);
        for (const [k, idx] of upsertIndexByKey.entries()) {
          if (idx > existingIdx) {
            upsertIndexByKey.set(k, idx - 1);
          }
        }
      }
      coalesced.push(mutation);
      supersededPerSlot.push(carriedSuperseded);
      continue;
    }

    coalesced.push(mutation);
    supersededPerSlot.push([]);
  }

  const limit = Math.max(0, maxBatchSize);
  const batch = coalesced.slice(0, limit);
  const supersededByWinnerId: Record<string, string[]> = {};
  for (let i = 0; i < batch.length; i += 1) {
    const winner = batch[i];
    const superseded = supersededPerSlot[i];
    if (winner && superseded && superseded.length > 0) {
      supersededByWinnerId[winner.id] = superseded;
    }
  }

  return { batch, supersededByWinnerId };
}

/**
 * Ordena mutaciones en orden seguro para claves foráneas (FK) y fusiona
 * upserts consecutivos sobre el mismo (entidad, payload.id) conservando
 * el último payload y su client_mutation_id idempotente.
 */
export function prepareOutboxBatch(
  mutations: readonly OutboxMutation[],
  maxBatchSize = 50,
): OutboxMutation[] {
  return prepareOutboxBatchWithSuperseded(mutations, maxBatchSize).batch;
}

/**
 * Backoff exponencial determinista con tope para reintentos de syncOutbox.
 */
export function computeOutboxBackoffMs(
  retryCount: number,
  baseMs = 1000,
  maxMs = 60_000,
): number {
  const safeRetry = Math.max(0, Math.floor(retryCount));
  return Math.min(maxMs, baseMs * 2 ** safeRetry);
}
