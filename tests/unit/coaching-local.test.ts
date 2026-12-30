import { describe, expect, it } from "vitest";
import {
  assignProgramToAthleteSnapshot,
  evaluateSessionReadiness,
  normalizeReflectionNotes,
  REFLECTION_NOTES_MAX_LENGTH,
  summarizeAthleteCheckIns,
  type CoachCheckIn,
} from "@/entities/program/lib/coaching-local";
import type {
  LocalProgramRecord,
  LocalWorkoutTemplateRecord,
} from "@/entities/program/lib/program-hierarchy";

function makeProgram(): LocalProgramRecord {
  return {
    id: "prog-master",
    name: "Bloque Fuerza",
    description: null,
    category: "strength",
    durationWeeks: 4,
    mesocycleCount: 1,
    isArchived: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    clientMutationId: "11111111-1111-4111-8111-111111111111",
    syncStatus: "synced",
  };
}

function makeTemplate(): LocalWorkoutTemplateRecord {
  return {
    id: "tpl-master",
    programId: "prog-master",
    mesocycleIndex: 1,
    microcycleWeek: 1,
    dayIndex: 1,
    folderName: null,
    name: "Día 1",
    notes: null,
    exercises: [
      {
        id: "te-1",
        exerciseId: "seed-barbell-squat",
        slug: "barbell-squat",
        exerciseName: "Barbell Squat",
        equipment: "barbell",
        isUnilateral: false,
        isBodyweight: false,
        weightIncrementKg: 2.5,
        primaryMuscles: ["quadriceps"],
        orderIndex: 1,
        supersetGroup: null,
        targetSets: 3,
        repMin: 5,
        repMax: 8,
        targetRir: 2,
        restSeconds: 180,
        firstLimbRestSeconds: null,
        tempo: null,
        progressionMode: "double",
        notes: null,
      },
    ],
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    clientMutationId: "22222222-2222-4222-8222-222222222222",
    syncStatus: "synced",
  };
}

describe("evaluateSessionReadiness (1..5, 5 = mejor estado)", () => {
  it("returns optimal for well-rested athletes", () => {
    const result = evaluateSessionReadiness({ sleep: 5, energy: 4, soreness: 5 });
    expect(result.status).toBe("optimal");
    expect(result.score).toBe(92);
    expect(result.hint.length).toBeGreaterThan(10);
  });

  it("returns moderate for middle values", () => {
    const result = evaluateSessionReadiness({ sleep: 3, energy: 3, soreness: 3 });
    expect(result.status).toBe("moderate");
    expect(result.score).toBe(50);
  });

  it("returns high_fatigue for poor sleep, low energy and heavy soreness", () => {
    const result = evaluateSessionReadiness({ sleep: 1, energy: 2, soreness: 1 });
    expect(result.status).toBe("high_fatigue");
    expect(result.score).toBe(8);
  });

  it("returns incomplete with null score when any value is missing", () => {
    const result = evaluateSessionReadiness({ sleep: 4, energy: null, soreness: 3 });
    expect(result.status).toBe("incomplete");
    expect(result.score).toBeNull();
  });

  it("rejects values outside the 1..5 integer CHECK range", () => {
    expect(() => evaluateSessionReadiness({ sleep: 0, energy: 3, soreness: 3 })).toThrow(RangeError);
    expect(() => evaluateSessionReadiness({ sleep: 3, energy: 6, soreness: 3 })).toThrow(RangeError);
    expect(() => evaluateSessionReadiness({ sleep: 3, energy: 3, soreness: 2.5 })).toThrow(RangeError);
  });
});

describe("normalizeReflectionNotes (<= 600 chars)", () => {
  it("trims and converts empty notes to null", () => {
    expect(REFLECTION_NOTES_MAX_LENGTH).toBe(600);
    expect(normalizeReflectionNotes("   ")).toBeNull();
    expect(normalizeReflectionNotes(null)).toBeNull();
    expect(normalizeReflectionNotes("  Buen bombeo  ")).toBe("Buen bombeo");
  });

  it("rejects notes longer than 600 characters", () => {
    expect(() => normalizeReflectionNotes("a".repeat(601))).toThrow(RangeError);
    expect(normalizeReflectionNotes("a".repeat(600))).toHaveLength(600);
  });
});

describe("assignProgramToAthleteSnapshot (INV-02)", () => {
  it("creates an independent deep clone named after the athlete", () => {
    const program = makeProgram();
    const templates = [makeTemplate()];
    const result = assignProgramToAthleteSnapshot(
      program,
      templates,
      { id: "athlete-1", name: "Lucía" },
      "2026-12-20T09:00:00.000Z",
    );

    expect(result.program.id).not.toBe(program.id);
    expect(result.program.name).toBe("Bloque Fuerza · Lucía");
    expect(result.templates).toHaveLength(1);
    expect(result.templates[0]?.programId).toBe(result.program.id);
    expect(result.templates[0]?.exercises[0]?.id).not.toBe("te-1");
    expect(result.assignment).toMatchObject({
      programId: result.program.id,
      sourceProgramId: "prog-master",
      programName: "Bloque Fuerza · Lucía",
      assignedAt: "2026-12-20T09:00:00.000Z",
    });

    // Mutating the master afterwards never leaks into the athlete copy.
    const masterTemplate = templates[0];
    if (!masterTemplate) throw new Error("missing template");
    masterTemplate.exercises[0]!.targetSets = 10;
    masterTemplate.exercises[0]!.primaryMuscles.push("glutes");
    program.name = "Renombrado";

    expect(result.templates[0]?.exercises[0]?.targetSets).toBe(3);
    expect(result.templates[0]?.exercises[0]?.primaryMuscles).toEqual(["quadriceps"]);
    expect(result.program.name).toBe("Bloque Fuerza · Lucía");
  });
});

describe("summarizeAthleteCheckIns", () => {
  it("returns empty summary when there are no check-ins", () => {
    expect(summarizeAthleteCheckIns([])).toEqual({
      latest: null,
      averageAdherencePct: null,
      latestReadiness: null,
    });
  });

  it("uses the latest check-in and averages adherence over the last 4", () => {
    const base: Omit<CoachCheckIn, "id" | "recordedAt" | "adherencePct"> = {
      sleep: 4,
      energy: 4,
      soreness: 4,
      bodyweightKg: null,
      note: null,
    };
    const checkIns: CoachCheckIn[] = [
      { ...base, id: "a", recordedAt: "2026-12-01T10:00:00.000Z", adherencePct: 0 },
      { ...base, id: "b", recordedAt: "2026-12-08T10:00:00.000Z", adherencePct: 100 },
      { ...base, id: "c", recordedAt: "2026-12-15T10:00:00.000Z", adherencePct: 80 },
      { ...base, id: "e", recordedAt: "2026-12-29T10:00:00.000Z", adherencePct: null },
      { ...base, id: "d", recordedAt: "2026-12-22T10:00:00.000Z", adherencePct: 90, sleep: 2, energy: 2, soreness: 2 },
    ];
    const summary = summarizeAthleteCheckIns(checkIns);
    expect(summary.latest?.id).toBe("e");
    // last 4 = e(null), d(90), c(80), b(100) -> mean of non-null = 90
    expect(summary.averageAdherencePct).toBe(90);
    expect(summary.latestReadiness?.status).toBe("optimal");
  });
});
