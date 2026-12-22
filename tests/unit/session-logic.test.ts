import { describe, expect, it } from "vitest";
import {
  autofillSetDraft,
  findPreviousComparableSet,
  parseSetDraftToKg,
} from "@/entities/session/lib/set-autofill";
import { summarizeSessionSets } from "@/entities/session/lib/session-summary";
import type { SetPerformance } from "@/entities/session";

function makeSet(overrides: Partial<SetPerformance> = {}): SetPerformance {
  return {
    id: crypto.randomUUID(),
    sessionId: "s-prev",
    exerciseId: "barbell-squat",
    exerciseOrder: 1,
    setNumber: 1,
    isWarmup: false,
    limbSide: "both",
    weightKg: 100,
    addedBodyweightKg: null,
    reps: 8,
    effortScale: "rir",
    effortValue: 2,
    reachedFailure: false,
    performedAt: "2026-12-20T10:00:00.000Z",
    ...overrides,
  };
}

describe("set-autofill (AC-01.1, INV-04, INV-07)", () => {
  it("fills only empty cells non-destructively when tapping set number", () => {
    const filled = autofillSetDraft(
      {
        weightInput: "105",
        repsInput: "",
        effortInput: "",
        reachedFailure: false,
      },
      {
        displayWeight: "100",
        reps: 8,
        effortValue: 2,
        reachedFailure: false,
      },
    );

    expect(filled).toEqual({
      weightInput: "105",
      repsInput: "8",
      effortInput: "2",
      reachedFailure: false,
    });
  });

  it("parses empty fields strictly to null (never 0) and supports F failure and lb->kg conversion", () => {
    const empty = parseSetDraftToKg(
      { weightInput: " ", repsInput: "", effortInput: "", reachedFailure: false },
      "kg",
      "rir",
    );
    expect(empty.weightKg).toBeNull();
    expect(empty.reps).toBeNull();
    expect(empty.effortValue).toBeNull();
    expect(empty.effortScale).toBeNull();
    expect(empty.reachedFailure).toBe(false);

    const failureLb = parseSetDraftToKg(
      { weightInput: "220.462262185", repsInput: "8", effortInput: "F", reachedFailure: false },
      "lb",
      "rir",
    );
    expect(failureLb.weightKg).toBe(100);
    expect(failureLb.reps).toBe(8);
    expect(failureLb.reachedFailure).toBe(true);
    expect(failureLb.effortScale).toBe("rir");
    expect(failureLb.effortValue).toBe(0);
  });

  it("matches unilateral left/right working sets independently and ignores warmups (INV-03, INV-07)", () => {
    const previous = [
      makeSet({ setNumber: 1, isWarmup: true, limbSide: "left", weightKg: 12 }),
      makeSet({ setNumber: 1, isWarmup: false, limbSide: "left", weightKg: 24, reps: 10 }),
      makeSet({ setNumber: 1, isWarmup: false, limbSide: "right", weightKg: 26, reps: 9 }),
    ];

    expect(findPreviousComparableSet(previous, 1, "left")?.weightKg).toBe(24);
    expect(findPreviousComparableSet(previous, 1, "right")?.weightKg).toBe(26);
    expect(findPreviousComparableSet(previous, 2, "left")).toBeNull();
  });
});

describe("summarizeSessionSets (AC-01.2, INV-03)", () => {
  it("strictly excludes warmups from working volume, set count, and peak load", () => {
    const sets = [
      makeSet({ setNumber: 1, isWarmup: true, weightKg: 60, reps: 5 }),
      makeSet({ setNumber: 2, isWarmup: true, weightKg: 80, reps: 3 }),
      makeSet({ setNumber: 1, isWarmup: false, weightKg: 100, reps: 8 }),
      makeSet({ setNumber: 2, isWarmup: false, weightKg: 100, reps: 8 }),
      makeSet({ setNumber: 3, isWarmup: false, weightKg: 100, reps: 7 }),
    ];

    const summary = summarizeSessionSets(sets);
    expect(summary.warmupSetCount).toBe(2);
    expect(summary.workingSetCount).toBe(3);
    expect(summary.workingVolumeKg).toBe(2300);
    expect(summary.bestWorkingWeightKg).toBe(100);
    expect(summary.countsAsCompletedSession).toBe(true);
  });

  it("counts a warmup-only finalized session as completed with zero working volume", () => {
    const summary = summarizeSessionSets([
      makeSet({ setNumber: 1, isWarmup: true, weightKg: 40, reps: 10 }),
    ]);

    expect(summary.warmupSetCount).toBe(1);
    expect(summary.workingSetCount).toBe(0);
    expect(summary.workingVolumeKg).toBe(0);
    expect(summary.bestWorkingWeightKg).toBeNull();
    expect(summary.countsAsCompletedSession).toBe(true);
  });
});
