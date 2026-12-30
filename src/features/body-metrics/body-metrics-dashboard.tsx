"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Scale, ShieldAlert, Trash2 } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  calculateBodyweightTrend,
  calculateMacroSummary,
  normalizeBodyFatPct,
  normalizeBodyweightInput,
} from "@/entities/analytics/lib/body-metrics";
import {
  NUTRITION_GOAL_LABELS,
  NUTRITION_PACE_LABELS,
  reevaluateNutritionProfileForWeight,
} from "@/entities/analytics/lib/nutrition-assessment";
import { NutritionAssessmentWizard } from "@/features/body-metrics/nutrition-assessment-wizard";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  deleteBodyMetricOffline,
  listBodyMetricsOffline,
  listNutritionLogsOffline,
  localDb,
  upsertBodyMetricOffline,
  upsertNutritionLogOffline,
  type LocalBodyMetricRecord,
  type LocalNutritionLogRecord,
} from "@/shared/db/local-db";
import {
  clearNutritionProfile,
  saveNutritionProfile,
  useNutritionProfile,
  type AdherenceAnswer,
} from "@/shared/lib/nutrition-profile";
import { saveLocalPreferences, useLocalPreferences } from "@/shared/lib/preferences";
import { formatWeightDisplay, kgToLb } from "@/shared/lib/units";
import { Button } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { AnalyticsSubnav } from "@/widgets/analytics-subnav/analytics-subnav";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

const INPUT_CLASS =
  "mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground placeholder:text-muted";
const LABEL_CLASS = "text-xs font-medium text-foreground-secondary";

function subscribeNoop(): () => void {
  return () => {};
}

function todayIsoDate(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "") {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : Number.NaN;
}

function toDisplayWeight(weightKg: number, unit: "kg" | "lb"): number {
  return unit === "lb" ? (kgToLb(weightKg) ?? weightKg) : weightKg;
}

function formatDelta(deltaKg: number, unit: "kg" | "lb"): {
  tone: "positive" | "danger" | "neutral";
  symbol: string;
  icon: "auto" | "down";
} {
  const value = Number(toDisplayWeight(Math.abs(deltaKg), unit).toFixed(2));
  if (deltaKg > 0) {
    return { tone: "neutral", symbol: `+${value} ${unit} ▲`, icon: "auto" };
  }
  if (deltaKg < 0) {
    return { tone: "neutral", symbol: `−${value} ${unit} ▼`, icon: "down" };
  }
  return { tone: "neutral", symbol: `0 ${unit} =`, icon: "auto" };
}

interface TargetDraft {
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
}

export function BodyMetricsDashboard() {
  const prefs = useLocalPreferences();
  const profile = useNutritionProfile();
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<LocalBodyMetricRecord[]>([]);
  const [nutritionLogs, setNutritionLogs] = useState<LocalNutritionLogRecord[]>([]);
  const [assessmentOpen, setAssessmentOpen] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);

  const [recordedDate, setRecordedDate] = useState(todayIsoDate);
  const [weightInput, setWeightInput] = useState("");
  const [fatInput, setFatInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [metricError, setMetricError] = useState<string | null>(null);
  const [metricStatus, setMetricStatus] = useState<string | null>(null);
  const metricLockRef = useRef(false);

  const [macroDate, setMacroDate] = useState(todayIsoDate);
  const [proteinInput, setProteinInput] = useState("");
  const [carbsInput, setCarbsInput] = useState("");
  const [fatGInput, setFatGInput] = useState("");
  const [kcalInput, setKcalInput] = useState("");
  const [macroError, setMacroError] = useState<string | null>(null);
  const [macroStatus, setMacroStatus] = useState<string | null>(null);
  const macroLockRef = useRef(false);

  const [targetDraft, setTargetDraft] = useState<TargetDraft | null>(null);
  const [targetStatus, setTargetStatus] = useState<string | null>(null);
  const targetLockRef = useRef(false);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const [metricList, logList] = await Promise.all([
        listBodyMetricsOffline(localDb),
        listNutritionLogsOffline(localDb),
      ]);
      if (active) {
        setMetrics(metricList);
        setNutritionLogs(logList);
        setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const reload = async () => {
    const [metricList, logList] = await Promise.all([
      listBodyMetricsOffline(localDb),
      listNutritionLogsOffline(localDb),
    ]);
    setMetrics(metricList);
    setNutritionLogs(logList);
  };

  const unit = prefs.weightUnit;
  const trend = useMemo(() => calculateBodyweightTrend(metrics), [metrics]);
  const latestPoint = trend.at(-1) ?? null;
  const latestFat =
    [...metrics].reverse().find((metric) => metric.bodyFatPct !== null)?.bodyFatPct ?? null;
  const deltaMeta =
    latestPoint && latestPoint.weeklyDeltaKg !== null
      ? formatDelta(latestPoint.weeklyDeltaKg, unit)
      : null;

  const chartData = trend.map((point) => ({
    label: point.recordedDate.slice(5),
    date: point.recordedDate,
    raw: Number(toDisplayWeight(point.rawWeightKg, unit).toFixed(2)),
    trend: Number(toDisplayWeight(point.trendWeightKg, unit).toFixed(2)),
  }));

  const macroLog = nutritionLogs.find((log) => log.recordedDate === macroDate) ?? null;
  const macroSummary = macroLog
    ? calculateMacroSummary({
        proteinG: macroLog.proteinG,
        carbsG: macroLog.carbsG,
        fatG: macroLog.fatG,
        kcal: macroLog.kcal,
        targetKcal: prefs.targetKcal,
      })
    : null;

  const targetValues: TargetDraft = targetDraft ?? {
    kcal: prefs.targetKcal?.toString() ?? "",
    protein: prefs.targetProteinG?.toString() ?? "",
    carbs: prefs.targetCarbsG?.toString() ?? "",
    fat: prefs.targetFatG?.toString() ?? "",
  };

  const handleSaveMetric = async (event: React.FormEvent) => {
    event.preventDefault();
    if (metricLockRef.current) {
      return;
    }
    metricLockRef.current = true;
    setMetricError(null);
    setMetricStatus(null);
    try {
      const rawWeight = parseOptionalNumber(weightInput);
      const rawFat = parseOptionalNumber(fatInput);
      const weightKg = normalizeBodyweightInput(rawWeight, unit);
      const bodyFatPct = normalizeBodyFatPct(rawFat);
      await upsertBodyMetricOffline(localDb, {
        recordedDate,
        weightKg,
        bodyFatPct,
        notes: notesInput.trim() === "" ? null : notesInput,
      });
      if (weightKg !== null && profile) {
        const updated = reevaluateNutritionProfileForWeight(profile, weightKg);
        if (
          updated.bmi !== profile.bmi ||
          updated.mode !== profile.mode ||
          updated.limits.noDeficit !== profile.limits.noDeficit
        ) {
          saveNutritionProfile(updated);
        }
      }
      notifyOutboxChanged();
      setWeightInput("");
      setFatInput("");
      setNotesInput("");
      setMetricStatus(`Registro del ${recordedDate} guardado en este dispositivo.`);
      await reload();
    } catch (error) {
      setMetricError(
        error instanceof RangeError ? error.message : "No se pudo guardar el registro.",
      );
    } finally {
      metricLockRef.current = false;
    }
  };

  const handleApplyAssessmentTargets = () => {
    if (!profile?.targets || !profile.limits.allowAutoTargets) {
      return;
    }
    saveLocalPreferences({
      targetKcal: profile.targets.kcal,
      targetProteinG: profile.targets.proteinG,
      targetCarbsG: profile.targets.carbsG,
      targetFatG: profile.targets.fatG,
    });
    setTargetDraft(null);
    setTargetStatus("Objetivos aplicados desde tu plan.");
    setProfileStatus("Metas aplicadas a tus objetivos diarios.");
  };

  const handleAdherenceAnswer = (answer: AdherenceAnswer) => {
    if (!profile) {
      return;
    }
    saveNutritionProfile({
      ...profile,
      adherenceCheck: {
        recordedAt: new Date().toISOString().slice(0, 10),
        answer,
      },
    });
    setProfileStatus("Revisión de adherencia registrada.");
  };

  const handleClearProfile = () => {
    clearNutritionProfile();
    setProfileStatus(null);
    setAssessmentOpen(false);
  };

  const handleDeleteMetric = async (id: string) => {
    await deleteBodyMetricOffline(localDb, id);
    notifyOutboxChanged();
    await reload();
  };

  const handleSaveTargets = (event: React.FormEvent) => {
    event.preventDefault();
    if (targetLockRef.current) {
      return;
    }
    targetLockRef.current = true;
    try {
      const toTarget = (raw: string, max: number): number | null => {
        const value = parseOptionalNumber(raw);
        return value !== null && Number.isFinite(value) && value > 0 && value <= max
          ? Math.round(value)
          : null;
      };
      saveLocalPreferences({
        targetKcal: toTarget(targetValues.kcal, 20_000),
        targetProteinG: toTarget(targetValues.protein, 2_000),
        targetCarbsG: toTarget(targetValues.carbs, 2_000),
        targetFatG: toTarget(targetValues.fat, 2_000),
      });
      setTargetDraft(null);
      setTargetStatus("Objetivos guardados.");
    } finally {
      targetLockRef.current = false;
    }
  };

  const handleSaveNutrition = async (event: React.FormEvent) => {
    event.preventDefault();
    if (macroLockRef.current) {
      return;
    }
    macroLockRef.current = true;
    setMacroError(null);
    setMacroStatus(null);
    try {
      const values = [proteinInput, carbsInput, fatGInput, kcalInput].map(parseOptionalNumber);
      if (values.some((value) => value !== null && Number.isNaN(value))) {
        throw new RangeError("Introduce números válidos en los macros.");
      }
      const [proteinG = null, carbsG = null, fatG = null, kcal = null] = values;
      if ([proteinG, carbsG, fatG, kcal].every((value) => value === null)) {
        throw new RangeError("Registra al menos un macro o las calorías.");
      }
      await upsertNutritionLogOffline(localDb, {
        recordedDate: macroDate,
        proteinG,
        carbsG,
        fatG,
        kcal,
      });
      setMacroStatus(`Macros del ${macroDate} guardados.`);
      await reload();
    } catch (error) {
      setMacroError(
        error instanceof RangeError ? error.message : "No se pudo guardar el registro.",
      );
    } finally {
      macroLockRef.current = false;
    }
  };

  const recentMetrics = [...metrics].reverse().slice(0, 10);
  const showWeightKpis =
    !profile || (profile.mode !== "blocked_no_logging" && profile.mode !== "portions_only");
  const showManualWeightForm = !profile || profile.mode !== "blocked_no_logging";
  const showChartAndMacros =
    !profile || (profile.mode !== "blocked_no_logging" && profile.mode !== "portions_only");

  return (
    <div className="flex flex-col gap-5">
      <AnalyticsSubnav current="/app/nutrition" />

      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-start gap-3">
          <Scale aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Peso corporal y macros
            </h1>
            <p className="mt-1 text-sm text-foreground-secondary">
              La línea de tendencia (media móvil exponencial) suaviza las fluctuaciones diarias de
              agua y glucógeno. Todo se guarda primero en este dispositivo.
            </p>
          </div>
        </div>
      </section>

      {assessmentOpen ? (
        <NutritionAssessmentWizard
          unit={unit}
          latestWeightKg={latestPoint?.rawWeightKg ?? null}
          onComplete={() => {
            setAssessmentOpen(false);
            setProfileStatus("Plan nutricional actualizado.");
          }}
          onCancel={() => setAssessmentOpen(false)}
        />
      ) : (
        <section
          aria-label="Plan nutricional guiado"
          className="rounded-2xl border border-border bg-surface p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                Plan nutricional guiado
              </h2>
              <p className="mt-1 text-xs text-muted">
                Filtro de seguridad local (12 preguntas indispensables + 12 opcionales de
                adherencia). Nunca guarda diagnósticos ni respuestas de SCOFF.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {profile ? (
                <>
                  <Button
                    variant="secondary"
                    data-testid="health-changed-btn"
                    onClick={() => setAssessmentOpen(true)}
                  >
                    Cambió mi salud o mi medicina
                  </Button>
                  <Button
                    variant="ghost"
                    data-testid="clear-nutrition-profile-btn"
                    onClick={handleClearProfile}
                  >
                    Borrar perfil
                  </Button>
                </>
              ) : (
                <Button
                  variant="secondary"
                  data-testid="open-nutrition-assessment-btn"
                  onClick={() => setAssessmentOpen(true)}
                >
                  Configurar plan nutricional
                </Button>
              )}
            </div>
          </div>

          {profile?.safetyMessage ? (
            <div
              role="alert"
              data-testid="nutrition-safety-banner"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-warning/50 bg-warning-subtle p-4 text-sm text-foreground"
            >
              <ShieldAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <p className="leading-relaxed">{profile.safetyMessage}</p>
            </div>
          ) : null}

          {profile?.mode === "full_targets" && profile.targets ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                <StatusBadge
                  tone="accent"
                  label={`Meta: ${NUTRITION_GOAL_LABELS[profile.effectiveGoal]}`}
                />
                <StatusBadge
                  tone="neutral"
                  label={`Ritmo: ${NUTRITION_PACE_LABELS[profile.effectivePace]}`}
                />
                <StatusBadge tone="neutral" label={`IMC ${profile.bmi}`} />
                {profile.limits.noDeficit ? (
                  <StatusBadge tone="warning" label="Sin recorte calórico" />
                ) : null}
                {profile.limits.noFastPace ? (
                  <StatusBadge tone="warning" label="Sin ritmo rápido" />
                ) : null}
                {!profile.limits.allowFixedMenu ? (
                  <StatusBadge tone="danger" label="Alergia grave: sin menú fijo" />
                ) : null}
              </div>

              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-subtle p-3">
                  <dt className={LABEL_CLASS}>Calorías estimadas</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-foreground">
                    <span>{profile.targets.kcal} kcal</span>
                  </dd>
                </div>
                <div className="rounded-xl bg-subtle p-3">
                  <dt className={LABEL_CLASS}>Proteína</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-foreground">
                    <span>{profile.targets.proteinG} g</span>
                  </dd>
                </div>
                <div className="rounded-xl bg-subtle p-3">
                  <dt className={LABEL_CLASS}>Carbohidratos</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-foreground">
                    <span>{profile.targets.carbsG} g</span>
                  </dd>
                </div>
                <div className="rounded-xl bg-subtle p-3">
                  <dt className={LABEL_CLASS}>Grasa</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-foreground">
                    <span>{profile.targets.fatG} g</span>
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  data-testid="apply-assessment-targets-btn"
                  onClick={handleApplyAssessmentTargets}
                >
                  Aplicar objetivos diarios
                </Button>
                {profile.bmrKcal && profile.tdeeKcal ? (
                  <p className="text-xs text-muted">
                    Gasto estimado: {profile.bmrKcal} kcal en reposo · {profile.tdeeKcal} kcal
                    totales · {profile.targets.mealsPerDay} comidas/día.
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {profile?.mode === "portions_only" && profile.portions ? (
            <div
              data-testid="nutrition-portions-card"
              className="mt-4 space-y-3 rounded-xl border border-border-strong/60 bg-subtle p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="accent" label="Modo porciones (sin números)" />
                {profile.limits.noDeficit ? (
                  <StatusBadge tone="warning" label="Sin recorte calórico" />
                ) : null}
                {!profile.limits.allowFixedMenu ? (
                  <StatusBadge tone="danger" label="Sin menú fijo por alergia grave" />
                ) : null}
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className={LABEL_CLASS}>Proteína</dt>
                  <dd className="font-semibold text-foreground">
                    <span>{profile.portions.proteinPalms} palmas / día</span>
                  </dd>
                </div>
                <div>
                  <dt className={LABEL_CLASS}>Fruta y verdura</dt>
                  <dd className="font-semibold text-foreground">
                    <span>{profile.portions.produceFists} puños / día</span>
                  </dd>
                </div>
                <div>
                  <dt className={LABEL_CLASS}>Carbohidratos</dt>
                  <dd className="font-semibold text-foreground">
                    <span>{profile.portions.carbCuppedHands} puñados / día</span>
                  </dd>
                </div>
                <div>
                  <dt className={LABEL_CLASS}>Grasas saludables</dt>
                  <dd className="font-semibold text-foreground">
                    <span>{profile.portions.fatThumbs} pulgares / día</span>
                  </dd>
                </div>
              </dl>
              <p className="text-xs text-muted">
                Sugerencia repartida en {profile.portions.mealsPerDay} comidas al día.
              </p>
            </div>
          ) : null}

          {profile &&
          (profile.mode === "full_targets" || profile.mode === "portions_only") ? (
            <>
              {profile.excludedFoods.length > 0 ? (
                <p className="mt-3 text-xs text-foreground-secondary">
                  <strong>Alimentos excluidos:</strong> {profile.excludedFoods.join(", ")}.
                </p>
              ) : null}
              {profile.recommendations.length > 0 ? (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-relaxed text-foreground-secondary">
                  {profile.recommendations.map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <span className={LABEL_CLASS}>
                  Revisión quincenal: ¿pudiste seguir la dieta?
                </span>
                {(
                  [
                    ["yes", "Sí"],
                    ["partial", "A medias"],
                    ["no", "No"],
                  ] as const
                ).map(([answer, label]) => (
                  <Button
                    key={answer}
                    variant={
                      profile.adherenceCheck?.answer === answer
                        ? "primary"
                        : "secondary"
                    }
                    onClick={() => handleAdherenceAnswer(answer)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </>
          ) : null}

          {profileStatus ? (
            <p role="status" className="mt-3 text-xs text-positive">
              {profileStatus}
            </p>
          ) : null}
        </section>
      )}

      {loading ? (
        <div className="flex flex-col gap-5" aria-busy="true">
          <div className="h-28 rounded-2xl bg-subtle" />
          <div className="h-80 rounded-2xl bg-subtle" />
          <div className="h-72 rounded-2xl bg-subtle" />
        </div>
      ) : (
        <>
          {showWeightKpis ? (
            <section aria-label="Resumen corporal" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border bg-surface p-4">
                <p className={LABEL_CLASS}>Último peso registrado</p>
              <p
                data-testid="latest-bodyweight-value"
                className="mt-1 text-2xl font-semibold tabular-nums text-foreground"
              >
                {latestPoint ? formatWeightDisplay(latestPoint.rawWeightKg, unit) : "—"}
              </p>
              <p className="mt-1 text-xs text-muted">
                {latestPoint ? latestPoint.recordedDate : "Sin registros todavía"}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className={LABEL_CLASS}>Tendencia EMA</p>
              <p
                data-testid="ema-trend-value"
                className="mt-1 text-2xl font-semibold tabular-nums text-foreground"
              >
                {latestPoint ? formatWeightDisplay(latestPoint.trendWeightKg, unit) : "—"}
              </p>
              <div className="mt-1">
                {deltaMeta ? (
                  <StatusBadge
                    tone={deltaMeta.tone}
                    symbol={deltaMeta.symbol}
                    icon={deltaMeta.icon}
                    label="7 días"
                  />
                ) : (
                  <span className="text-xs text-muted">Necesita 7 días de datos</span>
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className={LABEL_CLASS}>% graso más reciente</p>
              <p
                data-testid="latest-bodyfat-value"
                className="mt-1 text-2xl font-semibold tabular-nums text-foreground"
              >
                {latestFat !== null ? `${latestFat} %` : "—"}
              </p>
              <p className="mt-1 text-xs text-muted">Opcional</p>
            </div>
          </section>
          ) : null}

          {showManualWeightForm ? (
          <section className="rounded-2xl border border-border bg-surface p-5">
            <form onSubmit={(e) => void handleSaveMetric(e)} className="space-y-3">
              <h2 className="text-base font-semibold text-foreground">Registrar medición</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className={LABEL_CLASS}>Fecha</span>
                  <input
                    type="date"
                    required
                    data-testid="body-metric-date-input"
                    value={recordedDate}
                    onChange={(e) => setRecordedDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block">
                  <span className={LABEL_CLASS}>Peso corporal ({unit})</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="body-metric-weight-input"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    placeholder={unit === "kg" ? "Ej. 80.4" : "Ej. 177.2"}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block">
                  <span className={LABEL_CLASS}>% graso (opcional)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="body-metric-fat-input"
                    value={fatInput}
                    onChange={(e) => setFatInput(e.target.value)}
                    placeholder="Ej. 15.5"
                    className={INPUT_CLASS}
                  />
                </label>
              </div>
              <label className="block">
                <span className={LABEL_CLASS}>Notas (opcional)</span>
                <input
                  type="text"
                  maxLength={600}
                  data-testid="body-metric-notes-input"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Ej. En ayunas, tras despertar"
                  className={INPUT_CLASS}
                />
              </label>
              {metricError ? (
                <p role="alert" className="text-sm font-medium text-danger">
                  {metricError}
                </p>
              ) : null}
              {metricStatus ? (
                <p role="status" className="text-sm text-positive">
                  {metricStatus}
                </p>
              ) : null}
              <Button type="submit" data-testid="save-body-metric-btn">
                Guardar medición
              </Button>
            </form>
          </section>
          ) : null}

          {showChartAndMacros ? (
          <>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-foreground">
              Peso diario vs. tendencia ({unit})
            </h2>
            <div data-testid="bodyweight-ema-chart" className="mt-4 h-60 w-full min-w-0">
              {mounted && chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      stroke="var(--muted)"
                      tick={{ fill: "var(--muted)", fontSize: 12 }}
                    />
                    <YAxis
                      stroke="var(--muted)"
                      tick={{ fill: "var(--muted)", fontSize: 12 }}
                      width={48}
                      domain={["dataMin - 1", "dataMax + 1"]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--surface)",
                        borderColor: "var(--border-strong)",
                        color: "var(--foreground)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                      labelStyle={{ color: "var(--foreground)" }}
                    />
                    <Legend wrapperStyle={{ color: "var(--foreground-secondary)", fontSize: 12 }} />
                    <Line
                      type="monotone"
                      dataKey="raw"
                      name={`Peso diario (${unit})`}
                      stroke="var(--muted)"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      dot={{ fill: "var(--muted)", r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="trend"
                      name={`Tendencia EMA (${unit})`}
                      stroke="var(--accent)"
                      strokeWidth={2.5}
                      dot={false}
                      activeDot={{ fill: "var(--accent)", r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-60 w-full items-center justify-center rounded-xl bg-subtle px-4 text-center text-sm text-muted">
                  {chartData.length === 0 ? "Registra tu peso para ver la tendencia." : null}
                </div>
              )}
            </div>
            <table className="sr-only">
              <caption>Historial de peso corporal y tendencia EMA</caption>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Peso ({unit})</th>
                  <th>Tendencia ({unit})</th>
                </tr>
              </thead>
              <tbody>
                {chartData.map((row) => (
                  <tr key={row.date}>
                    <td>{row.date}</td>
                    <td>{row.raw}</td>
                    <td>{row.trend}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {recentMetrics.length > 0 ? (
              <ul className="mt-4 divide-y divide-border" aria-label="Mediciones recientes">
                {recentMetrics.map((metric) => (
                  <li key={metric.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0 text-sm">
                      <p className="font-medium tabular-nums text-foreground">
                        {metric.recordedDate} · {formatWeightDisplay(metric.weightKg, unit)}
                        {metric.bodyFatPct !== null ? ` · ${metric.bodyFatPct} %` : ""}
                      </p>
                      {metric.notes ? (
                        <p className="wrap-break-word text-xs text-muted">{metric.notes}</p>
                      ) : null}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Eliminar medición del ${metric.recordedDate}`}
                      onClick={() => void handleDeleteMetric(metric.id)}
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-foreground">Macros (opcional)</h2>
            <p className="mt-1 text-xs text-muted">
              Cálculo 4/4/9 kcal por gramo de proteína, carbohidratos y grasa. Se guarda solo en
              este dispositivo.
            </p>

            <form
              onSubmit={handleSaveTargets}
              className="mt-4 space-y-3 rounded-xl border border-border-strong/60 bg-subtle p-4"
            >
              <h3 className="text-sm font-semibold text-foreground">Objetivos diarios</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ["kcal", "Calorías (kcal)"],
                    ["protein", "Proteína (g)"],
                    ["carbs", "Carbohidratos (g)"],
                    ["fat", "Grasa (g)"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="block">
                    <span className={LABEL_CLASS}>{label}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      data-testid={`target-${key}-input`}
                      value={targetValues[key]}
                      onChange={(e) => setTargetDraft({ ...targetValues, [key]: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                ))}
              </div>
              {targetStatus ? (
                <p role="status" className="text-sm text-positive">
                  {targetStatus}
                </p>
              ) : null}
              <Button type="submit" variant="secondary" data-testid="save-macro-targets-btn">
                Guardar objetivos
              </Button>
            </form>

            <form onSubmit={(e) => void handleSaveNutrition(e)} className="mt-4 space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Registro del día</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <label className="col-span-2 block sm:col-span-1">
                  <span className={LABEL_CLASS}>Fecha</span>
                  <input
                    type="date"
                    required
                    data-testid="macro-date-input"
                    value={macroDate}
                    onChange={(e) => setMacroDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block">
                  <span className={LABEL_CLASS}>Proteína (g)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="macro-protein-input"
                    value={proteinInput}
                    onChange={(e) => setProteinInput(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block">
                  <span className={LABEL_CLASS}>Carbohidratos (g)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="macro-carbs-input"
                    value={carbsInput}
                    onChange={(e) => setCarbsInput(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block">
                  <span className={LABEL_CLASS}>Grasa (g)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="macro-fat-input"
                    value={fatGInput}
                    onChange={(e) => setFatGInput(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block">
                  <span className={LABEL_CLASS}>Kcal totales (opcional)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    data-testid="macro-kcal-input"
                    value={kcalInput}
                    onChange={(e) => setKcalInput(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
              </div>
              {macroError ? (
                <p role="alert" className="text-sm font-medium text-danger">
                  {macroError}
                </p>
              ) : null}
              {macroStatus ? (
                <p role="status" className="text-sm text-positive">
                  {macroStatus}
                </p>
              ) : null}
              <Button type="submit" data-testid="save-nutrition-log-btn">
                Guardar macros
              </Button>
            </form>

            <div
              data-testid="macro-summary-card"
              className="mt-4 rounded-xl border border-border-strong/60 bg-subtle p-4"
            >
              <h3 className="text-sm font-semibold text-foreground">Resumen del {macroDate}</h3>
              {macroSummary && macroLog ? (
                <dl className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className={LABEL_CLASS}>Total</dt>
                    <dd className="font-semibold tabular-nums text-foreground">
                      <span data-testid="macro-total-kcal">{macroSummary.totalKcal} kcal</span>
                    </dd>
                  </div>
                  <div>
                    <dt className={LABEL_CLASS}>Proteína</dt>
                    <dd className="tabular-nums text-foreground">
                      <span>
                        {macroLog.proteinG ?? 0} g
                        {prefs.targetProteinG ? ` / ${prefs.targetProteinG} g` : ""}
                        {macroSummary.proteinPct !== null ? ` (${macroSummary.proteinPct} %)` : ""}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className={LABEL_CLASS}>Carbohidratos</dt>
                    <dd className="tabular-nums text-foreground">
                      <span>
                        {macroLog.carbsG ?? 0} g
                        {prefs.targetCarbsG ? ` / ${prefs.targetCarbsG} g` : ""}
                        {macroSummary.carbsPct !== null ? ` (${macroSummary.carbsPct} %)` : ""}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className={LABEL_CLASS}>Grasa</dt>
                    <dd className="tabular-nums text-foreground">
                      <span>
                        {macroLog.fatG ?? 0} g
                        {prefs.targetFatG ? ` / ${prefs.targetFatG} g` : ""}
                        {macroSummary.fatPct !== null ? ` (${macroSummary.fatPct} %)` : ""}
                      </span>
                    </dd>
                  </div>
                  {macroSummary.remainingKcal !== null ? (
                    <div className="col-span-2 sm:col-span-4">
                      <dt className={LABEL_CLASS}>Respecto al objetivo</dt>
                      <dd className="tabular-nums text-foreground">
                        <span>
                          {macroSummary.remainingKcal >= 0
                            ? `Quedan ${macroSummary.remainingKcal} kcal`
                            : `Excedido en ${Math.abs(macroSummary.remainingKcal)} kcal`}
                        </span>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : (
                <p className="mt-2 text-sm text-muted">Sin registro para esta fecha.</p>
              )}
            </div>
          </section>
          </>
          ) : null}
        </>
      )}

      <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
