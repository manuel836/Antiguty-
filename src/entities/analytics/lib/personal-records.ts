import type { E1rmFormula } from "@/entities/analytics";
import {
  findPeakE1rm,
  type SetE1rmInput,
  type SetE1rmOptions,
} from "@/entities/analytics/lib/e1rm";

export const REP_RANGE_BRACKETS = ["1", "3-5", "6-8", "9-12", "13+"] as const;
export type RepRangeBracket = (typeof REP_RANGE_BRACKETS)[number];

export interface PersonalRecordEntry<T extends SetE1rmInput> {
  bracket: RepRangeBracket;
  weightKg: number;
  reps: number;
  set: T;
}

export interface PersonalRecordsReport<T extends SetE1rmInput> {
  byBracket: Partial<Record<RepRangeBracket, PersonalRecordEntry<T>>>;
  peakE1rm: {
    set: T;
    e1rmKg: number;
    effectiveReps: number;
    formula: E1rmFormula;
  } | null;
}

function classifyBracket(reps: number): RepRangeBracket | null {
  if (reps === 1) {
    return "1";
  }
  if (reps >= 2 && reps <= 5) {
    return "3-5";
  }
  if (reps >= 6 && reps <= 8) {
    return "6-8";
  }
  if (reps >= 9 && reps <= 12) {
    return "9-12";
  }
  if (reps >= 13) {
    return "13+";
  }
  return null;
}

/**
 * Calcula los mejores registros por rango de repeticiones y el pico global de e1RM
 * excluyendo calentamientos (INV-03) y series n > 12 en e1RM (INV-05).
 */
export function computePersonalRecordsByRange<T extends SetE1rmInput>(
  sets: readonly T[],
  options: SetE1rmOptions = {},
): PersonalRecordsReport<T> {
  const byBracket: Partial<Record<RepRangeBracket, PersonalRecordEntry<T>>> = {};

  for (const item of sets) {
    if (item.isWarmup || item.weightKg === null || item.reps === null || item.reps <= 0) {
      continue;
    }
    const bracket = classifyBracket(item.reps);
    if (!bracket) {
      continue;
    }
    const existing = byBracket[bracket];
    if (
      !existing ||
      item.weightKg > existing.weightKg ||
      (item.weightKg === existing.weightKg && item.reps > existing.reps)
    ) {
      byBracket[bracket] = {
        bracket,
        weightKg: item.weightKg,
        reps: item.reps,
        set: item,
      };
    }
  }

  return {
    byBracket,
    peakE1rm: findPeakE1rm(sets, options),
  };
}
