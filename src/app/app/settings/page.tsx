"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { E1RM_FORMULA_LABELS, type E1rmFormula } from "@/entities/analytics";
import { CloudSyncCard } from "@/features/cloud-sync/cloud-sync-card";
import { DataPortabilityPanel } from "@/features/data-portability/data-portability-panel";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { unlockRestAudioFromGesture } from "@/shared/lib/mobile-gym";
import {
  saveLocalPreferences,
  useLocalPreferences,
  type LocalUserPreferences,
} from "@/shared/lib/preferences";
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
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Ajustes de gimnasio
          </h1>
          <p className="mt-1.5 text-sm text-foreground-secondary">
            Personaliza apariencia, unidades y descansos. Cambiar la unidad visual nunca
            altera los pesos guardados en kg.
          </p>
        </div>
        {savedNotice ? (
          <StatusBadge tone="positive" symbol="✓" label="Guardado" />
        ) : null}
      </header>

      <section className="divide-y divide-border/80 rounded-2xl border border-border bg-surface px-5">
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Apariencia</h2>
            <p className="text-xs text-muted">Modo oscuro para gimnasio o modo claro marfil.</p>
          </div>
          <div className="flex gap-2" role="group" aria-label="Apariencia de la interfaz">
            <Button
              variant={prefs.theme !== "light" ? "primary" : "secondary"}
              aria-pressed={prefs.theme !== "light"}
              data-testid="theme-dark-btn"
              onClick={() => update({ theme: "dark" })}
            >
              <Moon aria-hidden="true" className="h-4 w-4" />
              Oscuro
            </Button>
            <Button
              variant={prefs.theme === "light" ? "primary" : "secondary"}
              aria-pressed={prefs.theme === "light"}
              data-testid="theme-light-btn"
              onClick={() => update({ theme: "light" })}
            >
              <Sun aria-hidden="true" className="h-4 w-4" />
              Claro
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Unidad de visualización</h2>
            <p className="text-xs text-muted">Almacenamiento interno siempre en kg.</p>
          </div>
          <div className="flex gap-2" role="group" aria-label="Unidad de peso">
            <Button
              variant={prefs.weightUnit === "kg" ? "primary" : "secondary"}
              aria-pressed={prefs.weightUnit === "kg"}
              onClick={() => update({ weightUnit: "kg" })}
              className="font-mono"
            >
              kg
            </Button>
            <Button
              variant={prefs.weightUnit === "lb" ? "primary" : "secondary"}
              aria-pressed={prefs.weightUnit === "lb"}
              onClick={() => update({ weightUnit: "lb" })}
              className="font-mono"
            >
              lb
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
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

        <div className="flex flex-col gap-2.5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Fórmula fija de e1RM</h2>
            <p className="text-xs text-muted">
              Aplica límite estricto en 12 repeticiones efectivas.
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

        <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-3">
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
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 font-mono text-sm tabular-nums text-foreground"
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
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 font-mono text-sm tabular-nums text-foreground placeholder:text-muted"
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
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 font-mono text-sm tabular-nums text-foreground"
            />
          </label>
        </div>

        <div className="space-y-2 py-4">
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm text-foreground">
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

          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm text-foreground">
            <span>Mantener pantalla activa durante la sesión</span>
            <input
              type="checkbox"
              checked={prefs.keepScreenAwake}
              onChange={(e) => update({ keepScreenAwake: e.target.checked })}
              className="h-5 w-5 rounded border border-border-strong"
            />
          </label>

          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm text-foreground">
            <span>Alerta sonora del temporizador</span>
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

      <footer className="space-y-1.5 border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        <p>{HEALTH_DISCLAIMER}</p>
        <p className="text-muted">
          Exercise data by{" "}
          <a
            href="https://repdb.co"
            target="_blank"
            rel="nofollow noopener noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            RepDB (repdb.co)
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
