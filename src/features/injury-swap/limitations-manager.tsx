"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Dumbbell, Plus, Trash2 } from "lucide-react";
import type {
  LimitationSeverity,
  LimitationStatus,
  LimitationTargetType,
} from "@/entities/limitation";
import { CANONICAL_JOINT_LABELS } from "@/entities/limitation/lib/smart-swap";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  deleteLimitationOffline,
  listLimitationsOffline,
  localDb,
  updateLimitationStatusOffline,
  upsertLimitationOffline,
  type LocalLimitationRecord,
} from "@/shared/db/local-db";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { FieldLabel, Input, Select } from "@/shared/ui/form-controls";
import { PageHeader } from "@/shared/ui/page-header";
import { StatusBadge } from "@/shared/ui/status-badge";
import { AnalyticsSubnav } from "@/widgets/analytics-subnav/analytics-subnav";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

const JOINT_OPTIONS = Object.entries(CANONICAL_JOINT_LABELS);

const STATUS_LABELS: Record<LimitationStatus, string> = {
  active: "Activa",
  recovering: "En recuperación",
  resolved: "Resuelta",
};

export function LimitationsManager() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<LocalLimitationRecord[]>([]);
  const [title, setTitle] = useState("");
  const [severity, setSeverity] = useState<LimitationSeverity>("avoid");
  const [targetType, setTargetType] = useState<LimitationTargetType>("joint");
  const [targetValue, setTargetValue] = useState("shoulder");
  const [notes, setNotes] = useState("");
  const submittingRef = useRef(false);

  const reload = async () => {
    const list = await listLimitationsOffline(localDb);
    setItems(list);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      const list = await listLimitationsOffline(localDb);
      if (active) {
        setItems(list);
        setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || !title.trim() || !targetValue.trim()) {
      return;
    }
    submittingRef.current = true;
    try {
      await upsertLimitationOffline(localDb, {
        title,
        severity,
        targetType,
        targetValue,
        notes,
      });
      notifyOutboxChanged();
      setTitle("");
      setNotes("");
      await reload();
    } finally {
      submittingRef.current = false;
    }
  };

  const handleStatusChange = async (id: string, status: LimitationStatus) => {
    await updateLimitationStatusOffline(localDb, id, status);
    notifyOutboxChanged();
    await reload();
  };

  const handleDelete = async (id: string) => {
    await deleteLimitationOffline(localDb, id);
    notifyOutboxChanged();
    await reload();
  };

  const activeItems = items.filter((item) => item.status !== "resolved");
  const resolvedItems = items.filter((item) => item.status === "resolved");

  return (
    <div className="flex flex-col gap-6">
      <AnalyticsSubnav current="/app/limitations" />
      <PageHeader
        title="Lesiones y limitaciones"
        description="Configura advertencias no bloqueantes y reemplazos seguros etiquetando ejercicios sin datos anatómicos completos como cobertura desconocida."
        actions={
          <Link
            href="/app/workout"
            prefetch={false}
            className={buttonVariants({ variant: "secondary" })}
          >
            <Dumbbell aria-hidden="true" className="h-4 w-4" />
            Entrenar
          </Link>
        }
      />

      <Card variant="default" padding="md">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <h2 className="font-display text-base font-semibold text-foreground">
            Registrar nueva limitación
          </h2>

          <FieldLabel label="Descripción breve">
            <Input
              type="text"
              required
              data-testid="limitation-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Molestia en hombro anterior"
            />
          </FieldLabel>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FieldLabel label="Severidad">
              <Select
                data-testid="limitation-severity-select"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as LimitationSeverity)}
              >
                <option value="avoid">Evitar (avoid)</option>
                <option value="caution">Precaución (caution)</option>
              </Select>
            </FieldLabel>

            <FieldLabel label="Tipo de objetivo">
              <Select
                data-testid="limitation-target-type-select"
                value={targetType}
                onChange={(e) => {
                  const nextType = e.target.value as LimitationTargetType;
                  setTargetType(nextType);
                  if (nextType === "joint") {
                    setTargetValue("shoulder");
                  } else {
                    setTargetValue("");
                  }
                }}
              >
                <option value="joint">Articulación</option>
                <option value="movement_pattern">Patrón de movimiento</option>
                <option value="muscle">Músculo</option>
                <option value="exercise">Ejercicio</option>
              </Select>
            </FieldLabel>

            {targetType === "joint" ? (
              <FieldLabel label="Articulación">
                <Select
                  data-testid="limitation-target-value-input"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                >
                  {JOINT_OPTIONS.map(([code, label]) => (
                    <option key={code} value={code}>
                      {label} ({code})
                    </option>
                  ))}
                </Select>
              </FieldLabel>
            ) : (
              <FieldLabel label={`Objetivo (${targetType})`}>
                <Input
                  type="text"
                  required
                  data-testid="limitation-target-value-input"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="Ej. vertical_push, chest o barbell-squat"
                />
              </FieldLabel>
            )}
          </div>

          <FieldLabel label="Notas opcionales">
            <Input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Solo molesta en rango profundo"
            />
          </FieldLabel>

          <Button
            type="submit"
            variant="primary"
            data-testid="save-limitation-btn"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Guardar limitación
          </Button>
        </form>
      </Card>

      {loading ? (
        <div className="h-28 w-full rounded-2xl bg-subtle/60" aria-busy="true" />
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-foreground">
              Limitaciones activas ({activeItems.length})
            </h2>
            {activeItems.length === 0 ? (
              <Card variant="dashed" padding="md" className="text-center text-sm text-foreground-secondary">
                No tienes limitaciones activas registradas.
              </Card>
            ) : (
              <ul className="space-y-3">
                {activeItems.map((item) => (
                  <li key={item.id}>
                    <Card variant="default" padding="none" className="overflow-hidden">
                      <div className="flex flex-wrap items-start justify-between gap-2 px-4 py-3.5 sm:px-5">
                        <div>
                          <h3 className="font-display text-base font-semibold text-foreground">
                            {item.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-muted">
                            {item.targetType} · {item.targetValue} ·{" "}
                            {STATUS_LABELS[item.status]}
                          </p>
                          {item.notes ? (
                            <p className="mt-1 text-sm text-foreground-secondary">
                              {item.notes}
                            </p>
                          ) : null}
                        </div>
                        <StatusBadge
                          tone={item.severity === "avoid" ? "danger" : "warning"}
                          label={item.severity === "avoid" ? "Evitar" : "Precaución"}
                        />
                      </div>
                      <div className="flex flex-wrap gap-2 border-t border-border/75 bg-subtle/25 px-4 py-2.5 sm:px-5">
                        {item.status === "active" ? (
                        <Button
                          variant="secondary"
                          onClick={() => void handleStatusChange(item.id, "recovering")}
                        >
                          Marcar en recuperación
                        </Button>
                      ) : null}
                      <Button
                        variant="subtle"
                        onClick={() => void handleStatusChange(item.id, "resolved")}
                      >
                        Resolver
                      </Button>
                        <Button
                          variant="danger"
                          size="icon"
                          aria-label={`Eliminar limitación ${item.title}`}
                          onClick={() => void handleDelete(item.id)}
                        >
                          <Trash2 aria-hidden="true" className="h-4 w-4" />
                        </Button>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {resolvedItems.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-foreground">
                Resueltas ({resolvedItems.length})
              </h2>
              <ul className="space-y-2">
                {resolvedItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface p-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      <p className="text-xs text-muted">
                        {item.targetType} · {item.targetValue}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => void handleStatusChange(item.id, "active")}
                      >
                        Reactivar
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Eliminar limitación ${item.title}`}
                        onClick={() => void handleDelete(item.id)}
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
