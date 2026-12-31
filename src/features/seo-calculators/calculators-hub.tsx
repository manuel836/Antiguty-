"use client";

import { useMemo, useState } from "react";
import { Calculator, Plus, Trash2 } from "lucide-react";
import { E1RM_FORMULA_LABELS, type E1rmFormula } from "@/entities/analytics";
import {
  ALL_CANONICAL_MUSCLE_KEYS,
  MUSCLE_CATALOG_METADATA,
  type CanonicalMuscleKey,
} from "@/entities/analytics/lib/muscle-analytics";
import {
  calculateBarbellPlateLoad,
  calculateSeoOneRmTable,
  calculateWeeklyVolumeCalculator,
  type VolumeCalculatorEntry,
} from "@/entities/analytics/lib/seo-calculators";
import type { WeightUnit } from "@/shared/lib/units";
import { Button } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

const FORMULAS: E1rmFormula[] = [
  "conservative_mean",
  "epley",
  "brzycki",
  "lander",
];

const INITIAL_VOLUME_ENTRIES: VolumeCalculatorEntry[] = [
  {
    id: "preset-1",
    label: "Press banca / inclinado",
    primaryMuscle: "chest",
    secondaryMuscles: ["shoulders", "triceps"],
    weeklySets: 8,
  },
  {
    id: "preset-2",
    label: "Dominadas / Remo",
    primaryMuscle: "lats",
    secondaryMuscles: ["biceps", "middle_back"],
    weeklySets: 8,
  },
  {
    id: "preset-3",
    label: "Extensiones de tríceps",
    primaryMuscle: "triceps",
    secondaryMuscles: [],
    weeklySets: 4,
  },
];

function getVolumeStatusBadge(status: "sin_estimulo" | "mantenimiento" | "optimo" | "alto") {
  switch (status) {
    case "optimo":
      return { tone: "positive" as const, label: "Óptimo" };
    case "alto":
      return { tone: "warning" as const, label: "Alto" };
    case "mantenimiento":
      return { tone: "accent" as const, label: "Inicial" };
    default:
      return { tone: "neutral" as const, label: "0" };
  }
}

export function CalculatorsHub() {
  const [unit, setUnit] = useState<WeightUnit>("kg");

  // 1RM state
  const [weightInput, setWeightInput] = useState("100");
  const [repsInput, setRepsInput] = useState("5");
  const [rirInput, setRirInput] = useState("2");
  const [formula, setFormula] = useState<E1rmFormula>("conservative_mean");

  // Plates state
  const [targetPlateInput, setTargetPlateInput] = useState("100");
  const [barWeightInput, setBarWeightInput] = useState("20");

  // Weekly volume state
  const [volumeEntries, setVolumeEntries] = useState<VolumeCalculatorEntry[]>(
    INITIAL_VOLUME_ENTRIES,
  );
  const [entryLabel, setEntryLabel] = useState("");
  const [entryPrimary, setEntryPrimary] = useState<CanonicalMuscleKey>("quadriceps");
  const [entrySecondary, setEntrySecondary] = useState<CanonicalMuscleKey | "">("glutes");
  const [entrySets, setEntrySets] = useState("6");

  const oneRmResult = useMemo(() => {
    const w = weightInput.trim() === "" ? null : Number(weightInput);
    const r = repsInput.trim() === "" ? null : Number(repsInput);
    const rir = rirInput.trim() === "" ? 0 : Number(rirInput);
    return calculateSeoOneRmTable({
      weight: w,
      reps: r,
      rir,
      unit,
      formula,
    });
  }, [weightInput, repsInput, rirInput, unit, formula]);

  const plateResult = useMemo(() => {
    const target = targetPlateInput.trim() === "" ? null : Number(targetPlateInput);
    const bar = Number(barWeightInput);
    return calculateBarbellPlateLoad({
      targetWeight: target,
      barWeight: bar,
      unit,
    });
  }, [targetPlateInput, barWeightInput, unit]);

  const volumeRows = useMemo(
    () => calculateWeeklyVolumeCalculator(volumeEntries),
    [volumeEntries],
  );

  const handleToggleUnit = (nextUnit: WeightUnit) => {
    setUnit(nextUnit);
    if (nextUnit === "lb" && barWeightInput === "20") {
      setBarWeightInput("45");
      if (targetPlateInput === "100") setTargetPlateInput("225");
    } else if (nextUnit === "kg" && barWeightInput === "45") {
      setBarWeightInput("20");
      if (targetPlateInput === "225") setTargetPlateInput("100");
    }
  };

  const handleAddVolumeEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const setsNum = Math.max(0, Number(entrySets) || 0);
    if (!entryLabel.trim() || setsNum <= 0) {
      return;
    }
    setVolumeEntries((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        label: entryLabel.trim(),
        primaryMuscle: entryPrimary,
        secondaryMuscles: entrySecondary ? [entrySecondary] : [],
        weeklySets: setsNum,
      },
    ]);
    setEntryLabel("");
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-subtle/80 px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-foreground-secondary">
          <Calculator aria-hidden="true" className="h-4 w-4 text-accent" />
          <span>Unidades de cálculo</span>
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Unidad de peso">
          <Button
            variant={unit === "kg" ? "primary" : "secondary"}
            aria-pressed={unit === "kg"}
            onClick={() => handleToggleUnit("kg")}
            className="px-4 font-mono text-xs uppercase"
          >
            kg
          </Button>
          <Button
            variant={unit === "lb" ? "primary" : "secondary"}
            aria-pressed={unit === "lb"}
            onClick={() => handleToggleUnit("lb")}
            className="px-4 font-mono text-xs uppercase"
          >
            lb
          </Button>
        </div>
      </div>

      {/* Estimador de 1RM */}
      <section
        aria-labelledby="calc-1rm-heading"
        className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2
              id="calc-1rm-heading"
              className="font-display text-xl font-semibold tracking-tight text-foreground"
            >
              Estimador de 1RM y porcentajes
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Ajustado por RIR con límite estricto de 12 repeticiones efectivas.
            </p>
          </div>
          <Button
            variant="ghost"
            className="shrink-0"
            onClick={() => {
              setWeightInput("");
              setRepsInput("");
              setRirInput("0");
            }}
          >
            Limpiar
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Peso ({unit})
            </span>
            <input
              type="number"
              step="0.5"
              data-testid="calc-1rm-weight"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 font-mono text-base tabular-nums text-foreground"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Repeticiones
            </span>
            <input
              type="number"
              min={1}
              data-testid="calc-1rm-reps"
              value={repsInput}
              onChange={(e) => setRepsInput(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 font-mono text-base tabular-nums text-foreground"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              RIR (0–10)
            </span>
            <input
              type="number"
              min={0}
              max={10}
              step={0.5}
              data-testid="calc-1rm-rir"
              value={rirInput}
              onChange={(e) => setRirInput(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 font-mono text-base tabular-nums text-foreground"
            />
          </label>
        </div>

        <div
          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
          role="group"
          aria-label="Fórmula de 1RM"
        >
          {FORMULAS.map((f) => (
            <Button
              key={f}
              variant={formula === f ? "primary" : "secondary"}
              aria-pressed={formula === f}
              onClick={() => setFormula(f)}
              className="px-3 text-xs"
            >
              {E1RM_FORMULA_LABELS[f]}
            </Button>
          ))}
        </div>

        {oneRmResult.state === "empty" ? (
          <p className="rounded-xl bg-subtle/70 p-4 text-sm text-foreground-secondary">
            Introduce peso y repeticiones para calcular tu 1RM estimado.
          </p>
        ) : oneRmResult.state === "error" ? (
          <div
            role="alert"
            data-testid="calc-1rm-error"
            className="rounded-xl bg-danger-subtle p-4 text-sm font-medium text-danger"
          >
            {oneRmResult.message}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-subtle/80 px-4 py-4">
              <p className="text-xs text-foreground-secondary">
                {E1RM_FORMULA_LABELS[oneRmResult.formula]} · {oneRmResult.effectiveReps}{" "}
                reps efectivas
              </p>
              <p
                data-testid="calc-1rm-result"
                className="font-mono text-3xl font-bold tabular-nums text-foreground"
              >
                {oneRmResult.estimated1RmDisplay.toFixed(1)} {oneRmResult.unit}
              </p>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Tabla de porcentajes de 1RM"
              className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted">
                    <th className="py-2.5 pr-3 font-medium">% 1RM</th>
                    <th className="py-2.5 pr-3 font-medium">Carga sugerida</th>
                    <th className="py-2.5 pr-3 font-medium">Exacta</th>
                    <th className="py-2.5 font-medium">Reps aprox.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {oneRmResult.percentages.map((row) => (
                    <tr
                      key={row.percent}
                      className="font-mono tabular-nums text-foreground"
                    >
                      <td className="py-2.5 pr-3">{row.percent}%</td>
                      <td className="py-2.5 pr-3 font-semibold">
                        {row.roundedLoad} {oneRmResult.unit}
                      </td>
                      <td className="py-2.5 pr-3 text-foreground-secondary">
                        {row.exactLoad.toFixed(1)} {oneRmResult.unit}
                      </td>
                      <td className="py-2.5">{row.estimatedReps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Discos en barra */}
      <section
        aria-labelledby="calc-plates-heading"
        className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <div>
          <h2
            id="calc-plates-heading"
            className="font-display text-xl font-semibold tracking-tight text-foreground"
          >
            Calculadora de discos en barra
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Desglose exacto por lado usando discos estándar olímpicos ({unit}).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Peso objetivo ({unit})
            </span>
            <input
              type="number"
              step="0.5"
              data-testid="calc-plates-target"
              value={targetPlateInput}
              onChange={(e) => setTargetPlateInput(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 font-mono text-base tabular-nums text-foreground"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Peso de la barra ({unit})
            </span>
            <input
              type="number"
              step="0.5"
              data-testid="calc-plates-bar"
              value={barWeightInput}
              onChange={(e) => setBarWeightInput(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 font-mono text-base tabular-nums text-foreground"
            />
          </label>
        </div>

        {plateResult.state === "empty" ? (
          <p className="rounded-xl bg-subtle/70 p-4 text-sm text-foreground-secondary">
            Escribe el peso total objetivo para ver los discos por lado.
          </p>
        ) : plateResult.state === "error" ? (
          <div
            role="alert"
            data-testid="calc-plates-error"
            className="rounded-xl bg-danger-subtle p-4 text-sm font-medium text-danger"
          >
            {plateResult.message}
          </div>
        ) : (
          <div
            data-testid="calc-plates-result"
            className="space-y-3 rounded-xl bg-subtle/75 p-4"
          >
            <p className="text-sm text-foreground">
              Por lado:{" "}
              <strong className="font-mono tabular-nums">
                {plateResult.perSideWeight} {plateResult.unit}
              </strong>{" "}
              <span className="text-foreground-secondary">
                (total cargado: {plateResult.achievedWeight} {plateResult.unit})
              </span>
            </p>
            {plateResult.perSidePlates.length === 0 ? (
              <p className="text-xs text-foreground-secondary">
                Solo la barra ({plateResult.barWeight} {plateResult.unit}).
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted">
                    <th className="py-2 pr-3 font-medium">Disco</th>
                    <th className="py-2 font-medium">Cantidad por lado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {plateResult.perSidePlates.map((item) => (
                    <tr
                      key={item.plateWeight}
                      className="font-mono tabular-nums text-foreground"
                    >
                      <td className="py-2 pr-3">
                        {item.plateWeight} {plateResult.unit}
                      </td>
                      <td className="py-2">
                        {item.count} × {item.plateWeight} {plateResult.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {plateResult.unloadedRemainder > 0 ? (
              <p className="text-xs text-warning">
                Resto no cargable con discos estándar: {plateResult.unloadedRemainder}{" "}
                {plateResult.unit}.
              </p>
            ) : null}
          </div>
        )}
      </section>

      {/* Volumen semanal efectivo */}
      <section
        aria-labelledby="calc-volume-heading"
        className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <div>
          <h2
            id="calc-volume-heading"
            className="font-display text-xl font-semibold tracking-tight text-foreground"
          >
            Auditoría de volumen semanal
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Suma series primarias (×1.0) y secundarias (×0.5) para equilibrar tu semana.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleAddVolumeEntry(e)}
          className="grid grid-cols-1 gap-2.5 rounded-xl bg-subtle/75 p-3.5 sm:grid-cols-5"
        >
          <input
            type="text"
            placeholder="Ejercicio"
            aria-label="Nombre del ejercicio"
            value={entryLabel}
            onChange={(e) => setEntryLabel(e.target.value)}
            className="min-h-11 rounded-xl border border-border-strong/75 bg-surface px-3 text-sm text-foreground placeholder:text-muted sm:col-span-2"
          />
          <select
            aria-label="Músculo primario"
            value={entryPrimary}
            onChange={(e) => setEntryPrimary(e.target.value as CanonicalMuscleKey)}
            className="min-h-11 rounded-xl border border-border-strong/75 bg-surface px-2.5 text-xs text-foreground"
          >
            {ALL_CANONICAL_MUSCLE_KEYS.map((key) => (
              <option key={key} value={key}>
                1° {MUSCLE_CATALOG_METADATA[key].label}
              </option>
            ))}
          </select>
          <select
            aria-label="Músculo secundario"
            value={entrySecondary}
            onChange={(e) =>
              setEntrySecondary(e.target.value as CanonicalMuscleKey | "")
            }
            className="min-h-11 rounded-xl border border-border-strong/75 bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="">Sin secundario</option>
            {ALL_CANONICAL_MUSCLE_KEYS.map((key) => (
              <option key={key} value={key}>
                2° {MUSCLE_CATALOG_METADATA[key].label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              aria-label="Series semanales"
              value={entrySets}
              onChange={(e) => setEntrySets(e.target.value)}
              className="min-h-11 w-16 flex-1 rounded-xl border border-border-strong/75 bg-surface px-2.5 font-mono text-sm tabular-nums text-foreground sm:flex-none"
            />
            <Button type="submit" variant="primary" size="icon" aria-label="Añadir ejercicio">
              <Plus aria-hidden="true" className="h-4 w-4" />
            </Button>
          </div>
        </form>

        <ul className="divide-y divide-border/70">
          {volumeEntries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {entry.label} ·{" "}
                  <span className="font-mono tabular-nums">{entry.weeklySets} series</span>
                </p>
                <p className="truncate text-muted">
                  {MUSCLE_CATALOG_METADATA[entry.primaryMuscle].label}
                  {entry.secondaryMuscles.length > 0
                    ? ` + ${entry.secondaryMuscles.map((m) => MUSCLE_CATALOG_METADATA[m].label).join(", ")}`
                    : ""}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Quitar ${entry.label}`}
                onClick={() =>
                  setVolumeEntries((prev) => prev.filter((item) => item.id !== entry.id))
                }
              >
                <Trash2 aria-hidden="true" className="h-4 w-4 text-muted" />
              </Button>
            </li>
          ))}
        </ul>

        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de volumen semanal efectivo"
          className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <table data-testid="calc-volume-table" className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted">
                <th className="py-2.5 pr-2 font-medium sm:pr-3">
                  <span className="sm:hidden">Grupo</span>
                  <span className="hidden sm:inline">Grupo muscular</span>
                </th>
                <th className="py-2.5 pr-2 text-right font-medium sm:pr-3">
                  <span className="sm:hidden">1°</span>
                  <span className="hidden sm:inline">Primarias</span>
                </th>
                <th className="py-2.5 pr-2 text-right font-medium sm:pr-3">
                  <span className="sm:hidden">2°</span>
                  <span className="hidden sm:inline">Secundarias</span>
                </th>
                <th className="py-2.5 pr-2 text-right font-medium sm:pr-3">
                  <span className="sm:hidden">Eff.</span>
                  <span className="hidden sm:inline">Efectivas</span>
                </th>
                <th className="py-2.5 text-right font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {volumeRows
                .filter((row) => row.effectiveSets > 0)
                .map((row) => {
                  const badge = getVolumeStatusBadge(row.status);
                  return (
                    <tr
                      key={row.muscleKey}
                      className="font-mono tabular-nums text-foreground"
                    >
                      <td className="py-2.5 pr-2 font-sans font-medium sm:pr-3">
                        {row.label}
                      </td>
                      <td className="py-2.5 pr-2 text-right sm:pr-3">{row.primarySets}</td>
                      <td className="py-2.5 pr-2 text-right text-foreground-secondary sm:pr-3">
                        {row.secondarySets}
                      </td>
                      <td className="py-2.5 pr-2 text-right font-bold sm:pr-3">
                        {row.effectiveSets.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right font-sans">
                        <StatusBadge tone={badge.tone} label={badge.label} />
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
