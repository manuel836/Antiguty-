"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type WakeLockSentinelLike = WakeLockSentinel;

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: {
    type: string;
  };
}

let sharedAudioContext: AudioContext | null = null;

function subscribeNoop(): () => void {
  return () => {};
}

function getWakeLockSupport(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  return Boolean(navigator.wakeLock && typeof navigator.wakeLock.request === "function");
}

/**
 * Desbloquea AudioContext únicamente tras un gesto explícito del usuario
 * y solo cuando el sonido del temporizador fue activado (evita cortar
 * música de fondo en iOS PWA).
 */
export function unlockRestAudioFromGesture(): void {
  if (typeof window === "undefined") {
    return;
  }
  const nav = navigator as NavigatorWithAudioSession;
  try {
    if (nav.audioSession) {
      nav.audioSession.type = "ambient";
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) {
      return;
    }
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === "suspended") {
      void sharedAudioContext.resume();
    }
  } catch {
    // Ignore browser audio restrictions gracefully
  }
}

/**
 * Emite alerta opcional al finalizar descanso:
 * - Si soundEnabled es false, jamás instancia ni toca AudioContext (iOS-safe).
 * - Solo llama navigator.vibrate si el navegador lo soporta.
 */
export function playOptionalRestAlert(soundEnabled: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  if ("vibrate" in navigator && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(200);
    } catch {
      // Ignore vibration rejection
    }
  }

  if (!soundEnabled || !sharedAudioContext) {
    return;
  }

  try {
    const ctx = sharedAudioContext;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio synthesis errors gracefully
  }
}

/**
 * Gestiona Screen Wake Lock API con liberación garantizada al desmontar
 * o desactivar y re-adquisición segura al volver a primer plano (visibilitychange).
 */
export function useScreenWakeLock(enabled: boolean): {
  isSupported: boolean;
  isActive: boolean;
} {
  const isSupported = useSyncExternalStore(
    subscribeNoop,
    getWakeLockSupport,
    () => false,
  );
  const [lockHeld, setLockHeld] = useState(false);

  useEffect(() => {
    if (!enabled || !isSupported) {
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const handleRelease = () => {
      if (!cancelled) {
        setLockHeld(false);
      }
    };

    const requestLock = async () => {
      if (cancelled || document.visibilityState !== "visible") {
        return;
      }
      try {
        if (sentinel && !sentinel.released) {
          return;
        }
        const nextSentinel = await navigator.wakeLock.request("screen");
        if (cancelled) {
          void nextSentinel.release();
          return;
        }
        sentinel = nextSentinel;
        sentinel.addEventListener("release", handleRelease);
        setLockHeld(true);
      } catch {
        if (!cancelled) {
          setLockHeld(false);
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void requestLock();
      }
    };

    void requestLock();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (sentinel) {
        sentinel.removeEventListener("release", handleRelease);
        if (!sentinel.released) {
          void sentinel.release();
        }
      }
    };
  }, [enabled, isSupported]);

  return { isSupported, isActive: enabled && isSupported && lockHeld };
}
