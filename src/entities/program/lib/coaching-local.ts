import {
  buildClonedProgramGraph,
  type LocalProgramRecord,
  type LocalWorkoutTemplateRecord,
} from "@/entities/program/lib/program-hierarchy";
import type { SyncStatus } from "@/shared/db/local-db";

export const REFLECTION_NOTES_MAX_LENGTH = 600;
export const READINESS_MIN = 1;
export const READINESS_MAX = 5;

export type ReadinessStatus = "optimal" | "moderate" | "high_fatigue" | "incomplete";

export interface ReadinessInput {
  sleep: number | null;
  energy: number | null;
  /** 1 = muy adolorido, 5 = fresco / sin agujetas. */
  soreness: number | null;
}

export interface ReadinessEvaluation {
  score: number | null;
  status: ReadinessStatus;
  hint: string;
}

export const READINESS_STATUS_LABELS: Record<ReadinessStatus, string> = {
  optimal: "Óptimo",
  moderate: "Moderado",
  high_fatigue: "Fatiga alta",
  incomplete: "Sin datos",
};

export type CoachClientStatus = "active" | "paused" | "archived";

export interface CoachProgramAssignment {
  id: string;
  programId: string;
  sourceProgramId: string;
  programName: string;
  assignedAt: string;
}

export interface CoachCheckIn {
  id: string;
  recordedAt: string;
  sleep: number | null;
  energy: number | null;
  soreness: number | null;
  adherencePct: number | null;
  bodyweightKg: number | null;
  note: string | null;
}

export interface CoachFeedbackNote {
  id: string;
  createdAt: string;
  text: string;
}

export interface LocalCoachClientRecord {
  id: string;
  name: string;
  goal: string | null;
  notes: string | null;
  status: CoachClientStatus;
  assignments: CoachProgramAssignment[];
  checkIns: CoachCheckIn[];
  feedbackNotes: CoachFeedbackNote[];
  createdAt: string;
  updatedAt: string;
  clientMutationId: string;
  syncStatus: SyncStatus;
}

function assertReadinessValue(label: string, value: number | null): void {
  if (value === null) {
    return;
  }
  if (!Number.isInteger(value) || value < READINESS_MIN || value > READINESS_MAX) {
    throw new RangeError(`${label} debe ser un entero entre ${READINESS_MIN} y ${READINESS_MAX}.`);
  }
}

/**
 * Puntuación de disposición 0–100 a partir de sueño, energía y recuperación (1..5).
 * Orientativa: no es diagnóstico médico.
 */
export function evaluateSessionReadiness(input: ReadinessInput): ReadinessEvaluation {
  assertReadinessValue("Sueño", input.sleep);
  assertReadinessValue("Energía", input.energy);
  assertReadinessValue("Recuperación", input.soreness);

  if (input.sleep === null || input.energy === null || input.soreness === null) {
    return {
      score: null,
      status: "incomplete",
      hint: "Completa sueño, energía y recuperación para estimar tu disposición.",
    };
  }

  const sum = input.sleep + input.energy + input.soreness;
  const score = Math.round(((sum - 3) / 12) * 100);

  if (score >= 70) {
    return {
      score,
      status: "optimal",
      hint: "Buena disposición: puedes seguir la prescripción planificada.",
    };
  }
  if (score >= 45) {
    return {
      score,
      status: "moderate",
      hint: "Disposición media: prioriza la técnica y mantén el RIR objetivo.",
    };
  }
  return {
    score,
    status: "high_fatigue",
    hint: "Fatiga alta: considera reducir series o carga hoy y priorizar el descanso.",
  };
}

/**
 * Normaliza notas de reflexión de sesión (CHECK <= 600 caracteres). Vacío = null.
 */
export function normalizeReflectionNotes(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > REFLECTION_NOTES_MAX_LENGTH) {
    throw new RangeError(
      `Las notas no pueden superar ${REFLECTION_NOTES_MAX_LENGTH} caracteres.`,
    );
  }
  return trimmed;
}

/**
 * Asigna un programa a un atleta creando una copia profunda e independiente (INV-02):
 * editar después el programa maestro jamás altera la copia del atleta.
 */
export function assignProgramToAthleteSnapshot(
  program: LocalProgramRecord,
  templates: readonly LocalWorkoutTemplateRecord[],
  athlete: { id: string; name: string },
  nowIso: string = new Date().toISOString(),
): {
  program: LocalProgramRecord;
  templates: LocalWorkoutTemplateRecord[];
  assignment: CoachProgramAssignment;
} {
  const newName = `${program.name} · ${athlete.name.trim()}`;
  const cloned = buildClonedProgramGraph(program, templates, { newName, nowIso });
  return {
    program: cloned.program,
    templates: cloned.templates,
    assignment: {
      id: crypto.randomUUID(),
      programId: cloned.program.id,
      sourceProgramId: program.id,
      programName: newName,
      assignedAt: nowIso,
    },
  };
}

export function summarizeAthleteCheckIns(checkIns: readonly CoachCheckIn[]): {
  latest: CoachCheckIn | null;
  averageAdherencePct: number | null;
  latestReadiness: ReadinessEvaluation | null;
} {
  if (checkIns.length === 0) {
    return { latest: null, averageAdherencePct: null, latestReadiness: null };
  }
  const sorted = [...checkIns].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const latest = sorted[0] ?? null;
  const adherence = sorted
    .slice(0, 4)
    .map((c) => c.adherencePct)
    .filter((v): v is number => v !== null);
  const averageAdherencePct =
    adherence.length > 0
      ? Math.round(adherence.reduce((sum, v) => sum + v, 0) / adherence.length)
      : null;

  return {
    latest,
    averageAdherencePct,
    latestReadiness: latest
      ? evaluateSessionReadiness({
          sleep: latest.sleep,
          energy: latest.energy,
          soreness: latest.soreness,
        })
      : null,
  };
}
