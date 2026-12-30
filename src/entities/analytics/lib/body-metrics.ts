import { lbToKg, type WeightUnit } from "@/shared/lib/units";

export const BODY_FAT_PCT_MIN = 2;
export const BODY_FAT_PCT_MAX = 70;
export const BODYWEIGHT_MIN_KG = 20;
export const BODYWEIGHT_MAX_KG = 400;
export const DEFAULT_TREND_ALPHA = 0.2;

const KCAL_PER_G_PROTEIN = 4;
const KCAL_PER_G_CARBS = 4;
const KCAL_PER_G_FAT = 9;
const DAY_MS = 86_400_000;

export interface BodyMetricEntry {
  recordedDate: string; // YYYY-MM-DD
  weightKg: number | null;
  bodyFatPct: number | null;
}

export interface BodyweightTrendPoint {
  recordedDate: string;
  rawWeightKg: number;
  trendWeightKg: number;
  bodyFatPct: number | null;
  weeklyDeltaKg: number | null;
}

export interface MacroSummaryInput {
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  kcal: number | null;
  targetKcal: number | null;
}

export interface MacroSummary {
  macroKcal: number;
  totalKcal: number;
  remainingKcal: number | null;
  proteinPct: number | null;
  carbsPct: number | null;
  fatPct: number | null;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function dateKey(value: string): string {
  return value.slice(0, 10);
}

function dateToUtcMs(value: string): number {
  return Date.parse(`${dateKey(value)}T00:00:00.000Z`);
}

/**
 * Tendencia de peso corporal suavizada por media móvil exponencial (EMA).
 * Deduplica por fecha (la última entrada gana, igual que UNIQUE(user_id, recorded_date)),
 * descarta pesos nulos y ordena cronológicamente.
 */
export function calculateBodyweightTrend(
  entries: readonly BodyMetricEntry[],
  smoothingAlpha = DEFAULT_TREND_ALPHA,
): BodyweightTrendPoint[] {
  if (!(smoothingAlpha > 0 && smoothingAlpha <= 1)) {
    throw new RangeError("smoothingAlpha debe estar en el rango (0, 1].");
  }

  const byDate = new Map<string, BodyMetricEntry>();
  for (const entry of entries) {
    byDate.set(dateKey(entry.recordedDate), entry);
  }

  const weighted = Array.from(byDate.entries())
    .filter(([, entry]) => entry.weightKg !== null && Number.isFinite(entry.weightKg))
    .sort(([a], [b]) => a.localeCompare(b));

  const points: BodyweightTrendPoint[] = [];
  let previousTrend: number | null = null;

  for (const [recordedDate, entry] of weighted) {
    const raw = entry.weightKg as number;
    const trend: number =
      previousTrend === null ? raw : smoothingAlpha * raw + (1 - smoothingAlpha) * previousTrend;
    previousTrend = trend;

    const currentMs = dateToUtcMs(recordedDate);
    let reference: BodyweightTrendPoint | null = null;
    for (let i = points.length - 1; i >= 0; i -= 1) {
      const candidate = points[i];
      if (candidate && currentMs - dateToUtcMs(candidate.recordedDate) >= 7 * DAY_MS) {
        reference = candidate;
        break;
      }
    }

    const trendRounded = roundTo(trend, 2);
    points.push({
      recordedDate,
      rawWeightKg: roundTo(raw, 3),
      trendWeightKg: trendRounded,
      bodyFatPct: entry.bodyFatPct,
      weeklyDeltaKg: reference ? roundTo(trendRounded - reference.trendWeightKg, 2) : null,
    });
  }

  return points;
}

/**
 * Normaliza una entrada de peso corporal a kg con la precisión de body_metrics.weight_kg
 * NUMERIC(6,2) (INV-04).
 */
export function normalizeBodyweightInput(
  value: number | null,
  unit: WeightUnit,
): number | null {
  if (value === null) {
    return null;
  }
  if (!Number.isFinite(value)) {
    throw new RangeError("El peso corporal debe ser un número válido.");
  }
  const kg = roundTo(unit === "lb" ? (lbToKg(value) as number) : value, 2);
  if (kg < BODYWEIGHT_MIN_KG || kg > BODYWEIGHT_MAX_KG) {
    throw new RangeError(
      `El peso corporal debe estar entre ${BODYWEIGHT_MIN_KG} y ${BODYWEIGHT_MAX_KG} kg.`,
    );
  }
  return kg;
}

/**
 * Valida el porcentaje graso contra el CHECK 2–70 % (NUMERIC(4,1)); null = no registrado.
 */
export function normalizeBodyFatPct(value: number | null): number | null {
  if (value === null) {
    return null;
  }
  if (!Number.isFinite(value) || value < BODY_FAT_PCT_MIN || value > BODY_FAT_PCT_MAX) {
    throw new RangeError(
      `El porcentaje graso debe estar entre ${BODY_FAT_PCT_MIN} y ${BODY_FAT_PCT_MAX} %.`,
    );
  }
  return roundTo(value, 1);
}

/**
 * Último peso corporal conocido en o antes de una fecha (para e1RM de calistenia lastrada).
 */
export function resolveBodyweightOnDate(
  entries: readonly BodyMetricEntry[],
  onOrBefore: string,
): number | null {
  const limit = dateKey(onOrBefore);
  let bestDate: string | null = null;
  let bestWeight: number | null = null;
  for (const entry of entries) {
    const key = dateKey(entry.recordedDate);
    if (entry.weightKg === null || key > limit) {
      continue;
    }
    if (bestDate === null || key >= bestDate) {
      bestDate = key;
      bestWeight = entry.weightKg;
    }
  }
  return bestWeight;
}

/**
 * Resumen calórico diario usando 4/4/9 kcal por gramo de proteína/carbohidratos/grasa.
 */
export function calculateMacroSummary(input: MacroSummaryInput): MacroSummary {
  const proteinKcal = (input.proteinG ?? 0) * KCAL_PER_G_PROTEIN;
  const carbsKcal = (input.carbsG ?? 0) * KCAL_PER_G_CARBS;
  const fatKcal = (input.fatG ?? 0) * KCAL_PER_G_FAT;
  const macroKcal = roundTo(proteinKcal + carbsKcal + fatKcal, 0);
  const totalKcal = input.kcal ?? macroKcal;

  const pct = (part: number) => (macroKcal > 0 ? roundTo((part / macroKcal) * 100, 1) : null);

  return {
    macroKcal,
    totalKcal,
    remainingKcal: input.targetKcal === null ? null : roundTo(input.targetKcal - totalKcal, 0),
    proteinPct: pct(proteinKcal),
    carbsPct: pct(carbsKcal),
    fatPct: pct(fatKcal),
  };
}

/**
 * En ejercicios de peso corporal la carga introducida es lastre añadido
 * (`added_bodyweight_kg`) y `weight_kg` queda en null.
 */
export function splitBodyweightLoad(input: {
  isBodyweight: boolean;
  loadKg: number | null;
}): { weightKg: number | null; addedBodyweightKg: number | null } {
  if (!input.isBodyweight) {
    return { weightKg: input.loadKg, addedBodyweightKg: null };
  }
  return { weightKg: null, addedBodyweightKg: input.loadKg };
}
