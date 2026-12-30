"use client";

import { useState } from "react";
import { E1RM_FORMULA_LABELS, type E1rmFormula } from "@/entities/analytics";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { unlockRestAudioFromGesture } from "@/shared/lib/mobile-gym";
import {
  saveLocalPreferences,
  useLocalPreferences,
  type LocalUserPreferences,
} from "@/shared/lib/preferences";
import { CloudSyncCard } from "@/features/cloud-sync/cloud-sync-card";
import { DataPortabilityPanel } from "@/features/data-portability/data-portability-panel";
import { Button } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

const E1RM_FORMULAS: E1rmFormula[] = [
  "conservative_mean",
  "epley",
  "brzycki",
  "lander",
];

export default function SettingsPage() {
  const prefs = useLocalPreferences();
  const [savedNotice, setSavedNotice] = useState(false);

  const update = (patch: Partial<LocalUserPreferences>) => {
    saveLocalPreferences(patch);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Ajustes de gimnasio
            </h1>
            <p className="mt-1 text-sm text-foreground-secondary">
              Cambiar la unidad visual nunca modifica el peso almacenado en kg (INV-04).
            </p>
          </div>
          {savedNotice ? (
            <StatusBadge tone="positive" symbol="✓" label="Guardado" />
          ) : null}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Unidad de visualización</h2>
            <p className="text-xs text-muted">Almacenamiento interno siempre en kg.</p>
          </div>
          <div className="flex gap-2" role="group" aria-label="Unidad de peso">
            <Button
              variant={prefs.weightUnit === "kg" ? "primary" : "secondary"}
              aria-pressed={prefs.weightUnit === "kg"}
              onClick={() => update({ weightUnit: "kg" })}
            >
              kg
            </Button>
            <Button
              variant={prefs.weightUnit === "lb" ? "primary" : "secondary"}
              aria-pressed={prefs.weightUnit === "lb"}
              onClick={() => update({ weightUnit: "lb" })}
            >
              lb
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Escala de esfuerzo</h2>
            <p className="text-xs text-muted">Sin conversión silenciosa RIR ↔ RPE.</p>
          </div>
          <div className="flex gap-2" role="group" aria-label="Escala de esfuerzo">
            <Button
              variant={prefs.effortScale === "rir" ? "primary" : "secondary"}
              aria-pressed={prefs.effortScale === "rir"}
              onClick={() => update({ effortScale: "rir" })}
            >
              RIR
            </Button>
            <Button
              variant={prefs.effortScale === "rpe" ? "primary" : "secondary"}
              aria-pressed={prefs.effortScale === "rpe"}
              onClick={() => update({ effortScale: "rpe" })}
            >
              RPE
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Fórmula fija de e1RM</h2>
            <p className="text-xs text-muted">
              Aplica tope estricto en 12 reps efectivas (INV-05).
            </p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Fórmula de e1RM">
            {E1RM_FORMULAS.map((formula) => (
              <Button
                key={formula}
                variant={prefs.e1rmFormula === formula ? "primary" : "secondary"}
                aria-pressed={prefs.e1rmFormula === formula}
                onClick={() => update({ e1rmFormula: formula })}
                className="px-3 text-xs"
              >
                {E1RM_FORMULA_LABELS[formula]}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Descanso global (seg)
            </span>
            <input
              type="number"
              min={15}
              max={900}
              value={prefs.defaultRestSeconds}
              onChange={(e) =>
                update({ defaultRestSeconds: Number(e.target.value) || 180 })
              }
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-subtle px-3 font-mono text-sm tabular-nums text-foreground"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Post-calentamiento (seg)
            </span>
            <input
              type="number"
              min={0}
              max={600}
              value={prefs.warmupRestSeconds ?? ""}
              placeholder="Vacío = hereda"
              onChange={(e) =>
                update({
                  warmupRestSeconds:
                    e.target.value === "" ? null : Number(e.target.value),
                })
              }
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-subtle px-3 font-mono text-sm tabular-nums text-foreground placeholder:text-muted"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              1ª extremidad unilateral (seg)
            </span>
            <input
              type="number"
              min={0}
              max={600}
              value={prefs.defaultUnilateralRestSeconds}
              onChange={(e) =>
                update({
                  defaultUnilateralRestSeconds: Number(e.target.value) || 180,
                })
              }
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-subtle px-3 font-mono text-sm tabular-nums text-foreground"
            />
          </label>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm text-foreground">
            <span>Ocultar reps y esfuerzo previos (••)</span>
            <input
              type="checkbox"
              checked={prefs.hidePreviousRepsEffort}
              onChange={(e) =>
                update({ hidePreviousRepsEffort: e.target.checked })
              }
              className="h-5 w-5 rounded border border-border-strong"
            />
          </label>

          <label className="flex min-h-11 items-center justify-between gap-3 text-sm text-foreground">
            <span>Mantener pantalla activa durante sesión (Wake Lock)</span>
            <input
              type="checkbox"
              checked={prefs.keepScreenAwake}
              onChange={(e) => update({ keepScreenAwake: e.target.checked })}
              className="h-5 w-5 rounded border border-border-strong"
            />
          </label>

          <label className="flex min-h-11 items-center justify-between gap-3 text-sm text-foreground">
            <span>Alerta sonora del temporizador (apagada por defecto, iOS-safe)</span>
            <input
              type="checkbox"
              checked={prefs.restTimerSoundEnabled}
              onChange={(e) => {
                if (e.target.checked) {
                  unlockRestAudioFromGesture();
                }
                update({ restTimerSoundEnabled: e.target.checked });
              }}
              className="h-5 w-5 rounded border border-border-strong"
            />
          </label>
        </div>
      </section>

      <CloudSyncCard />

      <DataPortabilityPanel />

      <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
