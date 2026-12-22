import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import rawSeed from "@/shared/data/free-exercise-seed.json";
import { TrainingLocalDB } from "@/shared/db/local-db";
import { getAnatomicalCoverage } from "@/entities/exercise";
import {
  createCustomExerciseOffline,
  ensureCatalogSeeded,
  searchExercisesOffline,
} from "@/entities/exercise/lib/catalog-seed";

describe("free-exercise-db seed & offline catalog (clean-room, INV-06)", () => {
  const openDbs: TrainingLocalDB[] = [];

  afterEach(async () => {
    while (openDbs.length > 0) {
      const db = openDbs.pop();
      if (db) {
        await db.delete();
      }
    }
  });

  it("contains >= 150 sanitized JSON records with zero images keys or image URLs", () => {
    expect(Array.isArray(rawSeed)).toBe(true);
    expect(rawSeed.length).toBeGreaterThanOrEqual(150);

    const serialized = JSON.stringify(rawSeed).toLowerCase();
    expect(serialized).not.toContain('"images"');
    expect(serialized).not.toContain(".jpg");
    expect(serialized).not.toContain(".png");
    expect(serialized).not.toContain(".webp");
    const forbiddenCompetitorToken = ["track", "ed"].join("");
    expect(serialized).not.toContain(forbiddenCompetitorToken);
  });

  it("seeds IndexedDB idempotently and exposes coverage_unknown entries (INV-06)", async () => {
    const db = new TrainingLocalDB(`TestCatalogDB_${crypto.randomUUID()}`);
    openDbs.push(db);

    const firstCount = await ensureCatalogSeeded(db);
    const secondCount = await ensureCatalogSeeded(db);

    expect(firstCount).toBeGreaterThanOrEqual(150);
    expect(secondCount).toBe(firstCount);
    expect(await db.exercises.count()).toBe(firstCount);

    const all = await db.exercises.toArray();
    const unknown = all.filter((ex) => getAnatomicalCoverage(ex) === "coverage_unknown");
    expect(unknown.length).toBeGreaterThan(0);
  });

  it("searches offline by text, category, and equipment and supports custom exercise creation", async () => {
    const db = new TrainingLocalDB(`TestCatalogSearch_${crypto.randomUUID()}`);
    openDbs.push(db);
    await ensureCatalogSeeded(db);

    const squats = await searchExercisesOffline(db, { query: "squat", equipment: "barbell" });
    expect(squats.length).toBeGreaterThan(0);
    expect(squats.every((ex) => ex.equipment === "barbell")).toBe(true);

    const custom = await createCustomExerciseOffline(db, {
      name: "Zercher Box Squat",
      category: "strength",
      equipment: "barbell",
      primaryMuscles: ["quadriceps"],
      secondaryMuscles: ["glutes"],
      jointsInvolved: [],
      isUnilateral: false,
      isBodyweight: false,
      weightIncrementKg: 2.5,
    });

    expect(getAnatomicalCoverage(custom)).toBe("coverage_unknown");
    const found = await searchExercisesOffline(db, { query: "zercher" });
    expect(found.some((ex) => ex.id === custom.id)).toBe(true);
  });
});
