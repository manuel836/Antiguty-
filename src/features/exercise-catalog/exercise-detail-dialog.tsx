"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Info, Sparkles, X } from "lucide-react";
import { getAnatomicalCoverage } from "@/entities/exercise";
import {
  formatCategoryEsMx,
  formatEquipmentEsMx,
  formatMuscleEsMx,
  formatSafetyTagEsMx,
} from "@/entities/exercise/lib/catalog-seed";
import { CANONICAL_JOINT_LABELS } from "@/entities/limitation/lib/smart-swap";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import type { LocalExerciseRecord } from "@/shared/db/local-db";
import { Button } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { ExerciseImage } from "./exercise-image";

export interface ExerciseDetailDialogProps {
  exercise: LocalExerciseRecord;
  onClose: () => void;
}

export function ExerciseDetailDialog({
  exercise,
  onClose,
}: ExerciseDetailDialogProps) {
  const [phase, setPhase] = useState<"start" | "peak">("start");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const hasBothPhases = Boolean(exercise.imageStart && exercise.imagePeak);
  const activeImage =
    phase === "peak" && exercise.imagePeak
      ? exercise.imagePeak
      : (exercise.imageStart ?? null);
  const coverage = getAnatomicalCoverage(exercise);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-detail-title"
      data-testid="exercise-detail-dialog"
      className="fixed inset-0 z-50 flex items-end justify-center bg-canvas/85 p-3 backdrop-blur-sm sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="il-enter flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border-strong bg-elevated shadow-xl">
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2
              id="exercise-detail-title"
              className="font-display text-lg font-semibold leading-snug text-foreground sm:text-xl"
            >
              {exercise.name}
            </h2>
            {exercise.nameEn &&
            exercise.nameEn.toLowerCase() !== exercise.name.toLowerCase() ? (
              <p className="mt-0.5 text-xs text-muted">{exercise.nameEn}</p>
            ) : null}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Cerrar detalle del ejercicio"
            onClick={onClose}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </Button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Ilustración + selector de fase Inicio / Punto máximo */}
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-4">
            <ExerciseImage
              src={activeImage}
              alt={`${exercise.name} — ${phase === "peak" ? "punto máximo" : "posición inicial"}`}
              size="lg"
            />
            {hasBothPhases ? (
              <div
                role="group"
                aria-label="Fase de ejecución"
                className="flex flex-wrap items-center justify-center gap-2"
              >
                <Button
                  variant={phase === "start" ? "primary" : "secondary"}
                  aria-pressed={phase === "start"}
                  onClick={() => setPhase("start")}
                  className="px-4 text-xs"
                >
                  Posición inicial
                </Button>
                <Button
                  variant={phase === "peak" ? "primary" : "secondary"}
                  aria-pressed={phase === "peak"}
                  onClick={() => setPhase("peak")}
                  className="px-4 text-xs"
                >
                  Punto máximo
                </Button>
              </div>
            ) : null}
          </div>

          {/* Etiquetas rápidas */}
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge tone="neutral" label={formatCategoryEsMx(exercise.category)} />
            <StatusBadge tone="neutral" label={formatEquipmentEsMx(exercise.equipment)} />
            {exercise.isUnilateral ? (
              <StatusBadge tone="accent" label="Unilateral L/R" />
            ) : null}
            {exercise.isBodyweight ? (
              <StatusBadge tone="accent" label="Peso corporal" />
            ) : null}
            {coverage === "coverage_unknown" ? (
              <StatusBadge tone="neutral" label="Cobertura desconocida" />
            ) : (
              <StatusBadge tone="positive" label="Anatomía completa" />
            )}
            {(exercise.safetyTags ?? []).slice(0, 3).map((tag) => (
              <StatusBadge
                key={tag}
                tone="positive"
                label={formatSafetyTagEsMx(tag)}
              />
            ))}
          </div>

          {/* Modismos / otros nombres en México */}
          {exercise.aliases && exercise.aliases.length > 0 ? (
            <section className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                También conocido en el gym como
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {exercise.aliases.slice(0, 8).map((alias) => (
                  <span
                    key={alias}
                    className="rounded-lg border border-border bg-subtle px-2.5 py-1 text-xs text-foreground-secondary"
                  >
                    {alias}
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          {/* Descripción */}
          {exercise.description ? (
            <section className="space-y-1.5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                <Info aria-hidden="true" className="h-3.5 w-3.5" />
                Descripción
              </h3>
              <p className="text-sm leading-relaxed text-foreground-secondary">
                {exercise.description}
              </p>
            </section>
          ) : null}

          {/* Músculos y articulaciones */}
          <section className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                Músculos primarios
              </h3>
              <p className="mt-1 text-sm font-medium text-foreground">
                {exercise.primaryMuscles.length > 0
                  ? exercise.primaryMuscles.map(formatMuscleEsMx).join(", ")
                  : "No especificado"}
              </p>
              {exercise.secondaryMuscles.length > 0 ? (
                <>
                  <h4 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">
                    Músculos secundarios
                  </h4>
                  <p className="mt-1 text-xs text-foreground-secondary">
                    {exercise.secondaryMuscles.map(formatMuscleEsMx).join(", ")}
                  </p>
                </>
              ) : null}
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                Articulaciones involucradas
              </h3>
              <p className="mt-1 text-sm text-foreground-secondary">
                {exercise.jointsInvolved.length > 0
                  ? exercise.jointsInvolved
                      .map((j) => CANONICAL_JOINT_LABELS[j] ?? j)
                      .join(", ")
                  : "Cobertura desconocida (INV-06)"}
              </p>
            </div>
          </section>

          {/* Instrucciones paso a paso */}
          {exercise.instructions && exercise.instructions.length > 0 ? (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-accent" />
                Cómo hacerlo paso a paso
              </h3>
              <ol className="space-y-2 pl-1">
                {exercise.instructions.map((step, index) => (
                  <li
                    key={`${index}-${step.slice(0, 20)}`}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-subtle font-mono text-xs font-semibold tabular-nums text-accent">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {/* Consejos técnicos */}
          {exercise.tips && exercise.tips.length > 0 ? (
            <section className="space-y-2 rounded-2xl border border-border bg-subtle/50 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-accent" />
                Consejos de técnica
              </h3>
              <ul className="space-y-1.5 text-sm leading-relaxed text-foreground-secondary">
                {exercise.tips.map((tip, index) => (
                  <li key={`${index}-${tip.slice(0, 20)}`} className="flex gap-2">
                    <span aria-hidden="true" className="text-accent">
                      •
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Aviso de salud y atribución RepDB */}
          <footer className="space-y-1.5 border-t border-border pt-3 text-xs leading-relaxed text-muted">
            <p>{HEALTH_DISCLAIMER}</p>
            {exercise.catalogSource === "repdb-es-mx-v1" ? (
              <p>
                Exercise data by{" "}
                <a
                  href="https://repdb.co"
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  RepDB (repdb.co)
                </a>
                .
              </p>
            ) : null}
          </footer>
        </div>
      </div>
    </div>
  );
}
