import seedData from "@/shared/data/free-exercise-seed.json";
import type { LocalExerciseRecord, TrainingLocalDB } from "@/shared/db/local-db";
import type { ExerciseCategory } from "@/entities/exercise";

export interface ExerciseSearchFilters {
  query?: string;
  category?: string;
  equipment?: string;
  muscle?: string;
}

export interface CreateCustomExerciseInput {
  name: string;
  category: ExerciseCategory;
  equipment: string;
  primaryMuscles: string[];
  secondaryMuscles?: string[];
  jointsInvolved?: string[];
  isUnilateral?: boolean;
  isBodyweight?: boolean;
  weightIncrementKg?: number;
}

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Siembra el catálogo público JSON (sin imágenes) en IndexedDB de forma idempotente.
 */
export async function ensureCatalogSeeded(db: TrainingLocalDB): Promise<number> {
  const existingCount = await db.exercises.count();
  if (existingCount > 0) {
    return existingCount;
  }

  const normalized = (seedData as LocalExerciseRecord[]).map((item) => ({
    ...item,
    ownerUserId: null,
  }));

  await db.exercises.bulkPut(normalized);
  return db.exercises.count();
}

export async function searchExercisesOffline(
  db: TrainingLocalDB,
  filters: ExerciseSearchFilters = {},
): Promise<LocalExerciseRecord[]> {
  const all = await db.exercises.toArray();
  const q = (filters.query ?? "").trim().toLowerCase();
  const cat = (filters.category ?? "").trim().toLowerCase();
  const eq = (filters.equipment ?? "").trim().toLowerCase();
  const muscle = (filters.muscle ?? "").trim().toLowerCase();

  return all
    .filter((ex) => {
      if (cat && cat !== "all" && ex.category.toLowerCase() !== cat) {
        return false;
      }
      if (eq && eq !== "all" && ex.equipment.toLowerCase() !== eq) {
        return false;
      }
      if (
        muscle &&
        muscle !== "all" &&
        !ex.primaryMuscles.some((m) => m.toLowerCase() === muscle) &&
        !ex.secondaryMuscles.some((m) => m.toLowerCase() === muscle)
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          ex.name,
          ex.equipment,
          ex.category,
          ...ex.primaryMuscles,
          ...ex.secondaryMuscles,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createCustomExerciseOffline(
  db: TrainingLocalDB,
  input: CreateCustomExerciseInput,
): Promise<LocalExerciseRecord> {
  const cleanName = input.name.trim();
  const baseSlug = toSlug(cleanName) || "custom-exercise";
  const uniqueSlug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;
  const primary = input.primaryMuscles.map((m) => m.trim().toLowerCase()).filter(Boolean);
  const joints = (input.jointsInvolved ?? [])
    .map((j) => j.trim().toLowerCase())
    .filter(Boolean);

  const record: LocalExerciseRecord = {
    id: `custom-${crypto.randomUUID()}`,
    ownerUserId: "local-user",
    slug: uniqueSlug,
    name: cleanName,
    category: input.category,
    equipment: input.equipment.trim().toLowerCase() || "other",
    mechanic: null,
    forceType: null,
    isUnilateral: Boolean(input.isUnilateral),
    isBodyweight: Boolean(input.isBodyweight),
    weightIncrementKg: input.weightIncrementKg ?? 2.5,
    primaryMuscles: primary,
    secondaryMuscles: (input.secondaryMuscles ?? [])
      .map((m) => m.trim().toLowerCase())
      .filter(Boolean),
    jointsInvolved: joints,
    movementPattern: null,
    anatomicalCoverageComplete: primary.length > 0 && joints.length > 0,
    instructions: [],
  };

  const mutationId = crypto.randomUUID();
  await db.transaction("rw", db.exercises, db.syncOutbox, async () => {
    await db.exercises.put(record);
    await db.syncOutbox.put({
      id: mutationId,
      entity: "exercises",
      operation: "upsert",
      payload: { ...record, updatedAt: new Date().toISOString() },
      createdAt: Date.now(),
      retryCount: 0,
    });
  });
  return record;
}
