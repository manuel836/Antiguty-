"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Dumbbell,
  History,
  LineChart,
  Play,
  Search,
} from "lucide-react";
import { E1RM_FORMULA_LABELS } from "@/entities/analytics";
import { calculateSetE1rm } from "@/entities/analytics/lib/e1rm";
import { calculateExerciseNetProgression } from "@/entities/analytics/lib/net-progression";
import {
  ensureCatalogSeeded,
  normalizeSearchText,
} from "@/entities/exercise/lib/catalog-seed";
import {
  evaluateSessionReadiness,
  READINESS_STATUS_LABELS,
  type ReadinessStatus,
} from "@/entities/program/lib/coaching-local";
import { summarizeSessionSets } from "@/entities/session/lib/session-summary";
import { ExerciseImage } from "@/features/exercise-catalog/exercise-image";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  listCompletedSessionsOffline,
  localDb,
  startWorkoutSessionOffline,
  type LocalExerciseRecord,
  type LocalWorkoutSessionRecord,
  type LocalWorkoutSetRecord,
} from "@/shared/db/local-db";
import { useLocalPreferences } from "@/shared/lib/preferences";
import { formatWeightDisplay } from "@/shared/lib/units";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { EmptyState } from "@/shared/ui/empty-state";
import { Input } from "@/shared/ui/form-controls";
import { PageHeader } from "@/shared/ui/page-header";
import { StatusBadge } from "@/shared/ui/status-badge";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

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
  const router = useRouter();
  const prefs = useLocalPreferences();
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [catalog, setCatalog] = useState<LocalExerciseRecord[]>([]);
  const [query, setQuery] = useState("");
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [repeatingId, setRepeatingId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(25);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        await ensureCatalogSeeded(localDb);
        const [list, exercises] = await Promise.all([
          listCompletedSessionsOffline(localDb),
          localDb.exercises.toArray(),
        ]);
        if (active) {
          setEntries(list);
          setCatalog(exercises);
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

  const catalogById = useMemo(
    () => new Map(catalog.map((ex) => [ex.id, ex])),
    [catalog],
  );

  const filteredEntries = useMemo(() => {
    const q = normalizeSearchText(query);
    if (!q) {
      return entries;
    }
    return entries.filter(({ session }) => {
      const haystack = normalizeSearchText(
        [
          session.templateSnapshotName,
          session.reflectionNotes ?? "",
          ...session.exercises.map((ex) => ex.exerciseName),
        ].join(" "),
      );
      return haystack.includes(q);
    });
  }, [entries, query]);

  const handleRepeatSession = async (session: LocalWorkoutSessionRecord) => {
    if (repeatingId) {
      return;
    }
    setRepeatingId(session.id);
    try {
      await startWorkoutSessionOffline(localDb, {
        name: session.templateSnapshotName,
        templateId: session.templateId,
        exercises: session.exercises.map((ex, idx) => ({
          ...ex,
          orderIndex: idx + 1,
        })),
      });
      notifyOutboxChanged();
      router.push("/app/workout");
    } finally {
      setRepeatingId(null);
    }
  };

  const findPreviousSetsForExercise = (
    sessionId: string,
    exerciseId: string,
  ): LocalWorkoutSetRecord[] => {
    const currentIndex = entries.findIndex((e) => e.session.id === sessionId);
    if (currentIndex === -1) {
      return [];
    }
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
      <PageHeader
        title="Historial de sesiones"
        description={`Cada sesión conserva su registro original en kg. El volumen, los récords y el e1RM (${E1RM_FORMULA_LABELS[prefs.e1rmFormula]}) excluyen calentamientos.`}
        actions={
          <Link
            href="/app/analytics"
            className={buttonVariants({ variant: "secondary" })}
          >
            <LineChart aria-hidden="true" className="h-4 w-4" />
            Progresión
          </Link>
        }
      />

      {!loading && entries.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="relative min-w-0 flex-1 sm:max-w-md">
            <span className="sr-only">Buscar en historial de sesiones</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-muted"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(25);
              }}
              placeholder="Filtrar por rutina, ejercicio o nota..."
              className="pl-10"
            />
          </label>
          <p className="font-mono text-xs tabular-nums text-muted">
            {filteredEntries.length}{" "}
            {filteredEntries.length === 1 ? "sesión" : "sesiones"}
          </p>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-32 w-full rounded-2xl bg-subtle/60" />
          <div className="h-32 w-full rounded-2xl bg-subtle/60" />
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="Todavía no hay sesiones completadas"
          description="Inicia tu primer entrenamiento offline para poblar tu libro mayor de fuerza, volumen y e1RM."
          action={
            <Link
              href="/app/workout"
              className={buttonVariants({ variant: "primary" })}
            >
              <Dumbbell aria-hidden="true" className="h-4 w-4" />
              Ir a entrenar
            </Link>
          }
        />
      ) : filteredEntries.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="Sin sesiones coincidentes"
          description="Ninguna sesión completada coincide con ese filtro."
          action={
            <Button variant="secondary" onClick={() => setQuery("")}>
              Limpiar búsqueda
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <ul className="space-y-3">
            {filteredEntries.slice(0, visibleCount).map(({ session, sets }) => {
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
              const sessionThumbs = session.exercises
                .slice(0, 4)
                .map((ex) => catalogById.get(ex.exerciseId))
                .filter((ex): ex is LocalExerciseRecord => Boolean(ex?.imageStart));

              return (
                <li key={session.id}>
                  <Card variant="default" padding="none" className="overflow-hidden">
                    {/* Banda de cabecera */}
                    <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-base font-semibold text-foreground">
                          {session.templateSnapshotName}
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">{dateLabel}</p>
                        {sessionThumbs.length > 0 ? (
                          <div className="mt-2.5 flex items-center gap-1.5">
                            {sessionThumbs.map((ex) => (
                              <ExerciseImage
                                key={ex.id}
                                src={ex.imageStart}
                                alt={ex.name}
                                size="sm"
                                className="h-9 w-9 rounded-lg"
                              />
                            ))}
                            {session.exercises.length > 4 ? (
                              <span className="font-mono text-xs tabular-nums text-muted">
                                +{session.exercises.length - 4}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {readiness.status !== "incomplete" ? (
                          <StatusBadge
                            tone={readinessTone(readiness.status)}
                            symbol={
                              readiness.score !== null
                                ? `${readiness.score}%`
                                : undefined
                            }
                            label={READINESS_STATUS_LABELS[readiness.status]}
                          />
                        ) : null}
                        <StatusBadge
                          tone={
                            session.syncStatus === "pending"
                              ? "warning"
                              : "positive"
                          }
                          label={
                            session.syncStatus === "pending"
                              ? "Pendiente sync"
                              : "Sincronizada"
                          }
                        />
                      </div>
                    </div>

                    {session.reflectionNotes ? (
                      <p className="wrap-break-word border-t border-border/75 bg-subtle/35 px-4 py-2.5 text-xs text-foreground-secondary sm:px-5">
                        {session.reflectionNotes}
                      </p>
                    ) : null}

                    {/* Tira de métricas hairline (sin subcajas anidadas) */}
                    <dl className="grid grid-cols-3 divide-x divide-border border-t border-border/75 bg-subtle/20 text-xs">
                      <div className="px-4 py-2.5 sm:px-5">
                        <dt className="text-muted">Trabajo</dt>
                        <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-foreground">
                          {summary.workingSetCount}
                        </dd>
                      </div>
                      <div className="px-4 py-2.5 sm:px-5">
                        <dt className="text-muted">Calent.</dt>
                        <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-foreground-secondary">
                          {summary.warmupSetCount}
                        </dd>
                      </div>
                      <div className="px-4 py-2.5 sm:px-5">
                        <dt className="text-muted">Volumen</dt>
                        <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-foreground">
                          {formatWeightDisplay(
                            summary.workingVolumeKg,
                            prefs.weightUnit,
                          )}
                        </dd>
                      </div>
                    </dl>

                    {/* Barra de acciones */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/75 px-3 py-2 sm:px-4">
                      <Button
                        variant="ghost"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedSessionId(isExpanded ? null : session.id)
                        }
                        className="px-2.5 text-xs"
                      >
                        {isExpanded ? (
                          <ChevronUp aria-hidden="true" className="h-4 w-4" />
                        ) : (
                          <ChevronDown aria-hidden="true" className="h-4 w-4" />
                        )}
                        <span>
                          {isExpanded
                            ? "Ocultar desglose de series"
                            : "Ver desglose de series y e1RM"}
                        </span>
                      </Button>

                      {session.exercises.length > 0 ? (
                        <Button
                          variant="secondary"
                          disabled={Boolean(repeatingId)}
                          onClick={() => void handleRepeatSession(session)}
                          className="px-3 text-xs"
                        >
                          <Play aria-hidden="true" className="h-3.5 w-3.5" />
                          {repeatingId === session.id
                            ? "Abriendo..."
                            : "Repetir sesión"}
                        </Button>
                      ) : null}
                    </div>

                    {isExpanded ? (
                      <div className="divide-y divide-border/80 border-t border-border bg-subtle/20">
                        {groupedExerciseIds.map((exerciseId) => {
                          const exSets = sets.filter(
                            (s) => s.exerciseId === exerciseId,
                          );
                          const prevSets = findPreviousSetsForExercise(
                            session.id,
                            exerciseId,
                          );
                          const progression =
                            prevSets.length > 0
                              ? calculateExerciseNetProgression(exSets, prevSets)
                              : null;
                          const badge = progression
                            ? formatProgressionBadge(progression.breakdown.score)
                            : null;
                          const cat = catalogById.get(exerciseId);

                          return (
                            <div key={exerciseId} className="px-4 py-3.5 sm:px-5">
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-sm font-semibold text-foreground">
                                  {cat?.name ??
                                    exerciseNames.get(exerciseId) ??
                                    exerciseId}
                                </h3>
                                {progression && badge ? (
                                  <StatusBadge
                                    tone={badge.tone}
                                    icon={badge.icon}
                                    symbol={badge.symbol}
                                    label={`${progression.breakdown.improvements} mej., ${progression.breakdown.regressions} retr.`}
                                  />
                                ) : (
                                  <StatusBadge
                                    tone="neutral"
                                    label="Sin sesión previa"
                                  />
                                )}
                              </div>

                              <ul className="divide-y divide-border/60">
                                {exSets.map((s) => {
                                  const e1rm = calculateSetE1rm(s, {
                                    formula: prefs.e1rmFormula,
                                    bodyweightKg:
                                      session.bodyweightSnapshotKg ?? null,
                                  });
                                  const loadLabel =
                                    s.weightKg !== null
                                      ? formatWeightDisplay(
                                          s.weightKg,
                                          prefs.weightUnit,
                                        )
                                      : s.addedBodyweightKg !== null &&
                                          s.addedBodyweightKg !== undefined &&
                                          s.addedBodyweightKg > 0
                                        ? `+${formatWeightDisplay(s.addedBodyweightKg, prefs.weightUnit)}`
                                        : exerciseMeta.get(exerciseId)
                                              ?.isBodyweight ||
                                            s.addedBodyweightKg === 0
                                          ? "Peso corp."
                                          : "—";
                                  return (
                                    <li
                                      key={s.id}
                                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                                    >
                                      <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                                        <span className="font-bold text-foreground">
                                          {s.isWarmup ? "C" : `S${s.setNumber}`}
                                        </span>
                                        {s.limbSide !== "both" ? (
                                          <span className="rounded bg-accent-subtle px-1.5 py-0.5 font-semibold uppercase text-accent">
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
                                        <span className="text-muted">
                                          Calentamiento excluido
                                        </span>
                                      ) : e1rm.outOfPrecisionRange ? (
                                        <span className="text-warning">
                                          Fuera de rango &gt;12 reps
                                        </span>
                                      ) : e1rm.e1rmKg !== null ? (
                                        <span className="font-mono tabular-nums text-foreground-secondary">
                                          e1RM{" "}
                                          {formatWeightDisplay(
                                            e1rm.e1rmKg,
                                            prefs.weightUnit,
                                          )}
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
                  </Card>
                </li>
              );
            })}
          </ul>
          {filteredEntries.length > visibleCount ? (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                onClick={() => setVisibleCount((prev) => prev + 25)}
              >
                Mostrar más sesiones ({filteredEntries.length - visibleCount}{" "}
                restantes)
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
