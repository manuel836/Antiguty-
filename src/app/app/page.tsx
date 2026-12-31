"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Calculator,
  ChevronRight,
  Clock,
  Dumbbell,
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
  getOutboxPendingCount,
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
import { useLocalPreferences } from "@/shared/lib/preferences";
import { formatWeightDisplay } from "@/shared/lib/units";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { MetricStrip } from "@/shared/ui/metric-strip";
import { PageHeader } from "@/shared/ui/page-header";
import { StatusBadge } from "@/shared/ui/status-badge";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

const TRAINING_LINKS = [
  {
    href: "/app/programs",
    label: "Programas y plantillas",
    description: "Bloques por mesociclo, semana y día",
    icon: Layers,
  },
  {
    href: "/app/analytics",
    label: "Progresión e1RM",
    description: "Tendencia de fuerza, récords y doble progresión",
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
    description: "Porcentajes, discos por lado y volumen",
    icon: Calculator,
  },
];

const BODY_COACHING_LINKS = [
  {
    href: "/app/nutrition",
    label: "Peso corporal y macros",
    description: "Tendencia suavizada, evaluación segura y metas",
    icon: Scale,
  },
  {
    href: "/app/limitations",
    label: "Lesiones y reemplazos",
    description: "Alertas articulares y sustitutos seguros",
    icon: ShieldAlert,
  },
  {
    href: "/app/coaching",
    label: "Escritorio de coaching",
    description: "Atletas, check-ins y copias independientes",
    icon: Users,
  },
];

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export default function AppOverviewPage() {
  const router = useRouter();
  const prefs = useLocalPreferences();
  const [loading, setLoading] = useState(true);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [activeSession, setActiveSession] =
    useState<LocalWorkoutSessionRecord | null>(null);
  const [completedEntries, setCompletedEntries] = useState<
    Array<{ session: LocalWorkoutSessionRecord; sets: LocalWorkoutSetRecord[] }>
  >([]);
  const [catalog, setCatalog] = useState<LocalExerciseRecord[]>([]);
  const [activeLimitations, setActiveLimitations] = useState<
    LocalLimitationRecord[]
  >([]);
  const [outboxCount, setOutboxCount] = useState(0);
  const [nowMs] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      try {
        await ensureCatalogSeeded(localDb);
        const [activeData, completed, outbox, exercises, limitations] =
          await Promise.all([
            getActiveWorkoutSession(localDb),
            listCompletedSessionsOffline(localDb),
            getOutboxPendingCount(localDb),
            localDb.exercises.toArray(),
            listLimitationsOffline(localDb, { activeOnly: true }),
          ]);
        if (!active) {
          return;
        }
        setCatalog(exercises);
        setActiveSession(activeData?.session ?? null);
        setCompletedEntries(completed);
        setOutboxCount(outbox);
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

  const catalogBySlug = useMemo(
    () => new Map(catalog.map((ex) => [ex.slug, ex])),
    [catalog],
  );

  const weeklyCount = useMemo(() => {
    const cutoff = nowMs - SEVEN_DAYS_MS;
    return completedEntries.filter(
      (entry) => new Date(entry.session.startedAt).getTime() >= cutoff,
    ).length;
  }, [completedEntries, nowMs]);

  const latestCompleted = completedEntries[0] ?? null;
  const latestSummary = useMemo(
    () => (latestCompleted ? summarizeSessionSets(latestCompleted.sets) : null),
    [latestCompleted],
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
      <div className="space-y-4" aria-busy="true" aria-label="Cargando panel local">
        <div className="h-24 w-full rounded-2xl bg-subtle/60" />
        <div className="h-24 w-full rounded-2xl bg-subtle/60" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="h-36 rounded-2xl bg-subtle/60" />
          <div className="h-36 rounded-2xl bg-subtle/60" />
          <div className="h-36 rounded-2xl bg-subtle/60" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={
          activeSession
            ? `Reanudar: ${activeSession.templateSnapshotName}`
            : "Panel de entrenamiento"
        }
        description="Tus sesiones se guardan al instante en este dispositivo y funcionan incluso sin cobertura."
        actions={
          <StatusBadge
            tone={activeSession ? "warning" : "positive"}
            label={activeSession ? "Sesión en curso" : "Listo para entrenar"}
          />
        }
      />

      {/* Acción principal */}
      <Card
        variant="accent"
        padding="lg"
        className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
            {activeSession
              ? `${activeSession.templateSnapshotName} (${activeSession.exercises.length} ejercicios)`
              : "Inicia tu sesión de hoy"}
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            {activeSession
              ? "Tu progreso y temporizador siguen guardados localmente. Retoma exactamente donde lo dejaste."
              : "Registro con una mano, incremento rápido de peso, ilustraciones técnicas y temporizador sin deriva."}
          </p>
        </div>
        <Link
          href="/app/workout"
          className={buttonVariants({ variant: "primary", size: "lg" })}
        >
          <Dumbbell aria-hidden="true" className="h-4 w-4" />
          {activeSession ? "Continuar sesión activa" : "Iniciar entrenamiento"}
        </Link>
      </Card>

      {/* Tira KPI unificada */}
      <MetricStrip
        ariaLabel="Resumen local"
        columns={4}
        items={[
          {
            id: "week",
            label: "Últimos 7 días",
            value: weeklyCount,
            hint: weeklyCount === 1 ? "sesión registrada" : "sesiones registradas",
            href: "/app/history",
            tone: weeklyCount > 0 ? "positive" : "default",
          },
          {
            id: "total",
            label: "Sesiones completadas",
            value: completedEntries.length,
            hint: "Historial íntegro en kg",
            href: "/app/history",
          },
          {
            id: "catalog",
            label: "Catálogo MX",
            value: catalog.length,
            hint: "Con ilustraciones offline",
            href: "/app/exercises",
            tone: "accent",
          },
          {
            id: "outbox",
            label: "Cambios pendientes",
            value: outboxCount,
            hint: outboxCount === 0 ? "Al día localmente" : "En cola de respaldo",
            href: "/app/settings",
            tone: outboxCount > 0 ? "warning" : "default",
          },
        ]}
      />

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
                — Smart Swap protege tus reemplazos durante la sesión.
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

      {/* Lanzador rápido de rutinas base con miniaturas RepDB */}
      {!activeSession ? (
        <section className="space-y-3" aria-label="Rutinas rápidas">
          <div className="flex items-baseline justify-between gap-2 px-0.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              Arranque rápido por rutina
            </h2>
            <Link
              href="/app/programs"
              prefetch={false}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              Ver programas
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
                          className="h-10 w-10 rounded-lg"
                        />
                      ))}
                    </div>
                    <h3 className="mt-3 font-display text-base font-semibold text-foreground">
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
                    <Button
                      variant="secondary"
                      disabled={Boolean(launchingId)}
                      onClick={() => void handleQuickLaunchTemplate(template)}
                      className="min-h-11 px-3 text-xs"
                    >
                      <Play aria-hidden="true" className="h-3.5 w-3.5" />
                      {isLaunching ? "Abriendo..." : "Empezar"}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Última sesión completada */}
      {latestCompleted && latestSummary ? (
        <Card variant="default" padding="none" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2">
              <History aria-hidden="true" className="h-4 w-4 text-accent" />
              <h2 className="font-display text-sm font-semibold text-foreground">
                Última sesión completada
              </h2>
            </div>
            <Link
              href="/app/history"
              prefetch={false}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              Ver historial completo
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <p className="font-display text-base font-semibold text-foreground">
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
            <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums">
              <div>
                <p className="text-muted">Series trabajo</p>
                <p className="mt-0.5 text-sm font-bold text-foreground">
                  {latestSummary.workingSetCount}
                </p>
              </div>
              <div>
                <p className="text-muted">Volumen</p>
                <p className="mt-0.5 text-sm font-bold text-foreground">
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

      {/* Accesos rápidos agrupados en 2 listas limpias */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="space-y-2.5">
          <h2 className="px-0.5 font-display text-sm font-semibold text-foreground">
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
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-subtle/70 text-accent">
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
          <h2 className="px-0.5 font-display text-sm font-semibold text-foreground">
            Cuerpo y coaching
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
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-subtle/70 text-accent">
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

      {/* Respaldo en la nube en sección secundaria para no robar foco al entrenamiento */}
      <CloudSyncCard />

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
