import { describe, expect, it } from "vitest";
import {
  computeOutboxBackoffMs,
  prepareOutboxBatch,
} from "@/entities/session/lib/outbox-sync";
import type { OutboxMutation } from "@/shared/db/local-db";

function makeMutation(overrides: Partial<OutboxMutation>): OutboxMutation {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    entity: overrides.entity ?? "workout_sets",
    operation: overrides.operation ?? "upsert",
    payload: overrides.payload ?? { id: "item-1" },
    createdAt: overrides.createdAt ?? 1000,
    retryCount: overrides.retryCount ?? 0,
    lastError: overrides.lastError,
  };
}

describe("outbox-sync batch ordering & coalescing", () => {
  it("orders mutations by FK-safe entity priority before sending", () => {
    const batch = prepareOutboxBatch([
      makeMutation({ id: "m-set", entity: "workout_sets", payload: { id: "s1" }, createdAt: 1000 }),
      makeMutation({ id: "m-sess", entity: "workout_sessions", payload: { id: "ws1" }, createdAt: 1000 }),
      makeMutation({ id: "m-tpl", entity: "workout_templates", payload: { id: "t1" }, createdAt: 1000 }),
      makeMutation({ id: "m-prog", entity: "programs", payload: { id: "p1" }, createdAt: 1000 }),
      makeMutation({ id: "m-ex", entity: "exercises", payload: { id: "e1" }, createdAt: 1000 }),
    ]);

    expect(batch.map((m) => m.entity)).toEqual([
      "exercises",
      "programs",
      "workout_templates",
      "workout_sessions",
      "workout_sets",
    ]);
  });

  it("coalesces repeated upserts for the same entity and record id keeping latest payload and clientMutationId", () => {
    const batch = prepareOutboxBatch([
      makeMutation({
        id: "mut-1",
        entity: "workout_sessions",
        operation: "upsert",
        payload: { id: "sess-1", status: "in_progress" },
        createdAt: 100,
      }),
      makeMutation({
        id: "mut-2",
        entity: "workout_sessions",
        operation: "upsert",
        payload: { id: "sess-1", status: "completed" },
        createdAt: 200,
      }),
      makeMutation({
        id: "mut-3",
        entity: "workout_sessions",
        operation: "delete",
        payload: { id: "sess-2" },
        createdAt: 250,
      }),
    ]);

    expect(batch).toHaveLength(2);
    const merged = batch.find((m) => m.payload.id === "sess-1");
    expect(merged?.id).toBe("mut-2");
    expect(merged?.payload.status).toBe("completed");
  });

  it("respects maxBatchSize and computes capped exponential backoff", () => {
    const many = Array.from({ length: 70 }, (_, idx) =>
      makeMutation({
        id: `m-${idx}`,
        payload: { id: `set-${idx}` },
        createdAt: idx,
      }),
    );
    expect(prepareOutboxBatch(many, 50)).toHaveLength(50);

    expect(computeOutboxBackoffMs(0)).toBe(1000);
    expect(computeOutboxBackoffMs(1)).toBe(2000);
    expect(computeOutboxBackoffMs(3)).toBe(8000);
    expect(computeOutboxBackoffMs(10)).toBe(60000);
  });
});
