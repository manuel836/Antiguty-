import repdbCatalog from "@/shared/data/repdb-es-mx-catalog.json";
import {
  MUSCLE_CATALOG_METADATA,
  type CanonicalMuscleKey,
} from "@/entities/analytics/lib/muscle-analytics";
import type { LocalExerciseRecord, TrainingLocalDB } from "@/shared/db/local-db";
import type { ExerciseCategory } from "@/entities/exercise";

export const CATALOG_SOURCE_VERSION = "repdb-es-mx-v1";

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

const EQUIPMENT_LABELS_ES_MX: Record<string, string> = {
  barbell: "Barra",
  dumbbell: "Mancuernas",
  cable: "Polea",
  machine: "Máquina",
  "body only": "Peso corporal",
  kettlebell: "Pesa rusa (kettlebell)",
  "e-z curl bar": "Barra Z",
  bands: "Banda elástica",
  "medicine ball": "Balón medicinal",
  "exercise ball": "Pelota suiza",
  other: "Otro equipo",
};

const CATEGORY_LABELS_ES_MX: Record<string, string> = {
  strength: "Fuerza",
  olympic: "Olímpico",
  plyometrics: "Pliometría",
  cardio: "Cardio",
  stretching: "Movilidad",
  strongman: "Strongman",
};

const SAFETY_TAG_LABELS_ES_MX: Record<string, string> = {
  knee_safe: "Amigable con rodilla",
  shoulder_safe: "Amigable con hombro",
  lower_back_safe: "Bajo estrés lumbar",
  no_axial_load: "Sin carga axial",
  rehab: "Rehabilitación",
  warm_up: "Calentamiento",
  mobility: "Movilidad",
};

export function normalizeSearchText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function formatEquipmentEsMx(equipment: string): string {
  const key = equipment.trim().toLowerCase();
  return EQUIPMENT_LABELS_ES_MX[key] ?? equipment;
}

export function formatCategoryEsMx(category: string): string {
  const key = category.trim().toLowerCase();
  return CATEGORY_LABELS_ES_MX[key] ?? category;
}

export function formatMuscleEsMx(muscle: string): string {
  const key = muscle.trim().toLowerCase() as CanonicalMuscleKey;
  if (key === "calves") {
    return "Pantorrillas";
  }
  if (key === "hamstrings") {
    return "Femoral (isquiosurales)";
  }
  return MUSCLE_CATALOG_METADATA[key]?.label ?? muscle;
}

export function formatSafetyTagEsMx(tag: string): string {
  return SAFETY_TAG_LABELS_ES_MX[tag] ?? tag;
}

function toSlug(name: string): string {
  return normalizeSearchText(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const REP_DB_ITEMS: LocalExerciseRecord[] = (
  repdbCatalog as LocalExerciseRecord[]
).map((item) => ({
  ...item,
  ownerUserId: null,
}));

const REP_DB_ID_SET = new Set(REP_DB_ITEMS.map((item) => item.id));

/**
 * Siembra o actualiza de forma idempotente el catálogo RepDB en español de México
 * (708 ejercicios con ilustraciones locales WebP) en IndexedDB, preservando los
 * ejercicios personalizados del usuario y los IDs de las plantillas iniciales.
 */
export async function ensureCatalogSeeded(db: TrainingLocalDB): Promise<number> {
  const existing = await db.exercises.toArray();
  const hasLatestCatalog =
    existing.filter((item) => item.catalogSource === CATALOG_SOURCE_VERSION)
      .length >= REP_DB_ITEMS.length;

  if (hasLatestCatalog) {
    return existing.length;
  }

  const obsoleteSeedIds = existing
    .filter((item) => !item.ownerUserId && !REP_DB_ID_SET.has(item.id))
    .map((item) => item.id);

  await db.transaction("rw", db.exercises, async () => {
    if (obsoleteSeedIds.length > 0) {
      await db.exercises.bulkDelete(obsoleteSeedIds);
    }
    await db.exercises.bulkPut(REP_DB_ITEMS);
  });

  return db.exercises.count();
}

function scoreExerciseMatch(ex: LocalExerciseRecord, q: string): number {
  const nameNorm = normalizeSearchText(ex.name);
  const nameEnNorm = ex.nameEn ? normalizeSearchText(ex.nameEn) : "";
  const aliasesNorm = (ex.aliases ?? []).map(normalizeSearchText);

  if (nameNorm === q || nameEnNorm === q || aliasesNorm.includes(q)) {
    return 100;
  }
  if (
    nameNorm.startsWith(q) ||
    nameEnNorm.startsWith(q) ||
    aliasesNorm.some((a) => a.startsWith(q))
  ) {
    return 70;
  }
  if (
    nameNorm.includes(q) ||
    nameEnNorm.includes(q) ||
    aliasesNorm.some((a) => a.includes(q))
  ) {
    return 40;
  }
  return 10;
}

export async function searchExercisesOffline(
  db: TrainingLocalDB,
  filters: ExerciseSearchFilters = {},
): Promise<LocalExerciseRecord[]> {
  const all = await db.exercises.toArray();
  const q = normalizeSearchText(filters.query ?? "");
  const cat = (filters.category ?? "").trim().toLowerCase();
  const eq = (filters.equipment ?? "").trim().toLowerCase();
  const muscle = (filters.muscle ?? "").trim().toLowerCase();

  const filtered = all.filter((ex) => {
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
      const haystack = normalizeSearchText(
        [
          ex.name,
          ex.nameEn ?? "",
          ...(ex.aliases ?? []),
          ex.equipment,
          formatEquipmentEsMx(ex.equipment),
          ex.category,
          formatCategoryEsMx(ex.category),
          ...ex.primaryMuscles,
          ...ex.primaryMuscles.map(formatMuscleEsMx),
          ...ex.secondaryMuscles,
          ...ex.secondaryMuscles.map(formatMuscleEsMx),
        ].join(" "),
      );
      return haystack.includes(q);
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (q) {
      const diff = scoreExerciseMatch(b, q) - scoreExerciseMatch(a, q);
      if (diff !== 0) {
        return diff;
      }
    }
    return a.name.localeCompare(b.name, "es-MX");
  });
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
