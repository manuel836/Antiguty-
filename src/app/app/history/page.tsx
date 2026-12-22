"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Dumbbell } from "lucide-react";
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
import { buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

interface HistoryEntry {
  session: LocalWorkoutSessionRecord;
  sets: LocalWorkoutSetRecord[];
}

export default function HistoryPage() {
  const prefs = useLocalPreferences();
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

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

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Historial inmutable
        </h1>
        <p className="mt-1 text-sm text-foreground-secondary">
          Cada sesión completada conserva su instantánea y series ejecutadas en kg
          (INV-02, INV-04). El volumen excluye calentamientos (INV-03).
        </p>
      </section>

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
        <ul className="space-y-3">
          {entries.map(({ session, sets }) => {
            const summary = summarizeSessionSets(sets);
            const dateLabel = new Date(session.startedAt).toLocaleString("es-MX", {
              dateStyle: "medium",
              timeStyle: "short",
            });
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
                  <StatusBadge
                    tone="warning"
                    label={
                      session.syncStatus === "pending"
                        ? "Pendiente sync"
                        : "Sincronizada"
                    }
                  />
                </div>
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
              </li>
            );
          })}
        </ul>
      )}

      <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
