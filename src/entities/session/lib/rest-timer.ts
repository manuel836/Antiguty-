import {
  REST_TIMER_FALLBACK_SECONDS,
  UNILATERAL_FIRST_LIMB_DEFAULT_SECONDS,
  type LimbSide,
  type RestTimerCascadeReason,
} from "@/entities/session";

export interface RestTimerCascadeInput {
  isWarmup: boolean;
  isUnilateral: boolean;
  limbSide: LimbSide;
  oppositeLimbCompletedForSet: boolean;
  warmupRestSeconds: number | null;
  firstLimbRestSeconds: number | null;
  defaultUnilateralRestSeconds: number | null;
  exerciseTargetRestSeconds: number | null;
  userDefaultRestSeconds: number | null;
}

export interface RestTimerResolution {
  durationSeconds: number;
  reason: RestTimerCascadeReason;
}

export interface WallClockRestTimer {
  targetEndTimestamp: number;
  initialDurationSeconds: number;
  reason: RestTimerCascadeReason;
  exerciseName: string;
  status: "running" | "completed";
}

export const REST_CASCADE_LABELS: Record<RestTimerCascadeReason, string> = {
  warmup: "Post-calentamiento",
  unilateral_first_limb: "1ª extremidad unilateral",
  exercise_target: "Objetivo del ejercicio",
  user_default: "Descanso global",
  fallback_180: "Estándar 180 s",
};

/**
 * Resuelve la duración de descanso según cascada determinista de 5 prioridades (UC-01):
 * 1) warmup, 2) unilateral_first_limb, 3) exercise_target, 4) user_default, 5) fallback 180s.
 */
export function resolveRestTimerDuration(
  input: RestTimerCascadeInput,
): RestTimerResolution {
  if (input.isWarmup && input.warmupRestSeconds !== null) {
    return {
      durationSeconds: Math.max(0, input.warmupRestSeconds),
      reason: "warmup",
    };
  }

  if (
    input.isUnilateral &&
    input.limbSide !== "both" &&
    !input.oppositeLimbCompletedForSet
  ) {
    const firstLimbSeconds =
      input.firstLimbRestSeconds ??
      input.defaultUnilateralRestSeconds ??
      UNILATERAL_FIRST_LIMB_DEFAULT_SECONDS;
    return {
      durationSeconds: Math.max(0, firstLimbSeconds),
      reason: "unilateral_first_limb",
    };
  }

  if (input.exerciseTargetRestSeconds !== null) {
    return {
      durationSeconds: Math.max(0, input.exerciseTargetRestSeconds),
      reason: "exercise_target",
    };
  }

  if (input.userDefaultRestSeconds !== null) {
    return {
      durationSeconds: Math.max(0, input.userDefaultRestSeconds),
      reason: "user_default",
    };
  }

  return {
    durationSeconds: REST_TIMER_FALLBACK_SECONDS,
    reason: "fallback_180",
  };
}

export function startWallClockTimer(input: {
  durationSeconds: number;
  reason: RestTimerCascadeReason;
  exerciseName: string;
  nowMs?: number;
}): WallClockRestTimer {
  const now = input.nowMs ?? Date.now();
  const safeDuration = Math.max(0, input.durationSeconds);
  return {
    targetEndTimestamp: now + safeDuration * 1000,
    initialDurationSeconds: safeDuration,
    reason: input.reason,
    exerciseName: input.exerciseName,
    status: safeDuration === 0 ? "completed" : "running",
  };
}

/**
 * Calcula segundos restantes contra reloj de pared (inmune a throttling en segundo plano).
 */
export function getRemainingSeconds(
  timer: Pick<WallClockRestTimer, "targetEndTimestamp">,
  nowMs = Date.now(),
): number {
  const remainingMs = timer.targetEndTimestamp - nowMs;
  if (remainingMs <= 0) {
    return 0;
  }
  return Math.ceil(remainingMs / 1000);
}

export function adjustWallClockTimer(
  timer: WallClockRestTimer,
  deltaSeconds: number,
  nowMs = Date.now(),
): WallClockRestTimer {
  const nextEnd = timer.targetEndTimestamp + deltaSeconds * 1000;
  const remainingMs = nextEnd - nowMs;
  if (remainingMs <= 0) {
    return {
      ...timer,
      targetEndTimestamp: nowMs,
      status: "completed",
    };
  }
  return {
    ...timer,
    targetEndTimestamp: nextEnd,
    status: "running",
  };
}

export function formatRestClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}
