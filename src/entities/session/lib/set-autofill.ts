import type { EffortScale, LimbSide, SetPerformance } from "@/entities/session";
import { kgToLb, lbToKg, type WeightUnit } from "@/shared/lib/units";

export interface SetDraftInput {
  weightInput: string;
  repsInput: string;
  effortInput: string;
  reachedFailure: boolean;
}

export interface PreviousSetHint {
  displayWeight: string | null;
  reps: number | null;
  effortValue: number | null;
  reachedFailure: boolean;
}

export interface ParsedSetValues {
  weightKg: number | null;
  reps: number | null;
  effortScale: EffortScale | null;
  effortValue: number | null;
  reachedFailure: boolean;
}

/**
 * Busca la serie de trabajo previa comparable respetando lado unilateral (INV-03, INV-07).
 */
export function findPreviousComparableSet<
  T extends Pick<SetPerformance, "setNumber" | "isWarmup" | "limbSide">,
>(previousSets: readonly T[], targetSetNumber: number, limbSide: LimbSide): T | null {
  return (
    previousSets.find(
      (item) =>
        !item.isWarmup &&
        item.setNumber === targetSetNumber &&
        item.limbSide === limbSide,
    ) ?? null
  );
}

/**
 * Convierte un registro previo en kg a un hint legible en la unidad actual (INV-04).
 */
export function buildPreviousSetHint<
  T extends Pick<SetPerformance, "weightKg" | "reps" | "effortValue" | "reachedFailure"> & {
    addedBodyweightKg?: number | null;
  },
>(previousSet: T | null, unit: WeightUnit): PreviousSetHint | null {
  if (!previousSet) {
    return null;
  }
  const effectiveKg = previousSet.weightKg ?? previousSet.addedBodyweightKg ?? null;
  const converted =
    effectiveKg === null
      ? null
      : unit === "lb"
        ? kgToLb(effectiveKg)
        : effectiveKg;
  const displayWeight =
    converted === null
      ? null
      : Number.isInteger(converted)
        ? converted.toString()
        : Number(converted.toFixed(2)).toString();

  return {
    displayWeight,
    reps: previousSet.reps,
    effortValue: previousSet.effortValue,
    reachedFailure: previousSet.reachedFailure,
  };
}

/**
 * Autorrelleno no destructivo (AC-01.1): rellena únicamente celdas vacías
 * sin sobrescribir lo que el atleta ya escribió.
 */
export function autofillSetDraft(
  draft: SetDraftInput,
  hint: PreviousSetHint | null,
): SetDraftInput {
  if (!hint) {
    return draft;
  }

  const nextWeight =
    draft.weightInput.trim().length > 0
      ? draft.weightInput
      : (hint.displayWeight ?? "");

  const nextReps =
    draft.repsInput.trim().length > 0
      ? draft.repsInput
      : hint.reps !== null
        ? hint.reps.toString()
        : "";

  const hasEffort = draft.effortInput.trim().length > 0 || draft.reachedFailure;
  let nextEffort = draft.effortInput;
  let nextFailure = draft.reachedFailure;

  if (!hasEffort) {
    if (hint.reachedFailure) {
      nextEffort = "F";
      nextFailure = true;
    } else if (hint.effortValue !== null) {
      nextEffort = hint.effortValue.toString();
      nextFailure = false;
    }
  }

  return {
    weightInput: nextWeight,
    repsInput: nextReps,
    effortInput: nextEffort,
    reachedFailure: nextFailure,
  };
}

/**
 * Parsea la entrada del formulario preservando NULL estricto para campos vacíos (INV-04).
 */
export function parseSetDraftToKg(
  draft: SetDraftInput,
  unit: WeightUnit,
  preferredScale: EffortScale,
): ParsedSetValues {
  const cleanWeight = draft.weightInput.trim().replace(",", ".");
  let weightKg: number | null = null;
  if (cleanWeight.length > 0) {
    const num = Number(cleanWeight);
    if (Number.isFinite(num) && num >= 0) {
      weightKg = unit === "lb" ? lbToKg(num) : Math.round(num * 1000) / 1000;
    }
  }

  const cleanReps = draft.repsInput.trim();
  let reps: number | null = null;
  if (cleanReps.length > 0) {
    const num = Number.parseInt(cleanReps, 10);
    if (Number.isFinite(num) && num >= 0) {
      reps = num;
    }
  }

  const cleanEffort = draft.effortInput.trim().toUpperCase().replace(",", ".");
  let effortScale: EffortScale | null = null;
  let effortValue: number | null = null;
  let reachedFailure = draft.reachedFailure;

  if (cleanEffort === "F") {
    reachedFailure = true;
    effortScale = preferredScale;
    effortValue = preferredScale === "rpe" ? 10 : 0;
  } else if (cleanEffort === "-" || cleanEffort.length === 0) {
    if (reachedFailure) {
      effortScale = preferredScale;
      effortValue = preferredScale === "rpe" ? 10 : 0;
    }
  } else {
    const num = Number(cleanEffort);
    if (Number.isFinite(num) && num >= 0 && num <= 10) {
      effortScale = preferredScale;
      effortValue = Math.round(num * 10) / 10;
      reachedFailure = preferredScale === "rpe" ? effortValue === 10 : effortValue === 0;
    }
  }

  return {
    weightKg,
    reps,
    effortScale,
    effortValue,
    reachedFailure,
  };
}

export function formatEffortHint(
  hint: PreviousSetHint | null,
  scale: EffortScale,
  masked: boolean,
): string {
  if (masked) {
    return "••";
  }
  if (!hint) {
    return scale.toUpperCase();
  }
  if (hint.reachedFailure) {
    return "F";
  }
  if (hint.effortValue === null) {
    return "-";
  }
  return hint.effortValue.toString();
}
