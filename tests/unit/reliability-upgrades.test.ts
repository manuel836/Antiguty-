import "fake-indexeddb/auto";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createCustomExerciseOffline } from "@/entities/exercise/lib/catalog-seed";
import { parseFullBackupJson } from "@/entities/session/lib/data-portability";
import { prepareOutboxBatchWithSuperseded } from "@/entities/session/lib/outbox-sync";
import {
  deserializeRestTimerSnapshot,
  serializeRestTimerSnapshot,
  startWallClockTimer,
} from "@/entities/session/lib/rest-timer";
import { serializeLocalRecord } from "@/features/cloud-sync/firestore-sync";
import {
  deleteCoachClientOffline,
  drainOutboxWithTransport,
  exportAllUserDataOffline,
  recordSetOfflineFirst,
  restoreFullBackupOffline,
  startWorkoutSessionOffline,
  TrainingLocalDB,
  updateWorkoutSetOffline,
  upsertCoachClientOffline,
  upsertLimitationOffline,
  upsertProgramOffline,
  type OutboxMutation,
} from "@/shared/db/local-db";

describe("P0 & P1 reliability upgrades", () => {
  const openDbs: TrainingLocalDB[] = [];

  afterEach(async () => {
    while (openDbs.length > 0) {
      const db = openDbs.pop();
      if (db) {
        await db.delete();
      }
    }
  });

  function makeDb(): TrainingLocalDB {
    const db = new TrainingLocalDB(`TestReliabilityDB_${crypto.randomUUID()}`);
    openDbs.push(db);
    return db;
  }

  it("aligns training_limitations 'recovering' status between serializer and firestore.rules", () => {
    const serialized = serializeLocalRecord("training_limitations", "uid-1", {
      id: "lim-rec-1",
      title: "Hombro izquierdo",
      notes: null,
      severity: "caution",
      status: "recovering",
      targetType: "joint",
      targetValue: "shoulder",
      resolvedAt: null,
      createdAt: "2026-12-30T10:00:00.000Z",
      updatedAt: "2026-12-31T10:00:00.000Z",
      clientMutationId: "mut-1",
    });
    expect(serialized?.status).toBe("recovering");
    expect(serialized?.resolvedAt).toBeNull();

    const rulesPath = path.resolve(process.cwd(), "firestore.rules");
    const rulesContent = fs.readFileSync(rulesPath, "utf8");
    expect(rulesContent).toContain("'recovering'");
  });

  it("removes superseded outbox mutations atomically when coalesced winner is acked", async () => {
    const db = makeDb();
    const m1: OutboxMutation = {
      id: "mut-old-1",
      entity: "programs",
      operation: "upsert",
      payload: { id: "prog-1", name: "v1" },
      createdAt: 100,
      retryCount: 0,
    };
    const m2: OutboxMutation = {
      id: "mut-old-2",
      entity: "programs",
      operation: "upsert",
      payload: { id: "prog-1", name: "v2" },
      createdAt: 200,
      retryCount: 0,
    };
    const m3: OutboxMutation = {
      id: "mut-latest-3",
      entity: "programs",
      operation: "upsert",
      payload: { id: "prog-1", name: "v3" },
      createdAt: 300,
      retryCount: 0,
    };
    await db.syncOutbox.bulkPut([m1, m2, m3]);

    const prepared = prepareOutboxBatchWithSuperseded([m1, m2, m3], 50);
    expect(prepared.batch).toHaveLength(1);
    expect(prepared.batch[0]?.id).toBe("mut-latest-3");
    expect(prepared.supersededByWinnerId["mut-latest-3"]).toEqual([
      "mut-old-1",
      "mut-old-2",
    ]);

    const pushedIds: string[] = [];
    const res = await drainOutboxWithTransport(db, {
      async pushBatch(batch) {
        pushedIds.push(...batch.map((m) => m.id));
        return { ackedMutationIds: batch.map((m) => m.id), failed: [] };
      },
    });
    expect(pushedIds).toEqual(["mut-latest-3"]);
    expect(res.remainingCount).toBe(0);
    expect(await db.syncOutbox.count()).toBe(0);
  });

  it("enqueues custom exercises and coach client upserts/deletes in syncOutbox", async () => {
    const db = makeDb();
    await createCustomExerciseOffline(db, {
      name: "Prensa Unilateral",
      category: "strength",
      equipment: "machine",
      primaryMuscles: ["quadriceps"],
      jointsInvolved: ["knee"],
      isUnilateral: true,
    });
    const client = await upsertCoachClientOffline(db, {
      name: "Ana Ruiz",
      goal: "Hipertrofia",
      notes: null,
    });
    expect(await db.syncOutbox.where("entity").equals("exercises").count()).toBe(1);
    expect(await db.syncOutbox.where("entity").equals("coach_clients").count()).toBe(1);

    await deleteCoachClientOffline(db, client.id);
    const coachMuts = await db.syncOutbox.where("entity").equals("coach_clients").toArray();
    expect(coachMuts.some((m) => m.operation === "delete" && m.payload.id === client.id)).toBe(true);

    // Coalescing delete after upsert should leave only the delete and supersede the upsert
    const prepared = prepareOutboxBatchWithSuperseded(coachMuts, 50);
    expect(prepared.batch).toHaveLength(1);
    expect(prepared.batch[0]?.operation).toBe("delete");
    expect(prepared.supersededByWinnerId[prepared.batch[0]!.id]).toHaveLength(1);
  });

  it("edits a logged workout set in-place preserving immutable fields and enqueueing upsert", async () => {
    const db = makeDb();
    const { session } = await startWorkoutSessionOffline(db, { name: "Fuerza" });
    const { set } = await recordSetOfflineFirst(db, {
      sessionId: session.id,
      exerciseId: "seed-barbell-squat",
      exerciseOrder: 1,
      setNumber: 1,
      isWarmup: false,
      weightKg: 100,
      reps: 5,
      effortScale: "rir",
      effortValue: 2,
    });

    const updated = await updateWorkoutSetOffline(db, set.id, {
      weightKg: 105,
      reps: 6,
      effortValue: 1,
      isWarmup: true,
    });

    expect(updated).not.toBeNull();
    expect(updated?.id).toBe(set.id);
    expect(updated?.sessionId).toBe(set.sessionId);
    expect(updated?.exerciseId).toBe(set.exerciseId);
    expect(updated?.setNumber).toBe(set.setNumber);
    expect(updated?.performedAt).toBe(set.performedAt);
    expect(updated?.weightKg).toBe(105);
    expect(updated?.reps).toBe(6);
    expect(updated?.effortValue).toBe(1);
    expect(updated?.isWarmup).toBe(true);
    expect(updated?.clientMutationId).not.toBe(set.clientMutationId);

    const setMutations = await db.syncOutbox
      .where("entity")
      .equals("workout_sets")
      .toArray();
    expect(setMutations).toHaveLength(2);
  });

  it("round-trips a full IronLedger JSON backup into a fresh IndexedDB database", async () => {
    const sourceDb = makeDb();
    await upsertProgramOffline(sourceDb, { name: "Bloque Invierno" });
    await upsertLimitationOffline(sourceDb, {
      title: "Rodilla",
      severity: "caution",
      status: "recovering",
      targetType: "joint",
      targetValue: "knee",
    });
    const { session } = await startWorkoutSessionOffline(sourceDb, { name: "Pierna A" });
    await recordSetOfflineFirst(sourceDb, {
      sessionId: session.id,
      exerciseId: "seed-barbell-squat",
      exerciseOrder: 1,
      setNumber: 1,
      isWarmup: false,
      weightKg: 120,
      reps: 5,
    });

    const exported = await exportAllUserDataOffline(sourceDb, { weightUnit: "kg" });
    const plan = parseFullBackupJson(exported.json);
    expect(plan.valid).toBe(true);
    expect(plan.programs).toHaveLength(1);
    expect(plan.limitations).toHaveLength(1);
    expect(plan.sessions).toHaveLength(1);
    expect(plan.sets).toHaveLength(1);

    const invalidPlan = parseFullBackupJson("{bad json");
    expect(invalidPlan.valid).toBe(false);
    expect(invalidPlan.error).toBeTruthy();

    const targetDb = makeDb();
    const restored = await restoreFullBackupOffline(targetDb, plan);
    expect(restored.programs).toBe(1);
    expect(restored.sessions).toBe(1);
    expect(restored.sets).toBe(1);
    expect(await targetDb.limitations.count()).toBe(1);
    expect(await targetDb.syncOutbox.count()).toBeGreaterThanOrEqual(4);
  });

  it("persists and rehydrates active wall-clock rest timers while discarding expired or foreign ones", () => {
    const now = 1_700_000_000_000;
    const timer = startWallClockTimer({
      durationSeconds: 180,
      reason: "exercise_target",
      exerciseName: "Barbell Squat",
      nowMs: now,
    });
    const raw = serializeRestTimerSnapshot("sess-1", timer);

    const active = deserializeRestTimerSnapshot(raw, "sess-1", now + 60_000);
    expect(active).not.toBeNull();
    expect(active?.exerciseName).toBe("Barbell Squat");
    expect(active?.targetEndTimestamp).toBe(now + 180_000);

    // Wrong session
    expect(deserializeRestTimerSnapshot(raw, "sess-2", now + 60_000)).toBeNull();
    // Already expired
    expect(deserializeRestTimerSnapshot(raw, "sess-1", now + 181_000)).toBeNull();
    // Corrupt JSON
    expect(deserializeRestTimerSnapshot("{broken", "sess-1", now)).toBeNull();
  });
});
