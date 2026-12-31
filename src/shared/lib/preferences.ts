import { useSyncExternalStore } from "react";
import type { E1rmFormula } from "@/entities/analytics";
import type { EffortScale } from "@/entities/session";
import type { WeightUnit } from "@/shared/lib/units";

export interface LocalUserPreferences {
  weightUnit: WeightUnit;
  effortScale: EffortScale;
  e1rmFormula: E1rmFormula;
  defaultRestSeconds: number;
  warmupRestSeconds: number | null;
  defaultUnilateralRestSeconds: number;
  hidePreviousRepsEffort: boolean;
  restTimerSoundEnabled: boolean;
  keepScreenAwake: boolean;
  /** Objetivos nutricionales diarios opcionales (null = sin objetivo). */
  targetKcal: number | null;
  targetProteinG: number | null;
  targetCarbsG: number | null;
  targetFatG: number | null;
  theme: "dark" | "light";
}

export const DEFAULT_LOCAL_PREFERENCES: LocalUserPreferences = {
  weightUnit: "kg",
  effortScale: "rir",
  e1rmFormula: "conservative_mean",
  defaultRestSeconds: 180,
  warmupRestSeconds: 60,
  defaultUnilateralRestSeconds: 180,
  hidePreviousRepsEffort: false,
  restTimerSoundEnabled: false,
  keepScreenAwake: true,
  targetKcal: null,
  targetProteinG: null,
  targetCarbsG: null,
  targetFatG: null,
  theme: "dark",
};

function parseOptionalTarget(value: unknown, max: number): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= max
    ? value
    : null;
}

const VALID_E1RM_FORMULAS: readonly E1rmFormula[] = [
  "conservative_mean",
  "epley",
  "brzycki",
  "lander",
];

const STORAGE_KEY = "ironledger.preferences.v1";
const PREFS_EVENT = "ironledger:preferences-changed";

let cachedRaw: string | null | undefined;
let cachedSnapshot: LocalUserPreferences = DEFAULT_LOCAL_PREFERENCES;

export function loadLocalPreferences(): LocalUserPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_LOCAL_PREFERENCES;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = DEFAULT_LOCAL_PREFERENCES;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<LocalUserPreferences>;
    const e1rmFormula: E1rmFormula =
      parsed.e1rmFormula && VALID_E1RM_FORMULAS.includes(parsed.e1rmFormula)
        ? parsed.e1rmFormula
        : DEFAULT_LOCAL_PREFERENCES.e1rmFormula;
    cachedSnapshot = {
      weightUnit: parsed.weightUnit === "lb" ? "lb" : "kg",
      effortScale: parsed.effortScale === "rpe" ? "rpe" : "rir",
      e1rmFormula,
      defaultRestSeconds:
        typeof parsed.defaultRestSeconds === "number" &&
        parsed.defaultRestSeconds >= 15 &&
        parsed.defaultRestSeconds <= 900
          ? parsed.defaultRestSeconds
          : DEFAULT_LOCAL_PREFERENCES.defaultRestSeconds,
      warmupRestSeconds:
        parsed.warmupRestSeconds === null
          ? null
          : typeof parsed.warmupRestSeconds === "number" &&
              parsed.warmupRestSeconds >= 0 &&
              parsed.warmupRestSeconds <= 600
            ? parsed.warmupRestSeconds
            : DEFAULT_LOCAL_PREFERENCES.warmupRestSeconds,
      defaultUnilateralRestSeconds:
        typeof parsed.defaultUnilateralRestSeconds === "number" &&
        parsed.defaultUnilateralRestSeconds >= 0 &&
        parsed.defaultUnilateralRestSeconds <= 600
          ? parsed.defaultUnilateralRestSeconds
          : DEFAULT_LOCAL_PREFERENCES.defaultUnilateralRestSeconds,
      hidePreviousRepsEffort: Boolean(parsed.hidePreviousRepsEffort),
      restTimerSoundEnabled: Boolean(parsed.restTimerSoundEnabled),
      keepScreenAwake:
        typeof parsed.keepScreenAwake === "boolean"
          ? parsed.keepScreenAwake
          : DEFAULT_LOCAL_PREFERENCES.keepScreenAwake,
      targetKcal: parseOptionalTarget(parsed.targetKcal, 20_000),
      targetProteinG: parseOptionalTarget(parsed.targetProteinG, 2_000),
      targetCarbsG: parseOptionalTarget(parsed.targetCarbsG, 2_000),
      targetFatG: parseOptionalTarget(parsed.targetFatG, 2_000),
      theme: parsed.theme === "light" ? "light" : "dark",
    };
    return cachedSnapshot;
  } catch {
    return DEFAULT_LOCAL_PREFERENCES;
  }
}

export function saveLocalPreferences(
  patch: Partial<LocalUserPreferences>,
): LocalUserPreferences {
  const next: LocalUserPreferences = {
    ...loadLocalPreferences(),
    ...patch,
  };
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedSnapshot = next;
      window.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: next }));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return next;
}

export function subscribeLocalPreferences(
  listener: () => void,
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onCustom = () => {
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedRaw = undefined;
      listener();
    }
  };
  window.addEventListener(PREFS_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PREFS_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLocalPreferences(): LocalUserPreferences {
  return useSyncExternalStore(
    subscribeLocalPreferences,
    loadLocalPreferences,
    () => DEFAULT_LOCAL_PREFERENCES,
  );
}
