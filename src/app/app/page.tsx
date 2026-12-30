"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Database, Dumbbell, History, Settings } from "lucide-react";
import { CloudSyncCard } from "@/features/cloud-sync/cloud-sync-card";
import { ensureCatalogSeeded } from "@/entities/exercise/lib/catalog-seed";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  getActiveWorkoutSession,
  getOutboxPendingCount,
  listCompletedSessionsOffline,
  localDb,
} from "@/shared/db/local-db";
import { buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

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
        <div className="h-36 w-full rounded-2xl border border-border bg-surface" />
        <div className="h-28 w-full rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          <StatusBadge
            tone={activeSessionName ? "warning" : "positive"}
            label={activeSessionName ? "Sesión en curso" : "Listo para entrenar"}
          />
          <StatusBadge
            tone={outboxCount > 0 ? "warning" : "neutral"}
            symbol={`${outboxCount}`}
            label="En syncOutbox"
          />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {activeSessionName
            ? `Reanudar: ${activeSessionName}`
            : "Panel local offline-first"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-foreground-secondary">
          Tus entrenamientos se guardan al instante en este dispositivo y funcionan sin
          conexión. Inicia sesión con Google cuando quieras respaldarlos y mantenerlos
          sincronizados entre dispositivos.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/app/workout"
            className={buttonVariants({ variant: "primary", size: "lg" })}
          >
            <Dumbbell aria-hidden="true" className="h-4 w-4" />
            {activeSessionName ? "Continuar sesión activa" : "Iniciar entrenamiento"}
          </Link>
          <Link
            href="/app/programs"
            prefetch={false}
            className={buttonVariants({ variant: "secondary", size: "lg" })}
          >
            Programas
          </Link>
          <Link
            href="/app/analytics"
            prefetch={false}
            className={buttonVariants({ variant: "secondary", size: "lg" })}
          >
            Progresión e1RM
          </Link>
          <Link
            href="/app/muscles"
            prefetch={false}
            className={buttonVariants({ variant: "secondary", size: "lg" })}
          >
            Mapa muscular 2D
          </Link>
          <Link
            href="/app/nutrition"
            prefetch={false}
            className={buttonVariants({ variant: "secondary", size: "lg" })}
          >
            Peso y Macros
          </Link>
          <Link
            href="/app/coaching"
            prefetch={false}
            className={buttonVariants({ variant: "subtle", size: "lg" })}
          >
            Coaching
          </Link>
          <Link
            href="/app/limitations"
            prefetch={false}
            className={buttonVariants({ variant: "subtle", size: "lg" })}
          >
            Lesiones y Smart Swap
          </Link>
          <Link
            href="/calculators"
            prefetch={false}
            className={buttonVariants({ variant: "subtle", size: "lg" })}
          >
            Calculadoras 1RM
          </Link>
        </div>
      </section>

      <CloudSyncCard />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Sesiones completadas</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
            {completedCount}
          </p>
          <Link
            href="/app/history"
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <History aria-hidden="true" className="h-4 w-4" />
            Ver historial
          </Link>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Ejercicios en catálogo</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
            {catalogCount}
          </p>
          <Link
            href="/app/exercises"
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <BookOpen aria-hidden="true" className="h-4 w-4" />
            Explorar catálogo
          </Link>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Cambios pendientes de respaldo</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
            {outboxCount}
          </p>
          <Link
            href="/app/settings"
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <Settings aria-hidden="true" className="h-4 w-4" />
            Datos y ajustes
          </Link>
        </article>
      </section>

      <div className="rounded-2xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
        <div className="flex items-start gap-3">
          <Database aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <p>
            Capacidades offline activas: registro de series, e1RM,{" "}
            <em>Net Progression</em>, Doble Progresión, mapa muscular 2D,{" "}
            <em>Smart Swap</em>, programas periodizados con clon inmutable (INV-02),
            peso corporal con tendencia EMA, evaluación nutricional segura, coaching
            local, importador CSV Strong/Hevy, exportación JSON/CSV y calculadoras SEO.
          </p>
        </div>
      </div>

      <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
