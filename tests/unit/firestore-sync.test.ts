import { describe, expect, it, vi } from "vitest";
import {
  buildCloudDocId,
  createFirestoreOutboxTransport,
  deserializeCloudRecord,
  serializeLocalRecord,
  type CloudCollectionName,
} from "@/features/cloud-sync/firestore-sync";
import type { OutboxMutation } from "@/shared/db/local-db";

describe("firestore-sync serialization and transport", () => {
  it("builds deterministic per-owner document IDs", () => {
    expect(buildCloudDocId("uid-123", "rec-abc")).toBe("uid-123_rec-abc");
  });

  it("round-trips all 9 collections while preserving INV-04 semantic nulls", () => {
    const cases: Array<{
      collection: CloudCollectionName;
      record: Record<string, unknown>;
      checkNullField?: string;
    }> = [
      {
        collection: "custom_exercises",
        record: {
          id: "ex-1",
          ownerUserId: "uid-1",
          slug: "press-custom",
          name: "Press custom",
          category: "strength",
          equipment: "barbell",
          mechanic: null,
          forceType: "push",
          isUnilateral: false,
          isBodyweight: false,
          weightIncrementKg: 2.5,
          primaryMuscles: ["chest"],
          secondaryMuscles: ["triceps"],
          jointsInvolved: ["shoulder"],
          movementPattern: null,
          anatomicalCoverageComplete: true,
          instructions: ["Controla la bajada"],
        },
        checkNullField: "mechanic",
      },
      {
        collection: "programs",
        record: {
          id: "prog-1",
          name: "Fuerza Base",
          description: null,
          category: "strength",
          durationWeeks: 4,
          mesocycleCount: 1,
          isArchived: false,
          createdAt: "2026-12-30T10:00:00.000Z",
          updatedAt: "2026-12-30T10:00:00.000Z",
          clientMutationId: "mut-prog-1",
          syncStatus: "pending",
        },
        checkNullField: "description",
      },
      {
        collection: "workout_templates",
        record: {
          id: "tpl-1",
          programId: "prog-1",
          mesocycleIndex: 1,
          microcycleWeek: 1,
          dayIndex: 1,
          folderName: null,
          name: "Torso A",
          notes: null,
          exercises: [],
          createdAt: "2026-12-30T10:00:00.000Z",
          updatedAt: "2026-12-30T10:00:00.000Z",
          clientMutationId: "mut-tpl-1",
          syncStatus: "pending",
        },
        checkNullField: "notes",
      },
      {
        collection: "workout_sessions",
        record: {
          id: "sess-1",
          templateId: null,
          templateSnapshotName: "Sesión libre",
          status: "completed",
          exercises: [],
          startedAt: "2026-12-30T10:00:00.000Z",
          completedAt: "2026-12-30T11:00:00.000Z",
          durationSeconds: 3600,
          readinessSleep: 4,
          readinessEnergy: 4,
          readinessSoreness: 5,
          reflectionNotes: null,
          bodyweightSnapshotKg: 80,
          clientMutationId: "mut-sess-1",
          updatedAt: "2026-12-30T11:00:00.000Z",
          syncStatus: "pending",
        },
        checkNullField: "reflectionNotes",
      },
      {
        collection: "workout_sets",
        record: {
          id: "set-1",
          sessionId: "sess-1",
          exerciseId: "seed-pullups",
          exerciseOrder: 1,
          setNumber: 1,
          isWarmup: false,
          limbSide: "both",
          weightKg: null,
          addedBodyweightKg: 20,
          reps: 5,
          effortScale: "rir",
          effortValue: null,
          reachedFailure: false,
          performedAt: "2026-12-30T10:15:00.000Z",
          clientMutationId: "mut-set-1",
          syncStatus: "pending",
        },
        checkNullField: "weightKg",
      },
      {
        collection: "training_limitations",
        record: {
          id: "lim-1",
          title: "Hombro derecho",
          notes: null,
          severity: "avoid",
          status: "active",
          targetType: "joint",
          targetValue: "shoulder",
          resolvedAt: null,
          createdAt: "2026-12-30T10:00:00.000Z",
          updatedAt: "2026-12-30T10:00:00.000Z",
          clientMutationId: "mut-lim-1",
          syncStatus: "pending",
        },
        checkNullField: "resolvedAt",
      },
      {
        collection: "body_metrics",
        record: {
          id: "bm-1",
          recordedDate: "2026-12-30",
          weightKg: 80.4,
          bodyFatPct: null,
          notes: null,
          createdAt: "2026-12-30T08:00:00.000Z",
          updatedAt: "2026-12-30T08:00:00.000Z",
          clientMutationId: "mut-bm-1",
          syncStatus: "pending",
        },
        checkNullField: "bodyFatPct",
      },
      {
        collection: "nutrition_logs",
        record: {
          id: "nut-1",
          recordedDate: "2026-12-30",
          kcal: null,
          proteinG: 180,
          carbsG: 250,
          fatG: 70,
          createdAt: "2026-12-30T12:00:00.000Z",
          updatedAt: "2026-12-30T12:00:00.000Z",
        },
        checkNullField: "kcal",
      },
      {
        collection: "coach_clients",
        record: {
          id: "cc-1",
          name: "Lucía Gómez",
          goal: "Fuerza en básicos",
          notes: null,
          status: "active",
          assignments: [],
          checkIns: [],
          feedbackNotes: [],
          createdAt: "2026-12-30T12:00:00.000Z",
          updatedAt: "2026-12-30T12:00:00.000Z",
          clientMutationId: "mut-cc-1",
          syncStatus: "pending",
        },
        checkNullField: "notes",
      },
    ];

    for (const item of cases) {
      const serialized = serializeLocalRecord(
        item.collection,
        "uid-test",
        item.record,
      );
      expect(serialized).not.toBeNull();
      expect(serialized?.ownerId).toBe("uid-test");
      expect(serialized?.recordId).toBe(item.record.id);

      const roundTripped = deserializeCloudRecord(
        item.collection,
        serialized as Record<string, unknown>,
      );
      expect(roundTripped).not.toBeNull();
      expect(roundTripped?.id).toBe(item.record.id);
      if (item.checkNullField) {
        expect(roundTripped?.[item.checkNullField]).toBeNull();
      }
      if (item.collection === "workout_sets") {
        expect(roundTripped?.addedBodyweightKg).toBe(20);
        expect(roundTripped?.effortValue).toBeNull();
      }
    }
  });

  it("pushes outbox upserts and deletes through injected writer and tracks per-item failures", async () => {
    const upsertDoc = vi.fn().mockResolvedValue(undefined);
    const deleteDoc = vi.fn().mockRejectedValueOnce(new Error("offline"));

    const transport = createFirestoreOutboxTransport("uid-1", {
      upsertDoc,
      deleteDoc,
    });

    const batch: OutboxMutation[] = [
      {
        id: "mut-1",
        entity: "body_metrics",
        operation: "upsert",
        payload: {
          id: "bm-1",
          recordedDate: "2026-12-30",
          weightKg: 79.8,
          bodyFatPct: null,
          notes: null,
          createdAt: "2026-12-30T08:00:00.000Z",
          updatedAt: "2026-12-30T08:00:00.000Z",
          clientMutationId: "mut-1",
          syncStatus: "pending",
        },
        createdAt: 1,
        retryCount: 0,
      },
      {
        id: "mut-2",
        entity: "training_limitations",
        operation: "delete",
        payload: { id: "lim-1" },
        createdAt: 2,
        retryCount: 0,
      },
    ];

    const result = await transport.pushBatch(batch);
    expect(result.ackedMutationIds).toEqual(["mut-1"]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.mutationId).toBe("mut-2");
    expect(upsertDoc).toHaveBeenCalledWith(
      "body_metrics",
      "uid-1_bm-1",
      expect.objectContaining({
        ownerId: "uid-1",
        recordId: "bm-1",
        weightKg: 79.8,
        bodyFatPct: null,
      }),
    );
    expect(deleteDoc).toHaveBeenCalledWith("training_limitations", "uid-1_lim-1");
  });
});
