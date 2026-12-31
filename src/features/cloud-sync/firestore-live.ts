"use client";

import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type DocumentChange,
  type DocumentData,
  type Unsubscribe,
} from "firebase/firestore";
import {
  CLOUD_COLLECTIONS,
  buildCloudDocId,
  createFirestoreOutboxTransport,
  deserializeCloudRecord,
  normalizeRecordId,
  serializeLocalRecord,
  type CloudCollectionName,
  type CloudDocWriter,
} from "@/features/cloud-sync/firestore-sync";
import {
  drainOutboxWithTransport,
  type LocalBodyMetricRecord,
  type LocalCoachClientRecord,
  type LocalExerciseRecord,
  type LocalLimitationRecord,
  type LocalNutritionLogRecord,
  type LocalWorkoutSessionRecord,
  type LocalWorkoutSetRecord,
  type TrainingLocalDB,
} from "@/shared/db/local-db";
import type {
  LocalProgramRecord,
  LocalWorkoutTemplateRecord,
} from "@/entities/program/lib/program-hierarchy";
import { firestoreDb } from "@/shared/firebase/client";
import { handleFirestoreError, OperationType } from "@/shared/firebase/errors";
import { clearNutritionProfile } from "@/shared/lib/nutrition-profile";
import { saveLocalPreferences } from "@/shared/lib/preferences";

const LAST_CLOUD_UID_KEY = "ironledger.last-cloud-uid.v1";

/** Evita re-subir logs de nutrición sin cambios en cada ciclo de sincronización. */
const syncedNutritionRevisionByKey = new Map<string, string>();

export function readLastCloudUid(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(LAST_CLOUD_UID_KEY);
  } catch {
    return null;
  }
}

export function writeLastCloudUid(uid: string | null): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    if (uid) {
      window.localStorage.setItem(LAST_CLOUD_UID_KEY, uid);
    } else {
      window.localStorage.removeItem(LAST_CLOUD_UID_KEY);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

/**
 * Limpia datos privados locales (IndexedDB + perfil de salud/metas nutricionales en localStorage,
 * conservando el catálogo semilla público y preferencias de interfaz como tema/unidades)
 * para evitar que la sesión de una cuenta se mezcle con otra en el mismo navegador.
 */
export async function clearPrivateLocalData(db: TrainingLocalDB): Promise<void> {
  syncedNutritionRevisionByKey.clear();
  clearNutritionProfile();
  saveLocalPreferences({
    targetKcal: null,
    targetProteinG: null,
    targetCarbsG: null,
    targetFatG: null,
  });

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
      const customIds = (await db.exercises.toArray())
        .filter((ex) => Boolean(ex.ownerUserId))
        .map((ex) => ex.id);
      if (customIds.length > 0) {
        await db.exercises.bulkDelete(customIds);
      }
      await Promise.all([
        db.programs.clear(),
        db.templates.clear(),
        db.sessions.clear(),
        db.sets.clear(),
        db.limitations.clear(),
        db.bodyMetrics.clear(),
        db.nutritionLogs.clear(),
        db.coachClients.clear(),
        db.syncOutbox.clear(),
      ]);
    },
  );
}

export const liveCloudWriter: CloudDocWriter = {
  async upsertDoc(collectionName, docId, data) {
    const path = `${collectionName}/${docId}`;
    try {
      await setDoc(doc(firestoreDb, collectionName, docId), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },
  async deleteDoc(collectionName, docId) {
    const path = `${collectionName}/${docId}`;
    try {
      await deleteDoc(doc(firestoreDb, collectionName, docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};

function isIncomingNewerOrEqual(
  localUpdatedAt: string | undefined,
  remoteUpdatedAt: unknown,
): boolean {
  if (typeof remoteUpdatedAt !== "string") {
    return false;
  }
  const remoteMs = Date.parse(remoteUpdatedAt);
  if (Number.isNaN(remoteMs)) {
    return false;
  }
  if (!localUpdatedAt) {
    return true;
  }
  const localMs = Date.parse(localUpdatedAt);
  if (Number.isNaN(localMs)) {
    return true;
  }
  return remoteMs >= localMs;
}

async function hasPendingOutboxForRecord(
  db: TrainingLocalDB,
  recordId: string,
): Promise<boolean> {
  const pending = await db.syncOutbox.toArray();
  return pending.some(
    (m) => m.operation === "upsert" && typeof m.payload.id === "string" && m.payload.id === recordId,
  );
}

async function deleteLocalRecordIfSynced(
  db: TrainingLocalDB,
  collectionName: CloudCollectionName,
  recordId: string,
  ownerId: string,
): Promise<boolean> {
  if (!recordId || (await hasPendingOutboxForRecord(db, recordId))) {
    return false;
  }
  switch (collectionName) {
    case "custom_exercises": {
      const existing = await db.exercises.get(recordId);
      if (existing && existing.ownerUserId) {
        await db.exercises.delete(recordId);
        return true;
      }
      return false;
    }
    case "programs": {
      const existing = await db.programs.get(recordId);
      if (existing && existing.syncStatus === "synced") {
        await db.programs.delete(recordId);
        return true;
      }
      return false;
    }
    case "workout_templates": {
      const existing = await db.templates.get(recordId);
      if (existing && existing.syncStatus === "synced") {
        await db.templates.delete(recordId);
        return true;
      }
      return false;
    }
    case "workout_sessions": {
      const existing = await db.sessions.get(recordId);
      if (existing && existing.syncStatus === "synced") {
        await db.sessions.delete(recordId);
        return true;
      }
      return false;
    }
    case "workout_sets": {
      const existing = await db.sets.get(recordId);
      if (existing && existing.syncStatus === "synced") {
        await db.sets.delete(recordId);
        return true;
      }
      return false;
    }
    case "training_limitations": {
      const existing = await db.limitations.get(recordId);
      if (existing && existing.syncStatus === "synced") {
        await db.limitations.delete(recordId);
        return true;
      }
      return false;
    }
    case "body_metrics": {
      const existing = await db.bodyMetrics.get(recordId);
      if (existing && existing.syncStatus === "synced") {
        await db.bodyMetrics.delete(recordId);
        return true;
      }
      return false;
    }
    case "nutrition_logs": {
      const existing = await db.nutritionLogs.get(recordId);
      if (existing) {
        await db.nutritionLogs.delete(recordId);
        syncedNutritionRevisionByKey.delete(`${ownerId}:${recordId}`);
        return true;
      }
      return false;
    }
    case "coach_clients": {
      const existing = await db.coachClients.get(recordId);
      if (existing && existing.syncStatus === "synced") {
        await db.coachClients.delete(recordId);
        return true;
      }
      return false;
    }
  }
}

async function applyRemoteChangesToDexie(
  db: TrainingLocalDB,
  ownerId: string,
  collectionName: CloudCollectionName,
  changes: DocumentChange<DocumentData>[],
): Promise<boolean> {
  if (changes.length === 0) {
    return false;
  }

  let mutated = false;

  for (const change of changes) {
    const raw = change.doc.data() as Record<string, unknown>;
    if (change.type === "removed") {
      const recordId = normalizeRecordId(raw.recordId);
      if (await deleteLocalRecordIfSynced(db, collectionName, recordId, ownerId)) {
        mutated = true;
      }
      continue;
    }

    const record = deserializeCloudRecord(collectionName, raw);
    if (!record || typeof record.id !== "string") {
      continue;
    }
    const id = record.id;

    switch (collectionName) {
      case "custom_exercises": {
        await db.exercises.put(record as unknown as LocalExerciseRecord);
        mutated = true;
        break;
      }
      case "programs": {
        const existing = await db.programs.get(id);
        if (
          !existing ||
          (existing.syncStatus === "synced" &&
            isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt))
        ) {
          await db.programs.put(record as unknown as LocalProgramRecord);
          mutated = true;
        }
        break;
      }
      case "workout_templates": {
        const existing = await db.templates.get(id);
        if (
          !existing ||
          (existing.syncStatus === "synced" &&
            isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt))
        ) {
          await db.templates.put(record as unknown as LocalWorkoutTemplateRecord);
          mutated = true;
        }
        break;
      }
      case "workout_sessions": {
        const existing = await db.sessions.get(id);
        if (
          !existing ||
          (existing.syncStatus === "synced" &&
            isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt))
        ) {
          await db.sessions.put(record as unknown as LocalWorkoutSessionRecord);
          mutated = true;
        }
        break;
      }
      case "workout_sets": {
        const existing = await db.sets.get(id);
        if (
          !existing ||
          (existing.syncStatus === "synced" &&
            isIncomingNewerOrEqual(existing.performedAt, raw.updatedAt))
        ) {
          await db.sets.put(record as unknown as LocalWorkoutSetRecord);
          mutated = true;
        }
        break;
      }
      case "training_limitations": {
        const existing = await db.limitations.get(id);
        if (
          !existing ||
          (existing.syncStatus === "synced" &&
            isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt))
        ) {
          await db.limitations.put(record as unknown as LocalLimitationRecord);
          mutated = true;
        }
        break;
      }
      case "body_metrics": {
        const existing = await db.bodyMetrics.get(id);
        if (
          !existing ||
          (existing.syncStatus === "synced" &&
            isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt))
        ) {
          await db.bodyMetrics.put(record as unknown as LocalBodyMetricRecord);
          mutated = true;
        }
        break;
      }
      case "nutrition_logs": {
        const existing = await db.nutritionLogs.get(id);
        if (!existing || isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt)) {
          await db.nutritionLogs.put(record as unknown as LocalNutritionLogRecord);
          if (typeof record.updatedAt === "string") {
            syncedNutritionRevisionByKey.set(`${ownerId}:${id}`, record.updatedAt);
          }
          mutated = true;
        }
        break;
      }
      case "coach_clients": {
        const existing = await db.coachClients.get(id);
        if (
          !existing ||
          (existing.syncStatus === "synced" &&
            isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt))
        ) {
          await db.coachClients.put(record as unknown as LocalCoachClientRecord);
          mutated = true;
        }
        break;
      }
    }
  }

  return mutated;
}

/**
 * Suscribe listeners en tiempo real para las 9 colecciones privadas del usuario
 * autenticado (`where("ownerId", "==", uid)`), propagando altas, ediciones y borrados.
 */
export function subscribeUserCloudCollections(
  db: TrainingLocalDB,
  ownerId: string,
  onSynced?: () => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const unsubscribers: Unsubscribe[] = [];

  for (const collectionName of CLOUD_COLLECTIONS) {
    const q = query(
      collection(firestoreDb, collectionName),
      where("ownerId", "==", ownerId),
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const changes = snapshot.docChanges();
        void applyRemoteChangesToDexie(db, ownerId, collectionName, changes)
          .then((mutated) => {
            if (mutated) {
              onSynced?.();
            }
          })
          .catch((err) => onError?.(err));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, collectionName);
        } catch (wrapped) {
          onError?.(wrapped);
        }
      },
    );
    unsubscribers.push(unsub);
  }

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

/**
 * Indica si existen mutaciones o registros locales pendientes de subir a Firestore,
 * evitando ciclos innecesarios de sincronización.
 */
export async function hasPendingLocalSyncWork(
  db: TrainingLocalDB,
  ownerId: string,
): Promise<boolean> {
  if ((await db.syncOutbox.count()) > 0) {
    return true;
  }
  const [exercises, nutritionLogs, coachClients] = await Promise.all([
    db.exercises.toArray(),
    db.nutritionLogs.toArray(),
    db.coachClients.toArray(),
  ]);
  if (exercises.some((ex) => ex.ownerUserId === "local-user")) {
    return true;
  }
  if (coachClients.some((c) => c.syncStatus !== "synced")) {
    return true;
  }
  if (
    nutritionLogs.some(
      (log) => syncedNutritionRevisionByKey.get(`${ownerId}:${log.id}`) !== log.updatedAt,
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Reconcilia por completo la cola syncOutbox (sin tope artificial de 200 mutaciones)
 * y sube registros locales pendientes de las colecciones adicionales sin re-subir
 * documentos ya sincronizados.
 */
export async function syncAllLocalDataToCloud(
  db: TrainingLocalDB,
  ownerId: string,
): Promise<{
  ackedCount: number;
  failedCount: number;
  remainingCount: number;
  uploadedExtras: number;
}> {
  const transport = createFirestoreOutboxTransport(ownerId, liveCloudWriter);

  let totalAcked = 0;
  let totalFailed = 0;
  let remaining = await db.syncOutbox.count();

  for (let pass = 0; pass < 50 && remaining > 0; pass += 1) {
    const res = await drainOutboxWithTransport(db, transport, 50);
    totalAcked += res.ackedCount;
    totalFailed += res.failedCount;
    remaining = res.remainingCount;
    if (res.ackedCount === 0) {
      break;
    }
  }

  let uploadedExtras = 0;
  const [exercises, nutritionLogs, coachClients] = await Promise.all([
    db.exercises.toArray(),
    db.nutritionLogs.toArray(),
    db.coachClients.toArray(),
  ]);

  // Reclama y sube ejercicios personalizados creados offline ("local-user") bajo el usuario activo.
  const unclaimedCustomExercises = exercises.filter(
    (ex) => ex.ownerUserId === "local-user",
  );
  for (const ex of unclaimedCustomExercises) {
    const data = serializeLocalRecord("custom_exercises", ownerId, {
      ...ex,
    } as unknown as Record<string, unknown>);
    if (!data) {
      continue;
    }
    try {
      await liveCloudWriter.upsertDoc(
        "custom_exercises",
        buildCloudDocId(ownerId, ex.id),
        data,
      );
      await db.exercises.put({ ...ex, ownerUserId: ownerId });
      uploadedExtras += 1;
    } catch {
      totalFailed += 1;
    }
  }

  // Solo sube logs de nutrición nuevos o modificados desde la última sincronización.
  for (const log of nutritionLogs) {
    const revKey = `${ownerId}:${log.id}`;
    if (syncedNutritionRevisionByKey.get(revKey) === log.updatedAt) {
      continue;
    }
    const data = serializeLocalRecord(
      "nutrition_logs",
      ownerId,
      log as unknown as Record<string, unknown>,
    );
    if (!data) {
      continue;
    }
    try {
      await liveCloudWriter.upsertDoc(
        "nutrition_logs",
        buildCloudDocId(ownerId, log.id),
        data,
      );
      syncedNutritionRevisionByKey.set(revKey, log.updatedAt);
      uploadedExtras += 1;
    } catch {
      totalFailed += 1;
    }
  }

  // Backfill solo para registros de coaching aún marcados como pending (los nuevos ya usan syncOutbox).
  for (const client of coachClients) {
    if (client.syncStatus === "synced") {
      continue;
    }
    const data = serializeLocalRecord(
      "coach_clients",
      ownerId,
      client as unknown as Record<string, unknown>,
    );
    if (!data) {
      continue;
    }
    try {
      await liveCloudWriter.upsertDoc(
        "coach_clients",
        buildCloudDocId(ownerId, client.id),
        data,
      );
      uploadedExtras += 1;
      await db.coachClients.put({ ...client, syncStatus: "synced" });
    } catch {
      totalFailed += 1;
    }
  }

  return {
    ackedCount: totalAcked,
    failedCount: totalFailed,
    remainingCount: remaining,
    uploadedExtras,
  };
}
