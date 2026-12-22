import type { ExtendedBodyPart, Slug } from "react-muscle-highlighter";
import {
  PRIMARY_MUSCLE_CREDIT,
  SECONDARY_MUSCLE_CREDIT,
} from "@/entities/analytics";

export type CanonicalMuscleKey =
  | "chest"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abdominals"
  | "quadriceps"
  | "adductors"
  | "abductors"
  | "calves"
  | "lats"
  | "middle_back"
  | "lower_back"
  | "traps"
  | "glutes"
  | "hamstrings";

export interface MuscleMetadata {
  key: CanonicalMuscleKey;
  label: string;
  svgSlug: Slug;
  defaultSide: "front" | "back";
}

export const MUSCLE_CATALOG_METADATA: Record<CanonicalMuscleKey, MuscleMetadata> = {
  chest: { key: "chest", label: "Pectoral", svgSlug: "chest", defaultSide: "front" },
  shoulders: {
    key: "shoulders",
    label: "Hombros (deltoides)",
    svgSlug: "deltoids",
    defaultSide: "front",
  },
  biceps: { key: "biceps", label: "Bíceps", svgSlug: "biceps", defaultSide: "front" },
  triceps: { key: "triceps", label: "Tríceps", svgSlug: "triceps", defaultSide: "back" },
  forearms: {
    key: "forearms",
    label: "Antebrazos",
    svgSlug: "forearm",
    defaultSide: "front",
  },
  abdominals: {
    key: "abdominals",
    label: "Abdominales / Core",
    svgSlug: "abs",
    defaultSide: "front",
  },
  quadriceps: {
    key: "quadriceps",
    label: "Cuádriceps",
    svgSlug: "quadriceps",
    defaultSide: "front",
  },
  adductors: {
    key: "adductors",
    label: "Aductores",
    svgSlug: "adductors",
    defaultSide: "front",
  },
  abductors: {
    key: "abductors",
    label: "Abductores / Glúteo medio",
    svgSlug: "gluteal",
    defaultSide: "back",
  },
  calves: { key: "calves", label: "Gemelos", svgSlug: "calves", defaultSide: "back" },
  lats: {
    key: "lats",
    label: "Dorsal ancho",
    svgSlug: "upper-back",
    defaultSide: "back",
  },
  middle_back: {
    key: "middle_back",
    label: "Espalda media",
    svgSlug: "upper-back",
    defaultSide: "back",
  },
  lower_back: {
    key: "lower_back",
    label: "Zona lumbar",
    svgSlug: "lower-back",
    defaultSide: "back",
  },
  traps: {
    key: "traps",
    label: "Trapecios",
    svgSlug: "trapezius",
    defaultSide: "back",
  },
  glutes: { key: "glutes", label: "Glúteos", svgSlug: "gluteal", defaultSide: "back" },
  hamstrings: {
    key: "hamstrings",
    label: "Isquiosurales",
    svgSlug: "hamstring",
    defaultSide: "back",
  },
};

export const ALL_CANONICAL_MUSCLE_KEYS: readonly CanonicalMuscleKey[] = Object.keys(
  MUSCLE_CATALOG_METADATA,
) as CanonicalMuscleKey[];

const MUSCLE_ALIASES: Record<string, CanonicalMuscleKey> = {
  chest: "chest",
  pectoral: "chest",
  pectorals: "chest",
  pecho: "chest",
  shoulders: "shoulders",
  shoulder: "shoulders",
  deltoids: "shoulders",
  "deltoides anterior": "shoulders",
  "deltoides lateral": "shoulders",
  "deltoides posterior": "shoulders",
  deltoides: "shoulders",
  hombros: "shoulders",
  hombro: "shoulders",
  biceps: "biceps",
  "bíceps": "biceps",
  triceps: "triceps",
  "tríceps": "triceps",
  forearms: "forearms",
  forearm: "forearms",
  antebrazos: "forearms",
  abdominals: "abdominals",
  abs: "abdominals",
  core: "abdominals",
  abdomen: "abdominals",
  quadriceps: "quadriceps",
  quads: "quadriceps",
  "cuádriceps": "quadriceps",
  cuadriceps: "quadriceps",
  adductors: "adductors",
  aductores: "adductors",
  abductors: "abductors",
  abductores: "abductors",
  calves: "calves",
  gemelos: "calves",
  lats: "lats",
  dorsal: "lats",
  dorsales: "lats",
  "middle back": "middle_back",
  middle_back: "middle_back",
  "upper-back": "middle_back",
  "espalda media": "middle_back",
  "lower back": "lower_back",
  lower_back: "lower_back",
  "lower-back": "lower_back",
  lumbar: "lower_back",
  traps: "traps",
  trapezius: "traps",
  trapecios: "traps",
  glutes: "glutes",
  gluteal: "glutes",
  "glúteos": "glutes",
  gluteos: "glutes",
  hamstrings: "hamstrings",
  hamstring: "hamstrings",
  isquiosurales: "hamstrings",
  isquiotibiales: "hamstrings",
};

export function normalizeMuscleKey(raw: string): CanonicalMuscleKey | null {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned in MUSCLE_ALIASES) {
    return MUSCLE_ALIASES[cleaned] ?? null;
  }
  if (cleaned.includes("deltoid") || cleaned.includes("hombro")) {
    return "shoulders";
  }
  if (cleaned.includes("pector") || cleaned.includes("pecho")) {
    return "chest";
  }
  if (cleaned.includes("tricep") || cleaned.includes("trícep")) {
    return "triceps";
  }
  if (cleaned.includes("bicep") || cleaned.includes("bícep")) {
    return "biceps";
  }
  return null;
}

export interface MuscleAnalyticsSetInput {
  sessionId: string;
  exerciseId: string;
  isWarmup: boolean;
}

export interface MuscleAnalyticsCatalogEntry {
  primaryMuscles: readonly string[];
  secondaryMuscles: readonly string[];
}

export interface MuscleVolumeStat {
  key: CanonicalMuscleKey;
  label: string;
  svgSlug: Slug;
  defaultSide: "front" | "back";
  primarySets: number;
  secondarySets: number;
  effectiveSets: number;
  weeklySessions: number;
  intensityTier: 0 | 1 | 2 | 3;
}

export interface WeeklyMuscleAnalyticsReport {
  byMuscle: Record<CanonicalMuscleKey, MuscleVolumeStat>;
  totalWorkingSets: number;
  totalExcludedWarmups: number;
}

function resolveIntensityTier(effectiveSets: number): 0 | 1 | 2 | 3 {
  if (effectiveSets <= 0) {
    return 0;
  }
  if (effectiveSets < 4) {
    return 1;
  }
  if (effectiveSets < 10) {
    return 2;
  }
  return 3;
}

/**
 * Calcula volumen efectivo ponderado (1.0 primario, 0.5 secundario) y frecuencia
 * semanal deduplicada por sesión única (UC-03, AC-03.1, INV-03).
 */
export function calculateWeeklyMuscleAnalytics(
  sets: readonly MuscleAnalyticsSetInput[],
  catalogByExerciseId: ReadonlyMap<string, MuscleAnalyticsCatalogEntry>,
): WeeklyMuscleAnalyticsReport {
  const accumulators = new Map<
    CanonicalMuscleKey,
    {
      primarySets: number;
      secondarySets: number;
      sessionCredits: Map<string, number>;
    }
  >();

  for (const key of ALL_CANONICAL_MUSCLE_KEYS) {
    accumulators.set(key, {
      primarySets: 0,
      secondarySets: 0,
      sessionCredits: new Map(),
    });
  }

  let totalWorkingSets = 0;
  let totalExcludedWarmups = 0;

  for (const s of sets) {
    if (s.isWarmup) {
      totalExcludedWarmups += 1;
      continue;
    }
    totalWorkingSets += 1;

    const entry = catalogByExerciseId.get(s.exerciseId);
    if (!entry) {
      continue;
    }

    const primaryKeys = new Set<CanonicalMuscleKey>();
    for (const raw of entry.primaryMuscles) {
      const k = normalizeMuscleKey(raw);
      if (k) {
        primaryKeys.add(k);
      }
    }

    const secondaryKeys = new Set<CanonicalMuscleKey>();
    for (const raw of entry.secondaryMuscles) {
      const k = normalizeMuscleKey(raw);
      if (k && !primaryKeys.has(k)) {
        secondaryKeys.add(k);
      }
    }

    for (const key of primaryKeys) {
      const acc = accumulators.get(key);
      if (!acc) {
        continue;
      }
      acc.primarySets += 1;
      acc.sessionCredits.set(
        s.sessionId,
        (acc.sessionCredits.get(s.sessionId) ?? 0) + PRIMARY_MUSCLE_CREDIT,
      );
    }

    for (const key of secondaryKeys) {
      const acc = accumulators.get(key);
      if (!acc) {
        continue;
      }
      acc.secondarySets += 1;
      acc.sessionCredits.set(
        s.sessionId,
        (acc.sessionCredits.get(s.sessionId) ?? 0) + SECONDARY_MUSCLE_CREDIT,
      );
    }
  }

  const byMuscle = {} as Record<CanonicalMuscleKey, MuscleVolumeStat>;
  for (const key of ALL_CANONICAL_MUSCLE_KEYS) {
    const meta = MUSCLE_CATALOG_METADATA[key];
    const acc = accumulators.get(key)!;
    const effectiveSets =
      Math.round(
        (acc.primarySets * PRIMARY_MUSCLE_CREDIT +
          acc.secondarySets * SECONDARY_MUSCLE_CREDIT) *
          10,
      ) / 10;

    let weeklySessions = 0;
    for (const credit of acc.sessionCredits.values()) {
      if (credit >= SECONDARY_MUSCLE_CREDIT) {
        weeklySessions += 1;
      }
    }

    byMuscle[key] = {
      key,
      label: meta.label,
      svgSlug: meta.svgSlug,
      defaultSide: meta.defaultSide,
      primarySets: acc.primarySets,
      secondarySets: acc.secondarySets,
      effectiveSets,
      weeklySessions,
      intensityTier: resolveIntensityTier(effectiveSets),
    };
  }

  return {
    byMuscle,
    totalWorkingSets,
    totalExcludedWarmups,
  };
}

/**
 * Mapea los resultados ponderados a la lista ExtendedBodyPart de react-muscle-highlighter.
 */
export function buildHighlighterData(
  report: WeeklyMuscleAnalyticsReport,
): ExtendedBodyPart[] {
  const maxIntensityBySlug = new Map<Slug, number>();

  for (const stat of Object.values(report.byMuscle)) {
    if (stat.intensityTier <= 0) {
      continue;
    }
    const prev = maxIntensityBySlug.get(stat.svgSlug) ?? 0;
    if (stat.intensityTier > prev) {
      maxIntensityBySlug.set(stat.svgSlug, stat.intensityTier);
    }
  }

  return Array.from(maxIntensityBySlug.entries()).map(([slug, intensity]) => ({
    slug,
    intensity,
  }));
}

export function resolveMuscleKeyFromSvgSlug(slug: Slug): CanonicalMuscleKey | null {
  const match = ALL_CANONICAL_MUSCLE_KEYS.find(
    (key) => MUSCLE_CATALOG_METADATA[key].svgSlug === slug,
  );
  return match ?? null;
}
