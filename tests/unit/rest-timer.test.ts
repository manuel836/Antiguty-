import { describe, expect, it } from "vitest";
import {
  adjustWallClockTimer,
  formatRestClock,
  getRemainingSeconds,
  resolveRestTimerDuration,
  startWallClockTimer,
} from "@/entities/session/lib/rest-timer";

describe("resolveRestTimerDuration (5-priority cascade, UC-01)", () => {
  it("prioritizes warmupRestSeconds over unilateral and exercise targets", () => {
    const result = resolveRestTimerDuration({
      isWarmup: true,
      isUnilateral: true,
      limbSide: "left",
      oppositeLimbCompletedForSet: false,
      warmupRestSeconds: 60,
      firstLimbRestSeconds: 180,
      defaultUnilateralRestSeconds: 150,
      exerciseTargetRestSeconds: 210,
      userDefaultRestSeconds: 120,
    });

    expect(result).toEqual({ durationSeconds: 60, reason: "warmup" });
  });

  it("falls through when isWarmup is true but warmupRestSeconds is null", () => {
    const result = resolveRestTimerDuration({
      isWarmup: true,
      isUnilateral: false,
      limbSide: "both",
      oppositeLimbCompletedForSet: true,
      warmupRestSeconds: null,
      firstLimbRestSeconds: null,
      defaultUnilateralRestSeconds: 180,
      exerciseTargetRestSeconds: 150,
      userDefaultRestSeconds: 120,
    });

    expect(result).toEqual({ durationSeconds: 150, reason: "exercise_target" });
  });

  it("uses unilateral_first_limb only on the first completed limb of a unilateral set", () => {
    const firstLimb = resolveRestTimerDuration({
      isWarmup: false,
      isUnilateral: true,
      limbSide: "left",
      oppositeLimbCompletedForSet: false,
      warmupRestSeconds: 60,
      firstLimbRestSeconds: 90,
      defaultUnilateralRestSeconds: 180,
      exerciseTargetRestSeconds: 150,
      userDefaultRestSeconds: 120,
    });
    expect(firstLimb).toEqual({
      durationSeconds: 90,
      reason: "unilateral_first_limb",
    });

    const firstLimbDefault = resolveRestTimerDuration({
      isWarmup: false,
      isUnilateral: true,
      limbSide: "right",
      oppositeLimbCompletedForSet: false,
      warmupRestSeconds: null,
      firstLimbRestSeconds: null,
      defaultUnilateralRestSeconds: 180,
      exerciseTargetRestSeconds: 150,
      userDefaultRestSeconds: 120,
    });
    expect(firstLimbDefault).toEqual({
      durationSeconds: 180,
      reason: "unilateral_first_limb",
    });

    const secondLimb = resolveRestTimerDuration({
      isWarmup: false,
      isUnilateral: true,
      limbSide: "right",
      oppositeLimbCompletedForSet: true,
      warmupRestSeconds: 60,
      firstLimbRestSeconds: 90,
      defaultUnilateralRestSeconds: 180,
      exerciseTargetRestSeconds: 150,
      userDefaultRestSeconds: 120,
    });
    expect(secondLimb).toEqual({
      durationSeconds: 150,
      reason: "exercise_target",
    });
  });

  it("resolves user_default when exercise target is null and fallback_180 when both are null", () => {
    expect(
      resolveRestTimerDuration({
        isWarmup: false,
        isUnilateral: false,
        limbSide: "both",
        oppositeLimbCompletedForSet: true,
        warmupRestSeconds: 60,
        firstLimbRestSeconds: null,
        defaultUnilateralRestSeconds: 180,
        exerciseTargetRestSeconds: null,
        userDefaultRestSeconds: 120,
      }),
    ).toEqual({ durationSeconds: 120, reason: "user_default" });

    expect(
      resolveRestTimerDuration({
        isWarmup: false,
        isUnilateral: false,
        limbSide: "both",
        oppositeLimbCompletedForSet: true,
        warmupRestSeconds: null,
        firstLimbRestSeconds: null,
        defaultUnilateralRestSeconds: 180,
        exerciseTargetRestSeconds: null,
        userDefaultRestSeconds: null,
      }),
    ).toEqual({ durationSeconds: 180, reason: "fallback_180" });
  });
});

describe("wall-clock timer drift immunity", () => {
  it("computes remaining seconds accurately against wall clock after simulated screen lock", () => {
    const startMs = 1_000_000;
    const timer = startWallClockTimer({
      durationSeconds: 120,
      reason: "exercise_target",
      exerciseName: "Barbell Squat",
      nowMs: startMs,
    });

    expect(timer.targetEndTimestamp).toBe(1_120_000);
    expect(getRemainingSeconds(timer, startMs + 75_300)).toBe(45);
    expect(getRemainingSeconds(timer, startMs + 125_000)).toBe(0);
  });

  it("adjusts targetEndTimestamp with +15 / -15 and marks completed at 0", () => {
    const startMs = 5_000_000;
    const timer = startWallClockTimer({
      durationSeconds: 60,
      reason: "warmup",
      exerciseName: "Barbell Squat",
      nowMs: startMs,
    });

    const extended = adjustWallClockTimer(timer, 15, startMs + 10_000);
    expect(getRemainingSeconds(extended, startMs + 10_000)).toBe(65);
    expect(extended.status).toBe("running");

    const clamped = adjustWallClockTimer(timer, -90, startMs + 10_000);
    expect(getRemainingSeconds(clamped, startMs + 10_000)).toBe(0);
    expect(clamped.status).toBe("completed");
  });

  it("formats MM:SS clocks cleanly with leading zeroes", () => {
    expect(formatRestClock(180)).toBe("03:00");
    expect(formatRestClock(65)).toBe("01:05");
    expect(formatRestClock(0)).toBe("00:00");
    expect(formatRestClock(-5)).toBe("00:00");
  });
});
