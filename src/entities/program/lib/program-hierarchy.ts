import type { ProgressionMode } from "@/entities/program";
import type {
  LocalSessionExerciseItem,
  SyncStatus,
} from "@/shared/db/local-db";

export type ProgramCategory =
  | "hypertrophy"
  | "strength"
  | "powerbuilding"
  | "general";

export interface LocalTemplateExerciseItem {
  id: string;
  exerciseId: string;
  slug: string;
  exerciseName: string;
  equipment: string;
  isUnilateral: boolean;
  isBodyweight: boolean;
  weightIncrementKg: number;
  primaryMuscles: string[];
  orderIndex: number;
  supersetGroup: string | null;
  targetSets: number;
  repMin: number | null;
  repMax: number | null;
  targetRir: number | null;
  restSeconds: number | null;
  firstLimbRestSeconds: number | null;
  tempo: string | null;
  progressionMode: ProgressionMode;
  notes: string | null;
}

export interface LocalProgramRecord {
  id: string;
  name: string;
  description: string | null;
  category: ProgramCategory;
  durationWeeks: number;
  mesocycleCount: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  clientMutationId: string;
  syncStatus: SyncStatus;
}

export interface LocalWorkoutTemplateRecord {
  id: string;
  programId: string | null;
  mesocycleIndex: number;
  microcycleWeek: number;
  dayIndex: number;
  folderName: string | null;
  name: string;
  notes: string | null;
  exercises: LocalTemplateExerciseItem[];
  createdAt: string;
  updatedAt: string;
  clientMutationId: string;
  syncStatus: SyncStatus;
}

export interface ProgramMicrocycleGroup {
  microcycleWeek: number;
  days: LocalWorkoutTemplateRecord[];
}

export interface ProgramMesocycleGroup {
  mesocycleIndex: number;
  microcycles: ProgramMicrocycleGroup[];
}

export interface GroupedProgramHierarchy {
  program: LocalProgramRecord;
  mesocycles: ProgramMesocycleGroup[];
}

export interface StarterPeriodizedDayDef {
  mesocycleIndex: number;
  microcycleWeek: number;
  dayIndex: number;
  name: string;
  notes: string;
  exercises: Array<{
    slug: string;
    targetSets: number;
    repMin: number;
    repMax: number;
    targetRir: number;
    restSeconds: number;
    firstLimbRestSeconds: number | null;
    supersetGroup?: string | null;
    tempo?: string | null;
    progressionMode?: ProgressionMode;
  }>;
}

export const STARTER_PERIODIZED_PROGRAM: {
  name: string;
  description: string;
  category: ProgramCategory;
  durationWeeks: number;
  mesocycleCount: number;
  days: StarterPeriodizedDayDef[];
} = {
  name: "Torso / Pierna Periodizado (4 semanas)",
  description:
    "Bloque base de 4 semanas con acumulación (Semana 1) y progresión de volumen/esfuerzo (Semana 2). Cada copia es inmutable e independiente (INV-02).",
  category: "powerbuilding",
  durationWeeks: 4,
  mesocycleCount: 1,
  days: [
    {
      mesocycleIndex: 1,
      microcycleWeek: 1,
      dayIndex: 1,
      name: "Semana 1 · Día 1 · Torso Fuerza",
      notes: "RIR 2 en básicos; prioriza técnica y velocidad concéntrica.",
      exercises: [
        {
          slug: "barbell-bench-press-medium-grip",
          targetSets: 3,
          repMin: 5,
          repMax: 8,
          targetRir: 2,
          restSeconds: 180,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
        {
          slug: "bent-over-barbell-row",
          targetSets: 3,
          repMin: 6,
          repMax: 10,
          targetRir: 2,
          restSeconds: 150,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
        {
          slug: "incline-dumbbell-press",
          targetSets: 3,
          repMin: 8,
          repMax: 12,
          targetRir: 2,
          restSeconds: 120,
          firstLimbRestSeconds: null,
          supersetGroup: "A",
          progressionMode: "double",
        },
        {
          slug: "one-arm-dumbbell-row",
          targetSets: 2,
          repMin: 8,
          repMax: 12,
          targetRir: 2,
          restSeconds: 120,
          firstLimbRestSeconds: 90,
          supersetGroup: "A",
          progressionMode: "double",
        },
      ],
    },
    {
      mesocycleIndex: 1,
      microcycleWeek: 1,
      dayIndex: 2,
      name: "Semana 1 · Día 2 · Pierna Hipertrofia",
      notes: "Controla la excéntrica de 3 segundos en sentadilla y RDL.",
      exercises: [
        {
          slug: "barbell-squat",
          targetSets: 3,
          repMin: 6,
          repMax: 10,
          targetRir: 2,
          restSeconds: 180,
          firstLimbRestSeconds: null,
          tempo: "3-1-1-0",
          progressionMode: "double",
        },
        {
          slug: "romanian-deadlift",
          targetSets: 3,
          repMin: 8,
          repMax: 12,
          targetRir: 2,
          restSeconds: 150,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
        {
          slug: "split-squat-with-dumbbells",
          targetSets: 2,
          repMin: 8,
          repMax: 12,
          targetRir: 2,
          restSeconds: 120,
          firstLimbRestSeconds: 90,
          progressionMode: "double",
        },
        {
          slug: "seated-leg-curl",
          targetSets: 3,
          repMin: 10,
          repMax: 15,
          targetRir: 1,
          restSeconds: 90,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
      ],
    },
    {
      mesocycleIndex: 1,
      microcycleWeek: 2,
      dayIndex: 1,
      name: "Semana 2 · Día 1 · Torso Progresión",
      notes: "Añade 1 serie en press banca y remo manteniendo RIR 1–2.",
      exercises: [
        {
          slug: "barbell-bench-press-medium-grip",
          targetSets: 4,
          repMin: 5,
          repMax: 8,
          targetRir: 1,
          restSeconds: 180,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
        {
          slug: "bent-over-barbell-row",
          targetSets: 4,
          repMin: 6,
          repMax: 10,
          targetRir: 1,
          restSeconds: 150,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
        {
          slug: "incline-dumbbell-press",
          targetSets: 3,
          repMin: 8,
          repMax: 12,
          targetRir: 1,
          restSeconds: 120,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
        {
          slug: "one-arm-dumbbell-row",
          targetSets: 3,
          repMin: 8,
          repMax: 12,
          targetRir: 1,
          restSeconds: 120,
          firstLimbRestSeconds: 90,
          progressionMode: "double",
        },
      ],
    },
    {
      mesocycleIndex: 1,
      microcycleWeek: 2,
      dayIndex: 2,
      name: "Semana 2 · Día 2 · Pierna Progresión",
      notes: "Progresa repeticiones o carga respecto a Semana 1.",
      exercises: [
        {
          slug: "barbell-squat",
          targetSets: 4,
          repMin: 6,
          repMax: 10,
          targetRir: 1,
          restSeconds: 180,
          firstLimbRestSeconds: null,
          tempo: "3-1-1-0",
          progressionMode: "double",
        },
        {
          slug: "romanian-deadlift",
          targetSets: 3,
          repMin: 8,
          repMax: 12,
          targetRir: 1,
          restSeconds: 150,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
        {
          slug: "split-squat-with-dumbbells",
          targetSets: 3,
          repMin: 8,
          repMax: 12,
          targetRir: 1,
          restSeconds: 120,
          firstLimbRestSeconds: 90,
          progressionMode: "double",
        },
        {
          slug: "seated-leg-curl",
          targetSets: 3,
          repMin: 10,
          repMax: 15,
          targetRir: 1,
          restSeconds: 90,
          firstLimbRestSeconds: null,
          progressionMode: "double",
        },
      ],
    },
  ],
};

function cloneTemplateExercise(
  item: LocalTemplateExerciseItem,
  orderIndex: number,
): LocalTemplateExerciseItem {
  return {
    ...item,
    id: crypto.randomUUID(),
    orderIndex,
    primaryMuscles: [...item.primaryMuscles],
  };
}

/**
 * Agrupa plantillas de un programa en jerarquía ordenada:
 * Programa -> Mesociclo -> Microciclo (semana) -> Día.
 */
export function groupProgramHierarchy(
  program: LocalProgramRecord,
  allTemplates: readonly LocalWorkoutTemplateRecord[],
): GroupedProgramHierarchy {
  const owned = allTemplates.filter((tpl) => tpl.programId === program.id);
  const mesoMap = new Map<number, Map<number, LocalWorkoutTemplateRecord[]>>();

  for (const tpl of owned) {
    let microMap = mesoMap.get(tpl.mesocycleIndex);
    if (!microMap) {
      microMap = new Map<number, LocalWorkoutTemplateRecord[]>();
      mesoMap.set(tpl.mesocycleIndex, microMap);
    }
    let days = microMap.get(tpl.microcycleWeek);
    if (!days) {
      days = [];
      microMap.set(tpl.microcycleWeek, days);
    }
    days.push(tpl);
  }

  const mesocycles: ProgramMesocycleGroup[] = Array.from(mesoMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([mesocycleIndex, microMap]) => ({
      mesocycleIndex,
      microcycles: Array.from(microMap.entries())
        .sort(([a], [b]) => a - b)
        .map(([microcycleWeek, days]) => ({
          microcycleWeek,
          days: [...days].sort((a, b) => a.dayIndex - b.dayIndex),
        })),
    }));

  return { program, mesocycles };
}

/**
 * Clona profundamente una plantilla/día con UUIDs nuevos sin compartir referencias (INV-02).
 */
export function buildClonedTemplate(
  source: LocalWorkoutTemplateRecord,
  overrides: {
    programId?: string | null;
    name?: string;
    mesocycleIndex?: number;
    microcycleWeek?: number;
    dayIndex?: number;
    nowIso?: string;
  } = {},
): LocalWorkoutTemplateRecord {
  const nowIso = overrides.nowIso ?? new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    programId: overrides.programId !== undefined ? overrides.programId : source.programId,
    mesocycleIndex: overrides.mesocycleIndex ?? source.mesocycleIndex,
    microcycleWeek: overrides.microcycleWeek ?? source.microcycleWeek,
    dayIndex: overrides.dayIndex ?? source.dayIndex,
    folderName: source.folderName,
    name: overrides.name ?? `${source.name} (copia)`,
    notes: source.notes,
    exercises: source.exercises
      .slice()
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((item, idx) => cloneTemplateExercise(item, idx + 1)),
    createdAt: nowIso,
    updatedAt: nowIso,
    clientMutationId: crypto.randomUUID(),
    syncStatus: "pending",
  };
}

/**
 * Clona un programa completo y todas sus plantillas/días con nuevos UUIDs y estado pending.
 */
export function buildClonedProgramGraph(
  sourceProgram: LocalProgramRecord,
  sourceTemplates: readonly LocalWorkoutTemplateRecord[],
  options: { newName?: string; nowIso?: string } = {},
): {
  program: LocalProgramRecord;
  templates: LocalWorkoutTemplateRecord[];
} {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const clonedProgramId = crypto.randomUUID();
  const program: LocalProgramRecord = {
    id: clonedProgramId,
    name: options.newName ?? `${sourceProgram.name} (copia)`,
    description: sourceProgram.description,
    category: sourceProgram.category,
    durationWeeks: sourceProgram.durationWeeks,
    mesocycleCount: sourceProgram.mesocycleCount,
    isArchived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    clientMutationId: crypto.randomUUID(),
    syncStatus: "pending",
  };

  const templates = sourceTemplates
    .filter((tpl) => tpl.programId === sourceProgram.id)
    .map((tpl) =>
      buildClonedTemplate(tpl, {
        programId: clonedProgramId,
        name: tpl.name,
        nowIso,
      }),
    );

  return { program, templates };
}

/**
 * Crea una instantánea desacoplada de ejercicios para iniciar una sesión (INV-02).
 * Modificar o borrar la plantilla después jamás altera la sesión ni el historial.
 */
export function toSessionSnapshotExercises(
  templateExercises: readonly LocalTemplateExerciseItem[],
): LocalSessionExerciseItem[] {
  return templateExercises
    .slice()
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((item, idx) => ({
      exerciseId: item.exerciseId,
      slug: item.slug,
      exerciseName: item.exerciseName,
      equipment: item.equipment,
      isUnilateral: item.isUnilateral,
      isBodyweight: item.isBodyweight,
      weightIncrementKg: item.weightIncrementKg,
      primaryMuscles: [...item.primaryMuscles],
      orderIndex: idx + 1,
      targetSets: item.targetSets,
      repMin: item.repMin,
      repMax: item.repMax,
      targetRir: item.targetRir,
      restSeconds: item.restSeconds,
      firstLimbRestSeconds: item.firstLimbRestSeconds,
    }));
}
