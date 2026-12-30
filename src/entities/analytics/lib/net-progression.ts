import type { NetProgressionBreakdown } from "@/entities/analytics";
import type { LimbSide, SetPerformance } from "@/entities/session";
import { resolveSetReserveRir } from "@/entities/analytics/lib/e1rm";

export type NetProgressionSetInput = Pick<
  SetPerformance,
  | "setNumber"
  | "isWarmup"
  | "limbSide"
  | "weightKg"
  | "reps"
  | "effortScale"
  | "effortValue"
  | "reachedFailure"
> & {
  addedBodyweightKg?: number | null;
};

export interface NetProgressionSetPair {
  limbSide: LimbSide;
  setNumber: number;
  loadDelta: -1 | 0 | 1;
  repsDelta: -1 | 0 | 1;
  effortDelta: -1 | 0 | 1;
  netDelta: number;
}

export interface ExerciseNetProgressionResult {
  pairs: NetProgressionSetPair[];
  breakdown: NetProgressionBreakdown;
  byLimb: Partial<Record<LimbSide, NetProgressionBreakdown>>;
}

function emptyBreakdown(): NetProgressionBreakdown {
  return { score: 0, improvements: 0, regressions: 0, unchanged: 0 };
}

function compareHigherIsBetter(
  current: number | null,
  previous: number | null,
): -1 | 0 | 1 {
  if (current === null || previous === null) {
    return 0;
  }
  if (current > previous) {
    return 1;
  }
  if (current < previous) {
    return -1;
  }
  return 0;
}

function accumulate(target: NetProgressionBreakdown, delta: -1 | 0 | 1): void {
  target.score += delta;
  if (delta === 1) {
    target.improvements += 1;
  } else if (delta === -1) {
    target.regressions += 1;
  } else {
    target.unchanged += 1;
  }
}

/**
 * Calcula Progresión Neta secuencial emparejando series de trabajo i con i previa
 * y separando lados unilaterales left/right de forma independiente (AC-02.1, INV-03, INV-04, INV-07).
 */
export function calculateExerciseNetProgression(
  currentSets: readonly NetProgressionSetInput[],
  previousSets: readonly NetProgressionSetInput[],
): ExerciseNetProgressionResult {
  const prevByKey = new Map<string, NetProgressionSetInput>();
  for (const prev of previousSets) {
    if (prev.isWarmup) {
      continue;
    }
    prevByKey.set(`${prev.limbSide}:${prev.setNumber}`, prev);
  }

  const pairs: NetProgressionSetPair[] = [];
  const total = emptyBreakdown();
  const byLimb: Partial<Record<LimbSide, NetProgressionBreakdown>> = {};

  for (const cur of currentSets) {
    if (cur.isWarmup) {
      continue;
    }
    const prev = prevByKey.get(`${cur.limbSide}:${cur.setNumber}`);
    if (!prev) {
      continue;
    }

    const curLoad = cur.weightKg ?? cur.addedBodyweightKg ?? null;
    const prevLoad = prev.weightKg ?? prev.addedBodyweightKg ?? null;
    const loadDelta = compareHigherIsBetter(curLoad, prevLoad);
    const repsDelta = compareHigherIsBetter(cur.reps, prev.reps);
    const curRir = resolveSetReserveRir(cur);
    const prevRir = resolveSetReserveRir(prev);
    const effortDelta = compareHigherIsBetter(curRir, prevRir);

    pairs.push({
      limbSide: cur.limbSide,
      setNumber: cur.setNumber,
      loadDelta,
      repsDelta,
      effortDelta,
      netDelta: loadDelta + repsDelta + effortDelta,
    });

    const limbTarget = byLimb[cur.limbSide] ?? emptyBreakdown();
    byLimb[cur.limbSide] = limbTarget;

    for (const d of [loadDelta, repsDelta, effortDelta] as const) {
      accumulate(total, d);
      accumulate(limbTarget, d);
    }
  }

  return { pairs, breakdown: total, byLimb };
}

export function calculateSessionNetProgression(
  breakdowns: readonly NetProgressionBreakdown[],
): NetProgressionBreakdown {
  return breakdowns.reduce<NetProgressionBreakdown>(
    (acc, item) => ({
      score: acc.score + item.score,
      improvements: acc.improvements + item.improvements,
      regressions: acc.regressions + item.regressions,
      unchanged: acc.unchanged + item.unchanged,
    }),
    emptyBreakdown(),
  );
}
