import { getAnatomicalCoverage, type ExerciseSummary } from "@/entities/exercise";
import type { TrainingLimitation } from "@/entities/limitation";
import { normalizeMuscleKey } from "@/entities/analytics/lib/muscle-analytics";

export const CANONICAL_JOINT_LABELS: Record<string, string> = {
  shoulder: "Hombro",
  elbow: "Codo",
  knee: "Rodilla",
  hip: "Cadera",
  lumbar: "Zona lumbar",
  ankle: "Tobillo",
  cervical: "Cervical / cuello",
  wrist: "Muñeca",
};

const JOINT_ALIASES: Record<string, string> = {
  shoulder: "shoulder",
  shoulders: "shoulder",
  hombro: "shoulder",
  hombros: "shoulder",
  elbow: "elbow",
  codo: "elbow",
  knee: "knee",
  rodilla: "knee",
  hip: "hip",
  cadera: "hip",
  lumbar: "lumbar",
  "lower back": "lumbar",
  lower_back: "lumbar",
  espalda: "lumbar",
  ankle: "ankle",
  tobillo: "ankle",
  cervical: "cervical",
  neck: "cervical",
  cuello: "cervical",
  wrist: "wrist",
  "muñeca": "wrist",
  muneca: "wrist",
};

export function normalizeAnatomicalTarget(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  return JOINT_ALIASES[cleaned] ?? cleaned;
}

export type ExerciseSafetyStatus =
  | "safe"
  | "caution"
  | "avoid"
  | "coverage_unknown";

export interface ExerciseLimitationEvaluation {
  status: ExerciseSafetyStatus;
  matchingLimitations: TrainingLimitation[];
  reasons: string[];
}

export interface SmartSwapCandidate<T extends ExerciseSummary> {
  exercise: T;
  evaluation: ExerciseLimitationEvaluation;
  relevanceScore: number;
}

export interface SmartSwapResult<T extends ExerciseSummary> {
  visibleCandidates: SmartSwapCandidate<T>[];
  hiddenAvoidCount: number;
}

function limitationMatchesExercise(
  limitation: TrainingLimitation,
  exercise: ExerciseSummary,
): boolean {
  const rawTarget = limitation.targetValue.trim().toLowerCase();
  if (!rawTarget) {
    return false;
  }

  switch (limitation.targetType) {
    case "exercise":
      return (
        exercise.id.toLowerCase() === rawTarget ||
        exercise.slug.toLowerCase() === rawTarget ||
        exercise.name.toLowerCase().includes(rawTarget)
      );
    case "movement_pattern":
      return (
        exercise.movementPattern !== null &&
        exercise.movementPattern.toLowerCase() === rawTarget
      );
    case "joint": {
      const normalizedTarget = normalizeAnatomicalTarget(rawTarget);
      return exercise.jointsInvolved.some(
        (joint) => normalizeAnatomicalTarget(joint) === normalizedTarget,
      );
    }
    case "muscle": {
      const targetKey = normalizeMuscleKey(rawTarget);
      const muscles = [...exercise.primaryMuscles, ...exercise.secondaryMuscles];
      return muscles.some((muscle) => {
        if (muscle.toLowerCase() === rawTarget) {
          return true;
        }
        return targetKey !== null && normalizeMuscleKey(muscle) === targetKey;
      });
    }
    default:
      return false;
  }
}

/**
 * Evalúa un ejercicio contra limitaciones activas (active/recovering).
 * Aplica INV-06: si faltan metadatos anatómicos completos y existe alguna
 * limitación activa, clasifica como coverage_unknown y NUNCA como "safe".
 */
export function evaluateExerciseLimitation(
  exercise: ExerciseSummary,
  limitations: readonly TrainingLimitation[],
): ExerciseLimitationEvaluation {
  const activeLimitations = limitations.filter(
    (item) => item.status === "active" || item.status === "recovering",
  );
  if (activeLimitations.length === 0) {
    return { status: "safe", matchingLimitations: [], reasons: [] };
  }

  const coverage = getAnatomicalCoverage(exercise);
  const matching = activeLimitations.filter((limitation) =>
    limitationMatchesExercise(limitation, exercise),
  );

  if (matching.length > 0) {
    const hasAvoid = matching.some((item) => item.severity === "avoid");
    return {
      status: hasAvoid ? "avoid" : "caution",
      matchingLimitations: matching,
      reasons: matching.map((item) => {
        const label =
          item.targetType === "joint"
            ? (CANONICAL_JOINT_LABELS[normalizeAnatomicalTarget(item.targetValue)] ??
              item.targetValue)
            : item.targetValue;
        return `${item.title} (${label})`;
      }),
    };
  }

  if (coverage === "coverage_unknown") {
    return {
      status: "coverage_unknown",
      matchingLimitations: [],
      reasons: ["Cobertura desconocida: faltan metadatos anatómicos completos (INV-06)."],
    };
  }

  return { status: "safe", matchingLimitations: [], reasons: [] };
}

const SAFETY_RANK: Record<ExerciseSafetyStatus, number> = {
  safe: 0,
  caution: 1,
  coverage_unknown: 2,
  avoid: 3,
};

function computeSimilarityScore(
  source: ExerciseSummary,
  candidate: ExerciseSummary,
): number {
  let score = 0;
  const sourcePrimary = new Set(source.primaryMuscles.map((m) => m.toLowerCase()));
  for (const muscle of candidate.primaryMuscles) {
    if (sourcePrimary.has(muscle.toLowerCase())) {
      score += 4;
    }
  }
  if (
    source.movementPattern &&
    candidate.movementPattern &&
    source.movementPattern === candidate.movementPattern
  ) {
    score += 3;
  }
  if (source.forceType && candidate.forceType && source.forceType === candidate.forceType) {
    score += 1;
  }
  if (source.equipment === candidate.equipment) {
    score += 1;
  }
  return score;
}

/**
 * Ordena candidatos de Smart Swap (AC-04.1, INV-06):
 * safe -> caution -> coverage_unknown -> avoid (oculto por defecto).
 */
export function rankSmartSwapCandidates<T extends ExerciseSummary>(
  source: ExerciseSummary,
  candidates: readonly T[],
  limitations: readonly TrainingLimitation[],
  options: { includeAvoid?: boolean } = {},
): SmartSwapResult<T> {
  const includeAvoid = Boolean(options.includeAvoid);
  const evaluated: SmartSwapCandidate<T>[] = [];
  let hiddenAvoidCount = 0;

  for (const candidate of candidates) {
    if (candidate.id === source.id) {
      continue;
    }
    const evaluation = evaluateExerciseLimitation(candidate, limitations);
    if (evaluation.status === "avoid") {
      hiddenAvoidCount += 1;
      if (!includeAvoid) {
        continue;
      }
    }
    evaluated.push({
      exercise: candidate,
      evaluation,
      relevanceScore: computeSimilarityScore(source, candidate),
    });
  }

  evaluated.sort((a, b) => {
    const rankDiff =
      SAFETY_RANK[a.evaluation.status] - SAFETY_RANK[b.evaluation.status];
    if (rankDiff !== 0) {
      return rankDiff;
    }
    if (b.relevanceScore !== a.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }
    return a.exercise.name.localeCompare(b.exercise.name);
  });

  return {
    visibleCandidates: evaluated,
    hiddenAvoidCount,
  };
}
