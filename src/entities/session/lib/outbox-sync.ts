import type { OutboxEntity, OutboxMutation } from "@/shared/db/local-db";

const ENTITY_FK_PRIORITY: Record<OutboxEntity, number> = {
  exercises: 1,
  programs: 2,
  workout_templates: 3,
  workout_sessions: 4,
  workout_sets: 5,
  training_limitations: 6,
  body_metrics: 7,
};

export interface OutboxBatchPushResult {
  ackedMutationIds: string[];
  failed: Array<{ mutationId: string; error: string }>;
}

export interface OutboxSyncTransport {
  pushBatch(batch: OutboxMutation[]): Promise<OutboxBatchPushResult>;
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
  const ordered = [...mutations].sort((a, b) => {
    const prioDiff =
      (ENTITY_FK_PRIORITY[a.entity] ?? 99) - (ENTITY_FK_PRIORITY[b.entity] ?? 99);
    if (prioDiff !== 0) {
      return prioDiff;
    }
    return a.createdAt - b.createdAt;
  });

  const coalesced: OutboxMutation[] = [];
  const upsertIndexByKey = new Map<string, number>();

  for (const mutation of ordered) {
    const recordId =
      typeof mutation.payload.id === "string" ? mutation.payload.id : null;

    if (recordId && mutation.operation === "upsert") {
      const key = `${mutation.entity}:${recordId}`;
      const existingIdx = upsertIndexByKey.get(key);
      if (existingIdx !== undefined) {
        coalesced[existingIdx] = mutation;
        continue;
      }
      upsertIndexByKey.set(key, coalesced.length);
      coalesced.push(mutation);
      continue;
    }

    if (recordId && mutation.operation === "delete") {
      const key = `${mutation.entity}:${recordId}`;
      upsertIndexByKey.delete(key);
    }

    coalesced.push(mutation);
  }

  return coalesced.slice(0, Math.max(0, maxBatchSize));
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
