import { useSyncExternalStore } from "react";
import type { NutritionAssessmentResult } from "@/entities/analytics/lib/nutrition-assessment";

export type AdherenceAnswer = "yes" | "partial" | "no";

/**
 * Perfil nutricional mínimo persistido localmente. Nunca guarda diagnósticos médicos
 * detallados ni respuestas individuales de SCOFF.
 */
export interface LocalNutritionProfile extends NutritionAssessmentResult {
  consentAcceptedAt: string;
  lastHealthReviewAt: string;
  heightCm: number;
  hasPart2: boolean;
  adherenceCheck: {
    recordedAt: string;
    answer: AdherenceAnswer;
  } | null;
}

const STORAGE_KEY = "ironledger.nutrition-profile.v1";
const PROFILE_EVENT = "ironledger:nutrition-profile-changed";

let cachedRaw: string | null | undefined;
let cachedSnapshot: LocalNutritionProfile | null = null;

export function loadNutritionProfile(): LocalNutritionProfile | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<LocalNutritionProfile>;
    if (
      typeof parsed.heightCm !== "number" ||
      typeof parsed.bmi !== "number" ||
      typeof parsed.mode !== "string" ||
      !parsed.limits
    ) {
      cachedSnapshot = null;
      return null;
    }
    cachedSnapshot = parsed as LocalNutritionProfile;
    return cachedSnapshot;
  } catch {
    cachedSnapshot = null;
    return null;
  }
}

export function saveNutritionProfile(
  profile: LocalNutritionProfile,
): LocalNutritionProfile {
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(profile);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedSnapshot = profile;
      window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: profile }));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return profile;
}

export function clearNutritionProfile(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      cachedRaw = null;
      cachedSnapshot = null;
      window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: null }));
    } catch {
      // Ignore storage errors gracefully
    }
  }
}

export function subscribeNutritionProfile(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedRaw = undefined;
      listener();
    }
  };
  const onLocal = () => listener();
  window.addEventListener("storage", onStorage);
  window.addEventListener(PROFILE_EVENT, onLocal);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(PROFILE_EVENT, onLocal);
  };
}

export function useNutritionProfile(): LocalNutritionProfile | null {
  return useSyncExternalStore(
    subscribeNutritionProfile,
    loadNutritionProfile,
    () => null,
  );
}
