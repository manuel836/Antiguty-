"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  History,
  Layers,
  LineChart,
  Play,
  Scale,
  ShieldAlert,
  Users,
} from "lucide-react";
import { ensureCatalogSeeded } from "@/entities/exercise/lib/catalog-seed";
import { summarizeSessionSets } from "@/entities/session/lib/session-summary";
import { CloudSyncCard } from "@/features/cloud-sync/cloud-sync-card";
import { ExerciseImage } from "@/features/exercise-catalog/exercise-image";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  getActiveWorkoutSession,
  listCompletedSessionsOffline,
  listLimitationsOffline,
  localDb,
  STARTER_WORKOUT_TEMPLATES,
  startWorkoutSessionOffline,
  type LocalExerciseRecord,
  type LocalLimitationRecord,
  type LocalSessionExerciseItem,
  type LocalWorkoutSessionRecord,
  type LocalWorkoutSetRecord,
  type StarterTemplateDefinition,
} from "@/shared/db/local-db";
import { cn } from "@/shared/lib/cn";
import { useLocalPreferences } from "@/shared/lib/preferences";
import { formatWeightDisplay } from "@/shared/lib/units";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

const TRAINING_LINKS = [
  {
    href: "/app/programs",
    label: "Programas y plantillas",
    description: "Mesociclos, semanas y días",
    icon: Layers,
  },
  {
    href: "/app/analytics",
    label: "Progresión e1RM",
    description: "Fuerza estimada y récords",
    icon: LineChart,
  },
  {
    href: "/app/muscles",
    label: "Mapa muscular 2D",
    description: "Volumen efectivo frontal y posterior",
    icon: Activity,
  },
  {
    href: "/calculators",
    label: "Calculadoras 1RM",
    description: "Discos en barra y porcentajes",
    icon: Calculator,
  },
];

const BODY_COACHING_LINKS = [
  {
    href: "/app/nutrition",
    label: "Peso corporal y macros",
    description: "Tendencia EMA y metas seguras",
    icon: Scale,
  },
  {
    href: "/app/limitations",
    label: "Lesiones y reemplazos",
    description: "Alertas articulares y Smart Swap",
    icon: ShieldAlert,
  },
  {
    href: "/app/coaching",
    label: "Escritorio de coaching",
    description: "Atletas, check-ins y clones",
    icon: Users,
  },
  {
    href: "/app/exercises",
    label: "Catálogo 708 ejercicios",
    description: "Ilustraciones y modismos MX",
    icon: BookOpen,
  },
];

const WEEKDAY_LETTERS = ["L", "M", "X", "J", "V", "S", "D"] as const;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildCurrentWeekDays(referenceDate: Date): Array<{
  key: string;
  letter: string;
  dayNumber: number;
  isToday: boolean;
}> {
  const todayKey = toLocalDateKey(referenceDate);
  // Monday = 0 ... Sunday = 6
  const mondayOffset = (referenceDate.getDay() + 6) % 7;
  const monday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - mondayOffset,
  );
  return WEEKDAY_LETTERS.map((letter, idx) => {
    const day = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + idx,
    );
    const key = toLocalDateKey(day);
    return {
      key,
      letter,
      dayNumber: day.getDate(),
      isToday: key === todayKey,
    };
  });
}

function formatElapsedCompact(startedAtIso: string, nowMs: number): string {
  const elapsedSec = Math.max(
    0,
    Math.floor((nowMs - new Date(startedAtIso).getTime()) / 1000),
  );
  const hours = Math.floor(elapsedSec / 3600);
  const mins = Math.floor((elapsedSec % 3600) / 60);
  const secs = elapsedSec % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatCompactVolume(kg: number, unit: "kg" | "lb"): string {
  if (kg <= 0) {
    return `0 ${unit}`;
  }
  const value = unit === "lb" ? kg * 2.2046226218 : kg;
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k ${unit}`;
  }
  return formatWeightDisplay(kg, unit);
}

export default function AppOverviewPage() {
  const router = useRouter();
  const prefs = useLocalPreferences();
  const [loading, setLoading] = useState(true);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [activeSession, setActiveSession] =
    useState<LocalWorkoutSessionRecord | null>(null);
  const [activeSessionSets, setActiveSessionSets] = useState<
    LocalWorkoutSetRecord[]
  >([]);
  const [completedEntries, setCompletedEntries] = useState<
    Array<{ session: LocalWorkoutSessionRecord; sets: LocalWorkoutSetRecord[] }>
  >([]);
  const [catalog, setCatalog] = useState<LocalExerciseRecord[]>([]);
  const [activeLimitations, setActiveLimitations] = useState<
    LocalLimitationRecord[]
  >([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      try {
        await ensureCatalogSeeded(localDb);
        const [activeData, completed, exercises, limitations] =
          await Promise.all([
            getActiveWorkoutSession(localDb),
            listCompletedSessionsOffline(localDb),
            localDb.exercises.toArray(),
            listLimitationsOffline(localDb, { activeOnly: true }),
          ]);
        if (!active) {
          return;
        }
        setCatalog(exercises);
        setActiveSession(activeData?.session ?? null);
        setActiveSessionSets(activeData?.sets ?? []);
        setCompletedEntries(completed);
        setActiveLimitations(limitations);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void loadStats();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeSession) {
      return;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  const catalogBySlug = useMemo(
    () => new Map(catalog.map((ex) => [ex.slug, ex])),
    [catalog],
  );
  const catalogById = useMemo(
    () => new Map(catalog.map((ex) => [ex.id, ex])),
    [catalog],
  );

  const todayDate = useMemo(() => new Date(nowMs), [nowMs]);
  const weekDays = useMemo(() => buildCurrentWeekDays(todayDate), [todayDate]);

  const trainedDayKeys = useMemo(() => {
    const set = new Set<string>();
    for (const entry of completedEntries) {
      set.add(toLocalDateKey(new Date(entry.session.startedAt)));
    }
    return set;
  }, [completedEntries]);

  const weeklyStats = useMemo(() => {
    const cutoff = nowMs - SEVEN_DAYS_MS;
    const recent = completedEntries.filter(
      (entry) => new Date(entry.session.startedAt).getTime() >= cutoff,
    );
    let workingSets = 0;
    let volumeKg = 0;
    for (const entry of recent) {
      const s = summarizeSessionSets(entry.sets);
      workingSets += s.workingSetCount;
      volumeKg += s.workingVolumeKg;
    }
    return {
      sessions: recent.length,
      workingSets,
      volumeKg,
    };
  }, [completedEntries, nowMs]);

  const activeSummary = useMemo(
    () => (activeSession ? summarizeSessionSets(activeSessionSets) : null),
    [activeSession, activeSessionSets],
  );

  const activeExerciseThumbs = useMemo(() => {
    if (!activeSession) {
      return [];
    }
    return activeSession.exercises
      .slice(0, 5)
      .map(
        (ex) => catalogById.get(ex.exerciseId) ?? catalogBySlug.get(ex.slug),
      )
      .filter((ex): ex is LocalExerciseRecord => Boolean(ex));
  }, [activeSession, catalogById, catalogBySlug]);

  const latestCompleted = completedEntries[0] ?? null;
  const latestSummary = useMemo(
    () => (latestCompleted ? summarizeSessionSets(latestCompleted.sets) : null),
    [latestCompleted],
  );

  const dateHeaderLabel = useMemo(
    () =>
      todayDate.toLocaleDateString("es-MX", {
        weekday: "long",
        day: "numeric",
        month: "short",
      }),
    [todayDate],
  );

  const handleQuickLaunchTemplate = async (
    template: StarterTemplateDefinition,
  ) => {
    if (launchingId) {
      return;
    }
    setLaunchingId(template.id);
    try {
      const items: LocalSessionExerciseItem[] = [];
      for (const def of template.exercises) {
        const match = catalogBySlug.get(def.slug);
        if (!match) {
          continue;
        }
        items.push({
          exerciseId: match.id,
          slug: match.slug,
          exerciseName: match.name,
          equipment: match.equipment,
          isUnilateral: Boolean(match.isUnilateral),
          isBodyweight: Boolean(match.isBodyweight),
          weightIncrementKg: match.weightIncrementKg ?? 2.5,
          primaryMuscles: match.primaryMuscles,
          orderIndex: items.length + 1,
          targetSets: def.targetSets,
          repMin: def.repMin,
          repMax: def.repMax,
          targetRir: def.targetRir,
          restSeconds: def.restSeconds,
          firstLimbRestSeconds: def.firstLimbRestSeconds ?? null,
        });
      }
      await startWorkoutSessionOffline(localDb, {
        name: template.name,
        templateId: template.id,
        exercises: items,
      });
      notifyOutboxChanged();
      router.push("/app/workout");
    } finally {
      setLaunchingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando panel">
        <div className="h-24 w-full rounded-2xl bg-subtle/60" />
        <div className="h-44 w-full rounded-2xl bg-subtle/60" />
        <div className="h-28 w-full rounded-2xl bg-subtle/60" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Cabecera de atleta + Tira semanal L-D */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-xs font-medium tracking-wider text-muted uppercase">
              {dateHeaderLabel}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl">
              {activeSession ? "Sesión en curso" : "Hoy se entrena"}
            </h1>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2">
            <Flame
              aria-hidden="true"
              className={cn(
                "h-4 w-4",
                weeklyStats.sessions > 0 ? "text-accent" : "text-muted",
              )}
            />
            <span className="font-mono text-xs font-bold tabular-nums text-foreground">
              {weeklyStats.sessions}{" "}
              <span className="font-sans font-medium text-muted">
                {weeklyStats.sessions === 1 ? "sesión / 7d" : "sesiones / 7d"}
              </span>
            </span>
          </div>
        </div>

        {/* Tira calendario semanal L M X J V S D */}
        <div
          aria-label="Actividad de esta semana"
          className="il-surface grid grid-cols-7 gap-1.5 rounded-2xl border border-border bg-surface p-2 sm:gap-2 sm:p-2.5"
        >
          {weekDays.map((day) => {
            const trained = trainedDayKeys.has(day.key);
            const liveToday = day.isToday && Boolean(activeSession);
            return (
              <div
                key={day.key}
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl py-2 transition-colors",
                  trained
                    ? "bg-accent-fill text-on-accent"
                    : liveToday
                      ? "border border-positive/60 bg-positive-subtle/50 text-foreground"
                      : day.isToday
                        ? "border border-accent/60 bg-accent-subtle text-foreground"
                        : "text-muted",
                )}
              >
                <span className="font-mono text-[10px] font-bold tracking-wider uppercase opacity-80">
                  {day.letter}
                </span>
                <span className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                  {day.dayNumber}
                </span>
                <span className="mt-1 flex h-3 items-center justify-center">
                  {trained ? (
                    <Check aria-hidden="true" className="h-3 w-3 stroke-[3]" />
                  ) : liveToday ? (
                    <span
                      aria-label="Sesión activa hoy"
                      className="h-1.5 w-1.5 rounded-full bg-positive"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="h-1 w-1 rounded-full bg-border-strong/50"
                    />
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tarjeta Hero Viva: Sesión Activa o Lanzador Principal */}
      {activeSession && activeSummary ? (
        <Card variant="live" padding="none" className="overflow-hidden">
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-positive/40 bg-positive-subtle px-2.5 py-1 text-xs font-semibold text-positive">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-positive"
                />
                En vivo
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-base font-bold tabular-nums text-foreground">
                <Clock aria-hidden="true" className="h-4 w-4 text-positive" />
                {formatElapsedCompact(activeSession.startedAt, nowMs)}
              </span>
            </div>

            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">
              {activeSession.templateSnapshotName}
            </h2>

            <p className="mt-1 font-mono text-xs tabular-nums text-foreground-secondary">
              {activeSession.exercises.length}{" "}
              {activeSession.exercises.length === 1 ? "ejercicio" : "ejercicios"}{" "}
              · {activeSummary.workingSetCount}{" "}
              {activeSummary.workingSetCount === 1
                ? "serie hecha"
                : "series hechas"}
              {activeSummary.workingVolumeKg > 0
                ? ` · ${formatWeightDisplay(activeSummary.workingVolumeKg, prefs.weightUnit)}`
                : ""}
            </p>

            {activeExerciseThumbs.length > 0 ? (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {activeExerciseThumbs.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-canvas/65 p-1.5 pr-3"
                  >
                    <ExerciseImage
                      src={ex.imageStart}
                      alt={ex.name}
                      size="sm"
                      className="h-9 w-9 shrink-0 rounded-lg"
                    />
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                      {ex.name}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href="/app/workout"
                className={cn(
                  buttonVariants({ variant: "primary", size: "lg" }),
                  "w-full sm:w-auto",
                )}
              >
                <Dumbbell aria-hidden="true" className="h-4 w-4" />
                Continuar sesión
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </Card>
      ) : (
        <Card variant="accent" padding="none" className="overflow-hidden">
          <div className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold tracking-wider text-accent uppercase">
                Entrenamiento de fuerza
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Inicia tu sesión de hoy
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-foreground-secondary">
                Elige una rutina abajo o abre una sesión libre con 708
                ejercicios ilustrados.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/app/workout"
                className={cn(
                  buttonVariants({ variant: "primary", size: "lg" }),
                  "w-full sm:w-auto",
                )}
              >
                <Dumbbell aria-hidden="true" className="h-4 w-4" />
                Entrenar ahora
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* Telemetría deportiva pura (cero jerga de base de datos) */}
      <section
        aria-label="Métricas de entrenamiento"
        className="il-surface grid grid-cols-3 divide-x divide-border overflow-hidden rounded-2xl border border-border bg-surface"
      >
        <Link
          href="/app/history"
          prefetch={false}
          className="flex flex-col justify-between p-3.5 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
        >
          <span className="text-[11px] font-medium text-muted sm:text-xs">
            Series (7d)
          </span>
          <span className="mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
            {weeklyStats.workingSets}
          </span>
          <span className="mt-0.5 text-[11px] text-foreground-secondary">
            de trabajo
          </span>
        </Link>

        <Link
          href="/app/analytics"
          prefetch={false}
          className="flex flex-col justify-between p-3.5 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
        >
          <span className="text-[11px] font-medium text-muted sm:text-xs">
            Volumen (7d)
          </span>
          <span className="mt-1.5 font-mono text-xl font-bold tracking-tight tabular-nums text-accent sm:text-3xl">
            {formatCompactVolume(weeklyStats.volumeKg, prefs.weightUnit)}
          </span>
          <span className="mt-0.5 text-[11px] text-foreground-secondary">
            carga movida
          </span>
        </Link>

        <Link
          href="/app/exercises"
          prefetch={false}
          className="flex flex-col justify-between p-3.5 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
        >
          <span className="text-[11px] font-medium text-muted sm:text-xs">
            Catálogo MX
          </span>
          <span className="mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
            {catalog.length}
          </span>
          <span className="mt-0.5 text-[11px] text-foreground-secondary">
            con ilustración
          </span>
        </Link>
      </section>

      {/* Alerta compacta de limitaciones activas si existen */}
      {activeLimitations.length > 0 ? (
        <Card
          variant="subtle"
          padding="sm"
          className="flex flex-wrap items-center justify-between gap-3 border-warning/40 bg-warning-subtle/50"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <ShieldAlert
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-warning"
            />
            <p className="text-sm text-foreground">
              <span className="font-semibold">
                {activeLimitations.length}{" "}
                {activeLimitations.length === 1
                  ? "limitación activa"
                  : "limitaciones activas"}
              </span>{" "}
              <span className="text-foreground-secondary">
                — Smart Swap activo en tus sesiones.
              </span>
            </p>
          </div>
          <Link
            href="/app/limitations"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-foreground underline underline-offset-4 hover:text-accent"
          >
            Revisar
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </Card>
      ) : null}

      {/* Rutinas rápidas visuales SIEMPRE visibles */}
      <section className="space-y-3" aria-label="Rutinas rápidas">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-base font-bold tracking-tight text-foreground">
            Rutinas listas para hoy
          </h2>
          <Link
            href="/app/programs"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            Programas
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {STARTER_WORKOUT_TEMPLATES.map((template) => {
            const thumbs = template.exercises
              .slice(0, 4)
              .map((item) => catalogBySlug.get(item.slug))
              .filter((item): item is LocalExerciseRecord => Boolean(item));
            const isLaunching = launchingId === template.id;

            return (
              <Card
                key={template.id}
                variant="interactive"
                padding="none"
                className="flex flex-col justify-between overflow-hidden"
              >
                <div className="p-4">
                  <div className="flex items-center gap-1.5">
                    {thumbs.map((ex) => (
                      <ExerciseImage
                        key={ex.id}
                        src={ex.imageStart}
                        alt={ex.name}
                        size="sm"
                        className="h-11 w-11 rounded-lg"
                      />
                    ))}
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-foreground">
                    {template.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-foreground-secondary">
                    {template.subtitle}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border/75 bg-subtle/35 px-4 py-2.5">
                  <span className="font-mono text-xs tabular-nums text-muted">
                    {template.exercises.length} ejercicios
                  </span>
                  {activeSession ? (
                    <Link
                      href="/app/workout"
                      className={cn(
                        buttonVariants({ variant: "secondary" }),
                        "px-3 text-xs",
                      )}
                    >
                      Ir a sesión
                    </Link>
                  ) : (
                    <Button
                      variant="secondary"
                      disabled={Boolean(launchingId)}
                      onClick={() => void handleQuickLaunchTemplate(template)}
                      className="px-3 text-xs"
                    >
                      <Play aria-hidden="true" className="h-3.5 w-3.5 text-accent" />
                      {isLaunching ? "Abriendo..." : "Empezar"}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Última sesión completada */}
      {latestCompleted && latestSummary ? (
        <Card variant="default" padding="none" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <History aria-hidden="true" className="h-4 w-4 text-accent" />
              <h2 className="font-display text-sm font-bold text-foreground">
                Última sesión completada
              </h2>
            </div>
            <Link
              href="/app/history"
              prefetch={false}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              Historial
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-foreground">
                {latestCompleted.session.templateSnapshotName}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                {new Date(latestCompleted.session.startedAt).toLocaleString(
                  "es-MX",
                  { dateStyle: "medium", timeStyle: "short" },
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-5 font-mono text-xs tabular-nums">
              <div>
                <p className="text-muted">Series</p>
                <p className="mt-0.5 text-base font-bold text-foreground">
                  {latestSummary.workingSetCount}
                </p>
              </div>
              <div>
                <p className="text-muted">Volumen</p>
                <p className="mt-0.5 text-base font-bold text-accent">
                  {formatWeightDisplay(
                    latestSummary.workingVolumeKg,
                    prefs.weightUnit,
                  )}
                </p>
              </div>
            </div>
          </div>
        </Card>
      ) : null}

      {/* Accesos rápidos */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="space-y-2.5">
          <h2 className="px-0.5 font-display text-sm font-bold text-foreground">
            Entrenamiento y progreso
          </h2>
          <Card variant="default" padding="none" className="overflow-hidden">
            <ul className="divide-y divide-border/80">
              {TRAINING_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-subtle text-accent">
                          <Icon aria-hidden="true" className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {item.label}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-muted"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </section>

        <section className="space-y-2.5">
          <h2 className="px-0.5 font-display text-sm font-bold text-foreground">
            Cuerpo, salud y catálogo
          </h2>
          <Card variant="default" padding="none" className="overflow-hidden">
            <ul className="divide-y divide-border/80">
              {BODY_COACHING_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-subtle text-accent">
                          <Icon aria-hidden="true" className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {item.label}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-muted"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </section>
      </div>

      {/* Respaldo opcional al pie */}
      <CloudSyncCard />

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
