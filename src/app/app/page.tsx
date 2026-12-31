"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  Calculator,
  ChevronRight,
  Dumbbell,
  Layers,
  LineChart,
  Scale,
  ShieldAlert,
  Users,
} from "lucide-react";
import { ensureCatalogSeeded } from "@/entities/exercise/lib/catalog-seed";
import { CloudSyncCard } from "@/features/cloud-sync/cloud-sync-card";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  getActiveWorkoutSession,
  getOutboxPendingCount,
  listCompletedSessionsOffline,
  localDb,
} from "@/shared/db/local-db";
import { buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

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

export default function AppOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [activeSessionName, setActiveSessionName] = useState<string | null>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [catalogCount, setCatalogCount] = useState(0);
  const [outboxCount, setOutboxCount] = useState(0);

  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      try {
        const seeded = await ensureCatalogSeeded(localDb);
        const [activeSession, completed, outbox] = await Promise.all([
          getActiveWorkoutSession(localDb),
          listCompletedSessionsOffline(localDb),
          getOutboxPendingCount(localDb),
        ]);
        if (!active) {
          return;
        }
        setCatalogCount(seeded);
        setActiveSessionName(activeSession?.session.templateSnapshotName ?? null);
        setCompletedCount(completed.length);
        setOutboxCount(outbox);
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

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando panel local">
        <div className="h-32 w-full rounded-2xl bg-subtle/60" />
        <div className="h-24 w-full rounded-2xl bg-subtle/60" />
        <div className="h-48 w-full rounded-2xl bg-subtle/60" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border/80 pb-5">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            {activeSessionName ? `Reanudar: ${activeSessionName}` : "Panel de entrenamiento"}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-foreground-secondary">
            Tus sesiones se guardan al instante en este dispositivo y funcionan incluso sin
            cobertura.
          </p>
        </div>
        <div className="shrink-0">
          <StatusBadge
            tone={activeSessionName ? "warning" : "positive"}
            label={activeSessionName ? "Sesión en curso" : "Listo para entrenar"}
          />
        </div>
      </header>

      {/* Acción principal única */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-accent/40 bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
            {activeSessionName
              ? "Continúa donde te quedaste"
              : "Inicia tu sesión de hoy"}
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Registro con una mano, autorrelleno seguro y temporizador sin deriva.
          </p>
        </div>
        <Link
          href="/app/workout"
          className={buttonVariants({ variant: "primary", size: "lg" })}
        >
          <Dumbbell aria-hidden="true" className="h-4 w-4" />
          {activeSessionName ? "Continuar sesión activa" : "Iniciar entrenamiento"}
        </Link>
      </section>

      {/* Tira KPI unificada con divisores hairline */}
      <section
        aria-label="Resumen local"
        className="grid grid-cols-1 divide-y divide-border rounded-2xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <Link
          href="/app/history"
          className="flex min-h-20 flex-col justify-between p-4 transition-colors hover:bg-subtle/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
        >
          <span className="text-xs text-muted">Sesiones completadas</span>
          <span className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
            {completedCount}
          </span>
        </Link>

        <Link
          href="/app/exercises"
          className="flex min-h-20 flex-col justify-between p-4 transition-colors hover:bg-subtle/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
        >
          <span className="text-xs text-muted">Ejercicios disponibles</span>
          <span className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
            {catalogCount}
          </span>
        </Link>

        <Link
          href="/app/settings"
          className="flex min-h-20 flex-col justify-between p-4 transition-colors hover:bg-subtle/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
        >
          <span className="text-xs text-muted">Cambios pendientes de respaldo</span>
          <span className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
            {outboxCount}
          </span>
        </Link>
      </section>

      <CloudSyncCard />

      {/* Accesos rápidos agrupados en 2 listas limpias */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="space-y-2">
          <h2 className="px-1 font-display text-base font-semibold text-foreground">
            Entrenamiento y progreso
          </h2>
          <ul className="divide-y divide-border/80 rounded-2xl border border-border bg-surface">
            {TRAINING_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-subtle/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {item.label}
                        </p>
                        <p className="truncate text-xs text-muted">{item.description}</p>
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
        </section>

        <section className="space-y-2">
          <h2 className="px-1 font-display text-base font-semibold text-foreground">
            Cuerpo y coaching
          </h2>
          <ul className="divide-y divide-border/80 rounded-2xl border border-border bg-surface">
            {BODY_COACHING_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-subtle/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {item.label}
                        </p>
                        <p className="truncate text-xs text-muted">{item.description}</p>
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
        </section>
      </div>

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
