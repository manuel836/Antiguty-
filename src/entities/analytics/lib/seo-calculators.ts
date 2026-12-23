import type { E1rmFormula } from "@/entities/analytics";
import { calculateSetE1rm } from "@/entities/analytics/lib/e1rm";
import {
  ALL_CANONICAL_MUSCLE_KEYS,
  MUSCLE_CATALOG_METADATA,
  type CanonicalMuscleKey,
} from "@/entities/analytics/lib/muscle-analytics";
import {
  kgToLb,
  lbToKg,
  roundToEquipmentIncrement,
  type WeightUnit,
} from "@/shared/lib/units";

export interface OneRmPercentageRow {
  percent: number;
  exactLoad: number;
  roundedLoad: number;
  estimatedReps: number;
}

export type SeoOneRmResult =
  | { state: "empty" }
  | { state: "error"; message: string }
  | {
      state: "ok";
      unit: WeightUnit;
      formula: E1rmFormula;
      effectiveReps: number;
      estimated1RmKg: number;
      estimated1RmDisplay: number;
      percentages: OneRmPercentageRow[];
    };

const PERCENT_STEPS = [100, 95, 90, 87.5, 85, 80, 75, 70, 65, 60] as const;

export function calculateSeoOneRmTable(input: {
  weight: number | null;
  reps: number | null;
  rir: number;
  unit: WeightUnit;
  formula: E1rmFormula;
}): SeoOneRmResult {
  if (input.weight === null || input.reps === null) {
    return { state: "empty" };
  }
  if (!Number.isFinite(input.weight) || input.weight <= 0) {
    return { state: "error", message: "Introduce una carga mayor que 0." };
  }
  if (!Number.isFinite(input.reps) || input.reps < 1) {
    return { state: "error", message: "Las repeticiones deben ser al menos 1." };
  }
  if (!Number.isFinite(input.rir) || input.rir < 0 || input.rir > 10) {
    return { state: "error", message: "El RIR debe estar entre 0 y 10." };
  }

  const weightKg = input.unit === "lb" ? (lbToKg(input.weight) ?? 0) : input.weight;
  const result = calculateSetE1rm(
    {
      isWarmup: false,
      weightKg,
      reps: Math.round(input.reps),
      effortScale: "rir",
      effortValue: input.rir,
      reachedFailure: false,
    },
    { formula: input.formula },
  );

  if (result.outOfPrecisionRange) {
    return {
      state: "error",
      message:
        "Fuera de rango de precisión (INV-05): reps + RIR debe ser <= 12 repeticiones efectivas.",
    };
  }
  if (result.e1rmKg === null || result.effectiveReps === null) {
    return { state: "error", message: "No se pudo estimar el 1RM con esos valores." };
  }

  const estimated1RmDisplay =
    input.unit === "lb"
      ? (kgToLb(result.e1rmKg) ?? result.e1rmKg)
      : result.e1rmKg;
  const stepIncrement = input.unit === "lb" ? 5 : 2.5;

  const percentages: OneRmPercentageRow[] = PERCENT_STEPS.map((percent) => {
    const exactLoad = Math.round(estimated1RmDisplay * (percent / 100) * 100) / 100;
    const roundedLoad = roundToEquipmentIncrement(exactLoad, stepIncrement);
    const estimatedReps =
      percent >= 100 ? 1 : Math.max(1, Math.round(30 * (100 / percent - 1)));
    return {
      percent,
      exactLoad,
      roundedLoad,
      estimatedReps,
    };
  });

  return {
    state: "ok",
    unit: input.unit,
    formula: input.formula,
    effectiveReps: result.effectiveReps,
    estimated1RmKg: result.e1rmKg,
    estimated1RmDisplay,
    percentages,
  };
}

export interface PlateCount {
  plateWeight: number;
  count: number;
}

export type BarbellPlateResult =
  | { state: "empty" }
  | { state: "error"; message: string }
  | {
      state: "ok";
      unit: WeightUnit;
      barWeight: number;
      perSideWeight: number;
      perSidePlates: PlateCount[];
      achievedWeight: number;
      unloadedRemainder: number;
    };

const STANDARD_PLATES: Record<WeightUnit, number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
};

export function calculateBarbellPlateLoad(input: {
  targetWeight: number | null;
  barWeight: number;
  unit: WeightUnit;
}): BarbellPlateResult {
  if (input.targetWeight === null) {
    return { state: "empty" };
  }
  if (!Number.isFinite(input.barWeight) || input.barWeight <= 0) {
    return { state: "error", message: "El peso de la barra debe ser mayor que 0." };
  }
  if (!Number.isFinite(input.targetWeight) || input.targetWeight < input.barWeight) {
    return {
      state: "error",
      message: "El peso objetivo debe ser mayor o igual al peso de la barra.",
    };
  }

  // Trabajar en centésimas enteras evita deriva de punto flotante (ej. 1.25 / 2.5).
  const perSideCents = Math.round(((input.targetWeight - input.barWeight) / 2) * 100);
  let remainingCents = perSideCents;
  const perSidePlates: PlateCount[] = [];

  for (const plate of STANDARD_PLATES[input.unit]) {
    const plateCents = Math.round(plate * 100);
    if (remainingCents >= plateCents) {
      const count = Math.floor(remainingCents / plateCents);
      perSidePlates.push({ plateWeight: plate, count });
      remainingCents -= count * plateCents;
    }
  }

  const loadedPerSide = (perSideCents - remainingCents) / 100;
  const achievedWeight = Math.round((input.barWeight + loadedPerSide * 2) * 100) / 100;
  const unloadedRemainder = Math.round(((remainingCents * 2) / 100) * 100) / 100;

  return {
    state: "ok",
    unit: input.unit,
    barWeight: input.barWeight,
    perSideWeight: Math.round((perSideCents / 100) * 100) / 100,
    perSidePlates,
    achievedWeight,
    unloadedRemainder,
  };
}

export interface VolumeCalculatorEntry {
  id: string;
  label: string;
  primaryMuscle: CanonicalMuscleKey;
  secondaryMuscles: CanonicalMuscleKey[];
  weeklySets: number;
}

export interface WeeklyVolumeRow {
  muscleKey: CanonicalMuscleKey;
  label: string;
  primarySets: number;
  secondarySets: number;
  effectiveSets: number;
  status: "sin_estimulo" | "mantenimiento" | "optimo" | "alto";
}

export function calculateWeeklyVolumeCalculator(
  entries: readonly VolumeCalculatorEntry[],
): WeeklyVolumeRow[] {
  const accum = new Map<
    CanonicalMuscleKey,
    { primarySets: number; secondarySets: number }
  >();

  for (const key of ALL_CANONICAL_MUSCLE_KEYS) {
    accum.set(key, { primarySets: 0, secondarySets: 0 });
  }

  for (const entry of entries) {
    const safeSets = Math.max(0, Number.isFinite(entry.weeklySets) ? entry.weeklySets : 0);
    if (safeSets === 0) {
      continue;
    }
    const primaryBucket = accum.get(entry.primaryMuscle);
    if (primaryBucket) {
      primaryBucket.primarySets += safeSets;
    }
    const uniqueSecondaries = new Set(
      entry.secondaryMuscles.filter((m) => m !== entry.primaryMuscle),
    );
    for (const sec of uniqueSecondaries) {
      const secBucket = accum.get(sec);
      if (secBucket) {
        secBucket.secondarySets += safeSets;
      }
    }
  }

  return ALL_CANONICAL_MUSCLE_KEYS.map((key) => {
    const bucket = accum.get(key) ?? { primarySets: 0, secondarySets: 0 };
    const effectiveSets =
      Math.round((bucket.primarySets + bucket.secondarySets * 0.5) * 10) / 10;
    let status: WeeklyVolumeRow["status"] = "sin_estimulo";
    if (effectiveSets > 16) {
      status = "alto";
    } else if (effectiveSets >= 4) {
      status = "optimo";
    } else if (effectiveSets > 0) {
      status = "mantenimiento";
    }
    return {
      muscleKey: key,
      label: MUSCLE_CATALOG_METADATA[key].label,
      primarySets: bucket.primarySets,
      secondarySets: bucket.secondarySets,
      effectiveSets,
      status,
    };
  }).sort((a, b) => b.effectiveSets - a.effectiveSets || a.label.localeCompare(b.label));
}
