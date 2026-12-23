import { describe, expect, it } from "vitest";
import {
  buildClonedProgramGraph,
  buildClonedTemplate,
  groupProgramHierarchy,
  STARTER_PERIODIZED_PROGRAM,
  toSessionSnapshotExercises,
  type LocalProgramRecord,
  type LocalWorkoutTemplateRecord,
} from "@/entities/program/lib/program-hierarchy";

function makeProgram(): LocalProgramRecord {
  return {
    id: "prog-1",
    name: "Hipertrofia 4 Semanas",
    description: "Bloque base torso/pierna",
    category: "hypertrophy",
    durationWeeks: 4,
    mesocycleCount: 2,
    isArchived: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    clientMutationId: "11111111-1111-4111-8111-111111111111",
    syncStatus: "synced",
  };
}

function makeTemplate(overrides: Partial<LocalWorkoutTemplateRecord> = {}): LocalWorkoutTemplateRecord {
  return {
    id: overrides.id ?? "tpl-1",
    programId: overrides.programId ?? "prog-1",
    mesocycleIndex: overrides.mesocycleIndex ?? 1,
    microcycleWeek: overrides.microcycleWeek ?? 1,
    dayIndex: overrides.dayIndex ?? 1,
    folderName: overrides.folderName ?? null,
    name: overrides.name ?? "Día 1 · Torso",
    notes: overrides.notes ?? null,
    exercises: overrides.exercises ?? [
      {
        id: "te-1",
        exerciseId: "seed-barbell-bench-press-medium-grip",
        slug: "barbell-bench-press-medium-grip",
        exerciseName: "Barbell Bench Press - Medium Grip",
        equipment: "barbell",
        isUnilateral: false,
        isBodyweight: false,
        weightIncrementKg: 2.5,
        primaryMuscles: ["chest"],
        orderIndex: 1,
        supersetGroup: "A",
        targetSets: 3,
        repMin: 6,
        repMax: 10,
        targetRir: 2,
        restSeconds: 180,
        firstLimbRestSeconds: null,
        tempo: "3-1-1-0",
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

describe("program-hierarchy (INV-02 immutable cloning)", () => {
  it("groups templates by mesocycle, microcycle week, and day in sorted order", () => {
    const program = makeProgram();
    const templates = [
      makeTemplate({ id: "tpl-b", mesocycleIndex: 2, microcycleWeek: 1, dayIndex: 2, name: "M2 W1 D2" }),
      makeTemplate({ id: "tpl-a", mesocycleIndex: 1, microcycleWeek: 2, dayIndex: 1, name: "M1 W2 D1" }),
      makeTemplate({ id: "tpl-c", mesocycleIndex: 1, microcycleWeek: 1, dayIndex: 2, name: "M1 W1 D2" }),
      makeTemplate({ id: "tpl-d", mesocycleIndex: 1, microcycleWeek: 1, dayIndex: 1, name: "M1 W1 D1" }),
      makeTemplate({ id: "tpl-other", programId: "other-prog" }),
    ];

    const grouped = groupProgramHierarchy(program, templates);
    expect(grouped.mesocycles).toHaveLength(2);
    expect(grouped.mesocycles[0]?.mesocycleIndex).toBe(1);
    expect(grouped.mesocycles[0]?.microcycles.map((m) => m.microcycleWeek)).toEqual([1, 2]);
    expect(grouped.mesocycles[0]?.microcycles[0]?.days.map((d) => d.id)).toEqual([
      "tpl-d",
      "tpl-c",
    ]);
    expect(grouped.mesocycles[1]?.microcycles[0]?.days.map((d) => d.id)).toEqual(["tpl-b"]);
  });

  it("deep-clones a program graph with fresh UUIDs and pending syncStatus without shared references", () => {
    const sourceProgram = makeProgram();
    const sourceTemplate = makeTemplate();

    const cloned = buildClonedProgramGraph(sourceProgram, [sourceTemplate], {
      newName: "Hipertrofia Clonada",
      nowIso: "2026-12-22T12:00:00.000Z",
    });

    expect(cloned.program.id).not.toBe(sourceProgram.id);
    expect(cloned.program.name).toBe("Hipertrofia Clonada");
    expect(cloned.program.syncStatus).toBe("pending");
    expect(cloned.program.clientMutationId).not.toBe(sourceProgram.clientMutationId);

    const clonedTpl = cloned.templates[0]!;
    expect(clonedTpl.id).not.toBe(sourceTemplate.id);
    expect(clonedTpl.programId).toBe(cloned.program.id);
    expect(clonedTpl.syncStatus).toBe("pending");
    expect(clonedTpl.exercises[0]?.id).not.toBe(sourceTemplate.exercises[0]?.id);

    // Mutate source after cloning; clone must remain untouched
    sourceTemplate.name = "Modificado";
    sourceTemplate.exercises[0]!.primaryMuscles.push("triceps");
    expect(clonedTpl.name).toBe("Día 1 · Torso");
    expect(clonedTpl.exercises[0]?.primaryMuscles).toEqual(["chest"]);
  });

  it("clones a single template and produces isolated session snapshots", () => {
    const sourceTemplate = makeTemplate();
    const clonedDay = buildClonedTemplate(sourceTemplate, { name: "Copia Día 1", dayIndex: 3 });
    expect(clonedDay.id).not.toBe(sourceTemplate.id);
    expect(clonedDay.dayIndex).toBe(3);
    expect(clonedDay.name).toBe("Copia Día 1");

    const snapshot = toSessionSnapshotExercises(sourceTemplate.exercises);
    sourceTemplate.exercises[0]!.primaryMuscles.push("shoulders");
    sourceTemplate.exercises[0]!.exerciseName = "Renamed";

    expect(snapshot[0]?.primaryMuscles).toEqual(["chest"]);
    expect(snapshot[0]?.exerciseName).toBe("Barbell Bench Press - Medium Grip");
    expect(STARTER_PERIODIZED_PROGRAM.durationWeeks).toBe(4);
    expect(STARTER_PERIODIZED_PROGRAM.days.length).toBeGreaterThanOrEqual(4);
  });
});
