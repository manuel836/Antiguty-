import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { recordSetOfflineFirst, TrainingLocalDB } from "@/shared/db/local-db";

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
});
