import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import {
  addExerciseToActiveSessionOffline,
  cloneProgramOffline,
  commitCsvImportOffline,
  completeWorkoutSessionOffline,
  deleteWorkoutTemplateOffline,
  drainOutboxWithTransport,
  exportAllUserDataOffline,
  getActiveWorkoutSession,
  getOutboxPendingCount,
  getPreviousExerciseWorkingSets,
  listCompletedSessionsOffline,
  recordSetOfflineFirst,
  startSessionFromTemplateOffline,
  startWorkoutSessionOffline,
  TrainingLocalDB,
  upsertProgramOffline,
  upsertWorkoutTemplateOffline,
} from "@/shared/db/local-db";
import { buildCsvImportPlan } from "@/entities/session/lib/data-portability";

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

  it("enforces INV-02: mutating or deleting a cloned program/template never alters historical sessions or sets", async () => {
    const db = new TrainingLocalDB(`TestProgramDB_${crypto.randomUUID()}`);
    openDbs.push(db);

    const { program } = await upsertProgramOffline(db, {
      name: "Bloque Base",
      durationWeeks: 4,
    });
    const { template } = await upsertWorkoutTemplateOffline(db, {
      programId: program.id,
      mesocycleIndex: 1,
      microcycleWeek: 1,
      dayIndex: 1,
      name: "Día 1 Original",
      exercises: [
        {
          id: crypto.randomUUID(),
          exerciseId: "seed-barbell-squat",
          slug: "barbell-squat",
          exerciseName: "Barbell Squat",
          equipment: "barbell",
          isUnilateral: false,
          isBodyweight: false,
          weightIncrementKg: 2.5,
          primaryMuscles: ["quadriceps"],
          orderIndex: 1,
          supersetGroup: null,
          targetSets: 3,
          repMin: 6,
          repMax: 10,
          targetRir: 2,
          restSeconds: 180,
          firstLimbRestSeconds: null,
          tempo: null,
          progressionMode: "double",
          notes: null,
        },
      ],
    });

    const cloned = await cloneProgramOffline(db, program.id, "Bloque Clonado");
    expect(cloned?.templates).toHaveLength(1);

    const started = await startSessionFromTemplateOffline(db, template.id);
    expect(started).not.toBeNull();
    await recordSetOfflineFirst(db, {
      sessionId: started!.session.id,
      exerciseId: "seed-barbell-squat",
      exerciseOrder: 1,
      setNumber: 1,
      isWarmup: false,
      weightKg: 100,
      reps: 6,
    });
    await completeWorkoutSessionOffline(db, started!.session.id);

    // Mutate and then delete template
    await upsertWorkoutTemplateOffline(db, {
      id: template.id,
      name: "Día 1 Renombrado",
      exercises: [],
    });
    await deleteWorkoutTemplateOffline(db, template.id);

    const history = await listCompletedSessionsOffline(db);
    expect(history).toHaveLength(1);
    expect(history[0]?.session.templateSnapshotName).toBe("Día 1 Original");
    expect(history[0]?.session.exercises).toHaveLength(1);
    expect(history[0]?.sets[0]?.weightKg).toBe(100);
    expect(history[0]?.sets[0]?.reps).toBe(6);
  });

  it("commits CSV imports atomically, exports JSON/CSV backups, and reconciles syncOutbox via transport", async () => {
    const db = new TrainingLocalDB(`TestPortabilityDB_${crypto.randomUUID()}`);
    openDbs.push(db);

    const csv = [
      "Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE",
      "2026-12-01 10:00:00,Lower A,45m,Custom Zercher Lift,1,225,5,0,0,,,8",
    ].join("\n");
    const plan = buildCsvImportPlan(csv, {
      sourceUnit: "lb",
      catalog: [],
      nowIso: "2026-12-22T00:00:00.000Z",
    });

    const summary = await commitCsvImportOffline(db, plan);
    expect(summary).toEqual({
      customExercisesAdded: 1,
      sessionsAdded: 1,
      setsAdded: 1,
    });

    const exported = await exportAllUserDataOffline(db, { weightUnit: "lb" });
    expect(exported.counts.sessions).toBe(1);
    expect(exported.counts.sets).toBe(1);
    expect(exported.csv).toContain("Custom Zercher Lift");
    expect(exported.json).toContain("IronLedger");

    // Reconcile outbox: ack exercises & sessions, fail sets once
    const drainRes = await drainOutboxWithTransport(db, {
      async pushBatch(batch) {
        const acked = batch
          .filter((m) => m.entity !== "workout_sets")
          .map((m) => m.id);
        const failed = batch
          .filter((m) => m.entity === "workout_sets")
          .map((m) => ({ mutationId: m.id, error: "timeout" }));
        return { ackedMutationIds: acked, failed };
      },
    });
    expect(drainRes.ackedCount).toBe(2);
    expect(drainRes.failedCount).toBe(1);
    expect(drainRes.remainingCount).toBe(1);

    const remaining = await db.syncOutbox.toArray();
    expect(remaining[0]?.retryCount).toBe(1);
    expect(remaining[0]?.lastError).toBe("timeout");

    const syncedSession = await db.sessions.get(plan.sessionsToCreate[0]!.id);
    expect(syncedSession?.syncStatus).toBe("synced");
  });
});
