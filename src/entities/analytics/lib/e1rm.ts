import {
  E1RM_MAX_EFFECTIVE_REPS,
  type E1rmFormula,
} from "@/entities/analytics";
import type { EffortScale, SetPerformance } from "@/entities/session";

export interface SetE1rmInput {
  isWarmup: boolean;
  weightKg: number | null;
  addedBodyweightKg?: number | null;
  reps: number | null;
  effortScale: EffortScale | null;
  effortValue: number | null;
  reachedFailure: boolean;
}

export interface SetE1rmOptions {
  formula?: E1rmFormula;
  bodyweightKg?: number | null;
}

export interface SetE1rmResult {
  e1rmKg: number | null;
  effectiveReps: number | null;
  outOfPrecisionRange: boolean;
  formula: E1rmFormula;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Convierte el esfuerzo registrado en repeticiones en reserva (RIR >= 0).
 * Preserva null cuando no se registró esfuerzo ni fallo (INV-04).
 */
export function resolveSetReserveRir(
  effort: Pick<SetPerformance, "effortScale" | "effortValue" | "reachedFailure">,
): number | null {
  if (effort.reachedFailure) {
    return 0;
  }
  if (effort.effortValue === null) {
    return null;
  }
  if (effort.effortScale === "rpe") {
    return Math.max(0, 10 - effort.effortValue);
  }
  return Math.max(0, effort.effortValue);
}

/**
 * Estima 1RM submáximo ajustado por RIR/RPE (Epley, Brzycki, Lander o media conservadora).
 * Excluye calentamientos (INV-03), nulos de peso/reps (INV-04) y n > 12 (INV-05).
 */
export function calculateSetE1rm(
  set: SetE1rmInput,
  options: SetE1rmOptions = {},
): SetE1rmResult {
  const formula: E1rmFormula = options.formula ?? "conservative_mean";

  if (set.isWarmup || set.reps === null || set.reps <= 0) {
    return {
      e1rmKg: null,
      effectiveReps: null,
      outOfPrecisionRange: false,
      formula,
    };
  }

  const isWeightedBodyweight =
    set.weightKg === null &&
    set.addedBodyweightKg !== undefined &&
    set.addedBodyweightKg !== null;

  const effectiveLoadKg = isWeightedBodyweight
    ? (options.bodyweightKg ?? 0) + (set.addedBodyweightKg ?? 0)
    : set.weightKg;

  if (effectiveLoadKg === null || effectiveLoadKg <= 0) {
    return {
      e1rmKg: null,
      effectiveReps: null,
      outOfPrecisionRange: false,
      formula,
    };
  }

  // Si no se registró esfuerzo, se usa RIR = 0 de forma conservadora sin mutar la serie.
  const reserveRir = resolveSetReserveRir(set) ?? 0;
  const effectiveReps = set.reps + reserveRir;

  if (effectiveReps > E1RM_MAX_EFFECTIVE_REPS) {
    return {
      e1rmKg: null,
      effectiveReps,
      outOfPrecisionRange: true,
      formula,
    };
  }

  let estimatedTotalKg: number;
  if (effectiveReps <= 1) {
    estimatedTotalKg = effectiveLoadKg;
  } else {
    const epley = effectiveLoadKg * (1 + effectiveReps / 30);
    const brzycki = effectiveLoadKg * (36 / (37 - effectiveReps));
    const lander =
      (100 * effectiveLoadKg) / (101.3 - 2.67123 * effectiveReps);

    switch (formula) {
      case "epley":
        estimatedTotalKg = epley;
        break;
      case "brzycki":
        estimatedTotalKg = brzycki;
        break;
      case "lander":
        estimatedTotalKg = lander;
        break;
      case "conservative_mean":
      default:
        estimatedTotalKg = (epley + brzycki + lander) / 3;
        break;
    }
  }

  const finalKg = isWeightedBodyweight
    ? estimatedTotalKg - (options.bodyweightKg ?? 0)
    : estimatedTotalKg;

  return {
    e1rmKg: roundTwo(finalKg),
    effectiveReps,
    outOfPrecisionRange: false,
    formula,
  };
}

export function findPeakE1rm<T extends SetE1rmInput>(
  sets: readonly T[],
  options: SetE1rmOptions = {},
): { set: T; e1rmKg: number; effectiveReps: number; formula: E1rmFormula } | null {
  let best: {
    set: T;
    e1rmKg: number;
    effectiveReps: number;
    formula: E1rmFormula;
  } | null = null;

  for (const item of sets) {
    const res = calculateSetE1rm(item, options);
    if (res.e1rmKg === null || res.effectiveReps === null) {
      continue;
    }
    if (!best || res.e1rmKg > best.e1rmKg) {
      best = {
        set: item,
        e1rmKg: res.e1rmKg,
        effectiveReps: res.effectiveReps,
        formula: res.formula,
      };
    }
  }

  return best;
}
