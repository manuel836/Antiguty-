"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Body, { type ExtendedBodyPart } from "react-muscle-highlighter";
import { Dumbbell, LineChart, ShieldAlert } from "lucide-react";
import {
  ALL_CANONICAL_MUSCLE_KEYS,
  buildHighlighterData,
  calculateWeeklyMuscleAnalytics,
  MUSCLE_CATALOG_METADATA,
  resolveMuscleKeyFromSvgSlug,
  type CanonicalMuscleKey,
} from "@/entities/analytics/lib/muscle-analytics";
import { ensureCatalogSeeded } from "@/entities/exercise/lib/catalog-seed";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  listCompletedSessionsOffline,
  localDb,
  type LocalExerciseRecord,
  type LocalWorkoutSessionRecord,
  type LocalWorkoutSetRecord,
} from "@/shared/db/local-db";
import { Button, buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

interface CompletedEntry {
  session: LocalWorkoutSessionRecord;
  sets: LocalWorkoutSetRecord[];
}

function getVolumeTierBadge(tier: 0 | 1 | 2 | 3): {
  tone: "neutral" | "accent" | "positive" | "warning";
  label: string;
} {
  switch (tier) {
    case 1:
      return { tone: "accent", label: "Estímulo inicial" };
    case 2:
      return { tone: "positive", label: "Rango efectivo" };
    case 3:
      return { tone: "warning", label: "Volumen alto" };
    default:
      return { tone: "neutral", label: "Sin estímulo" };
  }
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function MuscleAnalyticsView() {
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<CompletedEntry[]>([]);
  const [catalog, setCatalog] = useState<LocalExerciseRecord[]>([]);
  const [windowMode, setWindowMode] = useState<"7d" | "all">("7d");
  const [bodySide, setBodySide] = useState<"front" | "back">("front");
  const [selectedMuscle, setSelectedMuscle] = useState<CanonicalMuscleKey>("chest");
  const [referenceNowMs] = useState(() => Date.now());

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
        setSessions(completed);
        setCatalog(exercises);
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

  const filteredSets = useMemo(() => {
    const cutoffMs = referenceNowMs - SEVEN_DAYS_MS;
    return sessions
      .filter((entry) => {
        if (windowMode === "all") {
          return true;
        }
        return new Date(entry.session.startedAt).getTime() >= cutoffMs;
      })
      .flatMap((entry) => entry.sets);
  }, [sessions, windowMode, referenceNowMs]);

  const catalogById = useMemo(
    () => new Map(catalog.map((ex) => [ex.id, ex])),
    [catalog],
  );

  const report = useMemo(
    () => calculateWeeklyMuscleAnalytics(filteredSets, catalogById),
    [filteredSets, catalogById],
  );

  const highlighterData = useMemo(
    () => buildHighlighterData(report),
    [report],
  );

  const selectedStat = report.byMuscle[selectedMuscle];
  const selectedBadge = getVolumeTierBadge(selectedStat.intensityTier);

  const handleSelectMuscle = (key: CanonicalMuscleKey) => {
    setSelectedMuscle(key);
    setBodySide(MUSCLE_CATALOG_METADATA[key].defaultSide);
  };

  const handleSvgPress = (part: ExtendedBodyPart) => {
    if (!part.slug) {
      return;
    }
    const resolved = resolveMuscleKeyFromSvgSlug(part.slug);
    if (resolved) {
      setSelectedMuscle(resolved);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando mapa muscular">
        <div className="h-28 w-full rounded-2xl border border-border bg-surface" />
        <div className="h-80 w-full rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-4 flex flex-wrap gap-2">
          <Link
            href="/app/analytics"
            prefetch={false}
            className={buttonVariants({ variant: "secondary" })}
          >
            <LineChart aria-hidden="true" className="h-4 w-4" />
            Progresión e1RM
          </Link>
          <Link
            href="/app/muscles"
            prefetch={false}
            aria-current="page"
            className={buttonVariants({ variant: "primary" })}
          >
            Mapa muscular 2D
          </Link>
          <Link
            href="/app/limitations"
            prefetch={false}
            className={buttonVariants({ variant: "secondary" })}
          >
            <ShieldAlert aria-hidden="true" className="h-4 w-4" />
            Lesiones
          </Link>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Analítica muscular 2D ponderada
        </h1>
        <p className="mt-1 text-sm text-foreground-secondary">
          Cada serie de trabajo otorga <strong>1.0</strong> crédito al músculo primario y{" "}
          <strong>0.5</strong> a los secundarios, deduplicando sesiones semanales
          (AC-03.1) y excluyendo calentamientos (INV-03).
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="group" aria-label="Periodo de análisis">
            <Button
              variant={windowMode === "7d" ? "primary" : "secondary"}
              aria-pressed={windowMode === "7d"}
              onClick={() => setWindowMode("7d")}
            >
              Últimos 7 días
            </Button>
            <Button
              variant={windowMode === "all" ? "primary" : "secondary"}
              aria-pressed={windowMode === "all"}
              onClick={() => setWindowMode("all")}
            >
              Todo el historial
            </Button>
          </div>

          <div className="flex gap-2" role="group" aria-label="Vista anatómica">
            <Button
              variant={bodySide === "front" ? "primary" : "secondary"}
              aria-pressed={bodySide === "front"}
              data-testid="muscle-side-front"
              onClick={() => setBodySide("front")}
            >
              Vista Frontal
            </Button>
            <Button
              variant={bodySide === "back" ? "primary" : "secondary"}
              aria-pressed={bodySide === "back"}
              data-testid="muscle-side-back"
              onClick={() => setBodySide("back")}
            >
              Vista Posterior
            </Button>
          </div>
        </div>
      </section>

      {report.totalWorkingSets === 0 ? (
        <section className="rounded-2xl border border-dashed border-border-strong bg-surface p-6 text-center">
          <p className="text-base font-semibold text-foreground">
            Sin series de trabajo en este periodo
          </p>
          <p className="mt-1 text-sm text-foreground-secondary">
            Completa una sesión offline en /app/workout para iluminar el mapa anatómico.
          </p>
          <div className="mt-4">
            <Link
              href="/app/workout"
              prefetch={false}
              className={buttonVariants({ variant: "primary" })}
            >
              <Dumbbell aria-hidden="true" className="h-4 w-4" />
              Ir a entrenar
            </Link>
          </div>
        </section>
      ) : null}

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        <div className="flex flex-col items-center rounded-2xl border border-border bg-surface p-4">
          <p className="mb-2 text-xs font-medium text-foreground-secondary">
            {bodySide === "front" ? "Vista anterior (frontal)" : "Vista posterior (espalda)"}
          </p>

          <div
            aria-hidden="true"
            data-testid="muscle-svg-container"
            data-side={bodySide}
            className="flex min-h-80 w-full items-center justify-center overflow-hidden"
          >
            <Body
              data={highlighterData}
              side={bodySide}
              scale={1.15}
              border="none"
              defaultFill="var(--subtle)"
              defaultStroke="var(--border-strong)"
              defaultStrokeWidth={1}
              colors={["var(--accent)", "var(--positive)", "var(--warning)"]}
              onBodyPartPress={handleSvgPress}
            />
          </div>

          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            <StatusBadge tone="neutral" label="0 series" />
            <StatusBadge tone="accent" label="0.5–3.5" />
            <StatusBadge tone="positive" label="4–9.5" />
            <StatusBadge tone="warning" label="10+" />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <article
            data-testid="selected-muscle-detail"
            className="rounded-2xl border border-border bg-surface p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted">Grupo muscular seleccionado</p>
                <h2 className="mt-0.5 text-xl font-semibold text-foreground">
                  {selectedStat.label}
                </h2>
              </div>
              <StatusBadge tone={selectedBadge.tone} label={selectedBadge.label} />
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-subtle p-3">
                <dt className="text-xs text-muted">Series efectivas</dt>
                <dd
                  data-testid="selected-muscle-effective"
                  className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground"
                >
                  {selectedStat.effectiveSets.toFixed(1)}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-subtle p-3">
                <dt className="text-xs text-muted">Primarias (×1.0)</dt>
                <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground">
                  {selectedStat.primarySets}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-subtle p-3">
                <dt className="text-xs text-muted">Secundarias (×0.5)</dt>
                <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground-secondary">
                  {selectedStat.secondarySets}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-subtle p-3">
                <dt className="text-xs text-muted">Sesiones</dt>
                <dd
                  data-testid="selected-muscle-sessions"
                  className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground"
                >
                  {selectedStat.weeklySessions}
                </dd>
              </div>
            </dl>
          </article>

          <section
            aria-label="Selector accesible de grupos musculares"
            className="rounded-2xl border border-border bg-surface p-5"
          >
            <h2 className="text-base font-semibold text-foreground">
              Desglose por grupo muscular
            </h2>
            <p className="mt-1 text-xs text-muted">
              Usa Tab y Enter/Espacio para enfocar y girar el mapa automáticamente.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALL_CANONICAL_MUSCLE_KEYS.map((key) => {
                const stat = report.byMuscle[key];
                const badge = getVolumeTierBadge(stat.intensityTier);
                const isSelected = selectedMuscle === key;
                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`muscle-chip-${key}`}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectMuscle(key)}
                    className={
                      isSelected
                        ? "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-accent bg-subtle px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        : "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-left hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    }
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {stat.label}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-muted">
                        {stat.effectiveSets.toFixed(1)} eff · {stat.weeklySessions}{" "}
                        {stat.weeklySessions === 1 ? "sesión" : "sesiones"}
                      </p>
                    </div>
                    <StatusBadge tone={badge.tone} label={badge.label} />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </section>

      <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
