"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Timer, Volume2, VolumeX, X } from "lucide-react";
import {
  formatRestClock,
  getRemainingSeconds,
  REST_CASCADE_LABELS,
  type WallClockRestTimer,
} from "@/entities/session/lib/rest-timer";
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
 * Temporizador de descanso anclado sobre la navegación inferior.
 * Reconcilia el tiempo restante contra el reloj de pared cada 250 ms
 * y en visibilitychange (cero deriva por setInterval acumulativo).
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
      className="fixed right-0 bottom-14 left-0 z-25 mx-auto w-full max-w-4xl px-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] sm:px-6"
    >
      <div
        className={
          isDone
            ? "flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-positive/40 bg-positive-subtle px-3 py-2.5 text-positive shadow-lg"
            : "flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-strong bg-surface px-3 py-2.5 text-foreground shadow-lg"
        }
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-subtle text-accent">
            {isDone ? (
              <CheckCircle2 aria-hidden="true" className="h-5 w-5 text-positive" />
            ) : (
              <Timer aria-hidden="true" className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <p
              data-testid="rest-timer-clock"
              className="font-mono text-xl font-bold leading-none tabular-nums"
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
    </aside>
  );
}
