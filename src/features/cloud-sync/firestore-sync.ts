import type { OutboxSyncTransport } from "@/entities/session/lib/outbox-sync";
import type { OutboxEntity, OutboxMutation } from "@/shared/db/local-db";

export const CLOUD_COLLECTIONS = [
  "custom_exercises",
  "programs",
  "workout_templates",
  "workout_sessions",
  "workout_sets",
  "training_limitations",
  "body_metrics",
  "nutrition_logs",
  "coach_clients",
] as const;

export type CloudCollectionName = (typeof CLOUD_COLLECTIONS)[number];

export interface CloudDocWriter {
  upsertDoc(
    collectionName: CloudCollectionName,
    docId: string,
    data: Record<string, unknown>,
  ): Promise<void>;
  deleteDoc(collectionName: CloudCollectionName, docId: string): Promise<void>;
}

const OUTBOX_TO_COLLECTION: Record<OutboxEntity, CloudCollectionName> = {
  exercises: "custom_exercises",
  programs: "programs",
  workout_templates: "workout_templates",
  workout_sessions: "workout_sessions",
  workout_sets: "workout_sets",
  training_limitations: "training_limitations",
  body_metrics: "body_metrics",
  coach_clients: "coach_clients",
};

const COACH_JSON_MAX_LEN = 30000;

export function mapOutboxEntityToCollection(
  entity: OutboxEntity,
): CloudCollectionName {
  return OUTBOX_TO_COLLECTION[entity];
}

export function normalizeRecordId(rawId: unknown): string {
  if (rawId === null || rawId === undefined) {
    return "";
  }
  return String(rawId).trim().slice(0, 128);
}

export function buildCloudDocId(ownerId: string, recordId: string): string {
  return `${ownerId.trim()}_${normalizeRecordId(recordId)}`;
}

function asNullableString(value: unknown, maxLen: number): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = String(value).trim();
  if (trimmed === "") {
    return null;
  }
  return trimmed.slice(0, maxLen);
}

function asString(value: unknown, fallback: string, maxLen: number): string {
  if (value === null || value === undefined) {
    return fallback.slice(0, maxLen);
  }
  const trimmed = String(value).trim();
  if (trimmed === "") {
    return fallback.slice(0, maxLen);
  }
  return trimmed.slice(0, maxLen);
}

function asIsoTimestamp(value: unknown, fallback: string): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    const ms = Date.parse(trimmed);
    if (trimmed.length >= 10 && trimmed.length <= 40 && !Number.isNaN(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return fallback;
}

function asNullableIsoTimestamp(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    const ms = Date.parse(trimmed);
    if (trimmed.length >= 10 && trimmed.length <= 40 && !Number.isNaN(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return null;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function asNullableInt(value: unknown): number | null {
  const num = asNullableNumber(value);
  return num === null ? null : Math.round(num);
}

function asNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function asInt(value: unknown, fallback: number): number {
  return Math.round(asNumber(value, fallback));
}

function asStringArray(value: unknown, maxItems = 20): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.slice(0, maxItems).map((item) => String(item).trim().slice(0, 80)).filter(Boolean);
}

function asJsonString(value: unknown, fallback: string, maxLen: number): string {
  try {
    const encoded = JSON.stringify(value ?? JSON.parse(fallback));
    return encoded.length <= maxLen ? encoded : fallback;
  } catch {
    return fallback;
  }
}

function parseJsonArray<T = unknown>(value: unknown): T[] {
  if (typeof value !== "string") {
    return [];
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Serializa un registro local Dexie a un documento plano con exactamente las
 * claves permitidas en firebase-blueprint.json y firestore.rules, preservando
 * estrictamente nulos semánticos (INV-04).
 */
export function serializeLocalRecord(
  collectionName: CloudCollectionName,
  ownerId: string,
  record: Record<string, unknown>,
): Record<string, unknown> | null {
  const cleanOwnerId = ownerId.trim();
  const recordId = normalizeRecordId(record.id);
  if (!recordId || !cleanOwnerId) {
    return null;
  }

  const nowIso = new Date().toISOString();
  const mutationId = asString(record.clientMutationId, recordId, 128);
  const updatedAt = asIsoTimestamp(record.updatedAt, nowIso);
  const createdAt = asIsoTimestamp(record.createdAt, updatedAt);
  const safeUpdatedAt = updatedAt >= createdAt ? updatedAt : createdAt;

  switch (collectionName) {
    case "custom_exercises":
      return {
        ownerId: cleanOwnerId,
        recordId,
        slug: asString(record.slug, recordId, 160),
        name: asString(record.name, "Ejercicio", 160),
        category: asString(record.category, "strength", 64),
        equipment: asString(record.equipment, "other", 80),
        mechanic: asNullableString(record.mechanic, 64),
        forceType: asNullableString(record.forceType, 64),
        isUnilateral: Boolean(record.isUnilateral),
        isBodyweight: Boolean(record.isBodyweight),
        weightIncrementKg: asNumber(record.weightIncrementKg, 2.5),
        primaryMuscles: asStringArray(record.primaryMuscles),
        secondaryMuscles: asStringArray(record.secondaryMuscles),
        jointsInvolved: asStringArray(record.jointsInvolved),
        movementPattern: asNullableString(record.movementPattern, 80),
        anatomicalCoverageComplete: Boolean(record.anatomicalCoverageComplete),
        instructionsJson: asJsonString(record.instructions ?? [], "[]", 20000),
        clientMutationId: mutationId,
        updatedAt,
      };
    case "programs":
      return {
        ownerId: cleanOwnerId,
        recordId,
        name: asString(record.name, "Programa", 160),
        description: asNullableString(record.description, 1200),
        category: asString(record.category, "general", 40),
        durationWeeks: Math.max(1, asInt(record.durationWeeks, 4)),
        mesocycleCount: Math.max(1, asInt(record.mesocycleCount, 1)),
        isArchived: Boolean(record.isArchived),
        clientMutationId: mutationId,
        createdAt,
        updatedAt: safeUpdatedAt,
      };
    case "workout_templates":
      return {
        ownerId: cleanOwnerId,
        recordId,
        programId: asNullableString(record.programId, 128),
        mesocycleIndex: Math.max(0, asInt(record.mesocycleIndex, 1)),
        microcycleWeek: Math.max(0, asInt(record.microcycleWeek, 1)),
        dayIndex: Math.max(0, asInt(record.dayIndex, 1)),
        folderName: asNullableString(record.folderName, 120),
        name: asString(record.name, "Plantilla", 160),
        notes: asNullableString(record.notes, 1200),
        exercisesJson: asJsonString(record.exercises ?? [], "[]", 60000),
        clientMutationId: mutationId,
        createdAt,
        updatedAt: safeUpdatedAt,
      };
    case "workout_sessions": {
      const startedAt = asIsoTimestamp(record.startedAt, updatedAt);
      const rawCompletedAt = asNullableIsoTimestamp(record.completedAt);
      const status = asString(record.status, "completed", 32);
      const completedAt =
        status === "completed"
          ? rawCompletedAt && rawCompletedAt >= startedAt
            ? rawCompletedAt
            : updatedAt >= startedAt
              ? updatedAt
              : startedAt
          : null;
      return {
        ownerId: cleanOwnerId,
        recordId,
        templateId: asNullableString(record.templateId, 128),
        templateSnapshotName: asString(record.templateSnapshotName, "Sesión", 200),
        status,
        exercisesJson: asJsonString(record.exercises ?? [], "[]", 60000),
        startedAt,
        completedAt,
        durationSeconds: asNullableInt(record.durationSeconds),
        readinessSleep: asNullableInt(record.readinessSleep),
        readinessEnergy: asNullableInt(record.readinessEnergy),
        readinessSoreness: asNullableInt(record.readinessSoreness),
        reflectionNotes: asNullableString(record.reflectionNotes, 600),
        bodyweightSnapshotKg: asNullableNumber(record.bodyweightSnapshotKg),
        clientMutationId: mutationId,
        updatedAt: updatedAt >= startedAt ? updatedAt : startedAt,
      };
    }
    case "workout_sets": {
      const effortValue = asNullableNumber(record.effortValue);
      const effortScale =
        effortValue !== null
          ? asString(record.effortScale, "rir", 16)
          : asNullableString(record.effortScale, 16);
      return {
        ownerId: cleanOwnerId,
        recordId,
        sessionId: asString(record.sessionId, recordId, 128),
        exerciseId: asString(record.exerciseId, recordId, 128),
        exerciseOrder: Math.max(0, asInt(record.exerciseOrder, 1)),
        setNumber: Math.max(0, asInt(record.setNumber, 1)),
        isWarmup: Boolean(record.isWarmup),
        limbSide: asString(record.limbSide, "both", 16),
        weightKg: asNullableNumber(record.weightKg),
        addedBodyweightKg: asNullableNumber(record.addedBodyweightKg),
        reps: asNullableInt(record.reps),
        effortScale,
        effortValue,
        reachedFailure: Boolean(record.reachedFailure),
        performedAt: asIsoTimestamp(record.performedAt, updatedAt),
        clientMutationId: mutationId,
        updatedAt,
      };
    }
    case "training_limitations": {
      const rawStatus = asString(record.status, "active", 24);
      const status =
        rawStatus === "active" ||
        rawStatus === "recovering" ||
        rawStatus === "monitoring" ||
        rawStatus === "resolved"
          ? rawStatus
          : "active";
      const rawResolvedAt = asNullableIsoTimestamp(record.resolvedAt);
      const resolvedAt =
        status === "resolved"
          ? rawResolvedAt && rawResolvedAt >= createdAt
            ? rawResolvedAt
            : safeUpdatedAt
          : null;
      return {
        ownerId: cleanOwnerId,
        recordId,
        title: asString(record.title, "Limitación", 200),
        notes: asNullableString(record.notes, 1200),
        severity: asString(record.severity, "caution", 24),
        status,
        targetType: asString(record.targetType, "joint", 32),
        targetValue: asString(record.targetValue, "", 160),
        resolvedAt,
        clientMutationId: mutationId,
        createdAt,
        updatedAt: safeUpdatedAt,
      };
    }
    case "body_metrics":
      return {
        ownerId: cleanOwnerId,
        recordId,
        recordedDate: asString(record.recordedDate, updatedAt.slice(0, 10), 10),
        weightKg: asNullableNumber(record.weightKg),
        bodyFatPct: asNullableNumber(record.bodyFatPct),
        notes: asNullableString(record.notes, 600),
        clientMutationId: mutationId,
        createdAt,
        updatedAt: safeUpdatedAt,
      };
    case "nutrition_logs":
      return {
        ownerId: cleanOwnerId,
        recordId,
        recordedDate: asString(record.recordedDate, updatedAt.slice(0, 10), 10),
        kcal: asNullableNumber(record.kcal),
        proteinG: asNullableNumber(record.proteinG),
        carbsG: asNullableNumber(record.carbsG),
        fatG: asNullableNumber(record.fatG),
        clientMutationId: mutationId,
        createdAt,
        updatedAt: safeUpdatedAt,
      };
    case "coach_clients":
      return {
        ownerId: cleanOwnerId,
        recordId,
        name: asString(record.name, "Atleta", 80),
        goal: asNullableString(record.goal, 600),
        notes: asNullableString(record.notes, 600),
        status: asString(record.status, "active", 24),
        assignmentsJson: asJsonString(record.assignments ?? [], "[]", COACH_JSON_MAX_LEN),
        checkInsJson: asJsonString(record.checkIns ?? [], "[]", COACH_JSON_MAX_LEN),
        feedbackNotesJson: asJsonString(
          record.feedbackNotes ?? [],
          "[]",
          COACH_JSON_MAX_LEN,
        ),
        clientMutationId: mutationId,
        createdAt,
        updatedAt: safeUpdatedAt,
      };
  }
}

/**
 * Reconstruye un registro local Dexie desde un documento en la nube sin perder
 * valores null semánticos (INV-04).
 */
export function deserializeCloudRecord(
  collectionName: CloudCollectionName,
  data: Record<string, unknown>,
): Record<string, unknown> | null {
  const id = normalizeRecordId(data.recordId);
  if (!id) {
    return null;
  }

  switch (collectionName) {
    case "custom_exercises":
      return {
        id,
        ownerUserId: asString(data.ownerId, "", 128) || null,
        slug: data.slug,
        name: data.name,
        category: data.category,
        equipment: data.equipment,
        mechanic: data.mechanic ?? null,
        forceType: data.forceType ?? null,
        isUnilateral: Boolean(data.isUnilateral),
        isBodyweight: Boolean(data.isBodyweight),
        weightIncrementKg: asNumber(data.weightIncrementKg, 2.5),
        primaryMuscles: asStringArray(data.primaryMuscles),
        secondaryMuscles: asStringArray(data.secondaryMuscles),
        jointsInvolved: asStringArray(data.jointsInvolved),
        movementPattern: data.movementPattern ?? null,
        anatomicalCoverageComplete: Boolean(data.anatomicalCoverageComplete),
        instructions: parseJsonArray<string>(data.instructionsJson),
      };
    case "programs":
      return {
        id,
        name: data.name,
        description: data.description ?? null,
        category: data.category,
        durationWeeks: asInt(data.durationWeeks, 4),
        mesocycleCount: asInt(data.mesocycleCount, 1),
        isArchived: Boolean(data.isArchived),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        clientMutationId: data.clientMutationId,
        syncStatus: "synced",
      };
    case "workout_templates":
      return {
        id,
        programId: data.programId ?? null,
        mesocycleIndex: asInt(data.mesocycleIndex, 1),
        microcycleWeek: asInt(data.microcycleWeek, 1),
        dayIndex: asInt(data.dayIndex, 1),
        folderName: data.folderName ?? null,
        name: data.name,
        notes: data.notes ?? null,
        exercises: parseJsonArray(data.exercisesJson),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        clientMutationId: data.clientMutationId,
        syncStatus: "synced",
      };
    case "workout_sessions":
      return {
        id,
        templateId: data.templateId ?? null,
        templateSnapshotName: data.templateSnapshotName,
        status: data.status,
        exercises: parseJsonArray(data.exercisesJson),
        startedAt: data.startedAt,
        completedAt: data.completedAt ?? null,
        durationSeconds: data.durationSeconds ?? null,
        readinessSleep: data.readinessSleep ?? null,
        readinessEnergy: data.readinessEnergy ?? null,
        readinessSoreness: data.readinessSoreness ?? null,
        reflectionNotes: data.reflectionNotes ?? null,
        bodyweightSnapshotKg: data.bodyweightSnapshotKg ?? null,
        clientMutationId: data.clientMutationId,
        updatedAt: data.updatedAt,
        syncStatus: "synced",
      };
    case "workout_sets":
      return {
        id,
        sessionId: data.sessionId,
        exerciseId: data.exerciseId,
        exerciseOrder: asInt(data.exerciseOrder, 1),
        setNumber: asInt(data.setNumber, 1),
        isWarmup: Boolean(data.isWarmup),
        limbSide: data.limbSide,
        weightKg: data.weightKg ?? null,
        addedBodyweightKg: data.addedBodyweightKg ?? null,
        reps: data.reps ?? null,
        effortScale: data.effortScale ?? null,
        effortValue: data.effortValue ?? null,
        reachedFailure: Boolean(data.reachedFailure),
        performedAt: data.performedAt,
        clientMutationId: data.clientMutationId,
        syncStatus: "synced",
      };
    case "training_limitations":
      return {
        id,
        title: data.title,
        notes: data.notes ?? null,
        severity: data.severity,
        status: data.status,
        targetType: data.targetType,
        targetValue: data.targetValue,
        resolvedAt: data.resolvedAt ?? null,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        clientMutationId: data.clientMutationId,
        syncStatus: "synced",
      };
    case "body_metrics":
      return {
        id,
        recordedDate: data.recordedDate,
        weightKg: data.weightKg ?? null,
        bodyFatPct: data.bodyFatPct ?? null,
        notes: data.notes ?? null,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        clientMutationId: data.clientMutationId,
        syncStatus: "synced",
      };
    case "nutrition_logs":
      return {
        id,
        recordedDate: data.recordedDate,
        kcal: data.kcal ?? null,
        proteinG: data.proteinG ?? null,
        carbsG: data.carbsG ?? null,
        fatG: data.fatG ?? null,
        clientMutationId: data.clientMutationId,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    case "coach_clients":
      return {
        id,
        name: data.name,
        goal: data.goal ?? null,
        notes: data.notes ?? null,
        status: data.status,
        assignments: parseJsonArray(data.assignmentsJson),
        checkIns: parseJsonArray(data.checkInsJson),
        feedbackNotes: parseJsonArray(data.feedbackNotesJson),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        clientMutationId: data.clientMutationId,
        syncStatus: "synced",
      };
  }
}

/**
 * Construye un transporte OutboxSyncTransport idempotente para drenar
 * syncOutbox usando clientMutationId y IDs deterministas `${ownerId}_${recordId}`.
 */
export function createFirestoreOutboxTransport(
  ownerId: string,
  writer: CloudDocWriter,
): OutboxSyncTransport {
  return {
    async pushBatch(batch: OutboxMutation[]) {
      const ackedMutationIds: string[] = [];
      const failed: Array<{ mutationId: string; error: string }> = [];

      for (const mutation of batch) {
        const collectionName = mapOutboxEntityToCollection(mutation.entity);
        const recordId = normalizeRecordId(mutation.payload.id);
        if (!recordId) {
          ackedMutationIds.push(mutation.id);
          continue;
        }
        const docId = buildCloudDocId(ownerId, recordId);

        try {
          if (mutation.operation === "delete") {
            await writer.deleteDoc(collectionName, docId);
          } else {
            const serialized = serializeLocalRecord(collectionName, ownerId, {
              ...mutation.payload,
              clientMutationId: mutation.id,
            });
            if (!serialized) {
              ackedMutationIds.push(mutation.id);
              continue;
            }
            await writer.upsertDoc(collectionName, docId, serialized);
          }
          ackedMutationIds.push(mutation.id);
        } catch (err) {
          failed.push({
            mutationId: mutation.id,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }

      return { ackedMutationIds, failed };
    },
  };
}
