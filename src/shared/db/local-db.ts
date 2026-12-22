import Dexie, { type Table } from "dexie";

export type SyncStatus = "pending" | "syncing" | "synced" | "failed";

export type OutboxEntity =
  | "workout_sessions"
  | "workout_sets"
  | "workout_templates"
  | "training_limitations"
  | "body_metrics";

export interface OutboxMutation {
  id: string; // client_mutation_id (UUID v4)
  entity: OutboxEntity;
  operation: "upsert" | "delete";
  payload: Record<string, unknown>;
  createdAt: number; // Date.now() para reproducción ordenada
  retryCount: number;
  lastError?: string;
}

export interface LocalExerciseRecord {
  id: string;
  slug: string;
  name: string;
  category: string;
  equipment: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  jointsInvolved: string[];
  anatomicalCoverageComplete: boolean;
}

export interface LocalWorkoutSetRecord {
  id: string;
  sessionId: string;
  exerciseId: string;
  exerciseOrder: number;
  setNumber: number;
  isWarmup: boolean;
  limbSide: "both" | "left" | "right";
  weightKg: number | null;
  reps: number | null;
  effortScale: "rir" | "rpe" | null;
  effortValue: number | null;
  reachedFailure: boolean;
  performedAt: string;
  clientMutationId: string;
  syncStatus: SyncStatus;
}

export class TrainingLocalDB extends Dexie {
  exercises!: Table<LocalExerciseRecord, string>;
  templates!: Table<Record<string, unknown>, string>;
  sessions!: Table<Record<string, unknown>, string>;
  sets!: Table<LocalWorkoutSetRecord, string>;
  limitations!: Table<Record<string, unknown>, string>;
  syncOutbox!: Table<OutboxMutation, string>;

  constructor(databaseName = "TrainingAppOfflineDB") {
    super(databaseName);
    this.version(1).stores({
      exercises: "id, slug, category, equipment, *primaryMuscles, *secondaryMuscles",
      templates: "id, programId, folderName, updatedAt",
      sessions: "id, status, startedAt, syncStatus",
      sets: "id, sessionId, exerciseId, [exerciseId+performedAt], isWarmup, syncStatus",
      limitations: "id, status, severity, targetType",
      syncOutbox: "id, createdAt, entity",
    });
  }
}

export const localDb = new TrainingLocalDB();

export interface RecordSetOfflineInput {
  sessionId: string;
  exerciseId: string;
  exerciseOrder: number;
  setNumber: number;
  isWarmup: boolean;
  limbSide?: "both" | "left" | "right";
  weightKg: number | null;
  reps: number | null;
  effortScale?: "rir" | "rpe" | null;
  effortValue?: number | null;
  reachedFailure?: boolean;
  performedAt?: string;
}

/**
 * Persiste una serie en IndexedDB y encola la mutación idempotente en syncOutbox
 * dentro de una única transacción atómica local-first (INV-01).
 */
export async function recordSetOfflineFirst(
  db: TrainingLocalDB,
  input: RecordSetOfflineInput,
): Promise<{ set: LocalWorkoutSetRecord; mutation: OutboxMutation }> {
  const setId = crypto.randomUUID();
  const mutationId = crypto.randomUUID();
  const nowIso = input.performedAt ?? new Date().toISOString();

  const setRecord: LocalWorkoutSetRecord = {
    id: setId,
    sessionId: input.sessionId,
    exerciseId: input.exerciseId,
    exerciseOrder: input.exerciseOrder,
    setNumber: input.setNumber,
    isWarmup: input.isWarmup,
    limbSide: input.limbSide ?? "both",
    weightKg: input.weightKg,
    reps: input.reps,
    effortScale: input.effortScale ?? null,
    effortValue: input.effortValue ?? null,
    reachedFailure: input.reachedFailure ?? false,
    performedAt: nowIso,
    clientMutationId: mutationId,
    syncStatus: "pending",
  };

  const mutation: OutboxMutation = {
    id: mutationId,
    entity: "workout_sets",
    operation: "upsert",
    payload: { ...setRecord },
    createdAt: Date.now(),
    retryCount: 0,
  };

  await db.transaction("rw", db.sets, db.syncOutbox, async () => {
    await db.sets.put(setRecord);
    await db.syncOutbox.put(mutation);
  });

  return { set: setRecord, mutation };
}
