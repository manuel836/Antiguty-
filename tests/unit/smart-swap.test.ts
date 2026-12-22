import { describe, expect, it } from "vitest";
import type { ExerciseSummary } from "@/entities/exercise";
import type { TrainingLimitation } from "@/entities/limitation";
import {
  evaluateExerciseLimitation,
  rankSmartSwapCandidates,
} from "@/entities/limitation/lib/smart-swap";

function makeExercise(overrides: Partial<ExerciseSummary> = {}): ExerciseSummary {
  return {
    id: crypto.randomUUID(),
    slug: "test-exercise",
    name: "Test Exercise",
    category: "strength",
    equipment: "barbell",
    mechanic: "compound",
    forceType: "push",
    isUnilateral: false,
    isBodyweight: false,
    weightIncrementKg: 2.5,
    primaryMuscles: ["shoulders"],
    secondaryMuscles: ["triceps"],
    jointsInvolved: ["shoulder", "elbow"],
    movementPattern: "vertical_push",
    anatomicalCoverageComplete: true,
    ...overrides,
  };
}

function makeLimitation(overrides: Partial<TrainingLimitation> = {}): TrainingLimitation {
  return {
    id: crypto.randomUUID(),
    title: "Molestia en hombro",
    notes: null,
    severity: "avoid",
    status: "active",
    targetType: "joint",
    targetValue: "hombro",
    resolvedAt: null,
    ...overrides,
  };
}

describe("evaluateExerciseLimitation & INV-06", () => {
  it("flags shoulder exercises as avoid for Spanish 'hombro' limitation and ignores resolved ones", () => {
    const press = makeExercise({
      slug: "standing-military-press",
      name: "Standing Military Press",
      jointsInvolved: ["shoulder", "elbow"],
    });

    const activeAvoid = evaluateExerciseLimitation(press, [makeLimitation()]);
    expect(activeAvoid.status).toBe("avoid");
    expect(activeAvoid.matchingLimitations).toHaveLength(1);
    expect(activeAvoid.reasons[0]).toContain("Molestia en hombro");

    const caution = evaluateExerciseLimitation(press, [
      makeLimitation({ severity: "caution" }),
    ]);
    expect(caution.status).toBe("caution");

    const resolved = evaluateExerciseLimitation(press, [
      makeLimitation({ status: "resolved" }),
    ]);
    expect(resolved.status).toBe("safe");
  });

  it("classifies exercises with incomplete anatomical metadata as coverage_unknown when any active limitation exists (INV-06)", () => {
    const unknownEx = makeExercise({
      slug: "mystery-drill",
      jointsInvolved: [],
      anatomicalCoverageComplete: false,
    });

    const res = evaluateExerciseLimitation(unknownEx, [makeLimitation()]);
    expect(res.status).toBe("coverage_unknown");
    expect(res.status).not.toBe("safe");
  });
});

describe("rankSmartSwapCandidates (AC-04.1, INV-06)", () => {
  it("hides avoid candidates by default, orders safe -> caution -> coverage_unknown, and reveals avoid when requested", () => {
    const source = makeExercise({
      id: "src",
      slug: "behind-neck-press",
      name: "Behind Neck Press",
      primaryMuscles: ["chest", "shoulders"],
      jointsInvolved: ["shoulder", "elbow"],
      movementPattern: "vertical_push",
    });

    const safeAlt = makeExercise({
      id: "safe-1",
      slug: "elbow-safe-iso",
      name: "Safe Isolation",
      primaryMuscles: ["triceps"],
      jointsInvolved: ["elbow"],
      movementPattern: "elbow_extension",
    });
    const cautionAlt = makeExercise({
      id: "caution-1",
      slug: "caution-move",
      name: "Caution Move",
      primaryMuscles: ["chest"],
      jointsInvolved: ["knee"],
      movementPattern: "squat",
    });
    const unknownAlt = makeExercise({
      id: "unknown-1",
      slug: "unknown-move",
      name: "Unknown Move",
      primaryMuscles: ["chest"],
      jointsInvolved: [],
      anatomicalCoverageComplete: false,
    });
    const avoidAlt = makeExercise({
      id: "avoid-1",
      slug: "avoid-press",
      name: "Avoid Press",
      primaryMuscles: ["shoulders"],
      jointsInvolved: ["shoulder", "elbow"],
    });

    const limitations: TrainingLimitation[] = [
      makeLimitation({ targetType: "joint", targetValue: "shoulder", severity: "avoid" }),
      makeLimitation({
        title: "Cuidado rodilla",
        targetType: "joint",
        targetValue: "knee",
        severity: "caution",
      }),
    ];

    const hiddenRes = rankSmartSwapCandidates(
      source,
      [source, avoidAlt, unknownAlt, cautionAlt, safeAlt],
      limitations,
      { includeAvoid: false },
    );

    expect(hiddenRes.hiddenAvoidCount).toBe(1);
    expect(hiddenRes.visibleCandidates.map((c) => c.exercise.id)).toEqual([
      "safe-1",
      "caution-1",
      "unknown-1",
    ]);
    expect(hiddenRes.visibleCandidates.map((c) => c.evaluation.status)).toEqual([
      "safe",
      "caution",
      "coverage_unknown",
    ]);

    const revealedRes = rankSmartSwapCandidates(
      source,
      [source, avoidAlt, unknownAlt, cautionAlt, safeAlt],
      limitations,
      { includeAvoid: true },
    );
    expect(revealedRes.hiddenAvoidCount).toBe(1);
    expect(revealedRes.visibleCandidates.map((c) => c.exercise.id)).toEqual([
      "safe-1",
      "caution-1",
      "unknown-1",
      "avoid-1",
    ]);
  });
});
