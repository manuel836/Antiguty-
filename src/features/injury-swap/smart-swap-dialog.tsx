"use client";

import { useMemo, useState } from "react";
import { ArrowLeftRight, Eye, EyeOff, X } from "lucide-react";
import type { ExerciseSummary } from "@/entities/exercise";
import type { TrainingLimitation } from "@/entities/limitation";
import {
  rankSmartSwapCandidates,
  type ExerciseSafetyStatus,
} from "@/entities/limitation/lib/smart-swap";
import type { LocalExerciseRecord } from "@/shared/db/local-db";
import { Button } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

function toExerciseSummary(record: LocalExerciseRecord): ExerciseSummary {
  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    category: record.category,
    equipment: record.equipment,
    mechanic: record.mechanic ?? null,
    forceType: record.forceType ?? null,
    isUnilateral: Boolean(record.isUnilateral),
    isBodyweight: Boolean(record.isBodyweight),
    weightIncrementKg: record.weightIncrementKg ?? 2.5,
    primaryMuscles: record.primaryMuscles,
    secondaryMuscles: record.secondaryMuscles,
    jointsInvolved: record.jointsInvolved,
    movementPattern: record.movementPattern ?? null,
    anatomicalCoverageComplete: record.anatomicalCoverageComplete,
  };
}

function getSafetyBadge(status: ExerciseSafetyStatus): {
  tone: "positive" | "warning" | "neutral" | "danger";
  label: string;
} {
  switch (status) {
    case "safe":
      return { tone: "positive", label: "Seguro" };
    case "caution":
      return { tone: "warning", label: "Precaución" };
    case "coverage_unknown":
      return { tone: "neutral", label: "Cobertura desconocida" };
    case "avoid":
      return { tone: "danger", label: "Evitar" };
  }
}

export interface SmartSwapDialogProps {
  sourceExercise: LocalExerciseRecord;
  catalog: LocalExerciseRecord[];
  activeLimitations: TrainingLimitation[];
  onSelectReplacement: (replacement: LocalExerciseRecord) => void;
  onClose: () => void;
}

/**
 * Diálogo de reemplazos inteligentes (AC-04.1, INV-06):
 * ordena Seguro -> Precaución -> Cobertura desconocida y oculta Evitar por defecto.
 */
export function SmartSwapDialog({
  sourceExercise,
  catalog,
  activeLimitations,
  onSelectReplacement,
  onClose,
}: SmartSwapDialogProps) {
  const [includeAvoid, setIncludeAvoid] = useState(false);

  const ranked = useMemo(() => {
    const sourceSummary = toExerciseSummary(sourceExercise);
    const wrapped = catalog.map((record) => ({
      ...toExerciseSummary(record),
      _raw: record,
    }));
    return rankSmartSwapCandidates(sourceSummary, wrapped, activeLimitations, {
      includeAvoid,
    });
  }, [sourceExercise, catalog, activeLimitations, includeAvoid]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="smart-swap-dialog"
      aria-label={`Cambiar ejercicio: ${sourceExercise.name}`}
      className="fixed inset-0 z-40 flex items-end justify-center bg-canvas/85 p-3 sm:items-center"
    >
      <div className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-2xl border border-border-strong bg-surface p-4 shadow-xl">
        <div className="flex items-start justify-between gap-2 pb-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">
              Cambiar ejercicio (Smart Swap)
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted">
              Sustituyendo: {sourceExercise.name}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Cerrar diálogo de reemplazo"
            onClick={onClose}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </Button>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-subtle px-3 py-2 text-xs text-foreground-secondary">
          <span>
            Ordenado: Seguro → Precaución → Cobertura desconocida (INV-06).
          </span>
          {ranked.hiddenAvoidCount > 0 ? (
            <Button
              variant="secondary"
              size="default"
              data-testid="toggle-show-avoid-swaps"
              aria-pressed={includeAvoid}
              onClick={() => setIncludeAvoid((prev) => !prev)}
              className="px-2.5 text-xs"
            >
              {includeAvoid ? (
                <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <Eye aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              {includeAvoid
                ? "Ocultar opciones a evitar"
                : `Mostrar opciones a evitar (${ranked.hiddenAvoidCount} ocultas)`}
            </Button>
          ) : null}
        </div>

        <ul className="flex-1 space-y-2 overflow-y-auto pr-1">
          {ranked.visibleCandidates.length === 0 ? (
            <li className="rounded-xl border border-dashed border-border-strong p-6 text-center text-sm text-foreground-secondary">
              No hay sustitutos sin conflicto visibles. Puedes mostrar las opciones a
              evitar o crear un ejercicio personalizado.
            </li>
          ) : (
            ranked.visibleCandidates.map(({ exercise, evaluation }) => {
              const badge = getSafetyBadge(evaluation.status);
              return (
                <li key={exercise.id}>
                  <button
                    type="button"
                    data-testid={`swap-candidate-${exercise.slug}`}
                    onClick={() => onSelectReplacement(exercise._raw)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-subtle px-3 py-2.5 text-left transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {exercise.name}
                      </p>
                      <p className="truncate text-xs capitalize text-muted">
                        {exercise.equipment} ·{" "}
                        {exercise.primaryMuscles.join(", ") || "sin músculo"}
                      </p>
                      {evaluation.reasons.length > 0 ? (
                        <p className="mt-0.5 truncate text-[11px] text-foreground-secondary">
                          {evaluation.reasons.join(" · ")}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <StatusBadge tone={badge.tone} label={badge.label} />
                      <ArrowLeftRight aria-hidden="true" className="h-3.5 w-3.5 text-muted" />
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
