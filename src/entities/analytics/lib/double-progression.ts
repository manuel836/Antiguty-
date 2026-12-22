import type { SetPerformance } from "@/entities/session";
import { resolveSetReserveRir } from "@/entities/analytics/lib/e1rm";
import { roundToEquipmentIncrement } from "@/shared/lib/units";

export type DoubleProgressionAction =
  | "increase_load"
  | "add_reps"
  | "consolidate";

export interface DoubleProgressionConfig {
  repMin: number;
  repMax: number;
  weightIncrementKg: number;
  minRirToAdvance?: number;
}

export interface DoubleProgressionSuggestion {
  action: DoubleProgressionAction;
  deltaWeightKg: number;
  suggestedWeightKg: number;
  suggestedReps: number;
  reason: string;
}

/**
 * Sugerencia determinista de Doble Progresión 100% offline (AC-02.2, INV-03, INV-04).
 * Opera únicamente sobre series de trabajo de la sesión previa más reciente.
 */
export function computeDoubleProgressionSuggestion(
  previousSets: readonly Pick<
    SetPerformance,
    "isWarmup" | "weightKg" | "reps" | "effortScale" | "effortValue" | "reachedFailure"
  >[],
  config: DoubleProgressionConfig,
): DoubleProgressionSuggestion | null {
  const workingSets = previousSets.filter(
    (item) =>
      !item.isWarmup &&
      item.weightKg !== null &&
      item.reps !== null &&
      item.reps > 0,
  );
  if (workingSets.length === 0) {
    return null;
  }

  const minRir = config.minRirToAdvance ?? 1;
  const maxWeightKg = Math.max(...workingSets.map((s) => s.weightKg as number));
  const minReps = Math.min(...workingSets.map((s) => s.reps as number));

  const allAtTopReps = workingSets.every((s) => (s.reps as number) >= config.repMax);
  const allMetReserve = workingSets.every((s) => {
    if (s.reachedFailure) {
      return minRir <= 0;
    }
    const rir = resolveSetReserveRir(s);
    // Si no se registró esfuerzo, exigimos consolidar solo si minRir > 0?
    // Por seguridad conservadora, tratamos null como RIR >= minRir falso.
    return rir !== null && rir >= minRir;
  });

  if (allAtTopReps && allMetReserve && config.weightIncrementKg > 0) {
    const nextWeight = roundToEquipmentIncrement(
      maxWeightKg + config.weightIncrementKg,
      config.weightIncrementKg,
    );
    return {
      action: "increase_load",
      deltaWeightKg: Math.round((nextWeight - maxWeightKg) * 1000) / 1000,
      suggestedWeightKg: nextWeight,
      suggestedReps: config.repMin,
      reason: `Todas las series completadas en ${config.repMax} reps con RIR >= ${minRir}.`,
    };
  }

  if (allAtTopReps && !allMetReserve) {
    return {
      action: "consolidate",
      deltaWeightKg: 0,
      suggestedWeightKg: maxWeightKg,
      suggestedReps: config.repMax,
      reason: `Completaste ${config.repMax} reps; consolida con RIR >= ${minRir} antes de subir carga.`,
    };
  }

  const targetReps = Math.min(config.repMax, Math.max(config.repMin, minReps + 1));
  return {
    action: "add_reps",
    deltaWeightKg: 0,
    suggestedWeightKg: maxWeightKg,
    suggestedReps: targetReps,
    reason: `Mantén la carga y apunta a ${targetReps} reps dentro del rango ${config.repMin}-${config.repMax}.`,
  };
}
