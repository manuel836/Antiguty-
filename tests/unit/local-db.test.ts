import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import {
  addExerciseToActiveSessionOffline,
  completeWorkoutSessionOffline,
  getActiveWorkoutSession,
  getOutboxPendingCount,
  getPreviousExerciseWorkingSets,
  listCompletedSessionsOffline,
  recordSetOfflineFirst,
  startWorkoutSessionOffline,
  TrainingLocalDB,
} from "@/shared/db/local-db";

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("TrainingLocalDB offline-first outbox (INV-01, INV-04)", () => {
  const openDbs: TrainingLocalDB[] = [];

  afterEach(async () => {
    while (openDbs.length > 0) {
      const db = openDbs.pop();
      if (db) {
        await db.delete();
      }
    }
  });

  it("persists a workout set with pending status and atomically enqueues an idempotent OutboxMutation", async () => {
    const db = new TrainingLocalDB(`TestOfflineDB_${crypto.randomUUID()}`);
    openDbs.push(db);

    const { set, mutation } = await recordSetOfflineFirst(db, {
      sessionId: "session-1",
      exerciseId: "barbell-squat",
      exerciseOrder: 1,
      setNumber: 1,
      isWarmup: false,
      weightKg: 100,
      reps: 8,
    });

    expect(set.syncStatus).toBe("pending");
    expect(set.effortValue).toBeNull();
    expect(set.effortScale).toBeNull();
    expect(set.clientMutationId).toMatch(UUID_V4_PATTERN);
    expect(mutation.id).toBe(set.clientMutationId);
    expect(mutation.entity).toBe("workout_sets");
    expect(mutation.operation).toBe("upsert");

    const storedSet = await db.sets.get(set.id);
    const storedMutation = await db.syncOutbox.get(mutation.id);

    expect(storedSet).toEqual(set);
    expect(storedMutation?.id).toBe(set.clientMutationId);
    expect(storedMutation?.retryCount).toBe(0);
  });

  it("preserves explicit null weight and warmup flag without converting to 0", async () => {
    const db = new TrainingLocalDB(`TestOfflineDB_${crypto.randomUUID()}`);
    openDbs.push(db);

    const { set } = await recordSetOfflineFirst(db, {
      sessionId: "session-2",
      exerciseId: "pull-up",
      exerciseOrder: 1,
      setNumber: 1,
      isWarmup: true,
      weightKg: null,
      reps: 10,
      limbSide: "left",
    });

    expect(set.weightKg).toBeNull();
    expect(set.isWarmup).toBe(true);
    expect(set.limbSide).toBe("left");
  });

  it("runs complete offline session lifecycle and returns only prior working sets", async () => {
    const db = new TrainingLocalDB(`TestLifecycleDB_${crypto.randomUUID()}`);
    openDbs.push(db);

    const { session: s1 } = await startWorkoutSessionOffline(db, {
      name: "Sesión previa",
      startedAt: "2026-12-20T10:00:00.000Z",
    });
    await addExerciseToActiveSessionOffline(db, s1.id, {
      exerciseId: "seed-barbell-squat",
      slug: "barbell-squat",
      exerciseName: "Barbell Squat",
      equipment: "barbell",
      isUnilateral: false,
      isBodyweight: false,
      weightIncrementKg: 2.5,
      primaryMuscles: ["quadriceps"],
      targetSets: 3,
      repMin: 6,
      repMax: 10,
      targetRir: 2,
      restSeconds: 180,
      firstLimbRestSeconds: null,
    });
    await recordSetOfflineFirst(db, {
      sessionId: s1.id,
      exerciseId: "seed-barbell-squat",
      exerciseOrder: 1,
      setNumber: 1,
      isWarmup: true,
      weightKg: 60,
      reps: 5,
      performedAt: "2026-12-20T10:05:00.000Z",
    });
    await recordSetOfflineFirst(db, {
      sessionId: s1.id,
      exerciseId: "seed-barbell-squat",
      exerciseOrder: 1,
      setNumber: 1,
      isWarmup: false,
      weightKg: 100,
      reps: 8,
      effortScale: "rir",
      effortValue: 2,
      performedAt: "2026-12-20T10:10:00.000Z",
    });

    const active = await getActiveWorkoutSession(db);
    expect(active?.session.id).toBe(s1.id);
    expect(active?.sets).toHaveLength(2);

    await completeWorkoutSessionOffline(db, s1.id, "2026-12-20T10:45:00.000Z");
    const completed = await listCompletedSessionsOffline(db);
    expect(completed).toHaveLength(1);
    expect(completed[0]?.session.durationSeconds).toBe(2700);

    const prevWorking = await getPreviousExerciseWorkingSets(
      db,
      "seed-barbell-squat",
    );
    expect(prevWorking).toHaveLength(1);
    expect(prevWorking[0]?.weightKg).toBe(100);
    expect(prevWorking[0]?.isWarmup).toBe(false);
    expect(await getOutboxPendingCount(db)).toBe(5);
  });
});
