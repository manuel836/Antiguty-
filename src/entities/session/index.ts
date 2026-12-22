export type SessionStatus = "in_progress" | "paused" | "completed" | "abandoned";
export type LimbSide = "both" | "left" | "right";
export type EffortScale = "rir" | "rpe";

export const REST_TIMER_FALLBACK_SECONDS = 180;
export const UNILATERAL_FIRST_LIMB_DEFAULT_SECONDS = 180;

export interface SetPerformance {
  id: string;
  sessionId: string;
  exerciseId: string;
  exerciseOrder: number;
  setNumber: number;
  isWarmup: boolean;
  limbSide: LimbSide;
  weightKg: number | null;
  addedBodyweightKg: number | null;
  reps: number | null;
  effortScale: EffortScale | null;
  effortValue: number | null;
  reachedFailure: boolean;
  performedAt: string;
}

/**
 * Prioridades de la cascada del temporizador (UC-01).
 */
export type RestTimerCascadeReason =
  | "warmup"
  | "unilateral_first_limb"
  | "exercise_target"
  | "user_default"
  | "fallback_180";
