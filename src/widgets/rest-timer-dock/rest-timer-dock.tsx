"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Timer, Volume2, VolumeX, X } from "lucide-react";
import {
  formatRestClock,
  getRemainingSeconds,
  REST_CASCADE_LABELS,
  type WallClockRestTimer,
} from "@/entities/session/lib/rest-timer";
import { cn } from "@/shared/lib/cn";
import {
  playOptionalRestAlert,
  unlockRestAudioFromGesture,
} from "@/shared/lib/mobile-gym";
import { Button } from "@/shared/ui/button";

export interface RestTimerDockProps {
  timer: WallClockRestTimer | null;
  soundEnabled: boolean;
  onAdjust: (deltaSeconds: number) => void;
  onSkip: () => void;
  onToggleSound: () => void;
}

/**
 * Temporizador de descanso anclado sobre la navegación móvil y centrado
 * en el panel de escritorio. Reconcilia el tiempo contra el reloj de pared
 * cada 250 ms y en visibilitychange (cero deriva por setInterval acumulativo).
 */
export function RestTimerDock({
  timer,
  soundEnabled,
  onAdjust,
  onSkip,
  onToggleSound,
}: RestTimerDockProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const alertedTargetRef = useRef<number | null>(null);

  useEffect(() => {
    if (!timer) {
      return;
    }

    const reconcile = () => {
      const current = Date.now();
      setNowMs(current);
      const remaining = getRemainingSeconds(timer, current);

      if (
        remaining === 0 &&
        alertedTargetRef.current !== timer.targetEndTimestamp
      ) {
        alertedTargetRef.current = timer.targetEndTimestamp;
        playOptionalRestAlert(soundEnabled);
      }
    };

    const intervalId = window.setInterval(reconcile, 250);
    document.addEventListener("visibilitychange", reconcile);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", reconcile);
    };
  }, [timer, soundEnabled]);

  if (!timer) {
    return null;
  }

  const remainingSeconds = getRemainingSeconds(timer, nowMs);
  const isDone = remainingSeconds === 0 || timer.status === "completed";
  const progressRatio =
    timer.initialDurationSeconds > 0
      ? Math.max(0, Math.min(1, remainingSeconds / timer.initialDurationSeconds))
      : 0;

  const handleToggleSound = () => {
    if (!soundEnabled) {
      unlockRestAudioFromGesture();
    }
    onToggleSound();
  };

  return (
    <aside
      aria-label="Temporizador de descanso"
      data-testid="rest-timer-dock"
      className="fixed right-0 bottom-14 left-0 z-25 px-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] sm:px-6 lg:bottom-4 lg:left-64"
    >
      <div
        className={cn(
          "il-surface mx-auto max-w-5xl overflow-hidden rounded-2xl border backdrop-blur-md",
          isDone
            ? "border-positive/50 bg-positive-subtle text-positive"
            : "border-accent/45 bg-elevated/95 text-foreground",
        )}
      >
        <div className="h-1.5 w-full bg-subtle">
          <div
            className={cn(
              "h-full w-full origin-left transition-transform duration-300 ease-out",
              isDone ? "bg-positive" : "bg-accent-fill",
            )}
            style={{ transform: `scaleX(${isDone ? 1 : progressRatio})` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-subtle text-accent">
              {isDone ? (
                <CheckCircle2 aria-hidden="true" className="h-5 w-5 text-positive" />
              ) : (
                <Timer aria-hidden="true" className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <p
                data-testid="rest-timer-clock"
                className={cn(
                  "font-mono text-2xl font-bold leading-none tracking-tight tabular-nums",
                  isDone ? "text-positive" : "text-accent",
                )}
              >
                {isDone ? "00:00" : formatRestClock(remainingSeconds)}
              </p>
              <p className="mt-1 truncate text-xs text-foreground-secondary">
                {isDone
                  ? "Descanso terminado · Siguiente serie"
                  : `${REST_CASCADE_LABELS[timer.reason]} · ${timer.exerciseName}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="default"
              onClick={() => onAdjust(-15)}
              aria-label="Restar 15 segundos de descanso"
              className="px-2.5 font-mono text-xs"
            >
              -15s
            </Button>
            <Button
              variant="secondary"
              size="default"
              onClick={() => onAdjust(15)}
              aria-label="Sumar 15 segundos de descanso"
              className="px-2.5 font-mono text-xs"
            >
              +15s
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleToggleSound}
              aria-label={
                soundEnabled
                  ? "Silenciar alerta del temporizador"
                  : "Activar alerta sonora del temporizador"
              }
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? (
                <Volume2 aria-hidden="true" className="h-4 w-4" />
              ) : (
                <VolumeX aria-hidden="true" className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="subtle"
              size="default"
              onClick={onSkip}
              aria-label="Omitir descanso"
              className="px-2.5 text-xs"
            >
              <X aria-hidden="true" className="h-4 w-4" />
              <span className="hidden sm:inline">Omitir</span>
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
