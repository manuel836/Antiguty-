import { describe, expect, it } from "vitest";
import type { SetPerformance } from "@/entities/session";
import {
  calculateSetE1rm,
  findPeakE1rm,
} from "@/entities/analytics/lib/e1rm";
import {
  calculateExerciseNetProgression,
  calculateSessionNetProgression,
} from "@/entities/analytics/lib/net-progression";
import { computePersonalRecordsByRange } from "@/entities/analytics/lib/personal-records";
import { computeDoubleProgressionSuggestion } from "@/entities/analytics/lib/double-progression";

function makeSet(overrides: Partial<SetPerformance> = {}): SetPerformance {
  return {
    id: crypto.randomUUID(),
    sessionId: "s-1",
    exerciseId: "bent-over-barbell-row",
    exerciseOrder: 1,
    setNumber: 1,
    isWarmup: false,
    limbSide: "both",
    weightKg: 80,
    addedBodyweightKg: null,
    reps: 8,
    effortScale: "rir",
    effortValue: 2,
    reachedFailure: false,
    performedAt: "2026-12-20T10:00:00.000Z",
    ...overrides,
  };
}

describe("e1RM engine (INV-03, INV-04, INV-05)", () => {
  it("returns exact load for 1 effective rep across all formulas", () => {
    const set = makeSet({ weightKg: 100, reps: 1, effortScale: "rir", effortValue: 0 });
    expect(calculateSetE1rm(set, { formula: "conservative_mean" }).e1rmKg).toBe(100);
    expect(calculateSetE1rm(set, { formula: "epley" }).e1rmKg).toBe(100);
    expect(calculateSetE1rm(set, { formula: "brzycki" }).e1rmKg).toBe(100);
    expect(calculateSetE1rm(set, { formula: "lander" }).e1rmKg).toBe(100);
  });

  it("computes Epley, Brzycki, Lander, and conservative mean for 2..12 effective reps with RIR/RPE", () => {
    const rirSet = makeSet({
      weightKg: 100,
      reps: 8,
      effortScale: "rir",
      effortValue: 2,
    });
    const rpeSet = makeSet({
      weightKg: 100,
      reps: 8,
      effortScale: "rpe",
      effortValue: 8,
    });

    expect(calculateSetE1rm(rirSet, { formula: "epley" }).e1rmKg).toBeCloseTo(133.33, 2);
    expect(calculateSetE1rm(rirSet, { formula: "brzycki" }).e1rmKg).toBeCloseTo(133.33, 2);
    expect(calculateSetE1rm(rirSet, { formula: "lander" }).e1rmKg).toBeCloseTo(134.07, 2);
    expect(calculateSetE1rm(rirSet, { formula: "conservative_mean" }).e1rmKg).toBeCloseTo(133.58, 2);
    expect(calculateSetE1rm(rpeSet, { formula: "conservative_mean" }).e1rmKg).toBeCloseTo(
      calculateSetE1rm(rirSet, { formula: "conservative_mean" }).e1rmKg!,
      2,
    );
  });

  it("enforces INV-05 hard cap at 12 effective reps and excludes n >= 13 from peak e1RM", () => {
    const atCap = makeSet({ weightKg: 100, reps: 10, effortScale: "rir", effortValue: 2 });
    const overCapRir = makeSet({ weightKg: 80, reps: 10, effortScale: "rir", effortValue: 3 });
    const overCapReps = makeSet({ weightKg: 80, reps: 13, effortScale: "rir", effortValue: 0 });
    const warmup = makeSet({ isWarmup: true, weightKg: 140, reps: 1, effortScale: "rir", effortValue: 0 });

    const capRes = calculateSetE1rm(atCap);
    expect(capRes.effectiveReps).toBe(12);
    expect(capRes.outOfPrecisionRange).toBe(false);
    expect(capRes.e1rmKg).not.toBeNull();

    const overRes = calculateSetE1rm(overCapRir);
    expect(overRes.effectiveReps).toBe(13);
    expect(overRes.outOfPrecisionRange).toBe(true);
    expect(overRes.e1rmKg).toBeNull();

    expect(calculateSetE1rm(overCapReps).outOfPrecisionRange).toBe(true);
    expect(calculateSetE1rm(overCapReps).e1rmKg).toBeNull();
    expect(calculateSetE1rm(warmup).e1rmKg).toBeNull();

    const peak = findPeakE1rm([warmup, overCapRir, overCapReps, atCap]);
    expect(peak).not.toBeNull();
    expect(peak?.e1rmKg).toBe(capRes.e1rmKg);
  });

  it("preserves null weight/reps and uses conservative rir=0 when effortValue is null (INV-04)", () => {
    expect(calculateSetE1rm(makeSet({ weightKg: null, reps: 8 })).e1rmKg).toBeNull();
    expect(calculateSetE1rm(makeSet({ weightKg: 80, reps: null })).e1rmKg).toBeNull();

    const nullEffort = makeSet({
      weightKg: 100,
      reps: 10,
      effortScale: null,
      effortValue: null,
    });
    const res = calculateSetE1rm(nullEffort, { formula: "epley" });
    expect(res.effectiveReps).toBe(10);
    expect(res.e1rmKg).toBeCloseTo(133.33, 2);
  });

  it("handles weighted bodyweight lifts by adding bodyweight before estimation and subtracting after", () => {
    const weightedPullup = makeSet({
      weightKg: null,
      addedBodyweightKg: 20,
      reps: 8,
      effortScale: "rir",
      effortValue: 2,
    });
    const res = calculateSetE1rm(weightedPullup, {
      formula: "conservative_mean",
      bodyweightKg: 80,
    });
    expect(res.e1rmKg).toBeCloseTo(53.58, 2);
  });
});

describe("Net Progression engine (AC-02.1, INV-03, INV-04, INV-07)", () => {
  it("matches exact AC-02.1 sequential scenario with score 0 (1 improvement, 1 regression)", () => {
    const previous = [
      makeSet({ setNumber: 1, weightKg: 80, reps: 8, effortScale: "rir", effortValue: 2 }),
      makeSet({ setNumber: 2, weightKg: 80, reps: 8, effortScale: "rir", effortValue: 1 }),
    ];
    const current = [
      makeSet({ sessionId: "s-2", setNumber: 1, weightKg: 82.5, reps: 8, effortScale: "rir", effortValue: 2 }),
      makeSet({ sessionId: "s-2", setNumber: 2, weightKg: 80, reps: 7, effortScale: "rir", effortValue: 1 }),
    ];

    const result = calculateExerciseNetProgression(current, previous);
    expect(result.pairs).toHaveLength(2);
    expect(result.pairs[0]).toMatchObject({
      setNumber: 1,
      loadDelta: 1,
      repsDelta: 0,
      effortDelta: 0,
      netDelta: 1,
    });
    expect(result.pairs[1]).toMatchObject({
      setNumber: 2,
      loadDelta: 0,
      repsDelta: -1,
      effortDelta: 0,
      netDelta: -1,
    });
    expect(result.breakdown).toEqual({
      score: 0,
      improvements: 1,
      regressions: 1,
      unchanged: 4,
    });
  });

  it("scores higher RIR reserve and lower RPE at equal weight/reps as +1 improvement", () => {
    const rirRes = calculateExerciseNetProgression(
      [makeSet({ weightKg: 80, reps: 8, effortScale: "rir", effortValue: 2 })],
      [makeSet({ weightKg: 80, reps: 8, effortScale: "rir", effortValue: 1 })],
    );
    expect(rirRes.pairs[0]?.effortDelta).toBe(1);
    expect(rirRes.breakdown.score).toBe(1);

    const rpeRes = calculateExerciseNetProgression(
      [makeSet({ weightKg: 80, reps: 8, effortScale: "rpe", effortValue: 8 })],
      [makeSet({ weightKg: 80, reps: 8, effortScale: "rpe", effortValue: 9 })],
    );
    expect(rpeRes.pairs[0]?.effortDelta).toBe(1);
    expect(rpeRes.breakdown.score).toBe(1);
  });

  it("excludes warmups, ignores unpaired sets, and gives 0 delta for null effort/weight", () => {
    const previous = [
      makeSet({ isWarmup: true, setNumber: 1, weightKg: 50, reps: 10 }),
      makeSet({ setNumber: 1, weightKg: 80, reps: 8, effortScale: null, effortValue: null }),
    ];
    const current = [
      makeSet({ isWarmup: true, setNumber: 1, weightKg: 60, reps: 10 }),
      makeSet({ setNumber: 1, weightKg: 80, reps: 8, effortScale: "rir", effortValue: 2 }),
      makeSet({ setNumber: 2, weightKg: 85, reps: 10, effortScale: "rir", effortValue: 1 }),
    ];

    const result = calculateExerciseNetProgression(current, previous);
    expect(result.pairs).toHaveLength(1);
    expect(result.breakdown).toEqual({
      score: 0,
      improvements: 0,
      regressions: 0,
      unchanged: 3,
    });
  });

  it("compares unilateral left and right sides independently (INV-07)", () => {
    const previous = [
      makeSet({ limbSide: "left", setNumber: 1, weightKg: 20, reps: 10, effortValue: 2 }),
      makeSet({ limbSide: "right", setNumber: 1, weightKg: 22, reps: 10, effortValue: 2 }),
    ];
    const current = [
      makeSet({ limbSide: "left", setNumber: 1, weightKg: 22, reps: 10, effortValue: 2 }),
      makeSet({ limbSide: "right", setNumber: 1, weightKg: 22, reps: 9, effortValue: 2 }),
    ];

    const result = calculateExerciseNetProgression(current, previous);
    expect(result.byLimb.left).toEqual({
      score: 1,
      improvements: 1,
      regressions: 0,
      unchanged: 2,
    });
    expect(result.byLimb.right).toEqual({
      score: -1,
      improvements: 0,
      regressions: 1,
      unchanged: 2,
    });
    expect(result.breakdown).toEqual({
      score: 0,
      improvements: 1,
      regressions: 1,
      unchanged: 4,
    });

    const sessionTotal = calculateSessionNetProgression([result.breakdown, { score: 2, improvements: 2, regressions: 0, unchanged: 1 }]);
    expect(sessionTotal).toEqual({ score: 2, improvements: 3, regressions: 1, unchanged: 5 });
  });
});

describe("Personal Records by rep range (INV-03, INV-05)", () => {
  it("groups working-set PRs across rep brackets and excludes warmups & n>12 from e1RM", () => {
    const sets = [
      makeSet({ isWarmup: true, weightKg: 200, reps: 1, effortValue: 0 }),
      makeSet({ weightKg: 120, reps: 1, effortValue: 0 }),
      makeSet({ weightKg: 105, reps: 5, effortValue: 1 }),
      makeSet({ weightKg: 95, reps: 8, effortValue: 1 }),
      makeSet({ weightKg: 82.5, reps: 10, effortValue: 1 }),
      makeSet({ weightKg: 70, reps: 15, effortValue: 0 }),
    ];

    const report = computePersonalRecordsByRange(sets);
    expect(report.byBracket["1"]?.weightKg).toBe(120);
    expect(report.byBracket["3-5"]?.weightKg).toBe(105);
    expect(report.byBracket["6-8"]?.weightKg).toBe(95);
    expect(report.byBracket["9-12"]?.weightKg).toBe(82.5);
    expect(report.byBracket["13+"]?.weightKg).toBe(70);
    expect(report.peakE1rm?.set.reps).toBe(5);
    expect(report.peakE1rm?.e1rmKg).not.toBeNull();
  });
});

describe("Double Progression offline engine (AC-02.2, INV-03, INV-04)", () => {
  it("matches AC-02.2: proposes +2.5 kg and reset to 8 reps when all working sets hit 12 @ RIR >= 1", () => {
    const previous = [
      makeSet({ isWarmup: true, setNumber: 1, weightKg: 40, reps: 8, effortValue: 5 }),
      makeSet({ setNumber: 1, weightKg: 80, reps: 12, effortValue: 2 }),
      makeSet({ setNumber: 2, weightKg: 80, reps: 12, effortValue: 1 }),
    ];

    const suggestion = computeDoubleProgressionSuggestion(previous, {
      repMin: 8,
      repMax: 12,
      weightIncrementKg: 2.5,
    });

    expect(suggestion).toEqual({
      action: "increase_load",
      deltaWeightKg: 2.5,
      suggestedWeightKg: 82.5,
      suggestedReps: 8,
      reason: "Todas las series completadas en 12 reps con RIR >= 1.",
    });
  });

  it("proposes +1 rep within range when still below repMax", () => {
    const previous = [
      makeSet({ setNumber: 1, weightKg: 80, reps: 10, effortValue: 2 }),
      makeSet({ setNumber: 2, weightKg: 80, reps: 10, effortValue: 2 }),
      makeSet({ setNumber: 3, weightKg: 80, reps: 9, effortValue: 2 }),
    ];

    const suggestion = computeDoubleProgressionSuggestion(previous, {
      repMin: 8,
      repMax: 12,
      weightIncrementKg: 2.5,
    });

    expect(suggestion).toMatchObject({
      action: "add_reps",
      deltaWeightKg: 0,
      suggestedWeightKg: 80,
      suggestedReps: 10,
    });
  });

  it("proposes consolidate when top reps hit failure (RIR < 1)", () => {
    const previous = [
      makeSet({ setNumber: 1, weightKg: 80, reps: 12, effortValue: 1 }),
      makeSet({ setNumber: 2, weightKg: 80, reps: 12, effortValue: 0, reachedFailure: true }),
    ];

    const suggestion = computeDoubleProgressionSuggestion(previous, {
      repMin: 8,
      repMax: 12,
      weightIncrementKg: 2.5,
      minRirToAdvance: 1,
    });

    expect(suggestion).toMatchObject({
      action: "consolidate",
      deltaWeightKg: 0,
      suggestedWeightKg: 80,
      suggestedReps: 12,
    });
  });
});
