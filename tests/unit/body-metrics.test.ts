import { describe, expect, it } from "vitest";
import {
  BODY_FAT_PCT_MAX,
  BODY_FAT_PCT_MIN,
  calculateBodyweightTrend,
  calculateMacroSummary,
  normalizeBodyFatPct,
  normalizeBodyweightInput,
  resolveBodyweightOnDate,
  splitBodyweightLoad,
} from "@/entities/analytics/lib/body-metrics";
import { calculateSetE1rm } from "@/entities/analytics/lib/e1rm";
import { calculateExerciseNetProgression } from "@/entities/analytics/lib/net-progression";
import { buildPreviousSetHint } from "@/entities/session/lib/set-autofill";

describe("body-metrics EMA trendline (INV-04)", () => {
  it("returns an empty trend when there are no weighted entries", () => {
    expect(calculateBodyweightTrend([])).toEqual([]);
    expect(
      calculateBodyweightTrend([{ recordedDate: "2026-12-01", weightKg: null, bodyFatPct: 18 }]),
    ).toEqual([]);
  });

  it("sorts chronologically and seeds the EMA with the first raw weight", () => {
    const trend = calculateBodyweightTrend(
      [
        { recordedDate: "2026-12-03", weightKg: 81, bodyFatPct: null },
        { recordedDate: "2026-12-01", weightKg: 80, bodyFatPct: 18.5 },
        { recordedDate: "2026-12-02", weightKg: 82, bodyFatPct: null },
      ],
      0.5,
    );

    expect(trend.map((p) => p.recordedDate)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
    ]);
    expect(trend[0]?.trendWeightKg).toBe(80);
    // 0.5 * 82 + 0.5 * 80 = 81
    expect(trend[1]?.trendWeightKg).toBe(81);
    // 0.5 * 81 + 0.5 * 81 = 81
    expect(trend[2]?.trendWeightKg).toBe(81);
    expect(trend[0]?.bodyFatPct).toBe(18.5);
    expect(trend[1]?.bodyFatPct).toBeNull();
  });

  it("deduplicates entries on the same recordedDate keeping the last one provided", () => {
    const trend = calculateBodyweightTrend([
      { recordedDate: "2026-12-01", weightKg: 80, bodyFatPct: null },
      { recordedDate: "2026-12-01", weightKg: 79.4, bodyFatPct: 17 },
    ]);
    expect(trend).toHaveLength(1);
    expect(trend[0]?.rawWeightKg).toBe(79.4);
    expect(trend[0]?.bodyFatPct).toBe(17);
  });

  it("smooths a noisy series with the default alpha (0.2) so the trend moves less than raw", () => {
    const trend = calculateBodyweightTrend([
      { recordedDate: "2026-12-01", weightKg: 80, bodyFatPct: null },
      { recordedDate: "2026-12-02", weightKg: 82, bodyFatPct: null },
    ]);
    expect(trend[1]?.rawWeightKg).toBe(82);
    expect(trend[1]?.trendWeightKg).toBe(80.4);
  });

  it("computes weeklyDeltaKg against the latest trend point at least 7 days earlier", () => {
    const trend = calculateBodyweightTrend(
      [
        { recordedDate: "2026-12-01", weightKg: 80, bodyFatPct: null },
        { recordedDate: "2026-12-05", weightKg: 80, bodyFatPct: null },
        { recordedDate: "2026-12-08", weightKg: 79, bodyFatPct: null },
      ],
      1,
    );
    expect(trend[0]?.weeklyDeltaKg).toBeNull();
    expect(trend[1]?.weeklyDeltaKg).toBeNull();
    expect(trend[2]?.weeklyDeltaKg).toBe(-1);
  });

  it("rejects invalid alpha values", () => {
    expect(() => calculateBodyweightTrend([], 0)).toThrow(RangeError);
    expect(() => calculateBodyweightTrend([], 1.5)).toThrow(RangeError);
  });
});

describe("body-metrics input normalization (INV-04)", () => {
  it("normalizes lb input to kg with NUMERIC(6,2) precision", () => {
    expect(normalizeBodyweightInput(176.37, "lb")).toBe(80);
    expect(normalizeBodyweightInput(80.1234, "kg")).toBe(80.12);
  });

  it("preserves null for empty input and rejects out-of-range bodyweights", () => {
    expect(normalizeBodyweightInput(null, "kg")).toBeNull();
    expect(() => normalizeBodyweightInput(10, "kg")).toThrow(RangeError);
    expect(() => normalizeBodyweightInput(500, "kg")).toThrow(RangeError);
    expect(() => normalizeBodyweightInput(Number.NaN, "kg")).toThrow(RangeError);
  });

  it("enforces the 2–70% body fat CHECK constraint and keeps null semantic", () => {
    expect(BODY_FAT_PCT_MIN).toBe(2);
    expect(BODY_FAT_PCT_MAX).toBe(70);
    expect(normalizeBodyFatPct(null)).toBeNull();
    expect(normalizeBodyFatPct(18.456)).toBe(18.5);
    expect(() => normalizeBodyFatPct(1.5)).toThrow(RangeError);
    expect(() => normalizeBodyFatPct(71)).toThrow(RangeError);
  });

  it("resolves the latest known bodyweight on or before a date", () => {
    const entries = [
      { recordedDate: "2026-12-01", weightKg: 80, bodyFatPct: null },
      { recordedDate: "2026-12-10", weightKg: 81, bodyFatPct: null },
      { recordedDate: "2026-12-05", weightKg: null, bodyFatPct: 18 },
    ];
    expect(resolveBodyweightOnDate(entries, "2026-11-30")).toBeNull();
    expect(resolveBodyweightOnDate(entries, "2026-12-07")).toBe(80);
    expect(resolveBodyweightOnDate(entries, "2026-12-10T18:00:00.000Z")).toBe(81);
  });
});

describe("body-metrics macro summary (4/4/9 kcal per gram)", () => {
  it("derives kcal from macros and remaining kcal versus target", () => {
    const summary = calculateMacroSummary({
      proteinG: 180,
      carbsG: 250,
      fatG: 70,
      kcal: null,
      targetKcal: 2800,
    });
    expect(summary.macroKcal).toBe(2350);
    expect(summary.totalKcal).toBe(2350);
    expect(summary.remainingKcal).toBe(450);
    expect(summary.proteinPct).toBe(30.6);
    expect(summary.carbsPct).toBe(42.6);
    expect(summary.fatPct).toBe(26.8);
  });

  it("prefers explicitly logged kcal and keeps null targets as null", () => {
    const summary = calculateMacroSummary({
      proteinG: null,
      carbsG: null,
      fatG: null,
      kcal: 2100,
      targetKcal: null,
    });
    expect(summary.macroKcal).toBe(0);
    expect(summary.totalKcal).toBe(2100);
    expect(summary.remainingKcal).toBeNull();
    expect(summary.proteinPct).toBeNull();
  });
});

describe("weighted calisthenics (added_bodyweight_kg)", () => {
  it("stores bodyweight exercise load as addedBodyweightKg with weightKg null", () => {
    expect(splitBodyweightLoad({ isBodyweight: true, loadKg: 20 })).toEqual({
      weightKg: null,
      addedBodyweightKg: 20,
    });
    expect(splitBodyweightLoad({ isBodyweight: true, loadKg: null })).toEqual({
      weightKg: null,
      addedBodyweightKg: null,
    });
    expect(splitBodyweightLoad({ isBodyweight: false, loadKg: 100 })).toEqual({
      weightKg: 100,
      addedBodyweightKg: null,
    });
  });

  it("computes added-load e1RM for weighted pull-ups using the athlete bodyweight", () => {
    const result = calculateSetE1rm(
      {
        isWarmup: false,
        weightKg: null,
        addedBodyweightKg: 20,
        reps: 5,
        effortScale: "rir",
        effortValue: 1,
        reachedFailure: false,
      },
      { bodyweightKg: 80, formula: "epley" },
    );
    // (80 + 20) * (1 + 6 / 30) - 80 = 40
    expect(result.e1rmKg).toBe(40);
    expect(result.effectiveReps).toBe(6);
  });

  it("still respects the 12 effective reps precision cap (INV-05)", () => {
    const result = calculateSetE1rm(
      {
        isWarmup: false,
        weightKg: null,
        addedBodyweightKg: 10,
        reps: 11,
        effortScale: "rir",
        effortValue: 2,
        reachedFailure: false,
      },
      { bodyweightKg: 80 },
    );
    expect(result.e1rmKg).toBeNull();
    expect(result.outOfPrecisionRange).toBe(true);
  });

  it("formats weighted calisthenics hints from addedBodyweightKg in kg and lb", () => {
    const kgHint = buildPreviousSetHint(
      {
        weightKg: null,
        addedBodyweightKg: 20,
        reps: 6,
        effortValue: 1,
        reachedFailure: false,
      },
      "kg",
    );
    expect(kgHint?.displayWeight).toBe("20");
    expect(kgHint?.reps).toBe(6);

    const lbHint = buildPreviousSetHint(
      {
        weightKg: null,
        addedBodyweightKg: 20,
        reps: 6,
        effortValue: 1,
        reachedFailure: false,
      },
      "lb",
    );
    expect(lbHint?.displayWeight).toBe("44.09");
  });

  it("scores weighted calisthenics load progression using addedBodyweightKg", () => {
    const res = calculateExerciseNetProgression(
      [
        {
          setNumber: 1,
          isWarmup: false,
          limbSide: "both",
          weightKg: null,
          addedBodyweightKg: 22.5,
          reps: 5,
          effortScale: "rir",
          effortValue: 1,
          reachedFailure: false,
        },
      ],
      [
        {
          setNumber: 1,
          isWarmup: false,
          limbSide: "both",
          weightKg: null,
          addedBodyweightKg: 20,
          reps: 5,
          effortScale: "rir",
          effortValue: 1,
          reachedFailure: false,
        },
      ],
    );
    expect(res.pairs[0]?.loadDelta).toBe(1);
    expect(res.breakdown.score).toBe(1);
    expect(res.breakdown.improvements).toBe(1);
  });
});
