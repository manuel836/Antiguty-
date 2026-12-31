export type ExerciseCategory =
  | "strength"
  | "cardio"
  | "plyometrics"
  | "stretching"
  | "olympic"
  | "strongman";

export type ForceType = "push" | "pull" | "static";
export type ExerciseMechanic = "compound" | "isolation";
export type AnatomicalCoverage = "complete" | "coverage_unknown";

export interface ExerciseSummary {
  id: string;
  slug: string;
  name: string;
  nameEn?: string;
  aliases?: string[];
  category: ExerciseCategory;
  equipment: string;
  mechanic: ExerciseMechanic | null;
  forceType: ForceType | null;
  isUnilateral: boolean;
  isBodyweight: boolean;
  weightIncrementKg: number;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  jointsInvolved: string[];
  movementPattern: string | null;
  anatomicalCoverageComplete: boolean;
  description?: string;
  tips?: string[];
  imageStart?: string | null;
  imagePeak?: string | null;
  safetyTags?: string[];
  catalogSource?: string;
}

/**
 * Clasifica la cobertura anatómica según INV-06: nunca asumir seguro
 * un ejercicio sin metadatos completos.
 */
export function getAnatomicalCoverage(
  exercise: Pick<ExerciseSummary, "anatomicalCoverageComplete" | "primaryMuscles" | "jointsInvolved">,
): AnatomicalCoverage {
  if (
    !exercise.anatomicalCoverageComplete ||
    exercise.primaryMuscles.length === 0 ||
    exercise.jointsInvolved.length === 0
  ) {
    return "coverage_unknown";
  }
  return "complete";
}
