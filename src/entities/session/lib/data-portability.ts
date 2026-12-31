import type {
  LocalBodyMetricRecord,
  LocalCoachClientRecord,
  LocalExerciseRecord,
  LocalLimitationRecord,
  LocalNutritionLogRecord,
  LocalWorkoutSessionRecord,
  LocalWorkoutSetRecord,
} from "@/shared/db/local-db";
import type {
  LocalProgramRecord,
  LocalWorkoutTemplateRecord,
} from "@/entities/program/lib/program-hierarchy";
import { z } from "zod";
import { lbToKg, type WeightUnit } from "@/shared/lib/units";

export type CsvSourceFormat = "strong" | "hevy" | "generic";

export interface CsvFormatDetection {
  format: CsvSourceFormat;
  suggestedUnit: WeightUnit;
}

export interface CsvImportPreviewRow {
  rowNumber: number;
  sessionTitle: string;
  exerciseName: string;
  matchedCatalog: boolean;
  isWarmup: boolean;
  weightKg: number | null;
  reps: number | null;
  effortValue: number | null;
}

export interface CsvImportPlan {
  detectedFormat: CsvSourceFormat;
  sourceUnit: WeightUnit;
  totalSetRows: number;
  sessionCount: number;
  matchedExerciseCount: number;
  newCustomExercises: LocalExerciseRecord[];
  sessionsToCreate: LocalWorkoutSessionRecord[];
  setsToCreate: LocalWorkoutSetRecord[];
  sampleRows: CsvImportPreviewRow[];
  errors: string[];
}

function roundThree(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function detectDelimiter(rawCsv: string): "," | ";" {
  const firstLineEnd = rawCsv.search(/\r?\n/);
  const headerLine = firstLineEnd === -1 ? rawCsv : rawCsv.slice(0, firstLineEnd);
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;

  for (let i = 0; i < headerLine.length; i += 1) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ",") commas += 1;
      if (ch === ";") semicolons += 1;
    }
  }
  return semicolons > commas ? ";" : ",";
}

/**
 * Parser CSV RFC-4180 puro: soporta BOM UTF-8, delimitador `,`/`;`,
 * comillas escapadas `""` y saltos de línea `\r\n` o `\n`.
 */
export function parseCsvRows(rawCsv: string): string[][] {
  const cleaned = rawCsv.replace(/^\uFEFF/, "");
  if (!cleaned.trim()) {
    return [];
  }

  const delimiter = detectDelimiter(cleaned);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

export function detectCsvSourceFormat(headers: readonly string[]): CsvFormatDetection {
  const normalized = headers.map((h) => h.trim().toLowerCase());
  const hasAny = (names: string[]) => names.some((n) => normalized.includes(n));

  let format: CsvSourceFormat = "generic";
  if (
    hasAny(["exercise_title"]) ||
    (hasAny(["set_index"]) && hasAny(["set_type"])) ||
    (hasAny(["start_time"]) && hasAny(["exercise_title"]))
  ) {
    format = "hevy";
  } else if (
    hasAny(["exercise name"]) &&
    (hasAny(["set order"]) || hasAny(["workout name"]))
  ) {
    format = "strong";
  }

  const suggestsLb = normalized.some(
    (h) => h.includes("lbs") || h.includes("(lb)") || h.endsWith("_lb"),
  );

  return {
    format,
    suggestedUnit: suggestsLb ? "lb" : "kg",
  };
}

function parseNullableNumber(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim().replace(",", ".");
  if (!trimmed) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function parseDurationSeconds(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return null;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number.parseInt(trimmed, 10);
  }
  let total = 0;
  let matched = false;
  const hours = trimmed.match(/(\d+)\s*h/);
  const mins = trimmed.match(/(\d+)\s*m/);
  const secs = trimmed.match(/(\d+)\s*s/);
  if (hours?.[1]) {
    total += Number.parseInt(hours[1], 10) * 3600;
    matched = true;
  }
  if (mins?.[1]) {
    total += Number.parseInt(mins[1], 10) * 60;
    matched = true;
  }
  if (secs?.[1]) {
    total += Number.parseInt(secs[1], 10);
    matched = true;
  }
  return matched ? total : null;
}

function parseIsoTimestamp(raw: string | undefined, fallbackIso: string): string {
  if (!raw || !raw.trim()) {
    return fallbackIso;
  }
  const candidate = raw.trim().replace(" ", "T");
  const parsed = new Date(candidate);
  if (Number.isNaN(parsed.getTime())) {
    return fallbackIso;
  }
  return parsed.toISOString();
}

function findColumnIndex(headers: readonly string[], aliases: readonly string[]): number {
  for (const alias of aliases) {
    const idx = headers.indexOf(alias);
    if (idx !== -1) {
      return idx;
    }
  }
  return -1;
}

/**
 * Convierte un CSV de Strong, Hevy o genérico en un plan de importación
 * validado con pesos normalizados estrictamente a kg (INV-04) y ejercicios
 * no emparejados marcados como coverage_unknown (INV-06).
 */
export function buildCsvImportPlan(
  rawCsv: string,
  options: {
    sourceUnit: WeightUnit;
    catalog: readonly LocalExerciseRecord[];
    nowIso?: string;
  },
): CsvImportPlan {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const rows = parseCsvRows(rawCsv);
  if (rows.length < 2) {
    return {
      detectedFormat: "generic",
      sourceUnit: options.sourceUnit,
      totalSetRows: 0,
      sessionCount: 0,
      matchedExerciseCount: 0,
      newCustomExercises: [],
      sessionsToCreate: [],
      setsToCreate: [],
      sampleRows: [],
      errors: ["El archivo CSV no contiene filas de datos válidas."],
    };
  }

  const rawHeaders = rows[0] ?? [];
  const headers = rawHeaders.map((h) => h.trim().toLowerCase());
  const detection = detectCsvSourceFormat(rawHeaders);

  const colDate = findColumnIndex(headers, ["start_time", "date", "performed_at", "session_date"]);
  const colEnd = findColumnIndex(headers, ["end_time", "completed_at"]);
  const colDuration = findColumnIndex(headers, ["duration", "duration_seconds"]);
  const colWorkout = findColumnIndex(headers, ["workout name", "title", "workout", "session_name"]);
  const colExercise = findColumnIndex(headers, ["exercise name", "exercise_title", "exercise"]);
  const colSetOrder = findColumnIndex(headers, ["set order", "set_index", "set_number"]);
  const colSetType = findColumnIndex(headers, ["set_type", "set type"]);
  const colWeight = findColumnIndex(headers, [
    "weight",
    "weight_kg",
    "weight_lbs",
    "weight (kg)",
    "weight (lbs)",
    "weight (lb)",
  ]);
  const colReps = findColumnIndex(headers, ["reps", "repetitions"]);
  const colRpe = findColumnIndex(headers, ["rpe"]);
  const colRir = findColumnIndex(headers, ["rir"]);

  const errors: string[] = [];
  if (colExercise === -1) {
    errors.push("No se encontró una columna de nombre de ejercicio ('Exercise Name' o 'exercise_title').");
    return {
      detectedFormat: detection.format,
      sourceUnit: options.sourceUnit,
      totalSetRows: 0,
      sessionCount: 0,
      matchedExerciseCount: 0,
      newCustomExercises: [],
      sessionsToCreate: [],
      setsToCreate: [],
      sampleRows: [],
      errors,
    };
  }

  const catalogByExactName = new Map<string, LocalExerciseRecord>();
  const catalogBySlug = new Map<string, LocalExerciseRecord>();
  for (const item of options.catalog) {
    catalogByExactName.set(item.name.trim().toLowerCase(), item);
    catalogBySlug.set(item.slug.trim().toLowerCase(), item);
    if (item.nameEn) {
      const enKey = item.nameEn.trim().toLowerCase();
      if (!catalogByExactName.has(enKey)) {
        catalogByExactName.set(enKey, item);
      }
      const enSlug = slugifyName(item.nameEn);
      if (enSlug && !catalogBySlug.has(enSlug)) {
        catalogBySlug.set(enSlug, item);
      }
    }
    for (const alias of item.aliases ?? []) {
      const aliasKey = alias.trim().toLowerCase();
      if (aliasKey && !catalogByExactName.has(aliasKey)) {
        catalogByExactName.set(aliasKey, item);
      }
    }
  }

  const matchedIds = new Set<string>();
  const customByName = new Map<string, LocalExerciseRecord>();
  const sessionsMap = new Map<
    string,
    {
      session: LocalWorkoutSessionRecord;
      exerciseOrderById: Map<string, number>;
      setCounter: Map<string, number>;
    }
  >();
  const setsToCreate: LocalWorkoutSetRecord[] = [];
  const sampleRows: CsvImportPreviewRow[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    const exerciseNameRaw = row[colExercise]?.trim() ?? "";
    if (!exerciseNameRaw) {
      errors.push(`Fila ${i + 1}: nombre de ejercicio vacío, omitida.`);
      continue;
    }

    const nameKey = exerciseNameRaw.toLowerCase();
    const slugKey = slugifyName(exerciseNameRaw);
    let exercise = catalogByExactName.get(nameKey) ?? catalogBySlug.get(slugKey) ?? null;
    let matchedCatalog = true;

    if (exercise) {
      matchedIds.add(exercise.id);
    } else {
      matchedCatalog = false;
      const existingCustom = customByName.get(nameKey);
      if (existingCustom) {
        exercise = existingCustom;
      } else {
        const customId = crypto.randomUUID();
        const createdCustom: LocalExerciseRecord = {
          id: customId,
          ownerUserId: "local-user",
          slug: slugKey || `custom-${customId.slice(0, 8)}`,
          name: exerciseNameRaw,
          category: "strength",
          equipment: "other",
          isUnilateral: false,
          isBodyweight: false,
          weightIncrementKg: 2.5,
          primaryMuscles: [],
          secondaryMuscles: [],
          jointsInvolved: [],
          movementPattern: null,
          anatomicalCoverageComplete: false,
          instructions: [],
        };
        customByName.set(nameKey, createdCustom);
        exercise = createdCustom;
      }
    }

    const rawDate = colDate !== -1 ? row[colDate] : undefined;
    const rawEnd = colEnd !== -1 ? row[colEnd] : undefined;
    const startedAtIso = parseIsoTimestamp(rawDate, nowIso);
    const workoutTitle =
      (colWorkout !== -1 ? row[colWorkout]?.trim() : "") || "Entrenamiento importado";
    const dateKey = rawDate?.trim().slice(0, 10) || startedAtIso.slice(0, 10);
    const sessionKey = `${dateKey}::${workoutTitle.toLowerCase()}`;

    let bucket = sessionsMap.get(sessionKey);
    if (!bucket) {
      const completedAtIso = rawEnd
        ? parseIsoTimestamp(rawEnd, startedAtIso)
        : startedAtIso;
      const durationFromCol = colDuration !== -1 ? parseDurationSeconds(row[colDuration]) : null;
      const diffDuration = Math.max(
        0,
        Math.round(
          (new Date(completedAtIso).getTime() - new Date(startedAtIso).getTime()) / 1000,
        ),
      );
      const durationSeconds = durationFromCol ?? (diffDuration > 0 ? diffDuration : null);

      bucket = {
        session: {
          id: crypto.randomUUID(),
          templateId: null,
          templateSnapshotName: workoutTitle,
          status: "completed",
          exercises: [],
          startedAt: startedAtIso,
          completedAt: completedAtIso,
          durationSeconds,
          clientMutationId: crypto.randomUUID(),
          syncStatus: "pending",
          updatedAt: nowIso,
        },
        exerciseOrderById: new Map(),
        setCounter: new Map(),
      };
      sessionsMap.set(sessionKey, bucket);
    }

    let exerciseOrder = bucket.exerciseOrderById.get(exercise.id);
    if (exerciseOrder === undefined) {
      exerciseOrder = bucket.session.exercises.length + 1;
      bucket.exerciseOrderById.set(exercise.id, exerciseOrder);
      bucket.session.exercises.push({
        exerciseId: exercise.id,
        slug: exercise.slug,
        exerciseName: exercise.name,
        equipment: exercise.equipment,
        isUnilateral: Boolean(exercise.isUnilateral),
        isBodyweight: Boolean(exercise.isBodyweight),
        weightIncrementKg: exercise.weightIncrementKg ?? 2.5,
        primaryMuscles: [...exercise.primaryMuscles],
        orderIndex: exerciseOrder,
        targetSets: 3,
        repMin: null,
        repMax: null,
        targetRir: null,
        restSeconds: null,
        firstLimbRestSeconds: null,
      });
    }

    const rawSetOrder = (colSetOrder !== -1 ? row[colSetOrder] : "")?.toLowerCase() ?? "";
    const rawSetType = (colSetType !== -1 ? row[colSetType] : "")?.toLowerCase() ?? "";
    const isWarmup =
      rawSetOrder === "w" ||
      rawSetOrder === "warmup" ||
      rawSetType === "warmup" ||
      rawSetType === "w";
    const reachedFailure =
      rawSetOrder === "f" ||
      rawSetOrder === "failure" ||
      rawSetType === "failure" ||
      rawSetType === "f";

    const counterKey = `${exercise.id}:${isWarmup ? "w" : "n"}`;
    const nextSetNumber = (bucket.setCounter.get(counterKey) ?? 0) + 1;
    bucket.setCounter.set(counterKey, nextSetNumber);

    const rawWeight = colWeight !== -1 ? parseNullableNumber(row[colWeight]) : null;
    const weightKg =
      rawWeight === null
        ? null
        : options.sourceUnit === "lb"
          ? lbToKg(rawWeight)
          : roundThree(rawWeight);

    const rawReps = colReps !== -1 ? parseNullableNumber(row[colReps]) : null;
    const reps = rawReps === null ? null : Math.max(0, Math.round(rawReps));

    const rawRpe = colRpe !== -1 ? parseNullableNumber(row[colRpe]) : null;
    const rawRir = colRir !== -1 ? parseNullableNumber(row[colRir]) : null;
    let effortScale: "rpe" | "rir" | null = null;
    let effortValue: number | null = null;
    if (rawRir !== null && rawRir >= 0 && rawRir <= 10) {
      effortScale = "rir";
      effortValue = rawRir;
    } else if (rawRpe !== null && rawRpe >= 0 && rawRpe <= 10) {
      effortScale = "rpe";
      effortValue = rawRpe;
    }

    setsToCreate.push({
      id: crypto.randomUUID(),
      sessionId: bucket.session.id,
      exerciseId: exercise.id,
      exerciseOrder,
      setNumber: nextSetNumber,
      isWarmup,
      limbSide: "both",
      weightKg,
      reps,
      effortScale,
      effortValue,
      reachedFailure,
      performedAt: startedAtIso,
      clientMutationId: crypto.randomUUID(),
      syncStatus: "pending",
    });

    if (sampleRows.length < 5) {
      sampleRows.push({
        rowNumber: i + 1,
        sessionTitle: workoutTitle,
        exerciseName: exercise.name,
        matchedCatalog,
        isWarmup,
        weightKg,
        reps,
        effortValue,
      });
    }
  }

  return {
    detectedFormat: detection.format,
    sourceUnit: options.sourceUnit,
    totalSetRows: setsToCreate.length,
    sessionCount: sessionsMap.size,
    matchedExerciseCount: matchedIds.size,
    newCustomExercises: Array.from(customByName.values()),
    sessionsToCreate: Array.from(sessionsMap.values()).map((entry) => entry.session),
    setsToCreate,
    sampleRows,
    errors,
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface FullBackupPayload {
  exportedAt: string;
  preferences: Record<string, unknown>;
  customExercises: LocalExerciseRecord[];
  programs: LocalProgramRecord[];
  templates: LocalWorkoutTemplateRecord[];
  sessions: LocalWorkoutSessionRecord[];
  sets: LocalWorkoutSetRecord[];
  limitations: LocalLimitationRecord[];
  bodyMetrics?: LocalBodyMetricRecord[];
  nutritionLogs?: LocalNutritionLogRecord[];
  coachClients?: LocalCoachClientRecord[];
}

export function serializeFullBackupJson(payload: FullBackupPayload): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      app: "IronLedger",
      ...payload,
    },
    null,
    2,
  );
}

const BackupRecordWithIdSchema = z
  .object({
    id: z.string().min(1).max(128),
  })
  .passthrough();

const FullBackupSchema = z.object({
  schemaVersion: z.number().int().min(1).max(2),
  app: z.string().optional(),
  exportedAt: z.string().optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
  customExercises: z.array(BackupRecordWithIdSchema).default([]),
  programs: z.array(BackupRecordWithIdSchema).default([]),
  templates: z.array(BackupRecordWithIdSchema).default([]),
  sessions: z.array(BackupRecordWithIdSchema).default([]),
  sets: z.array(BackupRecordWithIdSchema).default([]),
  limitations: z.array(BackupRecordWithIdSchema).default([]),
  bodyMetrics: z.array(BackupRecordWithIdSchema).default([]),
  nutritionLogs: z.array(BackupRecordWithIdSchema).default([]),
  coachClients: z.array(BackupRecordWithIdSchema).default([]),
});

export interface FullBackupRestorePlan {
  valid: boolean;
  error: string | null;
  exportedAt: string | null;
  preferences: Record<string, unknown> | null;
  customExercises: LocalExerciseRecord[];
  programs: LocalProgramRecord[];
  templates: LocalWorkoutTemplateRecord[];
  sessions: LocalWorkoutSessionRecord[];
  sets: LocalWorkoutSetRecord[];
  limitations: LocalLimitationRecord[];
  bodyMetrics: LocalBodyMetricRecord[];
  nutritionLogs: LocalNutritionLogRecord[];
  coachClients: LocalCoachClientRecord[];
  totalRecords: number;
}

/**
 * Valida y analiza un archivo de respaldo JSON exportado por IronLedger.
 */
export function parseFullBackupJson(rawJson: string): FullBackupRestorePlan {
  const empty: FullBackupRestorePlan = {
    valid: false,
    error: null,
    exportedAt: null,
    preferences: null,
    customExercises: [],
    programs: [],
    templates: [],
    sessions: [],
    sets: [],
    limitations: [],
    bodyMetrics: [],
    nutritionLogs: [],
    coachClients: [],
    totalRecords: 0,
  };

  if (!rawJson.trim()) {
    return { ...empty, error: "El archivo JSON está vacío." };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawJson.replace(/^\uFEFF/, ""));
  } catch {
    return { ...empty, error: "El archivo no contiene JSON válido." };
  }

  const parsed = FullBackupSchema.safeParse(parsedRaw);
  if (!parsed.success) {
    return {
      ...empty,
      error: "El archivo no corresponde al formato de respaldo de IronLedger (schemaVersion 1).",
    };
  }

  const data = parsed.data;
  const customExercises = data.customExercises as unknown as LocalExerciseRecord[];
  const programs = data.programs as unknown as LocalProgramRecord[];
  const templates = data.templates as unknown as LocalWorkoutTemplateRecord[];
  const sessions = data.sessions as unknown as LocalWorkoutSessionRecord[];
  const sets = data.sets as unknown as LocalWorkoutSetRecord[];
  const limitations = data.limitations as unknown as LocalLimitationRecord[];
  const bodyMetrics = data.bodyMetrics as unknown as LocalBodyMetricRecord[];
  const nutritionLogs = data.nutritionLogs as unknown as LocalNutritionLogRecord[];
  const coachClients = data.coachClients as unknown as LocalCoachClientRecord[];

  const totalRecords =
    customExercises.length +
    programs.length +
    templates.length +
    sessions.length +
    sets.length +
    limitations.length +
    bodyMetrics.length +
    nutritionLogs.length +
    coachClients.length;

  return {
    valid: true,
    error: null,
    exportedAt: data.exportedAt ?? null,
    preferences: data.preferences ?? null,
    customExercises,
    programs,
    templates,
    sessions,
    sets,
    limitations,
    bodyMetrics,
    nutritionLogs,
    coachClients,
    totalRecords,
  };
}

export function serializeWorkoutSetsCsv(
  sessions: readonly LocalWorkoutSessionRecord[],
  sets: readonly LocalWorkoutSetRecord[],
  catalogById: ReadonlyMap<string, LocalExerciseRecord>,
): string {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const header = [
    "session_id",
    "session_name",
    "session_started_at",
    "exercise_name",
    "exercise_order",
    "set_number",
    "is_warmup",
    "limb_side",
    "weight_kg",
    "added_bodyweight_kg",
    "reps",
    "effort_scale",
    "effort_value",
    "reached_failure",
    "performed_at",
  ].join(",");

  const sortedSets = [...sets].sort((a, b) => {
    const timeDiff = a.performedAt.localeCompare(b.performedAt);
    if (timeDiff !== 0) return timeDiff;
    if (a.exerciseOrder !== b.exerciseOrder) return a.exerciseOrder - b.exerciseOrder;
    return a.setNumber - b.setNumber;
  });

  const lines = [header];
  for (const item of sortedSets) {
    const session = sessionById.get(item.sessionId);
    const exercise = catalogById.get(item.exerciseId);
    lines.push(
      [
        item.sessionId,
        session?.templateSnapshotName ?? "",
        session?.startedAt ?? "",
        exercise?.name ?? item.exerciseId,
        item.exerciseOrder,
        item.setNumber,
        item.isWarmup,
        item.limbSide,
        item.weightKg,
        item.addedBodyweightKg ?? null,
        item.reps,
        item.effortScale,
        item.effortValue,
        item.reachedFailure,
        item.performedAt,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  return lines.join("\n");
}
