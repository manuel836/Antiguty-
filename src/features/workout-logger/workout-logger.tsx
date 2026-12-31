"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Eye,
  EyeOff,
  Flame,
  LineChart,
  Minus,
  Plus,
  Search,
  ShieldAlert,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import type { NetProgressionBreakdown } from "@/entities/analytics";
import { splitBodyweightLoad } from "@/entities/analytics/lib/body-metrics";
import { computeDoubleProgressionSuggestion } from "@/entities/analytics/lib/double-progression";
import { findPeakE1rm } from "@/entities/analytics/lib/e1rm";
import {
  calculateExerciseNetProgression,
  calculateSessionNetProgression,
} from "@/entities/analytics/lib/net-progression";
import {
  getAnatomicalCoverage,
  type ExerciseSummary,
} from "@/entities/exercise";
import {
  createCustomExerciseOffline,
  ensureCatalogSeeded,
  formatEquipmentEsMx,
  formatMuscleEsMx,
  searchExercisesOffline,
} from "@/entities/exercise/lib/catalog-seed";
import { evaluateExerciseLimitation } from "@/entities/limitation/lib/smart-swap";
import {
  evaluateSessionReadiness,
  READINESS_STATUS_LABELS,
  REFLECTION_NOTES_MAX_LENGTH,
  type ReadinessStatus,
} from "@/entities/program/lib/coaching-local";
import type { LocalWorkoutTemplateRecord } from "@/entities/program/lib/program-hierarchy";
import type { LimbSide } from "@/entities/session";
import {
  adjustWallClockTimer,
  deserializeRestTimerSnapshot,
  resolveRestTimerDuration,
  serializeRestTimerSnapshot,
  startWallClockTimer,
  type WallClockRestTimer,
} from "@/entities/session/lib/rest-timer";
import {
  summarizeSessionSets,
  type SessionSummary,
} from "@/entities/session/lib/session-summary";
import {
  autofillSetDraft,
  buildPreviousSetHint,
  findPreviousComparableSet,
  formatEffortHint,
  parseSetDraftToKg,
  type SetDraftInput,
} from "@/entities/session/lib/set-autofill";
import { ExerciseDetailDialog } from "@/features/exercise-catalog/exercise-detail-dialog";
import { ExerciseImage } from "@/features/exercise-catalog/exercise-image";
import { SmartSwapDialog } from "@/features/injury-swap/smart-swap-dialog";
import { LoggedSetRow } from "@/features/workout-logger/logged-set-row";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  addExerciseToActiveSessionOffline,
  completeWorkoutSessionOffline,
  deleteSetOfflineFirst,
  getActiveWorkoutSession,
  getLatestBodyweightKgOffline,
  getPreviousExerciseWorkingSets,
  listLimitationsOffline,
  listProgramsWithTemplatesOffline,
  localDb,
  recordSetOfflineFirst,
  STARTER_WORKOUT_TEMPLATES,
  startSessionFromTemplateOffline,
  startWorkoutSessionOffline,
  swapExerciseInActiveSessionOffline,
  updateSessionReadinessOffline,
  updateWorkoutSetOffline,
  upsertLimitationOffline,
  type LocalExerciseRecord,
  type LocalLimitationRecord,
  type LocalSessionExerciseItem,
  type LocalWorkoutSessionRecord,
  type LocalWorkoutSetRecord,
  type StarterTemplateDefinition,
  type UpdateWorkoutSetPatch,
} from "@/shared/db/local-db";
import { cn } from "@/shared/lib/cn";
import { useScreenWakeLock } from "@/shared/lib/mobile-gym";
import {
  saveLocalPreferences,
  useLocalPreferences,
} from "@/shared/lib/preferences";
import { formatWeightDisplay, kgToLb } from "@/shared/lib/units";
import { Button, buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";
import { RestTimerDock } from "@/widgets/rest-timer-dock/rest-timer-dock";

const REST_TIMER_STORAGE_KEY = "ironledger.active-rest-timer.v1";

function toExerciseSummary(record: LocalExerciseRecord): ExerciseSummary {
  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    category: record.category,
    equipment: record.equipment,
    mechanic: record.mechanic ?? null,
    forceType: record.forceType ?? null,
    isUnilateral: Boolean(record.isUnilateral),
    isBodyweight: Boolean(record.isBodyweight),
    weightIncrementKg: record.weightIncrementKg ?? 2.5,
    primaryMuscles: record.primaryMuscles,
    secondaryMuscles: record.secondaryMuscles,
    jointsInvolved: record.jointsInvolved,
    movementPattern: record.movementPattern ?? null,
    anatomicalCoverageComplete: record.anatomicalCoverageComplete,
  };
}

interface DraftState extends SetDraftInput {
  isWarmup: boolean;
  limbSide: LimbSide;
}

const EMPTY_DRAFT = (limbSide: LimbSide = "both"): DraftState => ({
  weightInput: "",
  repsInput: "",
  effortInput: "",
  reachedFailure: false,
  isWarmup: false,
  limbSide,
});

function formatElapsed(startedAtIso: string, nowMs: number): string {
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(startedAtIso).getTime()) / 1000),
  );
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function getNetProgressionBadgeMeta(score: number): {
  tone: "positive" | "danger" | "neutral";
  symbol: string;
  icon: "auto" | "down";
} {
  if (score > 0) {
    return { tone: "positive", symbol: `+${score} ▲`, icon: "auto" };
  }
  if (score < 0) {
    return { tone: "danger", symbol: `${score} ▼`, icon: "down" };
  }
  return { tone: "neutral", symbol: "0 =", icon: "auto" };
}

interface ReadinessDraft {
  sleep: string;
  energy: string;
  soreness: string;
  notes: string;
}

function readinessTone(
  status: ReadinessStatus,
): "positive" | "warning" | "danger" | "neutral" {
  if (status === "optimal") {
    return "positive";
  }
  if (status === "moderate") {
    return "warning";
  }
  if (status === "high_fatigue") {
    return "danger";
  }
  return "neutral";
}

function parseOptionalReadiness(raw: string): number | null {
  return raw === "" ? null : Number(raw);
}

export function WorkoutLogger() {
  const prefs = useLocalPreferences();
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [session, setSession] = useState<LocalWorkoutSessionRecord | null>(null);
  const [sessionSets, setSessionSets] = useState<LocalWorkoutSetRecord[]>([]);
  const [previousByExercise, setPreviousByExercise] = useState<
    Record<string, LocalWorkoutSetRecord[]>
  >({});
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const [timer, setTimer] = useState<WallClockRestTimer | null>(null);
  const [summaryResult, setSummaryResult] = useState<{
    sessionName: string;
    summary: SessionSummary;
    netProgression: NetProgressionBreakdown | null;
    peakE1rmKg: number | null;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [latestBodyweightKg, setLatestBodyweightKg] = useState<number | null>(null);
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [readinessDrafts, setReadinessDrafts] = useState<Record<string, ReadinessDraft>>({});
  const [readinessFeedback, setReadinessFeedback] = useState<{
    sessionId: string;
    text: string;
    isError: boolean;
  } | null>(null);
  const readinessLockRef = useRef(false);

  // Catalog picker modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<LocalExerciseRecord[]>([]);
  const [customName, setCustomName] = useState("");

  // Limitations & Smart Swap state (Slice 3)
  const [fullCatalog, setFullCatalog] = useState<LocalExerciseRecord[]>([]);
  const [activeLimitations, setActiveLimitations] = useState<LocalLimitationRecord[]>([]);
  const [swapSourceExercise, setSwapSourceExercise] =
    useState<LocalExerciseRecord | null>(null);
  const [detailExercise, setDetailExercise] =
    useState<LocalExerciseRecord | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<LocalWorkoutTemplateRecord[]>([]);
  const inFlightExercisesRef = useRef<Set<string>>(new Set());
  const sessionTransitionRef = useRef(false);

  const wakeLock = useScreenWakeLock(Boolean(session && prefs.keepScreenAwake));

  useEffect(() => {
    if (!session) {
      return;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [session]);

  const loadPreviousForExercises = async (
    exercisesList: LocalSessionExerciseItem[],
    excludeSessionId: string,
  ) => {
    const entries = await Promise.all(
      exercisesList.map(async (item) => {
        const sets = await getPreviousExerciseWorkingSets(
          localDb,
          item.exerciseId,
          excludeSessionId,
        );
        return [item.exerciseId, sets] as const;
      }),
    );
    setPreviousByExercise(Object.fromEntries(entries));
  };

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        await ensureCatalogSeeded(localDb);
        const [current, catalogList, limitationsList, programData, latestBw] =
          await Promise.all([
            getActiveWorkoutSession(localDb),
            localDb.exercises.toArray(),
            listLimitationsOffline(localDb, { activeOnly: true }),
            listProgramsWithTemplatesOffline(localDb),
            getLatestBodyweightKgOffline(localDb),
          ]);
        if (!active) {
          return;
        }
        setFullCatalog(catalogList);
        setActiveLimitations(limitationsList);
        setSavedTemplates(programData.templates);
        setLatestBodyweightKg(latestBw);
        if (current) {
          setSession(current.session);
          setSessionSets(current.sets);
          try {
            const persistedTimer = deserializeRestTimerSnapshot(
              window.localStorage.getItem(REST_TIMER_STORAGE_KEY),
              current.session.id,
            );
            if (persistedTimer) {
              setTimer(persistedTimer);
            }
          } catch {
            // Ignore storage read errors gracefully
          }
          await loadPreviousForExercises(
            current.session.exercises,
            current.session.id,
          );
        }
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "No se pudo inicializar el almacenamiento local.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      if (session && timer && timer.status === "running") {
        window.localStorage.setItem(
          REST_TIMER_STORAGE_KEY,
          serializeRestTimerSnapshot(session.id, timer),
        );
      } else {
        window.localStorage.removeItem(REST_TIMER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors gracefully
    }
  }, [session, timer]);

  const catalogById = useMemo(
    () => new Map(fullCatalog.map((item) => [item.id, item])),
    [fullCatalog],
  );
  const catalogBySlug = useMemo(
    () => new Map(fullCatalog.map((item) => [item.slug, item])),
    [fullCatalog],
  );

  const handleQuickPainReport = async (exerciseRecord: LocalExerciseRecord) => {
    const primaryJoint = exerciseRecord.jointsInvolved[0];
    await upsertLimitationOffline(localDb, {
      title: `Molestia reportada en ${exerciseRecord.name}`,
      severity: "avoid",
      targetType: primaryJoint ? "joint" : "exercise",
      targetValue: primaryJoint ?? exerciseRecord.slug,
      notes: "Registrada desde botón rápido en sesión activa.",
    });
    const refreshed = await listLimitationsOffline(localDb, { activeOnly: true });
    setActiveLimitations(refreshed);
    notifyOutboxChanged();
    setSwapSourceExercise(exerciseRecord);
  };

  const handleApplySmartSwap = async (replacement: LocalExerciseRecord) => {
    if (!session || !swapSourceExercise) {
      return;
    }
    const updated = await swapExerciseInActiveSessionOffline(
      localDb,
      session.id,
      swapSourceExercise.id,
      replacement,
    );
    if (updated) {
      setSession(updated);
      const prevSets = await getPreviousExerciseWorkingSets(
        localDb,
        replacement.id,
        updated.id,
      );
      setPreviousByExercise((prev) => ({ ...prev, [replacement.id]: prevSets }));
      notifyOutboxChanged();
    }
    setSwapSourceExercise(null);
  };

  useEffect(() => {
    if (!pickerOpen) {
      return;
    }
    let active = true;
    const runSearch = async () => {
      const results = await searchExercisesOffline(localDb, { query: pickerQuery });
      if (active) {
        setCatalogResults(results.slice(0, 30));
      }
    };
    void runSearch();
    return () => {
      active = false;
    };
  }, [pickerOpen, pickerQuery]);

  const getDraft = (exercise: LocalSessionExerciseItem): DraftState =>
    drafts[exercise.exerciseId] ??
    EMPTY_DRAFT(exercise.isUnilateral ? "left" : "both");

  const updateDraft = (
    exercise: LocalSessionExerciseItem,
    patch: Partial<DraftState>,
  ) => {
    setDrafts((prev) => {
      const base =
        prev[exercise.exerciseId] ??
        EMPTY_DRAFT(exercise.isUnilateral ? "left" : "both");
      return {
        ...prev,
        [exercise.exerciseId]: {
          ...base,
          ...patch,
        },
      };
    });
  };

  const handleStartEmpty = async () => {
    if (sessionTransitionRef.current) {
      return;
    }
    sessionTransitionRef.current = true;
    try {
      setSummaryResult(null);
      setErrorMessage(null);
      const { session: created } = await startWorkoutSessionOffline(localDb, {
        name: "Sesión libre",
        exercises: [],
      });
      setSession(created);
      setSessionSets([]);
      setPreviousByExercise({});
      notifyOutboxChanged();
    } finally {
      sessionTransitionRef.current = false;
    }
  };

  const handleStartTemplate = async (template: StarterTemplateDefinition) => {
    if (sessionTransitionRef.current) {
      return;
    }
    sessionTransitionRef.current = true;
    try {
      setSummaryResult(null);
      setErrorMessage(null);
      await ensureCatalogSeeded(localDb);
      const allExercises = await localDb.exercises.toArray();
      const bySlug = new Map(allExercises.map((ex) => [ex.slug, ex]));

      const items: LocalSessionExerciseItem[] = [];
      for (const def of template.exercises) {
        const match = bySlug.get(def.slug);
        if (!match) {
          continue;
        }
        items.push({
          exerciseId: match.id,
          slug: match.slug,
          exerciseName: match.name,
          equipment: match.equipment,
          isUnilateral: Boolean(match.isUnilateral),
          isBodyweight: Boolean(match.isBodyweight),
          weightIncrementKg: match.weightIncrementKg ?? 2.5,
          primaryMuscles: match.primaryMuscles,
          orderIndex: items.length + 1,
          targetSets: def.targetSets,
          repMin: def.repMin,
          repMax: def.repMax,
          targetRir: def.targetRir,
          restSeconds: def.restSeconds,
          firstLimbRestSeconds: def.firstLimbRestSeconds,
        });
      }

      const { session: created } = await startWorkoutSessionOffline(localDb, {
        name: template.name,
        templateId: template.id,
        exercises: items,
      });
      setSession(created);
      setSessionSets([]);
      await loadPreviousForExercises(created.exercises, created.id);
      notifyOutboxChanged();
    } finally {
      sessionTransitionRef.current = false;
    }
  };

  const handleStartSavedTemplate = async (templateId: string) => {
    if (sessionTransitionRef.current) {
      return;
    }
    sessionTransitionRef.current = true;
    try {
      setSummaryResult(null);
      setErrorMessage(null);
      const started = await startSessionFromTemplateOffline(localDb, templateId);
      if (!started) {
        return;
      }
      setSession(started.session);
      setSessionSets([]);
      await loadPreviousForExercises(started.session.exercises, started.session.id);
      notifyOutboxChanged();
    } finally {
      sessionTransitionRef.current = false;
    }
  };

  const handleAddExercise = async (record: LocalExerciseRecord) => {
    if (!session) {
      return;
    }
    const alreadyExists = session.exercises.some(
      (item) => item.exerciseId === record.id,
    );
    if (alreadyExists) {
      setPickerOpen(false);
      return;
    }
    const updated = await addExerciseToActiveSessionOffline(localDb, session.id, {
      exerciseId: record.id,
      slug: record.slug,
      exerciseName: record.name,
      equipment: record.equipment,
      isUnilateral: Boolean(record.isUnilateral),
      isBodyweight: Boolean(record.isBodyweight),
      weightIncrementKg: record.weightIncrementKg ?? 2.5,
      primaryMuscles: record.primaryMuscles,
      targetSets: 3,
      repMin: 8,
      repMax: 12,
      targetRir: 2,
      restSeconds: prefs.defaultRestSeconds,
      firstLimbRestSeconds: record.isUnilateral
        ? prefs.defaultUnilateralRestSeconds
        : null,
    });
    if (updated) {
      setSession(updated);
      const prevSets = await getPreviousExerciseWorkingSets(
        localDb,
        record.id,
        updated.id,
      );
      setPreviousByExercise((prev) => ({ ...prev, [record.id]: prevSets }));
      notifyOutboxChanged();
    }
    setPickerOpen(false);
    setPickerQuery("");
  };

  const handleQuickCreateCustom = async () => {
    const trimmed = customName.trim();
    if (!trimmed) {
      return;
    }
    const created = await createCustomExerciseOffline(localDb, {
      name: trimmed,
      category: "strength",
      equipment: "other",
      primaryMuscles: [],
      jointsInvolved: [],
    });
    setCustomName("");
    setFullCatalog((prev) =>
      prev.some((item) => item.id === created.id) ? prev : [...prev, created],
    );
    await handleAddExercise(created);
  };

  const handleConfirmSet = async (exercise: LocalSessionExerciseItem) => {
    if (!session || inFlightExercisesRef.current.has(exercise.exerciseId)) {
      return;
    }
    inFlightExercisesRef.current.add(exercise.exerciseId);
    try {
      const draft = getDraft(exercise);
      const parsed = parseSetDraftToKg(draft, prefs.weightUnit, prefs.effortScale);
      const { weightKg, addedBodyweightKg } = splitBodyweightLoad({
        isBodyweight: Boolean(exercise.isBodyweight),
        loadKg: parsed.weightKg,
      });
      const exerciseSets = sessionSets.filter(
        (s) => s.exerciseId === exercise.exerciseId,
      );
      const limbSide: LimbSide = exercise.isUnilateral ? draft.limbSide : "both";
      const sameTypeAndLimbCount = exerciseSets.filter(
        (s) => s.isWarmup === draft.isWarmup && s.limbSide === limbSide,
      ).length;
      const setNumber = sameTypeAndLimbCount + 1;

      const oppositeLimbCompletedForSet = exercise.isUnilateral
        ? exerciseSets.some(
            (s) =>
              !s.isWarmup &&
              s.setNumber === setNumber &&
              s.limbSide === (limbSide === "left" ? "right" : "left"),
          )
        : true;

      const { set: saved } = await recordSetOfflineFirst(localDb, {
        sessionId: session.id,
        exerciseId: exercise.exerciseId,
        exerciseOrder: exercise.orderIndex,
        setNumber,
        isWarmup: draft.isWarmup,
        limbSide,
        weightKg,
        addedBodyweightKg,
        reps: parsed.reps,
        effortScale: parsed.effortScale,
        effortValue: parsed.effortValue,
        reachedFailure: parsed.reachedFailure,
      });

      setSessionSets((prev) => [...prev, saved]);
      notifyOutboxChanged();

      const resolution = resolveRestTimerDuration({
        isWarmup: draft.isWarmup,
        isUnilateral: exercise.isUnilateral,
        limbSide,
        oppositeLimbCompletedForSet,
        warmupRestSeconds: prefs.warmupRestSeconds,
        firstLimbRestSeconds: exercise.firstLimbRestSeconds,
        defaultUnilateralRestSeconds: prefs.defaultUnilateralRestSeconds,
        exerciseTargetRestSeconds: exercise.restSeconds,
        userDefaultRestSeconds: prefs.defaultRestSeconds,
      });
      setTimer(
        startWallClockTimer({
          durationSeconds: resolution.durationSeconds,
          reason: resolution.reason,
          exerciseName: exercise.exerciseName,
        }),
      );

      const nextLimb: LimbSide = exercise.isUnilateral
        ? limbSide === "left"
          ? "right"
          : "left"
        : "both";
      updateDraft(exercise, {
        weightInput: "",
        repsInput: "",
        effortInput: "",
        reachedFailure: false,
        limbSide: nextLimb,
      });
    } finally {
      inFlightExercisesRef.current.delete(exercise.exerciseId);
    }
  };

  const handleDeleteSet = useCallback(async (setId: string) => {
    const removed = await deleteSetOfflineFirst(localDb, setId);
    if (removed) {
      setSessionSets((prev) => prev.filter((item) => item.id !== setId));
      notifyOutboxChanged();
    }
  }, []);

  const handleUpdateSet = useCallback(
    async (setId: string, patch: UpdateWorkoutSetPatch) => {
      const updated = await updateWorkoutSetOffline(localDb, setId, patch);
      if (updated) {
        setSessionSets((prev) =>
          prev.map((item) => (item.id === setId ? updated : item)),
        );
        notifyOutboxChanged();
      }
    },
    [],
  );

  const currentReadinessDraft: ReadinessDraft = session
    ? (readinessDrafts[session.id] ?? {
        sleep: session.readinessSleep?.toString() ?? "",
        energy: session.readinessEnergy?.toString() ?? "",
        soreness: session.readinessSoreness?.toString() ?? "",
        notes: session.reflectionNotes ?? "",
      })
    : { sleep: "", energy: "", soreness: "", notes: "" };

  const currentReadinessEval = evaluateSessionReadiness({
    sleep: session?.readinessSleep ?? null,
    energy: session?.readinessEnergy ?? null,
    soreness: session?.readinessSoreness ?? null,
  });

  const updateReadinessDraft = (patch: Partial<ReadinessDraft>) => {
    if (!session) {
      return;
    }
    setReadinessDrafts((prev) => ({
      ...prev,
      [session.id]: { ...currentReadinessDraft, ...patch },
    }));
  };

  const handleSaveReadiness = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!session || readinessLockRef.current) {
      return;
    }
    readinessLockRef.current = true;
    setReadinessFeedback(null);
    try {
      const updated = await updateSessionReadinessOffline(localDb, session.id, {
        readinessSleep: parseOptionalReadiness(currentReadinessDraft.sleep),
        readinessEnergy: parseOptionalReadiness(currentReadinessDraft.energy),
        readinessSoreness: parseOptionalReadiness(currentReadinessDraft.soreness),
        reflectionNotes: currentReadinessDraft.notes,
        bodyweightSnapshotKg: session.bodyweightSnapshotKg ?? latestBodyweightKg,
      });
      if (updated) {
        setSession(updated);
        notifyOutboxChanged();
        setReadinessFeedback({
          sessionId: session.id,
          text: "Disposición y notas guardadas.",
          isError: false,
        });
      }
    } catch (err) {
      setReadinessFeedback({
        sessionId: session.id,
        text:
          err instanceof RangeError
            ? err.message
            : "No se pudo guardar la disposición.",
        isError: true,
      });
    } finally {
      readinessLockRef.current = false;
    }
  };

  const handleFinishSession = async () => {
    if (!session || sessionTransitionRef.current) {
      return;
    }
    sessionTransitionRef.current = true;
    try {
      const summary = summarizeSessionSets(sessionSets);
      const sessionName = session.templateSnapshotName;
      const progressionBreakdowns = session.exercises
        .map((ex) => {
          const current = sessionSets.filter((s) => s.exerciseId === ex.exerciseId);
          const previous = previousByExercise[ex.exerciseId] ?? [];
          if (current.length === 0 || previous.length === 0) {
            return null;
          }
          const res = calculateExerciseNetProgression(current, previous);
          return res.pairs.length > 0 ? res.breakdown : null;
        })
        .filter((b): b is NetProgressionBreakdown => b !== null);

      const netProgression =
        progressionBreakdowns.length > 0
          ? calculateSessionNetProgression(progressionBreakdowns)
          : null;
      const peak = findPeakE1rm(sessionSets, {
        formula: prefs.e1rmFormula,
        bodyweightKg: session.bodyweightSnapshotKg ?? latestBodyweightKg,
      });

      await completeWorkoutSessionOffline(localDb, session.id);
      notifyOutboxChanged();
      setTimer(null);
      setSession(null);
      setSessionSets([]);
      setSummaryResult({
        sessionName,
        summary,
        netProgression,
        peakE1rmKg: peak?.e1rmKg ?? null,
      });
    } finally {
      sessionTransitionRef.current = false;
    }
  };

  const activeSummary = useMemo(
    () => summarizeSessionSets(sessionSets),
    [sessionSets],
  );

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando sesión local">
        <div className="h-28 w-full rounded-2xl border border-border bg-surface" />
        <div className="h-44 w-full rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/40 bg-danger-subtle p-4 text-sm text-danger"
        >
          {errorMessage}
        </div>
      ) : null}

      {summaryResult ? (
        <section
          data-testid="session-summary-card"
          className="il-enter rounded-2xl border border-positive/40 bg-surface p-5"
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <StatusBadge tone="positive" symbol="✓" label="Sesión finalizada" />
            <StatusBadge tone="neutral" label="Guardada localmente" />
            {summaryResult.netProgression ? (
              (() => {
                const meta = getNetProgressionBadgeMeta(
                  summaryResult.netProgression.score,
                );
                return (
                  <StatusBadge
                    tone={meta.tone}
                    icon={meta.icon}
                    symbol={meta.symbol}
                    label={`${summaryResult.netProgression.improvements} mej., ${summaryResult.netProgression.regressions} retr.`}
                  />
                );
              })()
            ) : null}
          </div>
          <h1 className="font-display text-xl font-semibold text-foreground">
            Resumen: {summaryResult.sessionName}
          </h1>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-subtle/75 p-3">
              <dt className="text-xs text-muted">Series de trabajo</dt>
              <dd
                data-testid="summary-working-sets"
                className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground"
              >
                {summaryResult.summary.workingSetCount}
              </dd>
            </div>
            <div className="rounded-xl bg-subtle/75 p-3">
              <dt className="text-xs text-muted">Calentamientos excluidos</dt>
              <dd
                data-testid="summary-warmup-sets"
                className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground-secondary"
              >
                {summaryResult.summary.warmupSetCount}
              </dd>
            </div>
            <div className="rounded-xl bg-subtle/75 p-3">
              <dt className="text-xs text-muted">Volumen de trabajo</dt>
              <dd
                data-testid="summary-working-volume"
                className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground"
              >
                {formatWeightDisplay(
                  summaryResult.summary.workingVolumeKg,
                  prefs.weightUnit,
                )}
              </dd>
            </div>
            <div className="rounded-xl bg-subtle/75 p-3">
              <dt className="text-xs text-muted">Pico e1RM sesión</dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground">
                {formatWeightDisplay(summaryResult.peakE1rmKg, prefs.weightUnit)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-foreground-secondary">
            Las series de calentamiento permanecen visibles en el historial y se excluyen
            del volumen, los récords y la analítica.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => setSummaryResult(null)}>
              <Plus aria-hidden="true" className="h-4 w-4" />
              Nueva sesión
            </Button>
            <Link
              href="/app/analytics"
              prefetch={false}
              className={buttonVariants({ variant: "secondary" })}
            >
              <LineChart aria-hidden="true" className="h-4 w-4" />
              Ver progresión
            </Link>
            <Link
              href="/app/history"
              prefetch={false}
              className={buttonVariants({ variant: "subtle" })}
            >
              Ver historial
            </Link>
          </div>
        </section>
      ) : null}

      {!session ? (
        <section className="flex flex-col gap-6">
          <header className="border-b border-border/80 pb-6">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              Entrenar sin conexión
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-foreground-secondary">
              Cada serie se guarda al instante en tu dispositivo para que no pierdas el
              ritmo aunque oscile la señal.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                variant="primary"
                size="lg"
                onClick={handleStartEmpty}
                data-testid="start-empty-session-btn"
                className="w-full sm:w-auto"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                Sesión vacía inmediata
              </Button>
              <Link
                href="/app/programs"
                prefetch={false}
                data-testid="go-to-programs-link"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "lg" }),
                  "w-full sm:w-auto",
                )}
              >
                Gestionar programas
              </Link>
            </div>
          </header>

          {savedTemplates.length > 0 ? (
            <div>
              <h2 className="mb-3 font-display text-base font-semibold text-foreground">
                Tus programas y plantillas ({savedTemplates.length})
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {savedTemplates.slice(0, 8).map((tpl) => {
                  const thumbs = tpl.exercises
                    .slice(0, 4)
                    .map(
                      (item) =>
                        catalogById.get(item.exerciseId) ??
                        catalogBySlug.get(item.slug),
                    )
                    .filter((item): item is LocalExerciseRecord => Boolean(item));
                  return (
                    <article
                      key={tpl.id}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-border-strong"
                    >
                      <div className="p-4">
                        {thumbs.length > 0 ? (
                          <div className="mb-3 flex items-center gap-1.5">
                            {thumbs.map((ex) => (
                              <ExerciseImage
                                key={ex.id}
                                src={ex.imageStart}
                                alt={ex.name}
                                size="sm"
                                className="h-10 w-10 rounded-lg"
                              />
                            ))}
                          </div>
                        ) : null}
                        <h3 className="font-display text-base font-semibold text-foreground">
                          {tpl.name}
                        </h3>
                        <p className="mt-1 font-mono text-xs tabular-nums text-muted">
                          M{tpl.mesocycleIndex} · Sem {tpl.microcycleWeek} · Día{" "}
                          {tpl.dayIndex} · {tpl.exercises.length} ejercicios
                        </p>
                      </div>
                      <div className="border-t border-border/75 bg-subtle/35 p-3">
                        <Button
                          variant="primary"
                          onClick={() => void handleStartSavedTemplate(tpl.id)}
                          className="w-full"
                        >
                          <Dumbbell aria-hidden="true" className="h-4 w-4" />
                          Entrenar
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div>
            <h2 className="mb-3 font-display text-base font-semibold text-foreground">
              Plantillas base
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {STARTER_WORKOUT_TEMPLATES.map((template) => {
                const thumbs = template.exercises
                  .slice(0, 4)
                  .map((item) => catalogBySlug.get(item.slug))
                  .filter((item): item is LocalExerciseRecord => Boolean(item));
                return (
                  <article
                    key={template.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-border-strong"
                  >
                    <div className="p-4">
                      {thumbs.length > 0 ? (
                        <div className="mb-3 flex items-center gap-1.5">
                          {thumbs.map((ex) => (
                            <ExerciseImage
                              key={ex.id}
                              src={ex.imageStart}
                              alt={ex.name}
                              size="sm"
                              className="h-10 w-10 rounded-lg"
                            />
                          ))}
                        </div>
                      ) : null}
                      <h3 className="font-display text-base font-semibold text-foreground">
                        {template.name}
                      </h3>
                      <p className="mt-1 text-sm text-foreground-secondary">
                        {template.subtitle}
                      </p>
                      <p className="mt-2 font-mono text-xs tabular-nums text-muted">
                        {template.exercises.length} ejercicios
                      </p>
                    </div>
                    <div className="border-t border-border/75 bg-subtle/35 p-3">
                      <Button
                        variant="secondary"
                        onClick={() => void handleStartTemplate(template)}
                        data-testid={`start-template-${template.id}`}
                        className="w-full"
                      >
                        <Dumbbell aria-hidden="true" className="h-4 w-4" />
                        Iniciar {template.name}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          <header className="il-hero-live rounded-2xl border border-positive/35 bg-surface p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h1 className="truncate font-display text-2xl font-bold tracking-tight text-foreground">
                  {session.templateSnapshotName}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-foreground-secondary">
                  <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-positive">
                    <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                    {formatElapsed(session.startedAt, nowMs)}
                  </span>
                  <StatusBadge
                    tone="accent"
                    symbol={`${activeSummary.workingSetCount}`}
                    label="Trabajo"
                  />
                  {activeSummary.workingVolumeKg > 0 ? (
                    <span className="font-mono font-semibold tabular-nums text-foreground">
                      {formatWeightDisplay(
                        activeSummary.workingVolumeKg,
                        prefs.weightUnit,
                      )}
                    </span>
                  ) : null}
                  {wakeLock.isSupported && prefs.keepScreenAwake ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-subtle px-2.5 py-1 text-xs text-foreground-secondary">
                      <Smartphone aria-hidden="true" className="h-3 w-3" />
                      {wakeLock.isActive ? "Pantalla activa" : "Pantalla lista"}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <Button
                  variant="secondary"
                  onClick={() => setPickerOpen(true)}
                  data-testid="open-exercise-picker-btn"
                  className="px-3 text-sm"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Añadir ejercicio
                </Button>
                <Button
                  variant="primary"
                  onClick={() => void handleFinishSession()}
                  data-testid="finish-session-btn"
                  className="px-3 text-sm"
                >
                  <Check aria-hidden="true" className="h-4 w-4" />
                  Finalizar sesión
                </Button>
              </div>
            </div>
          </header>

          <section
            aria-label="Disposición y notas de sesión"
            className="rounded-2xl border border-border bg-surface p-4"
          >
            <Button
              variant="ghost"
              data-testid="session-readiness-toggle"
              aria-expanded={readinessOpen}
              onClick={() => setReadinessOpen((v) => !v)}
              className="w-full justify-between px-2"
            >
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                <span>Disposición y notas de sesión</span>
                <StatusBadge
                  tone={readinessTone(currentReadinessEval.status)}
                  symbol={
                    currentReadinessEval.score !== null
                      ? `${currentReadinessEval.score}%`
                      : undefined
                  }
                  label={READINESS_STATUS_LABELS[currentReadinessEval.status]}
                />
              </span>
              {readinessOpen ? (
                <ChevronUp aria-hidden="true" className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
              )}
            </Button>

            {readinessOpen ? (
              <form
                onSubmit={(e) => void handleSaveReadiness(e)}
                className="mt-3 space-y-3 border-t border-border pt-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      ["sleep", "Sueño (1–5)", "readiness-sleep-select"],
                      ["energy", "Energía (1–5)", "readiness-energy-select"],
                      ["soreness", "Recuperación (1–5)", "readiness-soreness-select"],
                    ] as const
                  ).map(([field, label, testId]) => (
                    <label key={field} className="block">
                      <span className="text-xs font-medium text-foreground-secondary">
                        {label}
                      </span>
                      <select
                        data-testid={testId}
                        value={currentReadinessDraft[field]}
                        onChange={(e) =>
                          updateReadinessDraft({ [field]: e.target.value })
                        }
                        className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground"
                      >
                        <option value="">Sin registrar</option>
                        <option value="1">1</option>
                        <option value="2">2</option>
                        <option value="3">3</option>
                        <option value="4">4</option>
                        <option value="5">5</option>
                      </select>
                    </label>
                  ))}
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-foreground-secondary">
                    Notas de reflexión (opcional, máx. {REFLECTION_NOTES_MAX_LENGTH})
                  </span>
                  <textarea
                    data-testid="readiness-reflection-input"
                    maxLength={REFLECTION_NOTES_MAX_LENGTH}
                    rows={2}
                    value={currentReadinessDraft.notes}
                    onChange={(e) =>
                      updateReadinessDraft({ notes: e.target.value })
                    }
                    placeholder="Ej. Técnica sólida, molestias leves o sensaciones del día"
                    className="mt-1 w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted"
                  />
                </label>

                {readinessFeedback?.sessionId === session.id ? (
                  <p
                    role={readinessFeedback.isError ? "alert" : "status"}
                    className={cn(
                      "text-xs font-medium",
                      readinessFeedback.isError ? "text-danger" : "text-positive",
                    )}
                  >
                    {readinessFeedback.text}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="secondary"
                  data-testid="save-readiness-btn"
                >
                  Guardar disposición
                </Button>
              </form>
            ) : null}
          </section>

          {session.exercises.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-8 text-center">
              <p className="text-base font-semibold text-foreground">
                Aún no hay ejercicios en esta sesión
              </p>
              <p className="mt-1 text-sm text-foreground-secondary">
                Abre el catálogo offline para añadir ejercicios o crear uno personalizado.
              </p>
              <div className="mt-4">
                <Button variant="primary" onClick={() => setPickerOpen(true)}>
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Añadir primer ejercicio
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {session.exercises.map((exercise) => {
                const draft = getDraft(exercise);
                const logged = sessionSets.filter(
                  (s) => s.exerciseId === exercise.exerciseId,
                );
                const previousWorking =
                  previousByExercise[exercise.exerciseId] ?? [];

                const activeLimb: LimbSide = exercise.isUnilateral
                  ? draft.limbSide
                  : "both";
                const nextSetNumber =
                  logged.filter(
                    (s) => s.isWarmup === draft.isWarmup && s.limbSide === activeLimb,
                  ).length + 1;

                const previousMatch = draft.isWarmup
                  ? null
                  : findPreviousComparableSet(
                      previousWorking,
                      nextSetNumber,
                      activeLimb,
                    );
                const hint = buildPreviousSetHint(previousMatch, prefs.weightUnit);
                const liveProgression =
                  previousWorking.length > 0 && logged.some((s) => !s.isWarmup)
                    ? calculateExerciseNetProgression(logged, previousWorking)
                    : null;
                const doubleProgression =
                  previousWorking.length > 0 &&
                  exercise.repMin !== null &&
                  exercise.repMax !== null
                    ? computeDoubleProgressionSuggestion(previousWorking, {
                        repMin: exercise.repMin,
                        repMax: exercise.repMax,
                        weightIncrementKg: exercise.weightIncrementKg,
                      })
                    : null;

                const catalogRecord = catalogById.get(exercise.exerciseId) ?? null;
                const limitationEval =
                  catalogRecord && activeLimitations.length > 0
                    ? evaluateExerciseLimitation(
                        toExerciseSummary(catalogRecord),
                        activeLimitations,
                      )
                    : null;

                const exerciseWorkingSets = logged.filter((s) => !s.isWarmup);
                const exerciseVolumeKg = exerciseWorkingSets.reduce((acc, s) => {
                  const load = exercise.isBodyweight
                    ? (s.addedBodyweightKg ?? 0)
                    : (s.weightKg ?? 0);
                  return acc + load * (s.reps ?? 0);
                }, 0);
                const stepUnitDisplay =
                  prefs.weightUnit === "lb"
                    ? 5
                    : exercise.weightIncrementKg && exercise.weightIncrementKg > 0
                      ? exercise.weightIncrementKg
                      : 2.5;
                const handleStepWeight = (direction: -1 | 1) => {
                  const raw =
                    draft.weightInput.trim() !== ""
                      ? draft.weightInput
                      : (hint?.displayWeight ?? "0");
                  const parsed = Number(raw.replace(",", "."));
                  const base = Number.isFinite(parsed) ? parsed : 0;
                  const next = Math.max(
                    0,
                    Math.round((base + direction * stepUnitDisplay) * 100) / 100,
                  );
                  updateDraft(exercise, { weightInput: String(next) });
                };

                return (
                  <article
                    key={exercise.exerciseId}
                    data-testid={`exercise-card-${exercise.slug}`}
                    className="overflow-hidden rounded-2xl border border-border bg-surface"
                  >
                    {/* Banda superior: ilustración, título, métricas en vivo y acciones rápidas */}
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/75 px-4 py-3.5 sm:px-5">
                      <div className="flex min-w-0 items-start gap-3">
                        {catalogRecord ? (
                          <button
                            type="button"
                            data-testid={`exercise-detail-btn-${exercise.slug}`}
                            aria-label={`Ver técnica e ilustración de ${catalogRecord.name}`}
                            onClick={() => setDetailExercise(catalogRecord)}
                            className="shrink-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            <ExerciseImage
                              src={catalogRecord.imageStart}
                              alt={`Ilustración de ${catalogRecord.name}`}
                              size="sm"
                            />
                          </button>
                        ) : null}
                        <div className="min-w-0">
                          <h2 className="wrap-break-word font-display text-base font-semibold leading-snug text-foreground">
                            {catalogRecord?.name ?? exercise.exerciseName}
                          </h2>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                            <span>{formatEquipmentEsMx(exercise.equipment)}</span>
                            <span>
                              · {exercise.restSeconds ?? prefs.defaultRestSeconds}s
                            </span>
                            <span className="font-mono tabular-nums text-foreground-secondary">
                              · {exerciseWorkingSets.length}/{exercise.targetSets} series
                            </span>
                            {exerciseVolumeKg > 0 ? (
                              <span className="font-mono tabular-nums text-foreground-secondary">
                                ·{" "}
                                {formatWeightDisplay(
                                  exerciseVolumeKg,
                                  prefs.weightUnit,
                                )}
                              </span>
                            ) : null}
                            {exercise.isUnilateral ? (
                              <StatusBadge tone="accent" label="Unilateral L/R" />
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {catalogRecord ? (
                          <Button
                            variant="ghost"
                            size="default"
                            data-testid={`pain-report-btn-${exercise.slug}`}
                            onClick={() => void handleQuickPainReport(catalogRecord)}
                            className="px-2.5 text-xs text-danger"
                          >
                            <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Me dolió</span>
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={
                            prefs.hidePreviousRepsEffort
                              ? "Mostrar reps y esfuerzo previos"
                              : "Ocultar reps y esfuerzo previos"
                          }
                          aria-pressed={prefs.hidePreviousRepsEffort}
                          onClick={() =>
                            saveLocalPreferences({
                              hidePreviousRepsEffort: !prefs.hidePreviousRepsEffort,
                            })
                          }
                        >
                          {prefs.hidePreviousRepsEffort ? (
                            <EyeOff aria-hidden="true" className="h-4 w-4" />
                          ) : (
                            <Eye aria-hidden="true" className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {catalogRecord &&
                    limitationEval &&
                    limitationEval.status !== "safe" ? (
                      <div
                        data-testid={`limitation-warning-${exercise.slug}`}
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-2 border-b border-border/75 px-4 py-2.5 text-xs sm:px-5",
                          limitationEval.status === "avoid"
                            ? "bg-danger-subtle text-danger"
                            : limitationEval.status === "caution"
                              ? "bg-warning-subtle text-warning"
                              : "bg-subtle/75 text-foreground-secondary",
                        )}
                      >
                        <div className="flex min-w-0 flex-col gap-1">
                          <StatusBadge
                            tone={
                              limitationEval.status === "avoid"
                                ? "danger"
                                : limitationEval.status === "caution"
                                  ? "warning"
                                  : "neutral"
                            }
                            label={
                              limitationEval.status === "avoid"
                                ? "Evitar"
                                : limitationEval.status === "caution"
                                  ? "Precaución"
                                  : "Cobertura desconocida"
                            }
                          />
                          <p className="text-foreground">
                            {limitationEval.reasons.join(" · ")} (no bloqueante)
                          </p>
                        </div>
                        <Button
                          variant="secondary"
                          size="default"
                          data-testid={`open-smart-swap-btn-${exercise.slug}`}
                          onClick={() => setSwapSourceExercise(catalogRecord)}
                          className="shrink-0 px-3 text-xs"
                        >
                          <ArrowLeftRight aria-hidden="true" className="h-3.5 w-3.5" />
                          Cambiar ejercicio
                        </Button>
                      </div>
                    ) : null}

                    {liveProgression && liveProgression.pairs.length > 0 ? (
                      <div
                        data-testid={`net-progression-badge-${exercise.slug}`}
                        className="flex flex-wrap items-center gap-2 border-b border-border/75 bg-subtle/25 px-4 py-2 sm:px-5"
                      >
                        {(() => {
                          const meta = getNetProgressionBadgeMeta(
                            liveProgression.breakdown.score,
                          );
                          return (
                            <StatusBadge
                              tone={meta.tone}
                              icon={meta.icon}
                              symbol={meta.symbol}
                              label={`${liveProgression.breakdown.improvements} mejora${liveProgression.breakdown.improvements === 1 ? "" : "s"}, ${liveProgression.breakdown.regressions} retroceso${liveProgression.breakdown.regressions === 1 ? "" : "s"}`}
                            />
                          );
                        })()}
                        {exercise.isUnilateral && liveProgression.byLimb.left ? (
                          <StatusBadge
                            tone={
                              getNetProgressionBadgeMeta(
                                liveProgression.byLimb.left.score,
                              ).tone
                            }
                            icon={
                              getNetProgressionBadgeMeta(
                                liveProgression.byLimb.left.score,
                              ).icon
                            }
                            symbol={`L ${getNetProgressionBadgeMeta(liveProgression.byLimb.left.score).symbol}`}
                            label="Izq."
                          />
                        ) : null}
                        {exercise.isUnilateral && liveProgression.byLimb.right ? (
                          <StatusBadge
                            tone={
                              getNetProgressionBadgeMeta(
                                liveProgression.byLimb.right.score,
                              ).tone
                            }
                            icon={
                              getNetProgressionBadgeMeta(
                                liveProgression.byLimb.right.score,
                              ).icon
                            }
                            symbol={`R ${getNetProgressionBadgeMeta(liveProgression.byLimb.right.score).symbol}`}
                            label="Der."
                          />
                        ) : null}
                      </div>
                    ) : null}

                    {doubleProgression ? (
                      <div
                        data-testid={`double-progression-banner-${exercise.slug}`}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-accent-subtle/60 px-4 py-2.5 text-xs sm:px-5"
                      >
                        <div className="flex min-w-0 items-start gap-2">
                          <Sparkles
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">
                              {doubleProgression.action === "increase_load"
                                ? `+${formatWeightDisplay(doubleProgression.deltaWeightKg, prefs.weightUnit)} → ${formatWeightDisplay(doubleProgression.suggestedWeightKg, prefs.weightUnit)} · Objetivo ${doubleProgression.suggestedReps} reps`
                                : `Mantener ${formatWeightDisplay(doubleProgression.suggestedWeightKg, prefs.weightUnit)} · Objetivo ${doubleProgression.suggestedReps} reps`}
                            </p>
                            <p className="mt-0.5 text-foreground-secondary">
                              {doubleProgression.reason}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="secondary"
                          size="default"
                          data-testid={`apply-progression-btn-${exercise.slug}`}
                          onClick={() => {
                            const targetDisplay =
                              prefs.weightUnit === "lb"
                                ? kgToLb(doubleProgression.suggestedWeightKg)
                                : doubleProgression.suggestedWeightKg;
                            updateDraft(exercise, {
                              weightInput:
                                targetDisplay !== null ? String(targetDisplay) : "",
                              repsInput: String(doubleProgression.suggestedReps),
                              isWarmup: false,
                            });
                          }}
                          className="shrink-0 px-3 text-xs"
                        >
                          Aplicar
                        </Button>
                      </div>
                    ) : null}

                    {/* Libro mayor tabular de series registradas (sin cajas anidadas) */}
                    {logged.length > 0 ? (
                      <ul
                        className="divide-y divide-border/65 border-b border-border/75"
                        aria-label={
                          catalogRecord?.nameEn &&
                          catalogRecord.nameEn.toLowerCase() !==
                            exercise.exerciseName.toLowerCase()
                            ? `Series registradas de ${catalogRecord.nameEn} (${exercise.exerciseName})`
                            : `Series registradas de ${exercise.exerciseName}`
                        }
                      >
                        {logged.map((item) => (
                          <LoggedSetRow
                            key={item.id}
                            item={item}
                            isBodyweight={exercise.isBodyweight}
                            weightUnit={prefs.weightUnit}
                            effortScale={prefs.effortScale}
                            onUpdate={handleUpdateSet}
                            onDelete={handleDeleteSet}
                          />
                        ))}
                      </ul>
                    ) : null}

                    {/* Banda inferior de registro táctil con steppers +/- */}
                    <div className="bg-subtle/40 px-4 py-3.5 sm:px-5">
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="default"
                            data-testid={`toggle-warmup-btn-${exercise.slug}`}
                            aria-pressed={draft.isWarmup}
                            onClick={() =>
                              updateDraft(exercise, { isWarmup: !draft.isWarmup })
                            }
                            className={cn(
                              "px-3 text-xs",
                              draft.isWarmup &&
                                "border-warning bg-warning-subtle text-warning",
                            )}
                          >
                            <Flame aria-hidden="true" className="h-3.5 w-3.5" />
                            {draft.isWarmup ? "Calentamiento" : "Trabajo"}
                          </Button>

                          {exercise.isUnilateral ? (
                            <div
                              role="group"
                              aria-label="Lado unilateral"
                              className="flex items-center gap-1"
                            >
                              <Button
                                variant={
                                  draft.limbSide === "left" ? "primary" : "secondary"
                                }
                                size="default"
                                aria-pressed={draft.limbSide === "left"}
                                onClick={() =>
                                  updateDraft(exercise, { limbSide: "left" })
                                }
                                className="px-3 text-xs"
                              >
                                Izq (L)
                              </Button>
                              <Button
                                variant={
                                  draft.limbSide === "right" ? "primary" : "secondary"
                                }
                                size="default"
                                aria-pressed={draft.limbSide === "right"}
                                onClick={() =>
                                  updateDraft(exercise, { limbSide: "right" })
                                }
                                className="px-3 text-xs"
                              >
                                Der (R)
                              </Button>
                            </div>
                          ) : null}

                          <div
                            role="group"
                            aria-label={`Ajuste rápido de peso (±${stepUnitDisplay} ${prefs.weightUnit})`}
                            className="flex items-center gap-1"
                          >
                            <Button
                              variant="secondary"
                              size="icon"
                              aria-label={`Restar ${stepUnitDisplay} ${prefs.weightUnit}`}
                              onClick={() => handleStepWeight(-1)}
                              className="h-11 w-11 text-xs"
                            >
                              <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="secondary"
                              size="icon"
                              aria-label={`Sumar ${stepUnitDisplay} ${prefs.weightUnit}`}
                              onClick={() => handleStepWeight(1)}
                              className="h-11 w-11 text-xs"
                            >
                              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>

                        {hint ? (
                          <span className="font-mono text-xs tabular-nums text-muted">
                            Prev: {hint.displayWeight ?? "—"} {prefs.weightUnit} ×{" "}
                            {prefs.hidePreviousRepsEffort ? "••" : (hint.reps ?? "—")} @{" "}
                            {formatEffortHint(
                              hint,
                              prefs.effortScale,
                              prefs.hidePreviousRepsEffort,
                            )}
                          </span>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-[auto_1fr_1fr_1fr] gap-2 sm:grid-cols-[auto_1fr_1fr_1fr_auto]">
                        <div className="flex items-end">
                          <Button
                            variant="secondary"
                            size="icon"
                            data-testid={`autofill-set-btn-${exercise.slug}`}
                            onClick={() =>
                              updateDraft(exercise, autofillSetDraft(draft, hint))
                            }
                            aria-label={`Autorrellenar serie ${draft.isWarmup ? "de calentamiento" : nextSetNumber} desde previo`}
                            className="h-11 w-11 font-mono text-sm font-bold"
                          >
                            {draft.isWarmup ? "C" : nextSetNumber}
                          </Button>
                        </div>

                        <label className="flex min-w-0 flex-col gap-1">
                          <span className="truncate text-[11px] font-medium text-foreground-secondary">
                            {exercise.isBodyweight
                              ? `Lastre (+${prefs.weightUnit})`
                              : `Peso (${prefs.weightUnit})`}
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            data-testid={`weight-input-${exercise.slug}`}
                            value={draft.weightInput}
                            placeholder={hint?.displayWeight ?? "0"}
                            onChange={(e) =>
                              updateDraft(exercise, { weightInput: e.target.value })
                            }
                            className="min-h-11 w-full rounded-xl border border-border-strong/75 bg-surface px-2.5 font-mono text-base tabular-nums text-foreground placeholder:text-muted focus:border-accent"
                          />
                        </label>

                        <label className="flex min-w-0 flex-col gap-1">
                          <span className="truncate text-[11px] font-medium text-foreground-secondary">
                            Reps
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            data-testid={`reps-input-${exercise.slug}`}
                            value={draft.repsInput}
                            placeholder={
                              prefs.hidePreviousRepsEffort
                                ? "••"
                                : hint?.reps !== null && hint?.reps !== undefined
                                  ? hint.reps.toString()
                                  : "—"
                            }
                            onChange={(e) =>
                              updateDraft(exercise, { repsInput: e.target.value })
                            }
                            className="min-h-11 w-full rounded-xl border border-border-strong/75 bg-surface px-2.5 font-mono text-base tabular-nums text-foreground placeholder:text-muted focus:border-accent"
                          />
                        </label>

                        <label className="flex min-w-0 flex-col gap-1">
                          <span className="truncate text-[11px] font-medium text-foreground-secondary">
                            {prefs.effortScale.toUpperCase()} (0-10/F)
                          </span>
                          <input
                            type="text"
                            data-testid={`effort-input-${exercise.slug}`}
                            value={draft.effortInput}
                            placeholder={formatEffortHint(
                              hint,
                              prefs.effortScale,
                              prefs.hidePreviousRepsEffort,
                            )}
                            onChange={(e) =>
                              updateDraft(exercise, { effortInput: e.target.value })
                            }
                            className="min-h-11 w-full rounded-xl border border-border-strong/75 bg-surface px-2.5 font-mono text-base tabular-nums text-foreground placeholder:text-muted focus:border-accent"
                          />
                        </label>

                        <div className="col-span-4 flex items-end sm:col-span-1">
                          <Button
                            variant="primary"
                            data-testid={`confirm-set-btn-${exercise.slug}`}
                            onClick={() => void handleConfirmSet(exercise)}
                            aria-label={`Confirmar serie de ${exercise.exerciseName}`}
                            className="w-full sm:w-auto"
                          >
                            <Check aria-hidden="true" className="h-4 w-4" />
                            <span>Guardar</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {pickerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Añadir ejercicio del catálogo offline"
          className="fixed inset-0 z-40 flex items-end justify-center bg-canvas/80 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="il-enter flex max-h-[85dvh] w-full max-w-lg flex-col rounded-2xl border border-border-strong/70 bg-surface p-4 shadow-xl sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Catálogo de ejercicios ({catalogResults.length})
              </h2>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Cerrar selector de ejercicios"
                onClick={() => setPickerOpen(false)}
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </Button>
            </div>

            <label className="relative mb-3 block">
              <span className="sr-only">Buscar ejercicio</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-muted"
              />
              <input
                type="search"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Buscar por nombre, músculo o equipo..."
                className="min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle pr-3 pl-9 text-sm text-foreground placeholder:text-muted"
              />
            </label>

            <ul className="flex-1 divide-y divide-border/70 overflow-y-auto rounded-xl bg-subtle/40 pr-1">
              {catalogResults.slice(0, 80).map((ex) => {
                const coverage = getAnatomicalCoverage(ex);
                return (
                  <li key={ex.id}>
                    <button
                      type="button"
                      onClick={() => void handleAddExercise(ex)}
                      className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <ExerciseImage
                          src={ex.imageStart}
                          alt={`Ilustración de ${ex.name}`}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {ex.name}
                          </p>
                          {ex.nameEn &&
                          ex.nameEn.toLowerCase() !== ex.name.toLowerCase() ? (
                            <p className="truncate text-xs text-muted">{ex.nameEn}</p>
                          ) : null}
                          <p className="truncate text-xs text-foreground-secondary">
                            {formatEquipmentEsMx(ex.equipment)} ·{" "}
                            {ex.primaryMuscles.map(formatMuscleEsMx).join(", ") ||
                              "sin músculo"}
                          </p>
                        </div>
                      </div>
                      {coverage === "coverage_unknown" ? (
                        <StatusBadge tone="neutral" label="Sin datos anatómicos" />
                      ) : (
                        <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-3 border-t border-border pt-3">
              <p className="mb-2 text-xs font-medium text-foreground-secondary">
                Crear ejercicio personalizado
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Ej. Sentadilla Zercher"
                  className="min-h-11 flex-1 rounded-xl border border-border-strong/75 bg-subtle px-3 text-sm text-foreground placeholder:text-muted"
                />
                <Button variant="secondary" onClick={() => void handleQuickCreateCustom()}>
                  Crear
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {swapSourceExercise ? (
        <SmartSwapDialog
          sourceExercise={swapSourceExercise}
          catalog={fullCatalog}
          activeLimitations={activeLimitations}
          onSelectReplacement={(replacement) =>
            void handleApplySmartSwap(replacement)
          }
          onClose={() => setSwapSourceExercise(null)}
        />
      ) : null}

      {detailExercise ? (
        <ExerciseDetailDialog
          exercise={detailExercise}
          onClose={() => setDetailExercise(null)}
        />
      ) : null}

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>

      <RestTimerDock
        timer={timer}
        soundEnabled={prefs.restTimerSoundEnabled}
        onAdjust={(delta) =>
          setTimer((prev) => (prev ? adjustWallClockTimer(prev, delta) : null))
        }
        onSkip={() => setTimer(null)}
        onToggleSound={() =>
          saveLocalPreferences({
            restTimerSoundEnabled: !prefs.restTimerSoundEnabled,
          })
        }
      />
    </div>
  );
}
