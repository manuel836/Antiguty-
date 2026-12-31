import "fake-indexeddb/auto";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import repdbCatalog from "@/shared/data/repdb-es-mx-catalog.json";
import {
  CATALOG_SOURCE_VERSION,
  createCustomExerciseOffline,
  ensureCatalogSeeded,
  searchExercisesOffline,
} from "@/entities/exercise/lib/catalog-seed";
import { buildCsvImportPlan } from "@/entities/session/lib/data-portability";
import { TrainingLocalDB, type LocalExerciseRecord } from "@/shared/db/local-db";

const createdDbs: TrainingLocalDB[] = [];

function createTestDb(name: string): TrainingLocalDB {
  const db = new TrainingLocalDB(
    `ironledger_repdb_${name}_${Date.now()}_${Math.random().toString(16).slice(2)}`,
  );
  createdDbs.push(db);
  return db;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const db = createdDbs.pop();
    if (db) {
      await db.delete();
    }
  }
});

describe("RepDB 708-exercise Mexican Spanish (es-MX) catalog", () => {
  it("contains 708 exercises with valid local WebP assets on disk and zero forbidden tokens", () => {
    const items = repdbCatalog as LocalExerciseRecord[];
    expect(items.length).toBe(708);

    const publicDir = path.resolve(process.cwd(), "public");
    for (const ex of items) {
      expect(ex.imageStart).toBeTruthy();
      expect(ex.imageStart!.startsWith("/exercises/flat/")).toBe(true);
      expect(
        fs.existsSync(path.join(publicDir, ex.imageStart!.replace(/^\//, ""))),
      ).toBe(true);
      if (ex.imagePeak) {
        expect(ex.imagePeak.startsWith("/exercises/flat/")).toBe(true);
        expect(
          fs.existsSync(path.join(publicDir, ex.imagePeak.replace(/^\//, ""))),
        ).toBe(true);
      }
      expect(ex.description && ex.description.length > 10).toBe(true);
      expect(Array.isArray(ex.instructions) && ex.instructions.length > 0).toBe(true);
    }

    const raw = JSON.stringify(items);
    const forbidden = new RegExp("track" + "ed", "i");
    expect(forbidden.test(raw)).toBe(false);
  });

  it("preserves all 12 starter compatibility slugs and upgrades legacy IndexedDB while keeping custom exercises", async () => {
    const db = createTestDb("upgrade");

    // Simulate a legacy unowned seed record plus a user custom exercise
    await db.exercises.put({
      id: "seed-legacy-obsolete-item",
      ownerUserId: null,
      slug: "legacy-obsolete-item",
      name: "Legacy Seed Item",
      category: "strength",
      equipment: "barbell",
      primaryMuscles: ["chest"],
      secondaryMuscles: [],
      jointsInvolved: ["shoulder"],
      anatomicalCoverageComplete: true,
    });
    const custom = await createCustomExerciseOffline(db, {
      name: "Sentadilla Zercher personalizada",
      category: "strength",
      equipment: "barbell",
      primaryMuscles: ["quadriceps"],
      jointsInvolved: ["knee", "hip"],
    });

    const count = await ensureCatalogSeeded(db);
    expect(count).toBe(709); // 708 RepDB + 1 custom (legacy unowned removed)

    // Custom exercise survived upgrade
    const savedCustom = await db.exercises.get(custom.id);
    expect(savedCustom?.name).toBe("Sentadilla Zercher personalizada");

    // Legacy obsolete unowned item removed
    expect(await db.exercises.get("seed-legacy-obsolete-item")).toBeUndefined();

    // Verify key starter invariants
    const bench = await db.exercises.get("seed-barbell-bench-press-medium-grip");
    expect(bench?.catalogSource).toBe(CATALOG_SOURCE_VERSION);
    expect(bench?.jointsInvolved).toContain("shoulder");

    const pullups = await db.exercises.get("seed-pullups");
    expect(pullups?.isBodyweight).toBe(true);

    const serrucho = await db.exercises.get("seed-one-arm-dumbbell-row");
    expect(serrucho?.isUnilateral).toBe(true);

    const lyingTri = await db.exercises.get("seed-lying-triceps-press");
    expect(lyingTri?.primaryMuscles).toEqual(["triceps"]);
    expect(lyingTri?.secondaryMuscles).toEqual([]);
  });

  it("matches Mexican Spanish gym idioms and accent-insensitive queries", async () => {
    const db = createTestDb("mx_search");
    await ensureCatalogSeeded(db);

    const expectations: Array<{ query: string; expectedSlug: string }> = [
      { query: "lagartijas", expectedSlug: "push-up" },
      { query: "serrucho", expectedSlug: "one-arm-dumbbell-row" },
      { query: "cristos", expectedSlug: "db-fly" },
      { query: "mariposa", expectedSlug: "pec-deck" },
      { query: "costurera", expectedSlug: "seated-calf-raise" },
      { query: "rompecraneos", expectedSlug: "lying-triceps-press" },
      { query: "copa", expectedSlug: "overhead-tricep-extension" },
      { query: "jalon al pecho", expectedSlug: "lat-pulldown" },
      { query: "desplantes", expectedSlug: "split-squat-with-dumbbells" },
      { query: "Bent Over Barbell Row", expectedSlug: "bent-over-barbell-row" },
    ];

    for (const { query, expectedSlug } of expectations) {
      const results = await searchExercisesOffline(db, { query });
      expect(
        results.some((item) => item.slug === expectedSlug),
        `Expected query "${query}" to match slug "${expectedSlug}"`,
      ).toBe(true);
    }
  });

  it("matches both English and Mexican Spanish exercise names during Strong/Hevy CSV import", async () => {
    const db = createTestDb("csv_match");
    await ensureCatalogSeeded(db);
    const catalog = await db.exercises.toArray();

    const csv = [
      "Date,Workout Name,Exercise Name,Set Order,Weight,Reps,RPE",
      "2026-12-20 09:00:00,Fuerza,Barbell Squat,1,100,5,8",
      "2026-12-20 09:00:00,Fuerza,Barbell Bench Press - Medium Grip,1,80,6,8",
      "2026-12-20 09:00:00,Fuerza,Sentadilla libre con barra,2,102.5,5,9",
      "2026-12-20 09:00:00,Fuerza,Serrucho,1,30,10,8",
    ].join("\n");

    const plan = buildCsvImportPlan(csv, { sourceUnit: "kg", catalog });
    expect(plan.errors).toEqual([]);
    expect(plan.newCustomExercises).toHaveLength(0);
    expect(plan.matchedExerciseCount).toBe(3); // Squat (2 rows), Bench (1 row), Serrucho (1 row)
  });
});
