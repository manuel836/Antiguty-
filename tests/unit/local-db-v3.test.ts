import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import {
  addCoachCheckInOffline,
  addCoachFeedbackNoteOffline,
  assignProgramToCoachClientOffline,
  deleteBodyMetricOffline,
  drainOutboxWithTransport,
  exportAllUserDataOffline,
  getLatestBodyweightKgOffline,
  listBodyMetricsOffline,
  listCoachClientsOffline,
  listNutritionLogsOffline,
  recordSetOfflineFirst,
  startWorkoutSessionOffline,
  TrainingLocalDB,
  updateSessionReadinessOffline,
  upsertBodyMetricOffline,
  upsertCoachClientOffline,
  upsertNutritionLogOffline,
  upsertProgramOffline,
  upsertWorkoutTemplateOffline,
} from "@/shared/db/local-db";

describe("TrainingLocalDB v3: body metrics, readiness, nutrition and coaching", () => {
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
    const db = new TrainingLocalDB(`TestV3DB_${crypto.randomUUID()}`);
    openDbs.push(db);
    return db;
  }

  it("upserts body metrics by unique recordedDate and enqueues body_metrics mutations (INV-01)", async () => {
    const db = makeDb();

    const first = await upsertBodyMetricOffline(db, {
      recordedDate: "2026-12-20",
      weightKg: 80.456,
      bodyFatPct: null,
      notes: "  ayunas ",
    });
    expect(first.record.weightKg).toBe(80.46);
    expect(first.record.notes).toBe("ayunas");
    expect(first.record.syncStatus).toBe("pending");
    expect(first.mutation.entity).toBe("body_metrics");
    expect(first.mutation.id).toBe(first.record.clientMutationId);

    const second = await upsertBodyMetricOffline(db, {
      recordedDate: "2026-12-20",
      weightKg: 80.1,
      bodyFatPct: 17.84,
    });
    expect(second.record.id).toBe(first.record.id);
    expect(second.record.bodyFatPct).toBe(17.8);
    expect(second.record.createdAt).toBe(first.record.createdAt);

    await upsertBodyMetricOffline(db, {
      recordedDate: "2026-12-18",
      weightKg: 81,
      bodyFatPct: null,
    });

    const list = await listBodyMetricsOffline(db);
    expect(list.map((m) => m.recordedDate)).toEqual(["2026-12-18", "2026-12-20"]);
    expect(await getLatestBodyweightKgOffline(db)).toBe(80.1);
    expect(await db.syncOutbox.where("entity").equals("body_metrics").count()).toBe(3);

    await expect(
      upsertBodyMetricOffline(db, { recordedDate: "2026-12-21", weightKg: null, bodyFatPct: null }),
    ).rejects.toThrow(RangeError);
    await expect(
      upsertBodyMetricOffline(db, { recordedDate: "2026-12-21", weightKg: 80, bodyFatPct: 90 }),
    ).rejects.toThrow(RangeError);

    expect(await deleteBodyMetricOffline(db, first.record.id)).toBe(true);
    expect(await listBodyMetricsOffline(db)).toHaveLength(1);
    const deleteMutation = (await db.syncOutbox.toArray()).find(
      (m) => m.entity === "body_metrics" && m.operation === "delete",
    );
    expect(deleteMutation?.payload.id).toBe(first.record.id);
  });

  it("stores session readiness, reflection notes and weighted calisthenics loads", async () => {
    const db = makeDb();
    const { session } = await startWorkoutSessionOffline(db, { name: "Tirón" });

    const updated = await updateSessionReadinessOffline(db, session.id, {
      readinessSleep: 4,
      readinessEnergy: 3,
      readinessSoreness: 5,
      reflectionNotes: "  Dominadas con buen control ",
      bodyweightSnapshotKg: 80,
    });
    expect(updated?.readinessSleep).toBe(4);
    expect(updated?.reflectionNotes).toBe("Dominadas con buen control");
    expect(updated?.bodyweightSnapshotKg).toBe(80);
    expect(updated?.status).toBe("in_progress");

    const outboxSession = (await db.syncOutbox.toArray()).filter(
      (m) => m.entity === "workout_sessions",
    );
    expect(outboxSession).toHaveLength(2);
    expect(outboxSession.some((m) => m.payload.readinessEnergy === 3)).toBe(true);

    await expect(
      updateSessionReadinessOffline(db, session.id, { readinessSleep: 7 }),
    ).rejects.toThrow(RangeError);
    await expect(
      updateSessionReadinessOffline(db, session.id, { reflectionNotes: "x".repeat(601) }),
    ).rejects.toThrow(RangeError);
    expect(await updateSessionReadinessOffline(db, "missing", { readinessSleep: 3 })).toBeNull();

    const { set } = await recordSetOfflineFirst(db, {
      sessionId: session.id,
      exerciseId: "seed-pullups",
      exerciseOrder: 1,
      setNumber: 1,
      isWarmup: false,
      weightKg: null,
      addedBodyweightKg: 20,
      reps: 6,
    });
    expect(set.weightKg).toBeNull();
    expect(set.addedBodyweightKg).toBe(20);

    const { set: plain } = await recordSetOfflineFirst(db, {
      sessionId: session.id,
      exerciseId: "seed-barbell-squat",
      exerciseOrder: 2,
      setNumber: 1,
      isWarmup: false,
      weightKg: 100,
      reps: 5,
    });
    expect(plain.addedBodyweightKg).toBeNull();
  });

  it("upserts optional daily nutrition logs by date (local-only, no outbox)", async () => {
    const db = makeDb();
    const first = await upsertNutritionLogOffline(db, {
      recordedDate: "2026-12-20",
      kcal: null,
      proteinG: 180,
      carbsG: 250,
      fatG: 70,
    });
    const second = await upsertNutritionLogOffline(db, {
      recordedDate: "2026-12-20",
      kcal: 2400,
      proteinG: 190,
      carbsG: 250,
      fatG: 70,
    });
    expect(second.id).toBe(first.id);
    const logs = await listNutritionLogsOffline(db);
    expect(logs).toHaveLength(1);
    expect(logs[0]?.kcal).toBe(2400);
    expect(await db.syncOutbox.count()).toBe(0);

    await expect(
      upsertNutritionLogOffline(db, {
        recordedDate: "2026-12-21",
        kcal: -5,
        proteinG: null,
        carbsG: null,
        fatG: null,
      }),
    ).rejects.toThrow(RangeError);
  });

  it("assigns cloned programs to coach clients without sharing references with the master (INV-02)", async () => {
    const db = makeDb();
    const { program } = await upsertProgramOffline(db, { name: "Maestro" });
    const { template } = await upsertWorkoutTemplateOffline(db, {
      programId: program.id,
      name: "Día A",
      exercises: [
        {
          id: "te-a",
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
          repMin: 5,
          repMax: 8,
          targetRir: 2,
          restSeconds: 180,
          firstLimbRestSeconds: null,
          tempo: null,
          progressionMode: "double",
          notes: null,
        },
      ],
    });

    const client = await upsertCoachClientOffline(db, {
      name: "  Lucía  ",
      goal: "Fuerza",
      notes: null,
    });
    expect(client.name).toBe("Lucía");
    expect(client.status).toBe("active");

    const assigned = await assignProgramToCoachClientOffline(db, client.id, program.id);
    expect(assigned).not.toBeNull();
    const assignment = assigned?.client.assignments[0];
    expect(assignment?.sourceProgramId).toBe(program.id);
    expect(assignment?.programId).not.toBe(program.id);

    const clonedProgram = await db.programs.get(assignment?.programId ?? "");
    expect(clonedProgram?.name).toBe("Maestro · Lucía");
    const clonedTemplates = await db.templates
      .where("programId")
      .equals(assignment?.programId ?? "")
      .toArray();
    expect(clonedTemplates).toHaveLength(1);

    await upsertWorkoutTemplateOffline(db, {
      id: template.id,
      name: "Día A editado",
      exercises: template.exercises.map((e) => ({ ...e, targetSets: 9 })),
    });
    const athleteTemplate = await db.templates.get(clonedTemplates[0]?.id ?? "");
    expect(athleteTemplate?.name).toBe("Día A");
    expect(athleteTemplate?.exercises[0]?.targetSets).toBe(3);

    const withCheckIn = await addCoachCheckInOffline(db, client.id, {
      sleep: 4,
      energy: 4,
      soreness: 3,
      adherencePct: 90,
      bodyweightKg: 62.5,
      note: "Semana sólida",
    });
    expect(withCheckIn?.checkIns).toHaveLength(1);
    await expect(
      addCoachCheckInOffline(db, client.id, {
        sleep: 9,
        energy: 4,
        soreness: 3,
        adherencePct: 90,
        bodyweightKg: null,
        note: null,
      }),
    ).rejects.toThrow(RangeError);

    const withNote = await addCoachFeedbackNoteOffline(db, client.id, "  Sube 2,5 kg en sentadilla ");
    expect(withNote?.feedbackNotes[0]?.text).toBe("Sube 2,5 kg en sentadilla");
    await expect(addCoachFeedbackNoteOffline(db, client.id, "   ")).rejects.toThrow(RangeError);

    const clients = await listCoachClientsOffline(db);
    expect(clients).toHaveLength(1);
    expect(clients[0]?.assignments).toHaveLength(1);
    expect(await assignProgramToCoachClientOffline(db, "missing", program.id)).toBeNull();
  });

  it("includes v3 stores in the JSON backup and marks acked body metrics as synced", async () => {
    const db = makeDb();
    const { record } = await upsertBodyMetricOffline(db, {
      recordedDate: "2026-12-20",
      weightKg: 80,
      bodyFatPct: null,
    });
    await upsertNutritionLogOffline(db, {
      recordedDate: "2026-12-20",
      kcal: 2500,
      proteinG: null,
      carbsG: null,
      fatG: null,
    });
    await upsertCoachClientOffline(db, { name: "Mario", goal: null, notes: null });

    const exported = await exportAllUserDataOffline(db, { weightUnit: "kg" });
    const parsed = JSON.parse(exported.json) as Record<string, unknown[]>;
    expect(parsed.bodyMetrics).toHaveLength(1);
    expect(parsed.nutritionLogs).toHaveLength(1);
    expect(parsed.coachClients).toHaveLength(1);
    expect(exported.counts.bodyMetrics).toBe(1);

    await drainOutboxWithTransport(db, {
      async pushBatch(batch) {
        return { ackedMutationIds: batch.map((m) => m.id), failed: [] };
      },
    });
    const synced = await db.bodyMetrics.get(record.id);
    expect(synced?.syncStatus).toBe("synced");
  });
});
