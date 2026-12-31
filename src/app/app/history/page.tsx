"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Dumbbell, LineChart } from "lucide-react";
import { E1RM_FORMULA_LABELS } from "@/entities/analytics";
import { calculateSetE1rm } from "@/entities/analytics/lib/e1rm";
import { calculateExerciseNetProgression } from "@/entities/analytics/lib/net-progression";
import {
  evaluateSessionReadiness,
  READINESS_STATUS_LABELS,
  type ReadinessStatus,
} from "@/entities/program/lib/coaching-local";
import { summarizeSessionSets } from "@/entities/session/lib/session-summary";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  listCompletedSessionsOffline,
  localDb,
  type LocalWorkoutSessionRecord,
  type LocalWorkoutSetRecord,
} from "@/shared/db/local-db";
import { useLocalPreferences } from "@/shared/lib/preferences";
import { formatWeightDisplay } from "@/shared/lib/units";
import { Button, buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

interface HistoryEntry {
  session: LocalWorkoutSessionRecord;
  sets: LocalWorkoutSetRecord[];
}

function readinessTone(
  status: ReadinessStatus,
): "positive" | "warning" | "danger" | "neutral" {
  if (status === "optimal") {
    return "positive";
  }
  if (status === "moderate") {
    return "warning";
  }
  if (status === "high_fatigue") {
    return "danger";
  }
  return "neutral";
}

function formatProgressionBadge(score: number): {
  tone: "positive" | "danger" | "neutral";
  symbol: string;
  icon: "auto" | "down";
} {
  if (score > 0) {
    return { tone: "positive", symbol: `+${score} ▲`, icon: "auto" };
  }
  if (score < 0) {
    return { tone: "danger", symbol: `${score} ▼`, icon: "down" };
  }
  return { tone: "neutral", symbol: "0 =", icon: "auto" };
}

export default function HistoryPage() {
  const prefs = useLocalPreferences();
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(25);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const list = await listCompletedSessionsOffline(localDb);
        if (active) {
          setEntries(list);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void load();

    return () => {
      active = false;
    };
  }, []);

  const findPreviousSetsForExercise = (
    currentIndex: number,
    exerciseId: string,
  ): LocalWorkoutSetRecord[] => {
    // Entries are sorted newest -> oldest, so older sessions start at currentIndex + 1.
    for (let i = currentIndex + 1; i < entries.length; i += 1) {
      const older = entries[i];
      if (!older) {
        continue;
      }
      const match = older.sets.filter(
        (s) => !s.isWarmup && s.exerciseId === exerciseId,
      );
      if (match.length > 0) {
        return match;
      }
    }
    return [];
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Historial de sesiones
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-foreground-secondary">
            Cada sesión conserva su registro original en kg. El volumen, los récords y el
            e1RM ({E1RM_FORMULA_LABELS[prefs.e1rmFormula]}) excluyen calentamientos.
          </p>
        </div>
        <Link
          href="/app/analytics"
          className={buttonVariants({ variant: "secondary" })}
        >
          <LineChart aria-hidden="true" className="h-4 w-4" />
          Progresión
        </Link>
      </header>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-28 w-full rounded-2xl border border-border bg-surface" />
          <div className="h-28 w-full rounded-2xl border border-border bg-surface" />
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-8 text-center">
          <p className="text-base font-semibold text-foreground">
            Todavía no hay sesiones completadas
          </p>
          <p className="mt-1 text-sm text-foreground-secondary">
            Inicia tu primer entrenamiento offline para poblar el libro mayor local.
          </p>
          <div className="mt-4">
            <Link
              href="/app/workout"
              className={buttonVariants({ variant: "primary" })}
            >
              <Dumbbell aria-hidden="true" className="h-4 w-4" />
              Ir a entrenar
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
        <ul className="space-y-3">
          {entries.slice(0, visibleCount).map(({ session, sets }, entryIdx) => {
            const summary = summarizeSessionSets(sets);
            const isExpanded = expandedSessionId === session.id;
            const dateLabel = new Date(session.startedAt).toLocaleString("es-MX", {
              dateStyle: "medium",
              timeStyle: "short",
            });

            const exerciseNames = new Map(
              session.exercises.map((ex) => [ex.exerciseId, ex.exerciseName]),
            );
            const exerciseMeta = new Map(
              session.exercises.map((ex) => [ex.exerciseId, ex]),
            );
            const readiness = evaluateSessionReadiness({
              sleep: session.readinessSleep ?? null,
              energy: session.readinessEnergy ?? null,
              soreness: session.readinessSoreness ?? null,
            });
            const groupedExerciseIds = Array.from(
              new Set(sets.map((s) => s.exerciseId)),
            );

            return (
              <li
                key={session.id}
                className="rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">
                      {session.templateSnapshotName}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">{dateLabel}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {readiness.status !== "incomplete" ? (
                      <StatusBadge
                        tone={readinessTone(readiness.status)}
                        symbol={readiness.score !== null ? `${readiness.score}%` : undefined}
                        label={READINESS_STATUS_LABELS[readiness.status]}
                      />
                    ) : null}
                    <StatusBadge
                      tone={session.syncStatus === "pending" ? "warning" : "positive"}
                      label={
                        session.syncStatus === "pending"
                          ? "Pendiente sync"
                          : "Sincronizada"
                      }
                    />
                  </div>
                </div>

                {session.reflectionNotes ? (
                  <p className="mt-2 wrap-break-word rounded-xl bg-subtle px-3 py-2 text-xs text-foreground-secondary">
                    {session.reflectionNotes}
                  </p>
                ) : null}

                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-subtle p-2.5">
                    <dt className="text-muted">Trabajo</dt>
                    <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-foreground">
                      {summary.workingSetCount}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-subtle p-2.5">
                    <dt className="text-muted">Calent.</dt>
                    <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-foreground-secondary">
                      {summary.warmupSetCount}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-subtle p-2.5">
                    <dt className="text-muted">Volumen</dt>
                    <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-foreground">
                      {formatWeightDisplay(summary.workingVolumeKg, prefs.weightUnit)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3">
                  <Button
                    variant="ghost"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedSessionId(isExpanded ? null : session.id)
                    }
                    className="w-full justify-between px-3 text-xs"
                  >
                    <span>
                      {isExpanded
                        ? "Ocultar desglose de series"
                        : "Ver desglose de series y e1RM"}
                    </span>
                    {isExpanded ? (
                      <ChevronUp aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <ChevronDown aria-hidden="true" className="h-4 w-4" />
                    )}
                  </Button>
                </div>

                {isExpanded ? (
                  <div className="mt-3 space-y-4 border-t border-border pt-3">
                    {groupedExerciseIds.map((exerciseId) => {
                      const exSets = sets.filter((s) => s.exerciseId === exerciseId);
                      const prevSets = findPreviousSetsForExercise(
                        entryIdx,
                        exerciseId,
                      );
                      const progression =
                        prevSets.length > 0
                          ? calculateExerciseNetProgression(exSets, prevSets)
                          : null;
                      const badge = progression
                        ? formatProgressionBadge(progression.breakdown.score)
                        : null;

                      return (
                        <div key={exerciseId} className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-foreground">
                              {exerciseNames.get(exerciseId) ?? exerciseId}
                            </h3>
                            {progression && badge ? (
                              <StatusBadge
                                tone={badge.tone}
                                icon={badge.icon}
                                symbol={badge.symbol}
                                label={`${progression.breakdown.improvements} mej., ${progression.breakdown.regressions} retr.`}
                              />
                            ) : (
                              <StatusBadge tone="neutral" label="Sin sesión previa" />
                            )}
                          </div>

                          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-subtle/45">
                            {exSets.map((s) => {
                              const e1rm = calculateSetE1rm(s, {
                                formula: prefs.e1rmFormula,
                                bodyweightKg: session.bodyweightSnapshotKg ?? null,
                              });
                              const loadLabel =
                                s.weightKg !== null
                                  ? formatWeightDisplay(s.weightKg, prefs.weightUnit)
                                  : s.addedBodyweightKg !== null &&
                                      s.addedBodyweightKg !== undefined &&
                                      s.addedBodyweightKg > 0
                                    ? `+${formatWeightDisplay(s.addedBodyweightKg, prefs.weightUnit)}`
                                    : exerciseMeta.get(exerciseId)?.isBodyweight ||
                                        s.addedBodyweightKg === 0
                                      ? "Peso corp."
                                      : "—";
                              return (
                                <li
                                  key={s.id}
                                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                                >
                                  <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                                    <span className="font-bold text-foreground">
                                      {s.isWarmup ? "C" : `S${s.setNumber}`}
                                    </span>
                                    {s.limbSide !== "both" ? (
                                      <span className="rounded bg-surface px-1.5 py-0.5 font-semibold uppercase text-accent">
                                        {s.limbSide === "left" ? "L" : "R"}
                                      </span>
                                    ) : null}
                                    <span className="text-foreground">
                                      {loadLabel} × {s.reps ?? "—"}
                                    </span>
                                    <span className="text-muted">
                                      {s.reachedFailure
                                        ? "@ F"
                                        : s.effortValue !== null
                                          ? `@ ${s.effortValue} ${(s.effortScale ?? prefs.effortScale).toUpperCase()}`
                                          : "@ —"}
                                    </span>
                                  </div>

                                  {s.isWarmup ? (
                                    <span className="text-muted">Calentamiento excluido</span>
                                  ) : e1rm.outOfPrecisionRange ? (
                                    <span className="text-warning">
                                      Fuera de rango &gt;12 reps
                                    </span>
                                  ) : e1rm.e1rmKg !== null ? (
                                    <span className="font-mono tabular-nums text-foreground-secondary">
                                      e1RM {formatWeightDisplay(e1rm.e1rmKg, prefs.weightUnit)}
                                    </span>
                                  ) : (
                                    <span className="text-muted">—</span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        {entries.length > visibleCount ? (
          <div className="flex justify-center">
            <Button
              variant="secondary"
              onClick={() => setVisibleCount((prev) => prev + 25)}
            >
              Mostrar más sesiones ({entries.length - visibleCount} restantes)
            </Button>
          </div>
        ) : null}
        </div>
      )}

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
