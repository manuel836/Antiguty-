"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Dumbbell, Sparkles } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  E1RM_FORMULA_LABELS,
  type E1rmFormula,
} from "@/entities/analytics";
import { computeDoubleProgressionSuggestion } from "@/entities/analytics/lib/double-progression";
import { findPeakE1rm } from "@/entities/analytics/lib/e1rm";
import { calculateExerciseNetProgression } from "@/entities/analytics/lib/net-progression";
import {
  computePersonalRecordsByRange,
  REP_RANGE_BRACKETS,
} from "@/entities/analytics/lib/personal-records";
import { ensureCatalogSeeded } from "@/entities/exercise/lib/catalog-seed";
import { ExerciseImage } from "@/features/exercise-catalog/exercise-image";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  listCompletedSessionsOffline,
  localDb,
  type LocalExerciseRecord,
  type LocalWorkoutSessionRecord,
  type LocalWorkoutSetRecord,
} from "@/shared/db/local-db";
import {
  saveLocalPreferences,
  useLocalPreferences,
} from "@/shared/lib/preferences";
import { formatWeightDisplay, kgToLb } from "@/shared/lib/units";
import { Button, buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { StatusBadge } from "@/shared/ui/status-badge";
import { AnalyticsSubnav } from "@/widgets/analytics-subnav/analytics-subnav";

interface CompletedEntry {
  session: LocalWorkoutSessionRecord;
  sets: LocalWorkoutSetRecord[];
}

const FORMULAS: E1rmFormula[] = [
  "conservative_mean",
  "epley",
  "brzycki",
  "lander",
];

function subscribeNoop(): () => void {
  return () => {};
}

function formatProgressionMeta(score: number): {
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

export function ProgressionDashboard() {
  const prefs = useLocalPreferences();
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<CompletedEntry[]>([]);
  const [catalog, setCatalog] = useState<LocalExerciseRecord[]>([]);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        await ensureCatalogSeeded(localDb);
        const [completed, exercises] = await Promise.all([
          listCompletedSessionsOffline(localDb),
          localDb.exercises.toArray(),
        ]);
        if (!active) {
          return;
        }
        // Order chronologically oldest -> newest for longitudinal chart rendering.
        const chronological = [...completed].reverse();
        setSessions(chronological);
        setCatalog(exercises.sort((a, b) => a.name.localeCompare(b.name)));

        const firstWithData = completed
          .flatMap((entry) => entry.sets)
          .find((s) => !s.isWarmup)?.exerciseId;
        if (firstWithData) {
          setSelectedExerciseId(firstWithData);
        } else if (exercises[0]) {
          setSelectedExerciseId(exercises[0].id);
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

  const exercisesWithHistory = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of sessions) {
      for (const s of entry.sets) {
        if (!s.isWarmup) {
          ids.add(s.exerciseId);
        }
      }
    }
    return ids;
  }, [sessions]);

  const sortedOptions = useMemo(() => {
    const withData = catalog.filter((ex) => exercisesWithHistory.has(ex.id));
    const withoutData = catalog.filter((ex) => !exercisesWithHistory.has(ex.id));
    return [...withData, ...withoutData];
  }, [catalog, exercisesWithHistory]);

  const selectedExercise = useMemo(
    () => catalog.find((ex) => ex.id === selectedExerciseId) ?? null,
    [catalog, selectedExerciseId],
  );

  const exerciseSessions = useMemo(() => {
    if (!selectedExerciseId) {
      return [];
    }
    return sessions
      .map((entry) => ({
        session: entry.session,
        sets: entry.sets.filter((s) => s.exerciseId === selectedExerciseId),
      }))
      .filter((entry) => entry.sets.some((s) => !s.isWarmup));
  }, [sessions, selectedExerciseId]);

  const allExerciseSets = useMemo(
    () => exerciseSessions.flatMap((entry) => entry.sets),
    [exerciseSessions],
  );

  const prReport = useMemo(
    () =>
      computePersonalRecordsByRange(allExerciseSets, {
        formula: prefs.e1rmFormula,
      }),
    [allExerciseSets, prefs.e1rmFormula],
  );

  const latestNetProgression = useMemo(() => {
    if (exerciseSessions.length < 2) {
      return null;
    }
    const latest = exerciseSessions[exerciseSessions.length - 1];
    const previous = exerciseSessions[exerciseSessions.length - 2];
    if (!latest || !previous) {
      return null;
    }
    const res = calculateExerciseNetProgression(latest.sets, previous.sets);
    return res.pairs.length > 0 ? res : null;
  }, [exerciseSessions]);

  const doubleProgression = useMemo(() => {
    const latest = exerciseSessions[exerciseSessions.length - 1];
    if (!latest || !selectedExercise) {
      return null;
    }
    const prescribed = latest.session.exercises.find(
      (ex) => ex.exerciseId === selectedExercise.id,
    );
    return computeDoubleProgressionSuggestion(latest.sets, {
      repMin: prescribed?.repMin ?? 8,
      repMax: prescribed?.repMax ?? 12,
      weightIncrementKg:
        prescribed?.weightIncrementKg ?? selectedExercise.weightIncrementKg ?? 2.5,
    });
  }, [exerciseSessions, selectedExercise]);

  const chartData = useMemo(() => {
    return exerciseSessions.map((entry, idx) => {
      const peak = findPeakE1rm(entry.sets, { formula: prefs.e1rmFormula });
      const workingVolumeKg = entry.sets
        .filter((s) => !s.isWarmup && s.weightKg !== null && s.reps !== null)
        .reduce((sum, s) => sum + (s.weightKg as number) * (s.reps as number), 0);

      const displayE1rm =
        peak?.e1rmKg !== undefined && peak?.e1rmKg !== null
          ? prefs.weightUnit === "lb"
            ? kgToLb(peak.e1rmKg)
            : peak.e1rmKg
          : null;

      const displayVolume =
        prefs.weightUnit === "lb"
          ? kgToLb(workingVolumeKg) ?? 0
          : Math.round(workingVolumeKg);

      const shortDate = new Date(entry.session.startedAt).toLocaleDateString(
        "es-MX",
        { day: "2-digit", month: "short" },
      );

      return {
        label: `${shortDate} #${idx + 1}`,
        e1rm: displayE1rm,
        volume: displayVolume,
      };
    });
  }, [exerciseSessions, prefs.e1rmFormula, prefs.weightUnit]);

  const hasE1rmPoints = chartData.some((pt) => pt.e1rm !== null);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando analítica local">
        <div className="h-32 w-full rounded-2xl border border-border bg-surface" />
        <div className="h-60 w-full rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AnalyticsSubnav current="/app/analytics" />

      <header className="space-y-4 border-b border-border/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Progresión y e1RM
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-foreground-secondary">
            Estimación de 1RM conservadora hasta 12 repeticiones efectivas, comparación
            secuencial y sugerencias de doble progresión en tu dispositivo.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Ejercicio
            </span>
            <select
              value={selectedExerciseId}
              onChange={(e) => setSelectedExerciseId(e.target.value)}
              data-testid="analytics-exercise-select"
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-surface px-3 text-sm text-foreground"
            >
              {sortedOptions.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {exercisesWithHistory.has(ex.id) ? `● ${ex.name}` : ex.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-foreground-secondary">
              Fórmula e1RM
            </span>
            <div
              role="group"
              aria-label="Fórmula e1RM"
              className="flex flex-wrap gap-1.5"
            >
              {FORMULAS.map((formula) => (
                <Button
                  key={formula}
                  variant={prefs.e1rmFormula === formula ? "primary" : "secondary"}
                  aria-pressed={prefs.e1rmFormula === formula}
                  onClick={() => saveLocalPreferences({ e1rmFormula: formula })}
                  className="px-2.5 text-xs"
                >
                  {formula === "conservative_mean"
                    ? "Conserv."
                    : E1RM_FORMULA_LABELS[formula]}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {exerciseSessions.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-5 w-5" />}
          title="Sin series de trabajo registradas para este ejercicio"
          description="Completa al menos una sesión para visualizar progresión e1RM, récords por rango y sugerencias de doble progresión."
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
      ) : (
        <>
          <section className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <article className="p-4 sm:p-5">
              <p className="text-xs font-medium text-muted">
                Mejor e1RM ({E1RM_FORMULA_LABELS[prefs.e1rmFormula]})
              </p>
              <p
                data-testid="analytics-peak-e1rm"
                className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-foreground"
              >
                {formatWeightDisplay(
                  prReport.peakE1rm?.e1rmKg ?? null,
                  prefs.weightUnit,
                )}
              </p>
              <p className="mt-1 text-xs text-foreground-secondary">
                {prReport.peakE1rm
                  ? `Basado en ${prReport.peakE1rm.effectiveReps} reps efectivas`
                  : "Sin series dentro del rango <=12 reps efectivas"}
              </p>
            </article>

            <article className="p-4 sm:p-5">
              <p className="text-xs font-medium text-muted">Última Progresión Neta</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {latestNetProgression ? (
                  (() => {
                    const meta = formatProgressionMeta(
                      latestNetProgression.breakdown.score,
                    );
                    return (
                      <StatusBadge
                        tone={meta.tone}
                        icon={meta.icon}
                        symbol={meta.symbol}
                        label={`${latestNetProgression.breakdown.improvements} mej., ${latestNetProgression.breakdown.regressions} retr.`}
                      />
                    );
                  })()
                ) : (
                  <StatusBadge tone="neutral" label="Requiere 2 sesiones" />
                )}
              </div>
              {latestNetProgression && selectedExercise?.isUnilateral ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {latestNetProgression.byLimb.left ? (
                    <StatusBadge
                      tone={formatProgressionMeta(latestNetProgression.byLimb.left.score).tone}
                      icon={formatProgressionMeta(latestNetProgression.byLimb.left.score).icon}
                      symbol={`L ${formatProgressionMeta(latestNetProgression.byLimb.left.score).symbol}`}
                      label="Izq."
                    />
                  ) : null}
                  {latestNetProgression.byLimb.right ? (
                    <StatusBadge
                      tone={formatProgressionMeta(latestNetProgression.byLimb.right.score).tone}
                      icon={formatProgressionMeta(latestNetProgression.byLimb.right.score).icon}
                      symbol={`R ${formatProgressionMeta(latestNetProgression.byLimb.right.score).symbol}`}
                      label="Der."
                    />
                  ) : null}
                </div>
              ) : null}
            </article>

            <article className="p-4 sm:p-5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-accent" />
                Sugerencia Doble Progresión
              </p>
              {doubleProgression ? (
                <>
                  <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-foreground">
                    {formatWeightDisplay(
                      doubleProgression.suggestedWeightKg,
                      prefs.weightUnit,
                    )}{" "}
                    × {doubleProgression.suggestedReps}
                  </p>
                  <p className="mt-1 text-xs text-foreground-secondary">
                    {doubleProgression.reason}
                  </p>
                </>
              ) : (
                <p className="mt-1.5 text-xs text-foreground-secondary">—</p>
              )}
            </article>
          </section>

          <section
            data-testid="e1rm-progression-chart"
            className="overflow-hidden rounded-2xl border border-border bg-surface"
          >
            <div className="flex flex-wrap items-center gap-3 border-b border-border/75 px-5 py-4">
              {selectedExercise?.imageStart ? (
                <ExerciseImage
                  src={selectedExercise.imageStart}
                  alt={selectedExercise.name}
                  size="sm"
                />
              ) : null}
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  {hasE1rmPoints
                    ? `Evolución de e1RM (${prefs.weightUnit})`
                    : `Evolución de volumen de trabajo (${prefs.weightUnit})`}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {selectedExercise ? `${selectedExercise.name} · ` : ""}
                  Excluye calentamientos y series por encima de 12 repeticiones efectivas.
                </p>
              </div>
            </div>

            <div className="h-64 w-full min-w-0 p-4 sm:p-5">
              {mounted && chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart
                    data={chartData}
                    margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid
                      stroke="var(--border)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      stroke="var(--muted)"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "var(--muted)", fontSize: 12 }}
                    />
                    <YAxis
                      stroke="var(--muted)"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "var(--muted)", fontSize: 12 }}
                      width={48}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--surface)",
                        borderColor: "var(--border-strong)",
                        color: "var(--foreground)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                      labelStyle={{ color: "var(--foreground)" }}
                    />
                    <Line
                      type="monotone"
                      dataKey={hasE1rmPoints ? "e1rm" : "volume"}
                      name={hasE1rmPoints ? `e1RM (${prefs.weightUnit})` : `Volumen (${prefs.weightUnit})`}
                      stroke="var(--accent)"
                      strokeWidth={2.5}
                      dot={{ fill: "var(--accent)", r: 4 }}
                      activeDot={{ fill: "var(--positive)", r: 6 }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-60 w-full rounded-xl bg-subtle/60" />
              )}
            </div>

            <table className="sr-only">
              <caption>Historial longitudinal de {selectedExercise?.name ?? "ejercicio"}</caption>
              <thead>
                <tr>
                  <th>Sesión</th>
                  <th>e1RM ({prefs.weightUnit})</th>
                  <th>Volumen ({prefs.weightUnit})</th>
                </tr>
              </thead>
              <tbody>
                {chartData.map((row) => (
                  <tr key={row.label}>
                    <td>{row.label}</td>
                    <td>{row.e1rm ?? "N/D"}</td>
                    <td>{row.volume}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Récords por rango de repeticiones
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {REP_RANGE_BRACKETS.map((bracket) => {
                const record = prReport.byBracket[bracket];
                return (
                  <div
                    key={bracket}
                    className="rounded-xl bg-subtle/75 p-3"
                  >
                    <dt className="text-xs text-muted">{bracket} rep{bracket === "1" ? "" : "s"}</dt>
                    <dd className="mt-1 flex flex-col gap-0.5">
                      <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                        {record
                          ? formatWeightDisplay(record.weightKg, prefs.weightUnit)
                          : "—"}
                      </span>
                      {record ? (
                        <span className="font-mono text-[11px] tabular-nums text-foreground-secondary">
                          × {record.reps}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        </>
      )}

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
