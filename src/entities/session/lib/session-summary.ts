import type { SetPerformance } from "@/entities/session";

export interface SessionSummary {
  totalRecordedSets: number;
  warmupSetCount: number;
  workingSetCount: number;
  workingVolumeKg: number;
  bestWorkingWeightKg: number | null;
  countsAsCompletedSession: boolean;
}

/**
 * Resume una sesión aplicando INV-03: las series de calentamiento se excluyen
 * estrictamente del volumen total, conteo de trabajo y carga máxima, aunque una
 * sesión con solo calentamientos sí cuenta como completada al finalizar.
 */
export function summarizeSessionSets<
  T extends Pick<SetPerformance, "isWarmup" | "weightKg" | "reps">,
>(sets: readonly T[]): SessionSummary {
  let warmupSetCount = 0;
  let workingSetCount = 0;
  let workingVolumeKg = 0;
  let bestWorkingWeightKg: number | null = null;

  for (const setItem of sets) {
    if (setItem.isWarmup) {
      warmupSetCount += 1;
      continue;
    }

    workingSetCount += 1;
    if (setItem.weightKg !== null) {
      if (bestWorkingWeightKg === null || setItem.weightKg > bestWorkingWeightKg) {
        bestWorkingWeightKg = setItem.weightKg;
      }
      if (setItem.reps !== null && setItem.reps > 0) {
        workingVolumeKg += setItem.weightKg * setItem.reps;
      }
    }
  }

  return {
    totalRecordedSets: sets.length,
    warmupSetCount,
    workingSetCount,
    workingVolumeKg: Math.round(workingVolumeKg * 1000) / 1000,
    bestWorkingWeightKg,
    countsAsCompletedSession: sets.length > 0,
  };
}
