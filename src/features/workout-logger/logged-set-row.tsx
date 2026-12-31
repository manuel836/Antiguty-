"use client";

import { memo, useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import type { EffortScale } from "@/entities/session";
import type {
  LocalWorkoutSetRecord,
  UpdateWorkoutSetPatch,
} from "@/shared/db/local-db";
import { cn } from "@/shared/lib/cn";
import {
  formatWeightDisplay,
  kgToLb,
  lbToKg,
  type WeightUnit,
} from "@/shared/lib/units";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/form-controls";

export interface LoggedSetRowProps {
  item: LocalWorkoutSetRecord;
  isBodyweight: boolean;
  weightUnit: WeightUnit;
  effortScale: EffortScale;
  onUpdate: (setId: string, patch: UpdateWorkoutSetPatch) => Promise<void>;
  onDelete: (setId: string) => Promise<void>;
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (!trimmed) {
    return null;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export const LoggedSetRow = memo(function LoggedSetRow({
  item,
  isBodyweight,
  weightUnit,
  effortScale,
  onUpdate,
  onDelete,
}: LoggedSetRowProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [weightInput, setWeightInput] = useState("");
  const [repsInput, setRepsInput] = useState("");
  const [effortInput, setEffortInput] = useState("");
  const [isWarmup, setIsWarmup] = useState(item.isWarmup);
  const [reachedFailure, setReachedFailure] = useState(item.reachedFailure);

  const openEditor = () => {
    const rawKg = isBodyweight
      ? (item.addedBodyweightKg ?? null)
      : item.weightKg;
    const displayVal =
      rawKg === null || rawKg === undefined
        ? null
        : weightUnit === "lb"
          ? kgToLb(rawKg)
          : rawKg;
    setWeightInput(displayVal !== null ? String(displayVal) : "");
    setRepsInput(item.reps !== null ? String(item.reps) : "");
    setEffortInput(item.effortValue !== null ? String(item.effortValue) : "");
    setIsWarmup(item.isWarmup);
    setReachedFailure(item.reachedFailure);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) {
      return;
    }
    setSaving(true);
    try {
      const displayWeight = parseOptionalNumber(weightInput);
      const weightKg =
        displayWeight === null
          ? null
          : weightUnit === "lb"
            ? lbToKg(displayWeight)
            : Math.round(displayWeight * 1000) / 1000;
      const parsedReps = parseOptionalNumber(repsInput);
      const reps = parsedReps === null ? null : Math.round(parsedReps);
      const parsedEffort = parseOptionalNumber(effortInput);
      const effortValue =
        reachedFailure || parsedEffort === null
          ? null
          : Math.min(10, Math.max(0, parsedEffort));

      await onUpdate(item.id, {
        weightKg: isBodyweight ? null : weightKg,
        addedBodyweightKg: isBodyweight ? weightKg : null,
        reps,
        effortScale:
          effortValue !== null ? (item.effortScale ?? effortScale) : null,
        effortValue,
        isWarmup,
        reachedFailure,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <li className="bg-elevated px-4 py-3 sm:px-5">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-muted">
                {isBodyweight ? `Lastre (${weightUnit})` : `Peso (${weightUnit})`}
              </span>
              <Input
                type="text"
                inputMode="decimal"
                data-testid={`edit-set-weight-${item.id}`}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="0"
                className="px-2.5 font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-muted">Reps</span>
              <Input
                type="text"
                inputMode="numeric"
                data-testid={`edit-set-reps-${item.id}`}
                value={repsInput}
                onChange={(e) => setRepsInput(e.target.value)}
                placeholder="0"
                className="px-2.5 font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-muted">
                {effortScale.toUpperCase()}
              </span>
              <Input
                type="text"
                inputMode="decimal"
                data-testid={`edit-set-effort-${item.id}`}
                value={effortInput}
                disabled={reachedFailure}
                onChange={(e) => setEffortInput(e.target.value)}
                placeholder="—"
                className="px-2.5 font-mono tabular-nums"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                variant="secondary"
                aria-pressed={isWarmup}
                onClick={() => setIsWarmup((prev) => !prev)}
                className={cn(
                  "px-2.5 text-xs",
                  isWarmup && "border-warning bg-warning-subtle text-warning",
                )}
              >
                {isWarmup ? "Calent." : "Trabajo"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                aria-pressed={reachedFailure}
                onClick={() => setReachedFailure((prev) => !prev)}
                className={cn(
                  "px-2.5 text-xs",
                  reachedFailure && "border-danger bg-danger-subtle text-danger",
                )}
              >
                Fallo
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Cancelar edición de serie"
                onClick={() => setEditing(false)}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="icon"
                disabled={saving}
                data-testid={`save-edit-set-btn-${item.id}`}
                aria-label="Guardar cambios de serie"
              >
                <Check aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li
      className={cn(
        "flex items-center justify-between gap-2 px-4 py-2 text-sm transition-colors hover:bg-surface-hover/60 sm:px-5",
        item.isWarmup && "bg-warning-subtle/30",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2.5 font-mono tabular-nums">
        <span
          className={cn(
            "inline-flex h-7 min-w-7 items-center justify-center rounded-lg border px-1.5 text-xs font-bold",
            item.isWarmup
              ? "border-warning/35 bg-warning-subtle text-warning"
              : "border-border bg-subtle text-foreground",
          )}
        >
          {item.isWarmup ? "C" : item.setNumber}
        </span>
        {item.limbSide !== "both" ? (
          <span className="rounded-md border border-accent/35 bg-accent-subtle px-1.5 py-0.5 text-xs font-semibold uppercase text-accent">
            {item.limbSide === "left" ? "L" : "R"}
          </span>
        ) : null}
        <span className="font-semibold text-foreground">
          {isBodyweight
            ? item.addedBodyweightKg !== null &&
              item.addedBodyweightKg !== undefined &&
              item.addedBodyweightKg > 0
              ? `+${formatWeightDisplay(item.addedBodyweightKg, weightUnit)}`
              : "Peso corp."
            : formatWeightDisplay(item.weightKg, weightUnit)}
        </span>
        <span className="text-muted">×</span>
        <span className="font-semibold text-foreground">
          {item.reps !== null ? `${item.reps}` : "—"}
        </span>
        <span className="text-xs text-muted">
          {item.reachedFailure
            ? "@ F"
            : item.effortValue !== null
              ? `@ ${item.effortValue} ${(item.effortScale ?? effortScale).toUpperCase()}`
              : "@ —"}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          data-testid={`edit-set-btn-${item.id}`}
          aria-label="Editar serie"
          onClick={openEditor}
        >
          <Pencil aria-hidden="true" className="h-4 w-4 text-foreground-secondary" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Eliminar serie"
          onClick={() => void onDelete(item.id)}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4 text-foreground-secondary" />
        </Button>
      </div>
    </li>
  );
});
