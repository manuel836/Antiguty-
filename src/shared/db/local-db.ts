import Dexie, { type Table } from "dexie";
import type {
  ExerciseCategory,
  ExerciseMechanic,
  ForceType,
} from "@/entities/exercise";
import type {
  LimitationSeverity,
  LimitationStatus,
  LimitationTargetType,
} from "@/entities/limitation";
import type { EffortScale, LimbSide, SessionStatus } from "@/entities/session";

export type SyncStatus = "pending" | "syncing" | "synced" | "failed";

export interface LocalLimitationRecord {
  id: string;
  title: string;
  notes: string | null;
  severity: LimitationSeverity;
  status: LimitationStatus;
  targetType: LimitationTargetType;
  targetValue: string;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  clientMutationId: string;
  syncStatus: SyncStatus;
}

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
  ownerUserId?: string | null;
  slug: string;
  name: string;
  category: ExerciseCategory;
  equipment: string;
  mechanic?: ExerciseMechanic | null;
  forceType?: ForceType | null;
  isUnilateral?: boolean;
  isBodyweight?: boolean;
  weightIncrementKg?: number;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  jointsInvolved: string[];
  movementPattern?: string | null;
  anatomicalCoverageComplete: boolean;
  instructions?: string[];
}

export interface LocalSessionExerciseItem {
  exerciseId: string;
  slug: string;
  exerciseName: string;
  equipment: string;
  isUnilateral: boolean;
  isBodyweight: boolean;
  weightIncrementKg: number;
  primaryMuscles: string[];
  orderIndex: number;
  targetSets: number;
  repMin: number | null;
  repMax: number | null;
  targetRir: number | null;
  restSeconds: number | null;
  firstLimbRestSeconds: number | null;
}

export interface LocalWorkoutSessionRecord {
  id: string;
  templateId: string | null;
  templateSnapshotName: string;
  status: SessionStatus;
  exercises: LocalSessionExerciseItem[];
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number | null;
  clientMutationId: string;
  syncStatus: SyncStatus;
  updatedAt: string;
}

export interface LocalWorkoutSetRecord {
  id: string;
  sessionId: string;
  exerciseId: string;
  exerciseOrder: number;
  setNumber: number;
  isWarmup: boolean;
  limbSide: LimbSide;
  weightKg: number | null;
  reps: number | null;
  effortScale: EffortScale | null;
  effortValue: number | null;
  reachedFailure: boolean;
  performedAt: string;
  clientMutationId: string;
  syncStatus: SyncStatus;
}

export interface StarterTemplateDefinition {
  id: string;
  name: string;
  subtitle: string;
  exercises: Array<{
    slug: string;
    targetSets: number;
    repMin: number;
    repMax: number;
    targetRir: number;
    restSeconds: number;
    firstLimbRestSeconds: number | null;
  }>;
}

export const STARTER_WORKOUT_TEMPLATES: StarterTemplateDefinition[] = [
  {
    id: "starter-upper-strength",
    name: "Torso Fuerza Base",
    subtitle: "Press banca, remo con barra, press inclinado y tirón unilateral",
    exercises: [
      {
        slug: "barbell-bench-press-medium-grip",
        targetSets: 3,
        repMin: 5,
        repMax: 8,
        targetRir: 2,
        restSeconds: 180,
        firstLimbRestSeconds: null,
      },
      {
        slug: "bent-over-barbell-row",
        targetSets: 3,
        repMin: 6,
        repMax: 10,
        targetRir: 2,
        restSeconds: 150,
        firstLimbRestSeconds: null,
      },
      {
        slug: "incline-dumbbell-press",
        targetSets: 3,
        repMin: 8,
        repMax: 12,
        targetRir: 2,
        restSeconds: 120,
        firstLimbRestSeconds: null,
      },
      {
        slug: "one-arm-dumbbell-row",
        targetSets: 2,
        repMin: 8,
        repMax: 12,
        targetRir: 2,
        restSeconds: 120,
        firstLimbRestSeconds: 90,
      },
    ],
  },
  {
    id: "starter-lower-hypertrophy",
    name: "Tren Inferior Hipertrofia",
    subtitle: "Sentadilla con barra, peso muerto rumano y zancada búlgara unilateral",
    exercises: [
      {
        slug: "barbell-squat",
        targetSets: 3,
        repMin: 6,
        repMax: 10,
        targetRir: 2,
        restSeconds: 180,
        firstLimbRestSeconds: null,
      },
      {
        slug: "romanian-deadlift",
        targetSets: 3,
        repMin: 8,
        repMax: 12,
        targetRir: 2,
        restSeconds: 150,
        firstLimbRestSeconds: null,
      },
      {
        slug: "split-squat-with-dumbbells",
        targetSets: 2,
        repMin: 8,
        repMax: 12,
        targetRir: 2,
        restSeconds: 120,
        firstLimbRestSeconds: 90,
      },
      {
        slug: "seated-leg-curl",
        targetSets: 3,
        repMin: 10,
        repMax: 15,
        targetRir: 1,
        restSeconds: 90,
        firstLimbRestSeconds: null,
      },
    ],
  },
  {
    id: "starter-full-body",
    name: "Cuerpo Completo Esencial",
    subtitle: "Sentadilla, press banca, dominadas, face pull y plancha",
    exercises: [
      {
        slug: "barbell-squat",
        targetSets: 3,
        repMin: 6,
        repMax: 8,
        targetRir: 2,
        restSeconds: 180,
        firstLimbRestSeconds: null,
      },
      {
        slug: "barbell-bench-press-medium-grip",
        targetSets: 3,
        repMin: 6,
        repMax: 10,
        targetRir: 2,
        restSeconds: 150,
        firstLimbRestSeconds: null,
      },
      {
        slug: "pullups",
        targetSets: 3,
        repMin: 6,
        repMax: 10,
        targetRir: 2,
        restSeconds: 150,
        firstLimbRestSeconds: null,
      },
      {
        slug: "face-pull",
        targetSets: 2,
        repMin: 12,
        repMax: 15,
        targetRir: 2,
        restSeconds: 90,
        firstLimbRestSeconds: null,
      },
      {
        slug: "plank",
        targetSets: 2,
        repMin: 30,
        repMax: 60,
        targetRir: 2,
        restSeconds: 60,
        firstLimbRestSeconds: null,
      },
    ],
  },
];

export class TrainingLocalDB extends Dexie {
  exercises!: Table<LocalExerciseRecord, string>;
  templates!: Table<Record<string, unknown>, string>;
  sessions!: Table<LocalWorkoutSessionRecord, string>;
  sets!: Table<LocalWorkoutSetRecord, string>;
  limitations!: Table<LocalLimitationRecord, string>;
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
  limbSide?: LimbSide;
  weightKg: number | null;
  reps: number | null;
  effortScale?: EffortScale | null;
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

export async function startWorkoutSessionOffline(
  db: TrainingLocalDB,
  input: {
    name: string;
    templateId?: string | null;
    exercises?: LocalSessionExerciseItem[];
    startedAt?: string;
  },
): Promise<{ session: LocalWorkoutSessionRecord; mutation: OutboxMutation }> {
  const sessionId = crypto.randomUUID();
  const mutationId = crypto.randomUUID();
  const nowIso = input.startedAt ?? new Date().toISOString();

  const session: LocalWorkoutSessionRecord = {
    id: sessionId,
    templateId: input.templateId ?? null,
    templateSnapshotName: input.name,
    status: "in_progress",
    exercises: (input.exercises ?? []).map((item, idx) => ({
      ...item,
      orderIndex: idx + 1,
    })),
    startedAt: nowIso,
    completedAt: null,
    durationSeconds: null,
    clientMutationId: mutationId,
    syncStatus: "pending",
    updatedAt: nowIso,
  };

  const mutation: OutboxMutation = {
    id: mutationId,
    entity: "workout_sessions",
    operation: "upsert",
    payload: { ...session },
    createdAt: Date.now(),
    retryCount: 0,
  };

  await db.transaction("rw", db.sessions, db.syncOutbox, async () => {
    await db.sessions.put(session);
    await db.syncOutbox.put(mutation);
  });

  return { session, mutation };
}

export async function getActiveWorkoutSession(db: TrainingLocalDB): Promise<{
  session: LocalWorkoutSessionRecord;
  sets: LocalWorkoutSetRecord[];
} | null> {
  const activeSessions = await db.sessions
    .where("status")
    .equals("in_progress")
    .toArray();
  if (activeSessions.length === 0) {
    return null;
  }

  activeSessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const session = activeSessions[0];
  if (!session) {
    return null;
  }

  const sets = await db.sets.where("sessionId").equals(session.id).toArray();
  sets.sort((a, b) => {
    if (a.exerciseOrder !== b.exerciseOrder) {
      return a.exerciseOrder - b.exerciseOrder;
    }
    return a.performedAt.localeCompare(b.performedAt);
  });

  return { session, sets };
}

export async function addExerciseToActiveSessionOffline(
  db: TrainingLocalDB,
  sessionId: string,
  item: Omit<LocalSessionExerciseItem, "orderIndex">,
): Promise<LocalWorkoutSessionRecord | null> {
  const mutationId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  let updated: LocalWorkoutSessionRecord | null = null;

  await db.transaction("rw", db.sessions, db.syncOutbox, async () => {
    const existing = await db.sessions.get(sessionId);
    if (!existing) {
      return;
    }
    const nextOrder = existing.exercises.length + 1;
    updated = {
      ...existing,
      exercises: [...existing.exercises, { ...item, orderIndex: nextOrder }],
      clientMutationId: mutationId,
      syncStatus: "pending",
      updatedAt: nowIso,
    };
    await db.sessions.put(updated);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "workout_sessions",
      operation: "upsert",
      payload: { ...updated },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });

  return updated;
}

export async function deleteSetOfflineFirst(
  db: TrainingLocalDB,
  setId: string,
): Promise<boolean> {
  const mutationId = crypto.randomUUID();
  let deleted = false;

  await db.transaction("rw", db.sets, db.syncOutbox, async () => {
    const existing = await db.sets.get(setId);
    if (!existing) {
      return;
    }
    await db.sets.delete(setId);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "workout_sets",
      operation: "delete",
      payload: { id: setId, sessionId: existing.sessionId },
      createdAt: Date.now(),
      retryCount: 0,
    });
    deleted = true;
  });

  return deleted;
}

export async function completeWorkoutSessionOffline(
  db: TrainingLocalDB,
  sessionId: string,
  completedAtIso = new Date().toISOString(),
): Promise<LocalWorkoutSessionRecord | null> {
  const mutationId = crypto.randomUUID();
  let completed: LocalWorkoutSessionRecord | null = null;

  await db.transaction("rw", db.sessions, db.syncOutbox, async () => {
    const existing = await db.sessions.get(sessionId);
    if (!existing) {
      return;
    }
    const durationMs =
      new Date(completedAtIso).getTime() - new Date(existing.startedAt).getTime();
    const durationSeconds = Math.max(0, Math.round(durationMs / 1000));

    completed = {
      ...existing,
      status: "completed",
      completedAt: completedAtIso,
      durationSeconds,
      clientMutationId: mutationId,
      syncStatus: "pending",
      updatedAt: completedAtIso,
    };

    await db.sessions.put(completed);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "workout_sessions",
      operation: "upsert",
      payload: { ...completed },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });

  return completed;
}

export async function listCompletedSessionsOffline(db: TrainingLocalDB): Promise<
  Array<{
    session: LocalWorkoutSessionRecord;
    sets: LocalWorkoutSetRecord[];
  }>
> {
  const sessions = await db.sessions
    .where("status")
    .equals("completed")
    .toArray();
  sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  const results = await Promise.all(
    sessions.map(async (session) => {
      const sets = await db.sets.where("sessionId").equals(session.id).toArray();
      sets.sort((a, b) => {
        if (a.exerciseOrder !== b.exerciseOrder) {
          return a.exerciseOrder - b.exerciseOrder;
        }
        return a.performedAt.localeCompare(b.performedAt);
      });
      return { session, sets };
    }),
  );

  return results;
}

/**
 * Devuelve únicamente las series de trabajo (isWarmup = false) de la sesión
 * completada más reciente para un ejercicio, excluyendo la sesión actual.
 */
export async function getPreviousExerciseWorkingSets(
  db: TrainingLocalDB,
  exerciseId: string,
  excludeSessionId?: string,
): Promise<LocalWorkoutSetRecord[]> {
  const completedSessions = await db.sessions
    .where("status")
    .equals("completed")
    .toArray();
  const completedIds = new Set(
    completedSessions
      .filter((s) => s.id !== excludeSessionId)
      .map((s) => s.id),
  );
  if (completedIds.size === 0) {
    return [];
  }

  const allExerciseSets = await db.sets
    .where("exerciseId")
    .equals(exerciseId)
    .toArray();

  const candidateSets = allExerciseSets.filter(
    (s) => !s.isWarmup && completedIds.has(s.sessionId),
  );
  if (candidateSets.length === 0) {
    return [];
  }

  candidateSets.sort((a, b) => b.performedAt.localeCompare(a.performedAt));
  const latestSessionId = candidateSets[0]?.sessionId;
  if (!latestSessionId) {
    return [];
  }

  return candidateSets
    .filter((s) => s.sessionId === latestSessionId)
    .sort((a, b) => a.setNumber - b.setNumber);
}

export async function getOutboxPendingCount(db: TrainingLocalDB): Promise<number> {
  return db.syncOutbox.count();
}

export async function upsertLimitationOffline(
  db: TrainingLocalDB,
  input: {
    id?: string;
    title: string;
    notes?: string | null;
    severity: LimitationSeverity;
    status?: LimitationStatus;
    targetType: LimitationTargetType;
    targetValue: string;
  },
): Promise<{ limitation: LocalLimitationRecord; mutation: OutboxMutation }> {
  const nowIso = new Date().toISOString();
  const id = input.id ?? crypto.randomUUID();
  const mutationId = crypto.randomUUID();
  const existing = await db.limitations.get(id);
  const status: LimitationStatus = input.status ?? existing?.status ?? "active";

  const record: LocalLimitationRecord = {
    id,
    title: input.title.trim(),
    notes: input.notes?.trim() ? input.notes.trim() : null,
    severity: input.severity,
    status,
    targetType: input.targetType,
    targetValue: input.targetValue.trim(),
    resolvedAt: status === "resolved" ? (existing?.resolvedAt ?? nowIso) : null,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
    clientMutationId: mutationId,
    syncStatus: "pending",
  };

  const mutation: OutboxMutation = {
    id: mutationId,
    entity: "training_limitations",
    operation: "upsert",
    payload: { ...record },
    createdAt: Date.now(),
    retryCount: 0,
  };

  await db.transaction("rw", db.limitations, db.syncOutbox, async () => {
    await db.limitations.put(record);
    await db.syncOutbox.put(mutation);
  });

  return { limitation: record, mutation };
}

export async function updateLimitationStatusOffline(
  db: TrainingLocalDB,
  id: string,
  status: LimitationStatus,
): Promise<LocalLimitationRecord | null> {
  const existing = await db.limitations.get(id);
  if (!existing) {
    return null;
  }
  const { limitation } = await upsertLimitationOffline(db, {
    id: existing.id,
    title: existing.title,
    notes: existing.notes,
    severity: existing.severity,
    status,
    targetType: existing.targetType,
    targetValue: existing.targetValue,
  });
  return limitation;
}

export async function deleteLimitationOffline(
  db: TrainingLocalDB,
  id: string,
): Promise<boolean> {
  const mutationId = crypto.randomUUID();
  let deleted = false;

  await db.transaction("rw", db.limitations, db.syncOutbox, async () => {
    const existing = await db.limitations.get(id);
    if (!existing) {
      return;
    }
    await db.limitations.delete(id);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "training_limitations",
      operation: "delete",
      payload: { id },
      createdAt: Date.now(),
      retryCount: 0,
    });
    deleted = true;
  });

  return deleted;
}

export async function listLimitationsOffline(
  db: TrainingLocalDB,
  options: { activeOnly?: boolean } = {},
): Promise<LocalLimitationRecord[]> {
  const all = await db.limitations.toArray();
  const filtered = options.activeOnly
    ? all.filter((item) => item.status === "active" || item.status === "recovering")
    : all;
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * Reemplaza un ejercicio dentro de la instantánea de la sesión activa (INV-02)
 * conservando orden y prescripción objetivo, sin alterar sesiones pasadas.
 */
export async function swapExerciseInActiveSessionOffline(
  db: TrainingLocalDB,
  sessionId: string,
  oldExerciseId: string,
  replacement: LocalExerciseRecord,
): Promise<LocalWorkoutSessionRecord | null> {
  const mutationId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  let updated: LocalWorkoutSessionRecord | null = null;

  await db.transaction("rw", db.sessions, db.syncOutbox, async () => {
    const existing = await db.sessions.get(sessionId);
    if (!existing) {
      return;
    }
    const nextExercises = existing.exercises.map((item) => {
      if (item.exerciseId !== oldExerciseId) {
        return item;
      }
      return {
        ...item,
        exerciseId: replacement.id,
        slug: replacement.slug,
        exerciseName: replacement.name,
        equipment: replacement.equipment,
        isUnilateral: Boolean(replacement.isUnilateral),
        isBodyweight: Boolean(replacement.isBodyweight),
        weightIncrementKg: replacement.weightIncrementKg ?? 2.5,
        primaryMuscles: replacement.primaryMuscles,
      };
    });

    updated = {
      ...existing,
      exercises: nextExercises,
      clientMutationId: mutationId,
      syncStatus: "pending",
      updatedAt: nowIso,
    };

    await db.sessions.put(updated);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "workout_sessions",
      operation: "upsert",
      payload: { ...updated },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });

  return updated;
}
