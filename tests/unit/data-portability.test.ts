import { describe, expect, it } from "vitest";
import seedData from "@/shared/data/free-exercise-seed.json";
import type { LocalExerciseRecord } from "@/shared/db/local-db";
import {
  buildCsvImportPlan,
  detectCsvSourceFormat,
  parseCsvRows,
  serializeFullBackupJson,
  serializeWorkoutSetsCsv,
} from "@/entities/session/lib/data-portability";

const CATALOG = seedData as LocalExerciseRecord[];

describe("data-portability (AC-05.1 Strong/Hevy CSV import & export)", () => {
  it("parses RFC-4180 quoted fields, escaped quotes, BOM, and semicolons", () => {
    const raw =
      '\uFEFFDate;Workout Name;Exercise Name;Weight;Reps\r\n"2026-12-01";"Día ""A""";"Barbell Squat";100;5\r\n';
    const rows = parseCsvRows(raw);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(["Date", "Workout Name", "Exercise Name", "Weight", "Reps"]);
    expect(rows[1]).toEqual(["2026-12-01", 'Día "A"', "Barbell Squat", "100", "5"]);
  });

  it("detects Strong and Hevy formats with suggested units", () => {
    const strong = detectCsvSourceFormat([
      "Date",
      "Workout Name",
      "Exercise Name",
      "Set Order",
      "Weight (lbs)",
      "Reps",
    ]);
    expect(strong.format).toBe("strong");
    expect(strong.suggestedUnit).toBe("lb");

    const hevy = detectCsvSourceFormat([
      "title",
      "start_time",
      "exercise_title",
      "set_index",
      "set_type",
      "weight_lbs",
      "reps",
    ]);
    expect(hevy.format).toBe("hevy");
    expect(hevy.suggestedUnit).toBe("lb");
  });

  it("imports a 200-row Strong CSV in lb normalized strictly to kg with warmup, null semantics, and INV-06 custom exercises", () => {
    const header =
      "Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE";
    const lines: string[] = [header];

    // 200 data rows across 20 sessions
    for (let i = 0; i < 200; i += 1) {
      const sessionIdx = Math.floor(i / 10) + 1;
      const day = String(Math.min(28, sessionIdx)).padStart(2, "0");
      const dateStr = `2026-11-${day} 18:00:00`;
      const isWarmup = i % 10 === 0;
      const isCustom = i % 10 === 9;
      const exerciseName = isCustom ? "Cable Viking Press" : "Barbell Squat";
      const setOrder = isWarmup ? "W" : String((i % 10));
      const weight = i === 1 ? "" : "225";
      const rpe = i === 2 ? "" : "8";
      lines.push(
        `${dateStr},Fuerza Día ${sessionIdx},45m,${exerciseName},${setOrder},${weight},5,0,0,,Note,${rpe}`,
      );
    }

    const plan = buildCsvImportPlan(lines.join("\n"), {
      sourceUnit: "lb",
      catalog: CATALOG,
      nowIso: "2026-12-22T00:00:00.000Z",
    });

    expect(plan.detectedFormat).toBe("strong");
    expect(plan.totalSetRows).toBe(200);
    expect(plan.sessionCount).toBe(20);
    expect(plan.setsToCreate).toHaveLength(200);
    expect(plan.matchedExerciseCount).toBe(1);
    expect(plan.newCustomExercises).toHaveLength(1);
    expect(plan.newCustomExercises[0]?.name).toBe("Cable Viking Press");
    expect(plan.newCustomExercises[0]?.anatomicalCoverageComplete).toBe(false);

    // 225 lb -> ~102.058 kg
    const weightedSet = plan.setsToCreate.find((s) => s.weightKg !== null);
    expect(weightedSet?.weightKg).toBeCloseTo(102.058, 2);

    // Row 0 is warmup "W"
    expect(plan.setsToCreate[0]?.isWarmup).toBe(true);
    // Row 1 has blank weight -> must be null, never 0 (INV-04)
    expect(plan.setsToCreate[1]?.weightKg).toBeNull();
    // Row 2 has blank RPE -> must be null, never 0 (INV-04)
    expect(plan.setsToCreate[2]?.effortValue).toBeNull();
    expect(plan.setsToCreate[2]?.effortScale).toBeNull();
  });

  it("imports Hevy CSV with set_type warmup and failure flags and serializes JSON/CSV exports", () => {
    const hevyCsv = [
      "title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe",
      '"Push Day","2026-12-10 09:00:00","2026-12-10 09:50:00","","Barbell Bench Press - Medium Grip","","",0,"warmup",60,5,,,',
      '"Push Day","2026-12-10 09:00:00","2026-12-10 09:50:00","","Barbell Bench Press - Medium Grip","","",1,"failure",100,6,,,10',
    ].join("\n");

    const plan = buildCsvImportPlan(hevyCsv, {
      sourceUnit: "kg",
      catalog: CATALOG,
      nowIso: "2026-12-22T00:00:00.000Z",
    });

    expect(plan.detectedFormat).toBe("hevy");
    expect(plan.setsToCreate[0]?.isWarmup).toBe(true);
    expect(plan.setsToCreate[1]?.reachedFailure).toBe(true);
    expect(plan.setsToCreate[1]?.weightKg).toBe(100);

    const catalogById = new Map(CATALOG.map((e) => [e.id, e]));
    const csvExport = serializeWorkoutSetsCsv(plan.sessionsToCreate, plan.setsToCreate, catalogById);
    expect(csvExport).toContain("weight_kg");
    expect(csvExport).toContain("Barbell Bench Press - Medium Grip");
    expect(csvExport).toContain("100");

    const jsonExport = serializeFullBackupJson({
      exportedAt: "2026-12-22T00:00:00.000Z",
      preferences: { weightUnit: "kg" },
      customExercises: [],
      programs: [],
      templates: [],
      sessions: plan.sessionsToCreate,
      sets: plan.setsToCreate,
      limitations: [],
    });
    const parsed = JSON.parse(jsonExport) as { schemaVersion: number; sets: unknown[] };
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.sets).toHaveLength(2);
  });
});
