/**
 * Límite matemático de precisión para estimaciones submáximas de 1RM (INV-05).
 */
export const E1RM_MAX_EFFECTIVE_REPS = 12;

export const PRIMARY_MUSCLE_CREDIT = 1.0;
export const SECONDARY_MUSCLE_CREDIT = 0.5;

export type E1rmFormula = "conservative_mean" | "epley" | "brzycki" | "lander";

export const E1RM_FORMULA_LABELS: Record<E1rmFormula, string> = {
  conservative_mean: "Media conservadora",
  epley: "Epley",
  brzycki: "Brzycki",
  lander: "Lander",
};

export interface NetProgressionBreakdown {
  score: number;
  improvements: number;
  regressions: number;
  unchanged: number;
}
