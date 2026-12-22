import { describe, expect, it } from "vitest";
import {
  buildHighlighterData,
  calculateWeeklyMuscleAnalytics,
  MUSCLE_CATALOG_METADATA,
  normalizeMuscleKey,
} from "@/entities/analytics/lib/muscle-analytics";

describe("muscle-analytics (UC-03, AC-03.1, INV-03)", () => {
  it("computes exact AC-03.1 effective sets (1.0 primary, 0.5 secondary) and deduplicates weekly sessions", () => {
    const mondaySets = [
      // 2 warmup sets must be strictly excluded (INV-03)
      { sessionId: "mon", exerciseId: "incline-db-press", isWarmup: true },
      { sessionId: "mon", exerciseId: "incline-db-press", isWarmup: true },
      // 4 working sets Press inclinado (primary: chest; secondary: shoulders, triceps)
      { sessionId: "mon", exerciseId: "incline-db-press", isWarmup: false },
      { sessionId: "mon", exerciseId: "incline-db-press", isWarmup: false },
      { sessionId: "mon", exerciseId: "incline-db-press", isWarmup: false },
      { sessionId: "mon", exerciseId: "incline-db-press", isWarmup: false },
      // 3 working sets Extensiones de tríceps (primary: triceps)
      { sessionId: "mon", exerciseId: "triceps-ext", isWarmup: false },
      { sessionId: "mon", exerciseId: "triceps-ext", isWarmup: false },
      { sessionId: "mon", exerciseId: "triceps-ext", isWarmup: false },
    ];

    const catalog = new Map([
      [
        "incline-db-press",
        {
          primaryMuscles: ["chest"],
          secondaryMuscles: ["shoulders", "triceps"],
        },
      ],
      [
        "triceps-ext",
        {
          primaryMuscles: ["triceps"],
          secondaryMuscles: [],
        },
      ],
    ]);

    const mondayReport = calculateWeeklyMuscleAnalytics(mondaySets, catalog);
    expect(mondayReport.byMuscle.chest).toMatchObject({
      effectiveSets: 4,
      primarySets: 4,
      secondarySets: 0,
      weeklySessions: 1,
    });
    expect(mondayReport.byMuscle.triceps).toMatchObject({
      effectiveSets: 5,
      primarySets: 3,
      secondarySets: 4,
      weeklySessions: 1,
    });
    expect(mondayReport.byMuscle.shoulders).toMatchObject({
      effectiveSets: 2,
      primarySets: 0,
      secondarySets: 4,
      weeklySessions: 1,
    });

    // Adding a second session on Thursday increments chest to 7.0 effective sets & 2 weekly sessions
    const twoDayReport = calculateWeeklyMuscleAnalytics(
      [
        ...mondaySets,
        { sessionId: "thu", exerciseId: "incline-db-press", isWarmup: false },
        { sessionId: "thu", exerciseId: "incline-db-press", isWarmup: false },
        { sessionId: "thu", exerciseId: "incline-db-press", isWarmup: false },
      ],
      catalog,
    );

    expect(twoDayReport.byMuscle.chest).toMatchObject({
      effectiveSets: 7,
      weeklySessions: 2,
    });

    const highlighter = buildHighlighterData(twoDayReport);
    expect(highlighter.some((part) => part.slug === "chest" && part.intensity && part.intensity >= 1)).toBe(true);
    expect(highlighter.some((part) => part.slug === "triceps" && part.intensity && part.intensity >= 1)).toBe(true);
  });

  it("maps all 16 free-exercise-db muscle names and Spanish aliases to canonical react-muscle-highlighter slugs", () => {
    const seedMuscles = [
      "abdominals",
      "abductors",
      "adductors",
      "biceps",
      "calves",
      "chest",
      "forearms",
      "glutes",
      "hamstrings",
      "lats",
      "lower back",
      "middle back",
      "quadriceps",
      "shoulders",
      "traps",
      "triceps",
    ];

    for (const muscle of seedMuscles) {
      const key = normalizeMuscleKey(muscle);
      expect(key).not.toBeNull();
      expect(MUSCLE_CATALOG_METADATA[key!].svgSlug).toBeTruthy();
    }

    expect(normalizeMuscleKey("pectoral")).toBe("chest");
    expect(normalizeMuscleKey("tríceps")).toBe("triceps");
    expect(normalizeMuscleKey("deltoides anterior")).toBe("shoulders");
  });
});
