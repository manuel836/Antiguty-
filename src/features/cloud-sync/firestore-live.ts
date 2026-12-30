"use client";

import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import {
  CLOUD_COLLECTIONS,
  buildCloudDocId,
  createFirestoreOutboxTransport,
  deserializeCloudRecord,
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

const LAST_CLOUD_UID_KEY = "ironledger.last-cloud-uid.v1";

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
 * Limpia datos privados locales (conservando el catálogo semilla público)
 * para evitar que la sesión de una cuenta se mezcle con otra en el mismo navegador.
 */
export async function clearPrivateLocalData(db: TrainingLocalDB): Promise<void> {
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

async function applyRemoteCollectionToDexie(
  db: TrainingLocalDB,
  collectionName: CloudCollectionName,
  docs: Array<Record<string, unknown>>,
): Promise<void> {
  if (docs.length === 0) {
    return;
  }
  for (const raw of docs) {
    const record = deserializeCloudRecord(collectionName, raw);
    if (!record || typeof record.id !== "string") {
      continue;
    }
    const id = record.id;
    switch (collectionName) {
      case "custom_exercises": {
        await db.exercises.put(record as unknown as LocalExerciseRecord);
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
        }
        break;
      }
      case "workout_sets": {
        const existing = await db.sets.get(id);
        if (!existing) {
          await db.sets.put(record as unknown as LocalWorkoutSetRecord);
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
        }
        break;
      }
      case "nutrition_logs": {
        const existing = await db.nutritionLogs.get(id);
        if (!existing || isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt)) {
          await db.nutritionLogs.put(record as unknown as LocalNutritionLogRecord);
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
        }
        break;
      }
    }
  }
}

/**
 * Suscribe listeners en tiempo real para las 9 colecciones privadas del usuario
 * autenticado (`where("ownerId", "==", uid)`). Debe invocarse únicamente dentro
 * de `onAuthStateChanged` cuando `user` es no nulo.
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
        const docs = snapshot.docs.map(
          (snap) => snap.data() as Record<string, unknown>,
        );
        void applyRemoteCollectionToDexie(db, collectionName, docs)
          .then(() => {
            onSynced?.();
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
 * Reconcilia la cola syncOutbox y sube registros locales pendientes de las
 * 9 colecciones (aislando errores por documento y filtrando ejercicios por dueño).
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

  for (let pass = 0; pass < 4 && remaining > 0; pass += 1) {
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

  // Solo sube ejercicios personalizados cuyo ownerUserId coincide con el usuario activo.
  const customExercises = exercises.filter(
    (ex) => Boolean(ex.ownerUserId) && ex.ownerUserId === ownerId,
  );
  for (const ex of customExercises) {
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
      uploadedExtras += 1;
    } catch {
      totalFailed += 1;
    }
  }

  for (const log of nutritionLogs) {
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
      uploadedExtras += 1;
    } catch {
      totalFailed += 1;
    }
  }

  for (const client of coachClients) {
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
      if (client.syncStatus !== "synced") {
        await db.coachClients.put({ ...client, syncStatus: "synced" });
      }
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
