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
import {
  buildClonedProgramGraph,
  buildClonedTemplate,
  STARTER_PERIODIZED_PROGRAM,
  toSessionSnapshotExercises,
  type LocalProgramRecord,
  type LocalTemplateExerciseItem,
  type LocalWorkoutTemplateRecord,
  type ProgramCategory,
} from "@/entities/program/lib/program-hierarchy";
import {
  serializeFullBackupJson,
  serializeWorkoutSetsCsv,
  type CsvImportPlan,
  type FullBackupRestorePlan,
} from "@/entities/session/lib/data-portability";
import {
  prepareOutboxBatchWithSuperseded,
  type OutboxSyncTransport,
} from "@/entities/session/lib/outbox-sync";
import type { EffortScale, LimbSide, SessionStatus } from "@/entities/session";
import {
  normalizeBodyFatPct,
  normalizeBodyweightInput,
} from "@/entities/analytics/lib/body-metrics";
import {
  assignProgramToAthleteSnapshot,
  evaluateSessionReadiness,
  normalizeReflectionNotes,
  type CoachCheckIn,
  type CoachClientStatus,
  type LocalCoachClientRecord,
} from "@/entities/program/lib/coaching-local";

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
  | "exercises"
  | "programs"
  | "workout_sessions"
  | "workout_sets"
  | "workout_templates"
  | "training_limitations"
  | "body_metrics"
  | "coach_clients";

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
  nameEn?: string;
  aliases?: string[];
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
  description?: string;
  instructions?: string[];
  tips?: string[];
  imageStart?: string | null;
  imagePeak?: string | null;
  safetyTags?: string[];
  catalogSource?: string;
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
  /** Columnas opcionales de disposición (workout_sessions.readiness_*, 1..5). */
  readinessSleep?: number | null;
  readinessEnergy?: number | null;
  readinessSoreness?: number | null;
  reflectionNotes?: string | null;
  bodyweightSnapshotKg?: number | null;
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
  /** Lastre añadido en calistenia (workout_sets.added_bodyweight_kg); weightKg queda null. */
  addedBodyweightKg?: number | null;
  reps: number | null;
  effortScale: EffortScale | null;
  effortValue: number | null;
  reachedFailure: boolean;
  performedAt: string;
  clientMutationId: string;
  syncStatus: SyncStatus;
}

export interface LocalBodyMetricRecord {
  id: string;
  recordedDate: string; // YYYY-MM-DD
  weightKg: number | null;
  bodyFatPct: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  clientMutationId: string;
  syncStatus: SyncStatus;
}

/** Registro diario opcional de calorías y macros (solo en este dispositivo). */
export interface LocalNutritionLogRecord {
  id: string;
  recordedDate: string; // YYYY-MM-DD
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  createdAt: string;
  updatedAt: string;
}

export type { LocalCoachClientRecord };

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
    subtitle: "Sentadilla con barra, peso muerto rumano y desplante búlgaro unilateral",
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
  programs!: Table<LocalProgramRecord, string>;
  templates!: Table<LocalWorkoutTemplateRecord, string>;
  sessions!: Table<LocalWorkoutSessionRecord, string>;
  sets!: Table<LocalWorkoutSetRecord, string>;
  limitations!: Table<LocalLimitationRecord, string>;
  bodyMetrics!: Table<LocalBodyMetricRecord, string>;
  nutritionLogs!: Table<LocalNutritionLogRecord, string>;
  coachClients!: Table<LocalCoachClientRecord, string>;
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
    this.version(2).stores({
      exercises: "id, slug, category, equipment, *primaryMuscles, *secondaryMuscles",
      programs: "id, category, isArchived, updatedAt",
      templates: "id, programId, folderName, updatedAt",
      sessions: "id, status, startedAt, syncStatus",
      sets: "id, sessionId, exerciseId, [exerciseId+performedAt], isWarmup, syncStatus",
      limitations: "id, status, severity, targetType",
      syncOutbox: "id, createdAt, entity",
    });
    this.version(3).stores({
      exercises: "id, slug, category, equipment, *primaryMuscles, *secondaryMuscles",
      programs: "id, category, isArchived, updatedAt",
      templates: "id, programId, folderName, updatedAt",
      sessions: "id, status, startedAt, syncStatus",
      sets: "id, sessionId, exerciseId, [exerciseId+performedAt], isWarmup, syncStatus",
      limitations: "id, status, severity, targetType",
      bodyMetrics: "id, &recordedDate, syncStatus",
      nutritionLogs: "id, &recordedDate",
      coachClients: "id, status, updatedAt",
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
  addedBodyweightKg?: number | null;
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
    addedBodyweightKg: input.addedBodyweightKg ?? null,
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

export interface UpdateWorkoutSetPatch {
  weightKg?: number | null;
  addedBodyweightKg?: number | null;
  reps?: number | null;
  effortScale?: EffortScale | null;
  effortValue?: number | null;
  isWarmup?: boolean;
  reachedFailure?: boolean;
}

/**
 * Edita una serie ya registrada in-place preservando campos inmutables
 * (id, sessionId, exerciseId, setNumber, performedAt) y encola el upsert en syncOutbox.
 */
export async function updateWorkoutSetOffline(
  db: TrainingLocalDB,
  setId: string,
  patch: UpdateWorkoutSetPatch,
): Promise<LocalWorkoutSetRecord | null> {
  const mutationId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  let updated: LocalWorkoutSetRecord | null = null;

  await db.transaction("rw", db.sets, db.syncOutbox, async () => {
    const existing = await db.sets.get(setId);
    if (!existing) {
      return;
    }
    const nextEffortValue =
      patch.effortValue !== undefined ? patch.effortValue : existing.effortValue;
    const nextEffortScale =
      nextEffortValue === null
        ? null
        : patch.effortScale !== undefined
          ? patch.effortScale
          : (existing.effortScale ?? "rir");

    const next: LocalWorkoutSetRecord = {
      ...existing,
      weightKg: patch.weightKg !== undefined ? patch.weightKg : existing.weightKg,
      addedBodyweightKg:
        patch.addedBodyweightKg !== undefined
          ? patch.addedBodyweightKg
          : (existing.addedBodyweightKg ?? null),
      reps: patch.reps !== undefined ? patch.reps : existing.reps,
      effortScale: nextEffortScale,
      effortValue: nextEffortValue,
      isWarmup: patch.isWarmup !== undefined ? patch.isWarmup : existing.isWarmup,
      reachedFailure:
        patch.reachedFailure !== undefined
          ? patch.reachedFailure
          : existing.reachedFailure,
      clientMutationId: mutationId,
      syncStatus: "pending",
    };

    updated = next;
    await db.sets.put(next);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "workout_sets",
      operation: "upsert",
      payload: { ...next, updatedAt: nowIso },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });

  return updated;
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

export async function upsertProgramOffline(
  db: TrainingLocalDB,
  input: {
    id?: string;
    name: string;
    description?: string | null;
    category?: ProgramCategory;
    durationWeeks?: number;
    mesocycleCount?: number;
    isArchived?: boolean;
  },
): Promise<{ program: LocalProgramRecord; mutation: OutboxMutation }> {
  const nowIso = new Date().toISOString();
  const id = input.id ?? crypto.randomUUID();
  const mutationId = crypto.randomUUID();
  const existing = await db.programs.get(id);

  const record: LocalProgramRecord = {
    id,
    name: input.name.trim(),
    description:
      input.description !== undefined
        ? (input.description?.trim() || null)
        : (existing?.description ?? null),
    category: input.category ?? existing?.category ?? "hypertrophy",
    durationWeeks: Math.min(52, Math.max(1, input.durationWeeks ?? existing?.durationWeeks ?? 4)),
    mesocycleCount: Math.min(12, Math.max(1, input.mesocycleCount ?? existing?.mesocycleCount ?? 1)),
    isArchived: input.isArchived ?? existing?.isArchived ?? false,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
    clientMutationId: mutationId,
    syncStatus: "pending",
  };

  const mutation: OutboxMutation = {
    id: mutationId,
    entity: "programs",
    operation: "upsert",
    payload: { ...record },
    createdAt: Date.now(),
    retryCount: 0,
  };

  await db.transaction("rw", db.programs, db.syncOutbox, async () => {
    await db.programs.put(record);
    await db.syncOutbox.put(mutation);
  });

  return { program: record, mutation };
}

export async function deleteProgramOffline(
  db: TrainingLocalDB,
  programId: string,
): Promise<boolean> {
  let deleted = false;
  const nowIso = new Date().toISOString();

  await db.transaction("rw", db.programs, db.templates, db.syncOutbox, async () => {
    const existing = await db.programs.get(programId);
    if (!existing) {
      return;
    }
    const attachedTemplates = await db.templates
      .where("programId")
      .equals(programId)
      .toArray();
    for (const tpl of attachedTemplates) {
      const detachMutId = crypto.randomUUID();
      const detached: LocalWorkoutTemplateRecord = {
        ...tpl,
        programId: null,
        updatedAt: nowIso,
        clientMutationId: detachMutId,
        syncStatus: "pending",
      };
      await db.templates.put(detached);
      await db.syncOutbox.put({
        id: detachMutId,
        entity: "workout_templates",
        operation: "upsert",
        payload: { ...detached },
        createdAt: Date.now(),
        retryCount: 0,
      });
    }

    await db.programs.delete(programId);
    await db.syncOutbox.put({
      id: crypto.randomUUID(),
      entity: "programs",
      operation: "delete",
      payload: { id: programId },
      createdAt: Date.now(),
      retryCount: 0,
    });
    deleted = true;
  });

  return deleted;
}

export async function upsertWorkoutTemplateOffline(
  db: TrainingLocalDB,
  input: {
    id?: string;
    programId?: string | null;
    mesocycleIndex?: number;
    microcycleWeek?: number;
    dayIndex?: number;
    folderName?: string | null;
    name: string;
    notes?: string | null;
    exercises?: LocalTemplateExerciseItem[];
  },
): Promise<{ template: LocalWorkoutTemplateRecord; mutation: OutboxMutation }> {
  const nowIso = new Date().toISOString();
  const id = input.id ?? crypto.randomUUID();
  const mutationId = crypto.randomUUID();
  const existing = await db.templates.get(id);

  const normalizedExercises = (input.exercises ?? existing?.exercises ?? []).map(
    (item, idx) => ({
      ...item,
      id: item.id || crypto.randomUUID(),
      orderIndex: idx + 1,
      primaryMuscles: [...item.primaryMuscles],
    }),
  );

  const record: LocalWorkoutTemplateRecord = {
    id,
    programId: input.programId !== undefined ? input.programId : (existing?.programId ?? null),
    mesocycleIndex: Math.max(1, input.mesocycleIndex ?? existing?.mesocycleIndex ?? 1),
    microcycleWeek: Math.max(1, input.microcycleWeek ?? existing?.microcycleWeek ?? 1),
    dayIndex: Math.max(1, input.dayIndex ?? existing?.dayIndex ?? 1),
    folderName:
      input.folderName !== undefined
        ? (input.folderName?.trim() || null)
        : (existing?.folderName ?? null),
    name: input.name.trim(),
    notes:
      input.notes !== undefined
        ? (input.notes?.trim() || null)
        : (existing?.notes ?? null),
    exercises: normalizedExercises,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
    clientMutationId: mutationId,
    syncStatus: "pending",
  };

  const mutation: OutboxMutation = {
    id: mutationId,
    entity: "workout_templates",
    operation: "upsert",
    payload: { ...record },
    createdAt: Date.now(),
    retryCount: 0,
  };

  await db.transaction("rw", db.templates, db.syncOutbox, async () => {
    await db.templates.put(record);
    await db.syncOutbox.put(mutation);
  });

  return { template: record, mutation };
}

/**
 * Elimina únicamente la plantilla mutable (Nivel 1). Jamás altera sesiones ni series pasadas (INV-02).
 */
export async function deleteWorkoutTemplateOffline(
  db: TrainingLocalDB,
  templateId: string,
): Promise<boolean> {
  let deleted = false;

  await db.transaction("rw", db.templates, db.syncOutbox, async () => {
    const existing = await db.templates.get(templateId);
    if (!existing) {
      return;
    }
    await db.templates.delete(templateId);
    await db.syncOutbox.put({
      id: crypto.randomUUID(),
      entity: "workout_templates",
      operation: "delete",
      payload: { id: templateId },
      createdAt: Date.now(),
      retryCount: 0,
    });
    deleted = true;
  });

  return deleted;
}

export async function cloneProgramOffline(
  db: TrainingLocalDB,
  programId: string,
  newName?: string,
): Promise<{
  program: LocalProgramRecord;
  templates: LocalWorkoutTemplateRecord[];
} | null> {
  const sourceProgram = await db.programs.get(programId);
  if (!sourceProgram) {
    return null;
  }
  const sourceTemplates = await db.templates
    .where("programId")
    .equals(programId)
    .toArray();
  const cloned = buildClonedProgramGraph(sourceProgram, sourceTemplates, { newName });
  const nowMs = Date.now();

  await db.transaction("rw", db.programs, db.templates, db.syncOutbox, async () => {
    await db.programs.put(cloned.program);
    await db.syncOutbox.put({
      id: cloned.program.clientMutationId,
      entity: "programs",
      operation: "upsert",
      payload: { ...cloned.program },
      createdAt: nowMs,
      retryCount: 0,
    });

    for (const [idx, tpl] of cloned.templates.entries()) {
      await db.templates.put(tpl);
      await db.syncOutbox.put({
        id: tpl.clientMutationId,
        entity: "workout_templates",
        operation: "upsert",
        payload: { ...tpl },
        createdAt: nowMs + idx + 1,
        retryCount: 0,
      });
    }
  });

  return cloned;
}

export async function cloneWorkoutTemplateOffline(
  db: TrainingLocalDB,
  templateId: string,
  overrides: {
    programId?: string | null;
    name?: string;
    mesocycleIndex?: number;
    microcycleWeek?: number;
    dayIndex?: number;
  } = {},
): Promise<LocalWorkoutTemplateRecord | null> {
  const source = await db.templates.get(templateId);
  if (!source) {
    return null;
  }
  const cloned = buildClonedTemplate(source, overrides);

  await db.transaction("rw", db.templates, db.syncOutbox, async () => {
    await db.templates.put(cloned);
    await db.syncOutbox.put({
      id: cloned.clientMutationId,
      entity: "workout_templates",
      operation: "upsert",
      payload: { ...cloned },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });

  return cloned;
}

export async function listProgramsWithTemplatesOffline(db: TrainingLocalDB): Promise<{
  programs: LocalProgramRecord[];
  templates: LocalWorkoutTemplateRecord[];
  standaloneTemplates: LocalWorkoutTemplateRecord[];
}> {
  const [programs, templates] = await Promise.all([
    db.programs.toArray(),
    db.templates.toArray(),
  ]);
  programs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  templates.sort((a, b) => {
    if (a.mesocycleIndex !== b.mesocycleIndex) {
      return a.mesocycleIndex - b.mesocycleIndex;
    }
    if (a.microcycleWeek !== b.microcycleWeek) {
      return a.microcycleWeek - b.microcycleWeek;
    }
    return a.dayIndex - b.dayIndex;
  });

  const programIds = new Set(programs.map((p) => p.id));
  const standaloneTemplates = templates.filter(
    (tpl) => !tpl.programId || !programIds.has(tpl.programId),
  );

  return { programs, templates, standaloneTemplates };
}

export async function seedStarterPeriodizedProgramOffline(
  db: TrainingLocalDB,
): Promise<{
  program: LocalProgramRecord;
  templates: LocalWorkoutTemplateRecord[];
}> {
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const allExercises = await db.exercises.toArray();
  const bySlug = new Map(allExercises.map((ex) => [ex.slug, ex]));

  const programId = crypto.randomUUID();
  const program: LocalProgramRecord = {
    id: programId,
    name: STARTER_PERIODIZED_PROGRAM.name,
    description: STARTER_PERIODIZED_PROGRAM.description,
    category: STARTER_PERIODIZED_PROGRAM.category,
    durationWeeks: STARTER_PERIODIZED_PROGRAM.durationWeeks,
    mesocycleCount: STARTER_PERIODIZED_PROGRAM.mesocycleCount,
    isArchived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    clientMutationId: crypto.randomUUID(),
    syncStatus: "pending",
  };

  const templates: LocalWorkoutTemplateRecord[] = STARTER_PERIODIZED_PROGRAM.days.map(
    (day) => {
      const resolvedExercises: LocalTemplateExerciseItem[] = [];
      for (const exDef of day.exercises) {
        const match = bySlug.get(exDef.slug);
        if (!match) {
          continue;
        }
        resolvedExercises.push({
          id: crypto.randomUUID(),
          exerciseId: match.id,
          slug: match.slug,
          exerciseName: match.name,
          equipment: match.equipment,
          isUnilateral: Boolean(match.isUnilateral),
          isBodyweight: Boolean(match.isBodyweight),
          weightIncrementKg: match.weightIncrementKg ?? 2.5,
          primaryMuscles: [...match.primaryMuscles],
          orderIndex: resolvedExercises.length + 1,
          supersetGroup: exDef.supersetGroup ?? null,
          targetSets: exDef.targetSets,
          repMin: exDef.repMin,
          repMax: exDef.repMax,
          targetRir: exDef.targetRir,
          restSeconds: exDef.restSeconds,
          firstLimbRestSeconds: exDef.firstLimbRestSeconds,
          tempo: exDef.tempo ?? null,
          progressionMode: exDef.progressionMode ?? "double",
          notes: null,
        });
      }

      return {
        id: crypto.randomUUID(),
        programId,
        mesocycleIndex: day.mesocycleIndex,
        microcycleWeek: day.microcycleWeek,
        dayIndex: day.dayIndex,
        folderName: STARTER_PERIODIZED_PROGRAM.name,
        name: day.name,
        notes: day.notes,
        exercises: resolvedExercises,
        createdAt: nowIso,
        updatedAt: nowIso,
        clientMutationId: crypto.randomUUID(),
        syncStatus: "pending",
      };
    },
  );

  await db.transaction("rw", db.programs, db.templates, db.syncOutbox, async () => {
    await db.programs.put(program);
    await db.syncOutbox.put({
      id: program.clientMutationId,
      entity: "programs",
      operation: "upsert",
      payload: { ...program },
      createdAt: nowMs,
      retryCount: 0,
    });
    for (const [idx, tpl] of templates.entries()) {
      await db.templates.put(tpl);
      await db.syncOutbox.put({
        id: tpl.clientMutationId,
        entity: "workout_templates",
        operation: "upsert",
        payload: { ...tpl },
        createdAt: nowMs + idx + 1,
        retryCount: 0,
      });
    }
  });

  return { program, templates };
}

/**
 * Crea una sesión activa a partir de una instantánea profunda de una plantilla (INV-02).
 */
export async function startSessionFromTemplateOffline(
  db: TrainingLocalDB,
  templateId: string,
  startedAt?: string,
): Promise<{ session: LocalWorkoutSessionRecord; mutation: OutboxMutation } | null> {
  const template = await db.templates.get(templateId);
  if (!template) {
    return null;
  }
  const snapshot = toSessionSnapshotExercises(template.exercises);
  return startWorkoutSessionOffline(db, {
    name: template.name,
    templateId: template.id,
    exercises: snapshot,
    startedAt,
  });
}

/**
 * Persiste atómicamente un plan de importación CSV (ejercicios personalizados,
 * sesiones completadas, series normalizadas a kg y mutaciones Outbox).
 */
export async function commitCsvImportOffline(
  db: TrainingLocalDB,
  plan: CsvImportPlan,
): Promise<{
  customExercisesAdded: number;
  sessionsAdded: number;
  setsAdded: number;
}> {
  if (
    plan.newCustomExercises.length === 0 &&
    plan.sessionsToCreate.length === 0 &&
    plan.setsToCreate.length === 0
  ) {
    return { customExercisesAdded: 0, sessionsAdded: 0, setsAdded: 0 };
  }

  const baseMs = Date.now();
  let seq = 0;

  await db.transaction(
    "rw",
    db.exercises,
    db.sessions,
    db.sets,
    db.syncOutbox,
    async () => {
      if (plan.newCustomExercises.length > 0) {
        await db.exercises.bulkPut(plan.newCustomExercises);
        for (const ex of plan.newCustomExercises) {
          seq += 1;
          await db.syncOutbox.put({
            id: crypto.randomUUID(),
            entity: "exercises",
            operation: "upsert",
            payload: { ...ex },
            createdAt: baseMs + seq,
            retryCount: 0,
          });
        }
      }

      if (plan.sessionsToCreate.length > 0) {
        await db.sessions.bulkPut(plan.sessionsToCreate);
        for (const session of plan.sessionsToCreate) {
          seq += 1;
          await db.syncOutbox.put({
            id: session.clientMutationId,
            entity: "workout_sessions",
            operation: "upsert",
            payload: { ...session },
            createdAt: baseMs + seq,
            retryCount: 0,
          });
        }
      }

      if (plan.setsToCreate.length > 0) {
        await db.sets.bulkPut(plan.setsToCreate);
        for (const setItem of plan.setsToCreate) {
          seq += 1;
          await db.syncOutbox.put({
            id: setItem.clientMutationId,
            entity: "workout_sets",
            operation: "upsert",
            payload: { ...setItem },
            createdAt: baseMs + seq,
            retryCount: 0,
          });
        }
      }
    },
  );

  return {
    customExercisesAdded: plan.newCustomExercises.length,
    sessionsAdded: plan.sessionsToCreate.length,
    setsAdded: plan.setsToCreate.length,
  };
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function assertIsoDate(value: string): string {
  const key = value.slice(0, 10);
  if (!ISO_DATE_PATTERN.test(key) || Number.isNaN(Date.parse(`${key}T00:00:00.000Z`))) {
    throw new RangeError("La fecha debe tener formato AAAA-MM-DD.");
  }
  return key;
}

/**
 * Registra o actualiza (UNIQUE recorded_date) peso corporal y % graso en IndexedDB
 * y encola la mutación body_metrics en la misma transacción (INV-01, INV-04).
 */
export async function upsertBodyMetricOffline(
  db: TrainingLocalDB,
  input: {
    recordedDate: string;
    weightKg: number | null;
    bodyFatPct: number | null;
    notes?: string | null;
  },
): Promise<{ record: LocalBodyMetricRecord; mutation: OutboxMutation }> {
  const recordedDate = assertIsoDate(input.recordedDate);
  const weightKg = normalizeBodyweightInput(input.weightKg, "kg");
  const bodyFatPct = normalizeBodyFatPct(input.bodyFatPct);
  if (weightKg === null && bodyFatPct === null) {
    throw new RangeError("Registra al menos el peso corporal o el porcentaje graso.");
  }
  const notes = normalizeReflectionNotes(input.notes ?? null);
  const nowIso = new Date().toISOString();
  const mutationId = crypto.randomUUID();
  let record: LocalBodyMetricRecord | null = null;
  let mutation: OutboxMutation | null = null;

  await db.transaction("rw", db.bodyMetrics, db.syncOutbox, async () => {
    const existing = await db.bodyMetrics.where("recordedDate").equals(recordedDate).first();
    record = {
      id: existing?.id ?? crypto.randomUUID(),
      recordedDate,
      weightKg,
      bodyFatPct,
      notes,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      clientMutationId: mutationId,
      syncStatus: "pending",
    };
    mutation = {
      id: mutationId,
      entity: "body_metrics",
      operation: "upsert",
      payload: { ...record },
      createdAt: Date.now(),
      retryCount: 0,
    };
    await db.bodyMetrics.put(record);
    await db.syncOutbox.put(mutation);
  });

  if (!record || !mutation) {
    throw new Error("No se pudo guardar la métrica corporal.");
  }
  return { record, mutation };
}

export async function deleteBodyMetricOffline(
  db: TrainingLocalDB,
  id: string,
): Promise<boolean> {
  let deleted = false;
  await db.transaction("rw", db.bodyMetrics, db.syncOutbox, async () => {
    const existing = await db.bodyMetrics.get(id);
    if (!existing) {
      return;
    }
    await db.bodyMetrics.delete(id);
    await db.syncOutbox.put({
      id: crypto.randomUUID(),
      entity: "body_metrics",
      operation: "delete",
      payload: { id, recordedDate: existing.recordedDate },
      createdAt: Date.now(),
      retryCount: 0,
    });
    deleted = true;
  });
  return deleted;
}

export async function listBodyMetricsOffline(
  db: TrainingLocalDB,
): Promise<LocalBodyMetricRecord[]> {
  return db.bodyMetrics.orderBy("recordedDate").toArray();
}

export async function getLatestBodyweightKgOffline(
  db: TrainingLocalDB,
): Promise<number | null> {
  const all = await db.bodyMetrics.orderBy("recordedDate").reverse().toArray();
  return all.find((m) => m.weightKg !== null)?.weightKg ?? null;
}

function assertOptionalNonNegative(label: string, value: number | null, max: number): number | null {
  if (value === null) {
    return null;
  }
  if (!Number.isFinite(value) || value < 0 || value > max) {
    throw new RangeError(`${label} debe estar entre 0 y ${max}.`);
  }
  return Math.round(value * 10) / 10;
}

/**
 * Registro diario opcional de calorías/macros. Solo vive en este dispositivo
 * (sin tabla remota), por eso no se encola en syncOutbox.
 */
export async function upsertNutritionLogOffline(
  db: TrainingLocalDB,
  input: {
    recordedDate: string;
    kcal: number | null;
    proteinG: number | null;
    carbsG: number | null;
    fatG: number | null;
  },
): Promise<LocalNutritionLogRecord> {
  const recordedDate = assertIsoDate(input.recordedDate);
  const kcal = assertOptionalNonNegative("Las calorías", input.kcal, 20_000);
  const proteinG = assertOptionalNonNegative("La proteína", input.proteinG, 2_000);
  const carbsG = assertOptionalNonNegative("Los carbohidratos", input.carbsG, 2_000);
  const fatG = assertOptionalNonNegative("La grasa", input.fatG, 2_000);
  const nowIso = new Date().toISOString();
  let record: LocalNutritionLogRecord | null = null;

  await db.transaction("rw", db.nutritionLogs, async () => {
    const existing = await db.nutritionLogs.where("recordedDate").equals(recordedDate).first();
    record = {
      id: existing?.id ?? crypto.randomUUID(),
      recordedDate,
      kcal,
      proteinG,
      carbsG,
      fatG,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
    await db.nutritionLogs.put(record);
  });

  if (!record) {
    throw new Error("No se pudo guardar el registro nutricional.");
  }
  return record;
}

export async function listNutritionLogsOffline(
  db: TrainingLocalDB,
): Promise<LocalNutritionLogRecord[]> {
  return db.nutritionLogs.orderBy("recordedDate").toArray();
}

export interface SessionReadinessPatch {
  readinessSleep?: number | null;
  readinessEnergy?: number | null;
  readinessSoreness?: number | null;
  reflectionNotes?: string | null;
  bodyweightSnapshotKg?: number | null;
}

/**
 * Guarda disposición (1..5), notas de reflexión (<= 600) y peso de referencia
 * en la sesión y encola el upsert workout_sessions (INV-01).
 */
export async function updateSessionReadinessOffline(
  db: TrainingLocalDB,
  sessionId: string,
  patch: SessionReadinessPatch,
): Promise<LocalWorkoutSessionRecord | null> {
  evaluateSessionReadiness({
    sleep: patch.readinessSleep ?? null,
    energy: patch.readinessEnergy ?? null,
    soreness: patch.readinessSoreness ?? null,
  });
  const normalizedNotes =
    patch.reflectionNotes !== undefined ? normalizeReflectionNotes(patch.reflectionNotes) : undefined;
  const normalizedBodyweight =
    patch.bodyweightSnapshotKg !== undefined
      ? normalizeBodyweightInput(patch.bodyweightSnapshotKg, "kg")
      : undefined;

  const mutationId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  let updated: LocalWorkoutSessionRecord | null = null;

  await db.transaction("rw", db.sessions, db.syncOutbox, async () => {
    const existing = await db.sessions.get(sessionId);
    if (!existing) {
      return;
    }
    const next: LocalWorkoutSessionRecord = {
      ...existing,
      readinessSleep:
        patch.readinessSleep !== undefined ? patch.readinessSleep : (existing.readinessSleep ?? null),
      readinessEnergy:
        patch.readinessEnergy !== undefined
          ? patch.readinessEnergy
          : (existing.readinessEnergy ?? null),
      readinessSoreness:
        patch.readinessSoreness !== undefined
          ? patch.readinessSoreness
          : (existing.readinessSoreness ?? null),
      reflectionNotes:
        normalizedNotes !== undefined ? normalizedNotes : (existing.reflectionNotes ?? null),
      bodyweightSnapshotKg:
        normalizedBodyweight !== undefined
          ? normalizedBodyweight
          : (existing.bodyweightSnapshotKg ?? null),
      clientMutationId: mutationId,
      syncStatus: "pending",
      updatedAt: nowIso,
    };
    updated = next;
    await db.sessions.put(next);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "workout_sessions",
      operation: "upsert",
      payload: { ...next },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });

  return updated;
}

const COACH_NAME_MAX_LENGTH = 80;

/**
 * Alta/edición de atleta en el escritorio de coaching local (solo en este dispositivo).
 */
export async function upsertCoachClientOffline(
  db: TrainingLocalDB,
  input: {
    id?: string;
    name: string;
    goal: string | null;
    notes: string | null;
    status?: CoachClientStatus;
  },
): Promise<LocalCoachClientRecord> {
  const name = input.name.trim();
  if (!name || name.length > COACH_NAME_MAX_LENGTH) {
    throw new RangeError(`El nombre debe tener entre 1 y ${COACH_NAME_MAX_LENGTH} caracteres.`);
  }
  const goal = normalizeReflectionNotes(input.goal);
  const notes = normalizeReflectionNotes(input.notes);
  const nowIso = new Date().toISOString();
  let record: LocalCoachClientRecord | null = null;

  await db.transaction("rw", db.coachClients, db.syncOutbox, async () => {
    const existing = input.id ? await db.coachClients.get(input.id) : undefined;
    const mutationId = crypto.randomUUID();
    record = {
      id: existing?.id ?? input.id ?? crypto.randomUUID(),
      name,
      goal,
      notes,
      status: input.status ?? existing?.status ?? "active",
      assignments: existing?.assignments ?? [],
      checkIns: existing?.checkIns ?? [],
      feedbackNotes: existing?.feedbackNotes ?? [],
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      clientMutationId: mutationId,
      syncStatus: "pending",
    };
    await db.coachClients.put(record);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "coach_clients",
      operation: "upsert",
      payload: { ...record },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });

  if (!record) {
    throw new Error("No se pudo guardar el atleta.");
  }
  return record;
}

export async function listCoachClientsOffline(
  db: TrainingLocalDB,
): Promise<LocalCoachClientRecord[]> {
  const all = await db.coachClients.toArray();
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * Asigna a un atleta una copia profunda e independiente de un programa (INV-02).
 * La copia (programa + días) y la ficha del atleta se encolan en syncOutbox.
 */
export async function assignProgramToCoachClientOffline(
  db: TrainingLocalDB,
  clientId: string,
  programId: string,
): Promise<{
  client: LocalCoachClientRecord;
  program: LocalProgramRecord;
  templates: LocalWorkoutTemplateRecord[];
} | null> {
  const [client, sourceProgram] = await Promise.all([
    db.coachClients.get(clientId),
    db.programs.get(programId),
  ]);
  if (!client || !sourceProgram) {
    return null;
  }
  const sourceTemplates = await db.templates.where("programId").equals(programId).toArray();
  const nowIso = new Date().toISOString();
  const snapshot = assignProgramToAthleteSnapshot(sourceProgram, sourceTemplates, client, nowIso);
  const nextClient: LocalCoachClientRecord = {
    ...client,
    assignments: [snapshot.assignment, ...client.assignments],
    updatedAt: nowIso,
    clientMutationId: crypto.randomUUID(),
    syncStatus: "pending",
  };
  const nowMs = Date.now();

  await db.transaction(
    "rw",
    [db.programs, db.templates, db.coachClients, db.syncOutbox],
    async () => {
      await db.programs.put(snapshot.program);
      await db.syncOutbox.put({
        id: snapshot.program.clientMutationId,
        entity: "programs",
        operation: "upsert",
        payload: { ...snapshot.program },
        createdAt: nowMs,
        retryCount: 0,
      });
      for (const [idx, tpl] of snapshot.templates.entries()) {
        await db.templates.put(tpl);
        await db.syncOutbox.put({
          id: tpl.clientMutationId,
          entity: "workout_templates",
          operation: "upsert",
          payload: { ...tpl },
          createdAt: nowMs + idx + 1,
          retryCount: 0,
        });
      }
      await db.coachClients.put(nextClient);
      await db.syncOutbox.put({
        id: nextClient.clientMutationId,
        entity: "coach_clients",
        operation: "upsert",
        payload: { ...nextClient },
        createdAt: nowMs + snapshot.templates.length + 2,
        retryCount: 0,
      });
    },
  );

  return { client: nextClient, program: snapshot.program, templates: snapshot.templates };
}

export async function addCoachCheckInOffline(
  db: TrainingLocalDB,
  clientId: string,
  input: Omit<CoachCheckIn, "id" | "recordedAt"> & { recordedAt?: string },
): Promise<LocalCoachClientRecord | null> {
  evaluateSessionReadiness({
    sleep: input.sleep,
    energy: input.energy,
    soreness: input.soreness,
  });
  if (
    input.adherencePct !== null &&
    (!Number.isFinite(input.adherencePct) || input.adherencePct < 0 || input.adherencePct > 100)
  ) {
    throw new RangeError("La adherencia debe estar entre 0 y 100 %.");
  }
  const checkIn: CoachCheckIn = {
    id: crypto.randomUUID(),
    recordedAt: input.recordedAt ?? new Date().toISOString(),
    sleep: input.sleep,
    energy: input.energy,
    soreness: input.soreness,
    adherencePct: input.adherencePct === null ? null : Math.round(input.adherencePct),
    bodyweightKg: normalizeBodyweightInput(input.bodyweightKg, "kg"),
    note: normalizeReflectionNotes(input.note),
  };
  return patchCoachClient(db, clientId, (client) => ({
    ...client,
    checkIns: [checkIn, ...client.checkIns],
  }));
}

export async function addCoachFeedbackNoteOffline(
  db: TrainingLocalDB,
  clientId: string,
  text: string,
): Promise<LocalCoachClientRecord | null> {
  const normalized = normalizeReflectionNotes(text);
  if (normalized === null) {
    throw new RangeError("La nota de feedback no puede estar vacía.");
  }
  return patchCoachClient(db, clientId, (client) => ({
    ...client,
    feedbackNotes: [
      { id: crypto.randomUUID(), createdAt: new Date().toISOString(), text: normalized },
      ...client.feedbackNotes,
    ],
  }));
}

export async function deleteCoachClientOffline(
  db: TrainingLocalDB,
  clientId: string,
): Promise<boolean> {
  let deleted = false;
  await db.transaction("rw", db.coachClients, db.syncOutbox, async () => {
    const existing = await db.coachClients.get(clientId);
    if (!existing) {
      return;
    }
    await db.coachClients.delete(clientId);
    await db.syncOutbox.put({
      id: crypto.randomUUID(),
      entity: "coach_clients",
      operation: "delete",
      payload: { id: clientId },
      createdAt: Date.now(),
      retryCount: 0,
    });
    deleted = true;
  });
  return deleted;
}

async function patchCoachClient(
  db: TrainingLocalDB,
  clientId: string,
  apply: (client: LocalCoachClientRecord) => LocalCoachClientRecord,
): Promise<LocalCoachClientRecord | null> {
  let updated: LocalCoachClientRecord | null = null;
  await db.transaction("rw", db.coachClients, db.syncOutbox, async () => {
    const existing = await db.coachClients.get(clientId);
    if (!existing) {
      return;
    }
    const mutationId = crypto.randomUUID();
    const next: LocalCoachClientRecord = {
      ...apply(existing),
      updatedAt: new Date().toISOString(),
      clientMutationId: mutationId,
      syncStatus: "pending",
    };
    updated = next;
    await db.coachClients.put(next);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "coach_clients",
      operation: "upsert",
      payload: { ...next },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });
  return updated;
}

export async function exportAllUserDataOffline(
  db: TrainingLocalDB,
  preferences: Record<string, unknown>,
): Promise<{
  json: string;
  csv: string;
  counts: {
    sessions: number;
    sets: number;
    programs: number;
    templates: number;
    bodyMetrics: number;
    nutritionLogs: number;
    coachClients: number;
  };
}> {
  const [
    exercises,
    programs,
    templates,
    sessions,
    sets,
    limitations,
    bodyMetrics,
    nutritionLogs,
    coachClients,
  ] = await Promise.all([
    db.exercises.toArray(),
    db.programs.toArray(),
    db.templates.toArray(),
    db.sessions.toArray(),
    db.sets.toArray(),
    db.limitations.toArray(),
    db.bodyMetrics.toArray(),
    db.nutritionLogs.toArray(),
    db.coachClients.toArray(),
  ]);

  const customExercises = exercises.filter((ex) => Boolean(ex.ownerUserId));
  const catalogById = new Map(exercises.map((ex) => [ex.id, ex]));

  const json = serializeFullBackupJson({
    exportedAt: new Date().toISOString(),
    preferences,
    customExercises,
    programs,
    templates,
    sessions,
    sets,
    limitations,
    bodyMetrics,
    nutritionLogs,
    coachClients,
  });

  const csv = serializeWorkoutSetsCsv(sessions, sets, catalogById);

  return {
    json,
    csv,
    counts: {
      sessions: sessions.length,
      sets: sets.length,
      programs: programs.length,
      templates: templates.length,
      bodyMetrics: bodyMetrics.length,
      nutritionLogs: nutritionLogs.length,
      coachClients: coachClients.length,
    },
  };
}

/**
 * Restaura de forma atómica e idempotente (por UUID) un respaldo completo JSON
 * exportado por IronLedger y encola las mutaciones correspondientes en syncOutbox.
 */
export async function restoreFullBackupOffline(
  db: TrainingLocalDB,
  plan: FullBackupRestorePlan,
): Promise<{
  restoredCount: number;
  sessions: number;
  sets: number;
  programs: number;
  templates: number;
}> {
  if (!plan.valid) {
    throw new Error(plan.error ?? "Respaldo JSON inválido.");
  }

  const baseMs = Date.now();
  let seq = 0;

  await db.transaction(
    "rw",
    [
      db.exercises,
      db.programs,
      db.templates,
      db.sessions,
      db.sets,
      db.limitations,
      db.bodyMetrics,
      db.nutritionLogs,
      db.coachClients,
      db.syncOutbox,
    ],
    async () => {
      for (const ex of plan.customExercises) {
        const normalized: LocalExerciseRecord = {
          ...ex,
          ownerUserId: ex.ownerUserId || "local-user",
        };
        await db.exercises.put(normalized);
        seq += 1;
        await db.syncOutbox.put({
          id: crypto.randomUUID(),
          entity: "exercises",
          operation: "upsert",
          payload: { ...normalized, updatedAt: new Date().toISOString() },
          createdAt: baseMs + seq,
          retryCount: 0,
        });
      }

      for (const prog of plan.programs) {
        const mutationId = crypto.randomUUID();
        const next: LocalProgramRecord = {
          ...prog,
          clientMutationId: mutationId,
          syncStatus: "pending",
        };
        await db.programs.put(next);
        seq += 1;
        await db.syncOutbox.put({
          id: mutationId,
          entity: "programs",
          operation: "upsert",
          payload: { ...next },
          createdAt: baseMs + seq,
          retryCount: 0,
        });
      }

      for (const tpl of plan.templates) {
        const mutationId = crypto.randomUUID();
        const next: LocalWorkoutTemplateRecord = {
          ...tpl,
          clientMutationId: mutationId,
          syncStatus: "pending",
        };
        await db.templates.put(next);
        seq += 1;
        await db.syncOutbox.put({
          id: mutationId,
          entity: "workout_templates",
          operation: "upsert",
          payload: { ...next },
          createdAt: baseMs + seq,
          retryCount: 0,
        });
      }

      for (const sess of plan.sessions) {
        const mutationId = crypto.randomUUID();
        const next: LocalWorkoutSessionRecord = {
          ...sess,
          clientMutationId: mutationId,
          syncStatus: "pending",
        };
        await db.sessions.put(next);
        seq += 1;
        await db.syncOutbox.put({
          id: mutationId,
          entity: "workout_sessions",
          operation: "upsert",
          payload: { ...next },
          createdAt: baseMs + seq,
          retryCount: 0,
        });
      }

      for (const setItem of plan.sets) {
        const mutationId = crypto.randomUUID();
        const next: LocalWorkoutSetRecord = {
          ...setItem,
          clientMutationId: mutationId,
          syncStatus: "pending",
        };
        await db.sets.put(next);
        seq += 1;
        await db.syncOutbox.put({
          id: mutationId,
          entity: "workout_sets",
          operation: "upsert",
          payload: { ...next },
          createdAt: baseMs + seq,
          retryCount: 0,
        });
      }

      for (const lim of plan.limitations) {
        const mutationId = crypto.randomUUID();
        const next: LocalLimitationRecord = {
          ...lim,
          clientMutationId: mutationId,
          syncStatus: "pending",
        };
        await db.limitations.put(next);
        seq += 1;
        await db.syncOutbox.put({
          id: mutationId,
          entity: "training_limitations",
          operation: "upsert",
          payload: { ...next },
          createdAt: baseMs + seq,
          retryCount: 0,
        });
      }

      for (const bm of plan.bodyMetrics) {
        const mutationId = crypto.randomUUID();
        const next: LocalBodyMetricRecord = {
          ...bm,
          clientMutationId: mutationId,
          syncStatus: "pending",
        };
        await db.bodyMetrics.put(next);
        seq += 1;
        await db.syncOutbox.put({
          id: mutationId,
          entity: "body_metrics",
          operation: "upsert",
          payload: { ...next },
          createdAt: baseMs + seq,
          retryCount: 0,
        });
      }

      if (plan.nutritionLogs.length > 0) {
        await db.nutritionLogs.bulkPut(plan.nutritionLogs);
      }

      for (const client of plan.coachClients) {
        const mutationId = crypto.randomUUID();
        const next: LocalCoachClientRecord = {
          ...client,
          clientMutationId: mutationId,
          syncStatus: "pending",
        };
        await db.coachClients.put(next);
        seq += 1;
        await db.syncOutbox.put({
          id: mutationId,
          entity: "coach_clients",
          operation: "upsert",
          payload: { ...next },
          createdAt: baseMs + seq,
          retryCount: 0,
        });
      }
    },
  );

  return {
    restoredCount: plan.totalRecords,
    sessions: plan.sessions.length,
    sets: plan.sets.length,
    programs: plan.programs.length,
    templates: plan.templates.length,
  };
}

/**
 * Reconcilia un lote de syncOutbox contra un transporte pluggable (p. ej. Firestore)
 * preservando idempotencia por clientMutationId. Elimina también los IDs fusionados
 * reemplazados y solo marca synced si la revisión local coincide.
 */
export async function drainOutboxWithTransport(
  db: TrainingLocalDB,
  transport: OutboxSyncTransport,
  maxBatchSize = 50,
): Promise<{ ackedCount: number; failedCount: number; remainingCount: number }> {
  const pending = await db.syncOutbox.toArray();
  if (pending.length === 0) {
    return { ackedCount: 0, failedCount: 0, remainingCount: 0 };
  }

  const { batch, supersededByWinnerId } = prepareOutboxBatchWithSuperseded(
    pending,
    maxBatchSize,
  );
  const byId = new Map(batch.map((m) => [m.id, m]));
  const result = await transport.pushBatch(batch);

  const ackedSet = new Set(result.ackedMutationIds);
  const failedMap = new Map(result.failed.map((f) => [f.mutationId, f.error]));

  await db.transaction(
    "rw",
    [
      db.programs,
      db.templates,
      db.sessions,
      db.sets,
      db.limitations,
      db.bodyMetrics,
      db.coachClients,
      db.syncOutbox,
    ],
    async () => {
      for (const mutationId of ackedSet) {
        const mutation = byId.get(mutationId);
        await db.syncOutbox.delete(mutationId);
        const supersededIds = supersededByWinnerId[mutationId];
        if (supersededIds && supersededIds.length > 0) {
          await db.syncOutbox.bulkDelete(supersededIds);
        }
        if (!mutation || mutation.operation !== "upsert") {
          continue;
        }
        const recordId =
          typeof mutation.payload.id === "string" ? mutation.payload.id : null;
        if (!recordId) {
          continue;
        }

        if (mutation.entity === "programs") {
          const rec = await db.programs.get(recordId);
          if (rec && rec.clientMutationId === mutationId) {
            await db.programs.put({ ...rec, syncStatus: "synced" });
          }
        } else if (mutation.entity === "workout_templates") {
          const rec = await db.templates.get(recordId);
          if (rec && rec.clientMutationId === mutationId) {
            await db.templates.put({ ...rec, syncStatus: "synced" });
          }
        } else if (mutation.entity === "workout_sessions") {
          const rec = await db.sessions.get(recordId);
          if (rec && rec.clientMutationId === mutationId) {
            await db.sessions.put({ ...rec, syncStatus: "synced" });
          }
        } else if (mutation.entity === "workout_sets") {
          const rec = await db.sets.get(recordId);
          if (rec && rec.clientMutationId === mutationId) {
            await db.sets.put({ ...rec, syncStatus: "synced" });
          }
        } else if (mutation.entity === "training_limitations") {
          const rec = await db.limitations.get(recordId);
          if (rec && rec.clientMutationId === mutationId) {
            await db.limitations.put({ ...rec, syncStatus: "synced" });
          }
        } else if (mutation.entity === "body_metrics") {
          const rec = await db.bodyMetrics.get(recordId);
          if (rec && rec.clientMutationId === mutationId) {
            await db.bodyMetrics.put({ ...rec, syncStatus: "synced" });
          }
        } else if (mutation.entity === "coach_clients") {
          const rec = await db.coachClients.get(recordId);
          if (rec && rec.clientMutationId === mutationId) {
            await db.coachClients.put({ ...rec, syncStatus: "synced" });
          }
        }
      }

      for (const [mutationId, errorMsg] of failedMap.entries()) {
        const existing = await db.syncOutbox.get(mutationId);
        if (existing) {
          await db.syncOutbox.put({
            ...existing,
            retryCount: existing.retryCount + 1,
            lastError: errorMsg,
          });
        }
      }
    },
  );

  return {
    ackedCount: ackedSet.size,
    failedCount: failedMap.size,
    remainingCount: await db.syncOutbox.count(),
  };
}
