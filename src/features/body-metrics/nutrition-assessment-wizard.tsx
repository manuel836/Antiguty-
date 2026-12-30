"use client";

import { useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { normalizeBodyweightInput } from "@/entities/analytics/lib/body-metrics";
import {
  evaluateNutritionAssessment,
  SCOFF_QUESTIONS_ES,
  type FoodRestrictionType,
  type NutritionGoal,
  type NutritionNumericBasics,
  type NutritionPace,
  type NutritionPart1Input,
  type NutritionPart2Input,
} from "@/entities/analytics/lib/nutrition-assessment";
import {
  saveNutritionProfile,
  type LocalNutritionProfile,
} from "@/shared/lib/nutrition-profile";
import { kgToLb, type WeightUnit } from "@/shared/lib/units";
import { Button } from "@/shared/ui/button";

const INPUT_CLASS =
  "mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground placeholder:text-muted";
const LABEL_CLASS = "text-xs font-medium text-foreground-secondary";

interface NutritionAssessmentWizardProps {
  unit: WeightUnit;
  latestWeightKg: number | null;
  onComplete: (profile: LocalNutritionProfile) => void;
  onCancel: () => void;
}

function parseNumber(raw: string): number {
  return Number(raw.trim().replace(",", "."));
}

export function NutritionAssessmentWizard({
  unit,
  latestWeightKg,
  onComplete,
  onCancel,
}: NutritionAssessmentWizardProps) {
  const [step, setStep] = useState<"consent" | "part1" | "part2">("consent");
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentAcceptedAt, setConsentAcceptedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Parte 1 — 3 datos numéricos + 12 preguntas indispensables
  const [ageInput, setAgeInput] = useState("");
  const [heightInput, setHeightInput] = useState("");
  const [weightInput, setWeightInput] = useState(() => {
    if (latestWeightKg === null) {
      return "";
    }
    const displayValue = unit === "lb" ? kgToLb(latestWeightKg) : latestWeightKg;
    return displayValue !== null ? displayValue.toString() : "";
  });
  const [medicalCondition, setMedicalCondition] =
    useState<NutritionPart1Input["medicalCondition"]>("none");
  const [weightMedication, setWeightMedication] =
    useState<NutritionPart1Input["weightMedication"]>("no");
  const [eatingDisorderHistory, setEatingDisorderHistory] =
    useState<NutritionPart1Input["eatingDisorderHistory"]>("no");
  const [countingFeeling, setCountingFeeling] =
    useState<NutritionPart1Input["countingFeeling"]>("nothing_bad");
  const [scoffAnswers, setScoffAnswers] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
  ]);
  const [energySex, setEnergySex] =
    useState<NutritionPart1Input["energySex"]>("prefer_not_to_say");
  const [primaryGoal, setPrimaryGoal] = useState<NutritionGoal>("maintain");
  const [weightTrend3m, setWeightTrend3m] =
    useState<NutritionPart1Input["weightTrend3m"]>("stable");
  const [weightLossIntentional, setWeightLossIntentional] = useState<"yes" | "no">(
    "yes",
  );
  const [dailyActivity, setDailyActivity] =
    useState<NutritionPart1Input["dailyActivity"]>("mixed");
  const [resistanceDays, setResistanceDays] =
    useState<NutritionPart1Input["resistanceDays"]>("3_4");
  const [cardioVolume, setCardioVolume] =
    useState<NutritionPart1Input["cardioVolume"]>("30m_2h");
  const [cardioOver10h, setCardioOver10h] = useState<"yes" | "no">("no");
  const [dietPattern, setDietPattern] =
    useState<NutritionPart1Input["dietPattern"]>("omnivore");
  const [foodRestrictions, setFoodRestrictions] = useState<FoodRestrictionType[]>([
    "none",
  ]);
  const [severeAllergy, setSevereAllergy] = useState<"yes" | "no">("no");
  const [excludedFoodsText, setExcludedFoodsText] = useState("");

  // Parte 2 — 12 preguntas opcionales de adherencia (solo se muestran si Parte 1 es elegible)
  const [savedBasics, setSavedBasics] = useState<NutritionNumericBasics | null>(null);
  const [savedPart1, setSavedPart1] = useState<NutritionPart1Input | null>(null);
  const [part1Profile, setPart1Profile] = useState<LocalNutritionProfile | null>(null);

  const [pace, setPace] = useState<NutritionPace>("normal");
  const [trainingExperience, setTrainingExperience] =
    useState<NonNullable<NutritionPart2Input["trainingExperience"]>>("6m_2y");
  const [proteinMealsPerDay, setProteinMealsPerDay] =
    useState<NonNullable<NutritionPart2Input["proteinMealsPerDay"]>>("3");
  const [producePortionsPerDay, setProducePortionsPerDay] =
    useState<NonNullable<NutritionPart2Input["producePortionsPerDay"]>>("3_4");
  const [liquidCaloriesPerWeek, setLiquidCaloriesPerWeek] =
    useState<NonNullable<NutritionPart2Input["liquidCaloriesPerWeek"]>>("almost_none");
  const [liquidCalorieType, setLiquidCalorieType] = useState<
    "sugar" | "alcohol" | "both"
  >("sugar");
  const [preferredMealsPerDay, setPreferredMealsPerDay] = useState<2 | 3 | 4 | 5>(3);
  const [eatingOutPerWeek, setEatingOutPerWeek] =
    useState<NonNullable<NutritionPart2Input["eatingOutPerWeek"]>>("1_3");
  const [cookingBarrier, setCookingBarrier] =
    useState<NonNullable<NutritionPart2Input["cookingBarrier"]>>("none");
  const [macroPreference, setMacroPreference] =
    useState<NonNullable<NutritionPart2Input["macroPreference"]>>("balanced");
  const [trackingStyle, setTrackingStyle] =
    useState<NonNullable<NutritionPart2Input["trackingStyle"]>>("flexible_numbers");
  const [pastDropoutReason, setPastDropoutReason] = useState<
    "" | "hunger" | "boredom" | "time_or_money" | "stress_emotions"
  >("");
  const [sleepHours, setSleepHours] =
    useState<NonNullable<NutritionPart2Input["sleepHours"]>>("6_7");

  const lockRef = useRef(false);

  const toggleRestriction = (value: FoodRestrictionType) => {
    setFoodRestrictions((prev) => {
      if (value === "none") {
        return ["none"];
      }
      const withoutNone = prev.filter((item) => item !== "none");
      if (withoutNone.includes(value)) {
        const next = withoutNone.filter((item) => item !== value);
        return next.length === 0 ? ["none"] : next;
      }
      return [...withoutNone, value];
    });
  };

  const handleAcceptConsent = () => {
    if (!consentChecked) {
      setError("Confirma el permiso para continuar con la evaluación local.");
      return;
    }
    setError(null);
    setConsentAcceptedAt(new Date().toISOString());
    setStep("part1");
  };

  const handleSubmitPart1 = (event: React.FormEvent) => {
    event.preventDefault();
    if (lockRef.current) {
      return;
    }
    lockRef.current = true;
    setError(null);
    try {
      const ageYears = parseNumber(ageInput);
      const heightCm = parseNumber(heightInput);
      const rawWeight = parseNumber(weightInput);
      const weightKg = normalizeBodyweightInput(
        Number.isFinite(rawWeight) ? rawWeight : Number.NaN,
        unit,
      );
      if (weightKg === null) {
        throw new RangeError("Introduce tu peso corporal actual.");
      }

      const basics: NutritionNumericBasics = { ageYears, heightCm, weightKg };
      const part1: NutritionPart1Input = {
        medicalCondition,
        weightMedication,
        eatingDisorderHistory,
        countingFeeling,
        scoffAnswers: countingFeeling === "guilt_or_anxiety" ? scoffAnswers : undefined,
        energySex,
        primaryGoal,
        weightTrend3m,
        weightLossIntentional:
          weightTrend3m === "lost" ? weightLossIntentional === "yes" : null,
        dailyActivity,
        resistanceDays,
        cardioVolume,
        cardioOver10h: cardioVolume === "over_5h" ? cardioOver10h === "yes" : false,
        dietPattern,
        foodRestrictions,
        severeAllergy:
          foodRestrictions.includes("allergy") ? severeAllergy === "yes" : false,
        excludedFoods: excludedFoodsText
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      };

      const result = evaluateNutritionAssessment(basics, part1);
      const nowIso = new Date().toISOString();
      const profile: LocalNutritionProfile = {
        ...result,
        consentAcceptedAt: consentAcceptedAt ?? nowIso,
        lastHealthReviewAt: nowIso,
        heightCm,
        hasPart2: false,
        adherenceCheck: null,
      };
      // Se guarda solo el resultado mínimo; nunca diagnósticos ni respuestas crudas de SCOFF.
      saveNutritionProfile(profile);
      setScoffAnswers([false, false, false, false, false]);

      if (
        result.mode === "blocked_no_logging" ||
        result.mode === "blocked_clinician_manual"
      ) {
        onComplete(profile);
        return;
      }

      setSavedBasics(basics);
      setSavedPart1(part1);
      setPart1Profile(profile);
      if (result.limits.hideNumbers) {
        setTrackingStyle(result.limits.allowFixedMenu ? "fixed_menu" : "portions_no_counting");
      } else if (!result.limits.allowFixedMenu && trackingStyle === "fixed_menu") {
        setTrackingStyle("flexible_numbers");
      }
      if (result.limits.noFastPace && pace === "fast") {
        setPace("normal");
      }
      setStep("part2");
    } catch (err) {
      setError(
        err instanceof RangeError
          ? err.message
          : "Revisa los datos numéricos e inténtalo de nuevo.",
      );
    } finally {
      lockRef.current = false;
    }
  };

  const handleSubmitPart2 = (event: React.FormEvent) => {
    event.preventDefault();
    if (lockRef.current || !savedBasics || !savedPart1 || !part1Profile) {
      return;
    }
    lockRef.current = true;
    setError(null);
    try {
      const part2: NutritionPart2Input = {
        pace,
        trainingExperience,
        proteinMealsPerDay,
        producePortionsPerDay,
        liquidCaloriesPerWeek,
        liquidCalorieType:
          liquidCaloriesPerWeek === "almost_none" ? null : liquidCalorieType,
        preferredMealsPerDay,
        eatingOutPerWeek,
        cookingBarrier,
        macroPreference,
        trackingStyle,
        pastDropoutReason: pastDropoutReason === "" ? null : pastDropoutReason,
        sleepHours,
      };
      const result = evaluateNutritionAssessment(savedBasics, savedPart1, part2);
      const profile: LocalNutritionProfile = {
        ...result,
        consentAcceptedAt: part1Profile.consentAcceptedAt,
        lastHealthReviewAt: new Date().toISOString(),
        heightCm: part1Profile.heightCm,
        hasPart2: true,
        adherenceCheck: null,
      };
      saveNutritionProfile(profile);
      onComplete(profile);
    } catch (err) {
      setError(
        err instanceof RangeError ? err.message : "No se pudo actualizar el plan.",
      );
    } finally {
      lockRef.current = false;
    }
  };

  return (
    <section
      aria-label="Evaluación nutricional guiada"
      className="rounded-2xl border border-border-strong bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Evaluación nutricional segura
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {step === "consent"
                ? "Paso previo · Permiso y privacidad local"
                : step === "part1"
                  ? "Parte 1 de 2 · 3 datos + 12 preguntas indispensables"
                  : "Parte 2 de 2 · 12 preguntas opcionales de adherencia"}
            </p>
          </div>
        </div>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>

      {step === "consent" ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm leading-relaxed text-foreground-secondary">
            Las preguntas de salud, medicación y relación con la comida son datos
            sensibles. IronLedger las procesa únicamente en este dispositivo para
            detectar si debe activar límites de seguridad o recomendar atención
            profesional. Solo se guarda el resultado mínimo (modo, límites y metas),
            no tus diagnósticos ni respuestas individuales.
          </p>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border-strong/70 bg-subtle px-3 py-2">
            <input
              type="checkbox"
              data-testid="nutrition-consent-checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-accent"
            />
            <span className="text-sm text-foreground">
              Entiendo y doy mi permiso para responder este filtro en mi dispositivo.
            </span>
          </label>
          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}
          <Button
            type="button"
            data-testid="accept-nutrition-consent-btn"
            onClick={handleAcceptConsent}
          >
            Continuar a la Parte 1
          </Button>
        </div>
      ) : null}

      {step === "part1" ? (
        <form onSubmit={handleSubmitPart1} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className={LABEL_CLASS}>Edad (años)</span>
              <input
                type="text"
                inputMode="numeric"
                required
                data-testid="assess-age-input"
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value)}
                placeholder="Ej. 30"
                className={INPUT_CLASS}
              />
            </label>
            <label className="block">
              <span className={LABEL_CLASS}>Estatura (cm)</span>
              <input
                type="text"
                inputMode="decimal"
                required
                data-testid="assess-height-input"
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
                placeholder="Ej. 178"
                className={INPUT_CLASS}
              />
            </label>
            <label className="block">
              <span className={LABEL_CLASS}>Peso actual ({unit})</span>
              <input
                type="text"
                inputMode="decimal"
                required
                data-testid="assess-weight-input"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder={unit === "kg" ? "Ej. 80" : "Ej. 176"}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={LABEL_CLASS}>
                1. ¿Tienes alguna de estas condiciones? (La alergia va en la 12)
              </span>
              <select
                data-testid="assess-medical-select"
                value={medicalCondition}
                onChange={(e) =>
                  setMedicalCondition(
                    e.target.value as NutritionPart1Input["medicalCondition"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="none">Ninguna de estas</option>
                <option value="pregnancy_lactation">Embarazo o lactancia</option>
                <option value="chronic_disease">
                  Diabetes, presión alta o enfermedad renal, hepática, cardíaca o intestinal
                </option>
                <option value="surgery_or_prescribed_diet">
                  Cirugía bariátrica, enfermedad grave o dieta indicada por un profesional
                </option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                2. ¿Usas algún medicamento que cambie tu peso, hambre o azúcar?
              </span>
              <select
                data-testid="assess-medication-select"
                value={weightMedication}
                onChange={(e) =>
                  setWeightMedication(
                    e.target.value as NutritionPart1Input["weightMedication"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="no">No</option>
                <option value="glp1_or_diabetes">
                  Sí, para bajar de peso o diabetes (ej. GLP-1 o insulina)
                </option>
                <option value="other_medication">
                  Sí, otro (ej. algunos antidepresivos o antipsicóticos)
                </option>
                <option value="unsure">No estoy seguro</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                3. ¿Has tenido trastorno alimentario, atracones, vómito o ayunos compensatorios?
              </span>
              <select
                data-testid="assess-ed-select"
                value={eatingDisorderHistory}
                onChange={(e) =>
                  setEatingDisorderHistory(
                    e.target.value as NutritionPart1Input["eatingDisorderHistory"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="no">No</option>
                <option value="yes">Sí</option>
                <option value="prefer_not_to_say">Prefiero no decirlo</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                4. ¿Qué sientes cuando cuentas o vigilas lo que comes?
              </span>
              <select
                data-testid="assess-feeling-select"
                value={countingFeeling}
                onChange={(e) =>
                  setCountingFeeling(
                    e.target.value as NutritionPart1Input["countingFeeling"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="nothing_bad">Nada malo</option>
                <option value="guilt_or_anxiety">A veces, culpa o ansiedad</option>
                <option value="severe_distress">Mucha angustia</option>
                <option value="never_tried">Nunca lo he hecho</option>
              </select>
            </label>
          </div>

          {countingFeeling === "guilt_or_anxiety" ? (
            <fieldset className="space-y-2 rounded-xl border border-warning/40 bg-warning-subtle/40 p-4">
              <legend className="text-xs font-semibold text-foreground">
                Cuestionario SCOFF validado en español (no se guardan respuestas)
              </legend>
              {SCOFF_QUESTIONS_ES.map((question, idx) => (
                <label
                  key={question}
                  className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground"
                >
                  <input
                    type="checkbox"
                    data-testid={`scoff-q${idx + 1}`}
                    checked={Boolean(scoffAnswers[idx])}
                    onChange={(e) =>
                      setScoffAnswers((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.checked : item)),
                      )
                    }
                    className="h-5 w-5 shrink-0 accent-accent"
                  />
                  <span>{question}</span>
                </label>
              ))}
            </fieldset>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={LABEL_CLASS}>
                5. ¿Qué dato uso para estimar tu gasto de energía?
              </span>
              <select
                data-testid="assess-sex-select"
                value={energySex}
                onChange={(e) =>
                  setEnergySex(e.target.value as NutritionPart1Input["energySex"])
                }
                className={INPUT_CLASS}
              >
                <option value="male">Hombre</option>
                <option value="female">Mujer</option>
                <option value="prefer_not_to_say">Prefiero no decirlo (punto medio)</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>6. ¿Qué quieres lograr primero?</span>
              <select
                data-testid="assess-goal-select"
                value={primaryGoal}
                onChange={(e) => setPrimaryGoal(e.target.value as NutritionGoal)}
                className={INPUT_CLASS}
              >
                <option value="fat_loss">Bajar grasa</option>
                <option value="muscle_gain">Subir masa muscular</option>
                <option value="recomp">Recomposición</option>
                <option value="maintain">Mantener mi peso y comer mejor</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                7. ¿Qué hizo tu peso en los últimos 3 meses?
              </span>
              <select
                data-testid="assess-trend-select"
                value={weightTrend3m}
                onChange={(e) =>
                  setWeightTrend3m(
                    e.target.value as NutritionPart1Input["weightTrend3m"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="stable">Siguió casi igual</option>
                <option value="gained">Subió</option>
                <option value="lost">Bajó</option>
                <option value="unknown">No sé</option>
              </select>
            </label>

            {weightTrend3m === "lost" ? (
              <label className="block">
                <span className={LABEL_CLASS}>7b. ¿Buscabas bajar de peso?</span>
                <select
                  data-testid="assess-loss-intentional-select"
                  value={weightLossIntentional}
                  onChange={(e) =>
                    setWeightLossIntentional(e.target.value as "yes" | "no")
                  }
                  className={INPUT_CLASS}
                >
                  <option value="yes">Sí</option>
                  <option value="no">No</option>
                </select>
              </label>
            ) : null}

            <label className="block">
              <span className={LABEL_CLASS}>
                8. ¿Cómo pasas la mayor parte del día (sin contar ejercicio)?
              </span>
              <select
                data-testid="assess-activity-select"
                value={dailyActivity}
                onChange={(e) =>
                  setDailyActivity(
                    e.target.value as NutritionPart1Input["dailyActivity"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="seated">Sentado</option>
                <option value="mixed">Un rato sentado y otro de pie</option>
                <option value="standing_walking">De pie o caminando</option>
                <option value="heavy_physical">Cargando o esfuerzo físico</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                9. ¿Cuántos días por semana entrenas con pesas?
              </span>
              <select
                data-testid="assess-resistance-select"
                value={resistanceDays}
                onChange={(e) =>
                  setResistanceDays(
                    e.target.value as NutritionPart1Input["resistanceDays"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="none">Ninguno todavía</option>
                <option value="1_2">1 o 2</option>
                <option value="3_4">3 o 4</option>
                <option value="5_plus">5 o más</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                10. ¿Cuánto cardio o deporte haces a la semana?
              </span>
              <select
                data-testid="assess-cardio-select"
                value={cardioVolume}
                onChange={(e) =>
                  setCardioVolume(
                    e.target.value as NutritionPart1Input["cardioVolume"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="under_30m">Nada, o menos de 30 minutos</option>
                <option value="30m_2h">De 30 minutos a menos de 2 horas</option>
                <option value="2_5h">De 2 a 5 horas</option>
                <option value="over_5h">Más de 5 horas</option>
              </select>
            </label>

            {cardioVolume === "over_5h" ? (
              <label className="block">
                <span className={LABEL_CLASS}>10b. ¿Son más de 10 horas?</span>
                <select
                  data-testid="assess-cardio-over10-select"
                  value={cardioOver10h}
                  onChange={(e) => setCardioOver10h(e.target.value as "yes" | "no")}
                  className={INPUT_CLASS}
                >
                  <option value="no">No</option>
                  <option value="yes">Sí</option>
                </select>
              </label>
            ) : null}

            <label className="block">
              <span className={LABEL_CLASS}>11. ¿Cómo comes?</span>
              <select
                data-testid="assess-diet-select"
                value={dietPattern}
                onChange={(e) =>
                  setDietPattern(
                    e.target.value as NutritionPart1Input["dietPattern"],
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="omnivore">De todo</option>
                <option value="pescatarian">Pescado sí, carne no</option>
                <option value="vegetarian">Vegetariano (huevo o lácteos)</option>
                <option value="vegan">Vegano</option>
              </select>
            </label>
          </div>

          <fieldset className="space-y-2 rounded-xl border border-border bg-subtle p-3">
            <legend className={LABEL_CLASS}>
              12. ¿Hay alimentos que no puedas o no quieras comer?
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  ["none", "No"],
                  ["preference_or_belief", "Sí, por gusto o creencias"],
                  ["intolerance", "Sí, me caen mal"],
                  ["allergy", "Sí, me dan alergia"],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-foreground"
                >
                  <input
                    type="checkbox"
                    checked={foodRestrictions.includes(value)}
                    onChange={() => toggleRestriction(value)}
                    className="h-5 w-5 shrink-0 accent-accent"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {foodRestrictions.includes("allergy") ? (
              <label className="block pt-1">
                <span className={LABEL_CLASS}>
                  12b. ¿Has tenido una reacción grave o te recetaron adrenalina?
                </span>
                <select
                  data-testid="assess-severe-allergy-select"
                  value={severeAllergy}
                  onChange={(e) => setSevereAllergy(e.target.value as "yes" | "no")}
                  className={INPUT_CLASS}
                >
                  <option value="no">No</option>
                  <option value="yes">Sí</option>
                </select>
              </label>
            ) : null}

            {!foodRestrictions.includes("none") ? (
              <label className="block pt-1">
                <span className={LABEL_CLASS}>
                  Alimentos excluidos (separados por coma)
                </span>
                <input
                  type="text"
                  data-testid="assess-excluded-foods-input"
                  value={excludedFoodsText}
                  onChange={(e) => setExcludedFoodsText(e.target.value)}
                  placeholder="Ej. cacahuate, marisco"
                  className={INPUT_CLASS}
                />
              </label>
            ) : null}
          </fieldset>

          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" data-testid="submit-assessment-part1-btn">
              Evaluar Parte 1
            </Button>
          </div>
        </form>
      ) : null}

      {step === "part2" && part1Profile ? (
        <form onSubmit={handleSubmitPart2} className="mt-4 space-y-4">
          <p className="text-sm text-foreground-secondary">
            Parte 1 guardada. Estas 12 preguntas opcionales afinan el ritmo, el reparto
            y las recomendaciones para que sea fácil mantener el plan.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {part1Profile.effectiveGoal === "fat_loss" ||
            part1Profile.effectiveGoal === "muscle_gain" ? (
              <label className="block">
                <span className={LABEL_CLASS}>13. ¿A qué ritmo quieres avanzar?</span>
                <select
                  data-testid="assess-pace-select"
                  value={pace}
                  onChange={(e) => setPace(e.target.value as NutritionPace)}
                  className={INPUT_CLASS}
                >
                  <option value="slow">Lento, cambios pequeños</option>
                  <option value="normal">Normal</option>
                  {!part1Profile.limits.noFastPace ? (
                    <option value="fast">Rápido, cambios grandes</option>
                  ) : null}
                </select>
              </label>
            ) : null}

            <label className="block">
              <span className={LABEL_CLASS}>
                14. ¿Cuánto llevas entrenando con pesas sin dejarlo?
              </span>
              <select
                value={trainingExperience}
                onChange={(e) =>
                  setTrainingExperience(
                    e.target.value as NonNullable<
                      NutritionPart2Input["trainingExperience"]
                    >,
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="under_6m">Menos de 6 meses</option>
                <option value="6m_2y">De 6 meses a 2 años</option>
                <option value="over_2y">Más de 2 años</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                15. ¿En cuántas comidas del día hay proteína?
              </span>
              <select
                value={proteinMealsPerDay}
                onChange={(e) =>
                  setProteinMealsPerDay(
                    e.target.value as NonNullable<
                      NutritionPart2Input["proteinMealsPerDay"]
                    >,
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="0_1">Ninguna o 1</option>
                <option value="2">2</option>
                <option value="3">3</option>
                <option value="4_plus">4 o más</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                16. ¿Cuántas porciones de fruta y verdura comes al día?
              </span>
              <select
                value={producePortionsPerDay}
                onChange={(e) =>
                  setProducePortionsPerDay(
                    e.target.value as NonNullable<
                      NutritionPart2Input["producePortionsPerDay"]
                    >,
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="0_1">Ninguna o 1</option>
                <option value="2">2</option>
                <option value="3_4">3 o 4</option>
                <option value="5_plus">5 o más</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                17. ¿Cuántas bebidas con azúcar o alcohol tomas a la semana?
              </span>
              <select
                value={liquidCaloriesPerWeek}
                onChange={(e) =>
                  setLiquidCaloriesPerWeek(
                    e.target.value as NonNullable<
                      NutritionPart2Input["liquidCaloriesPerWeek"]
                    >,
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="almost_none">Casi ninguna</option>
                <option value="1_3">De 1 a 3</option>
                <option value="4_7">De 4 a 7</option>
                <option value="over_7">Más de 7</option>
              </select>
            </label>

            {liquidCaloriesPerWeek !== "almost_none" ? (
              <label className="block">
                <span className={LABEL_CLASS}>17b. ¿Cuáles tomas?</span>
                <select
                  value={liquidCalorieType}
                  onChange={(e) =>
                    setLiquidCalorieType(
                      e.target.value as "sugar" | "alcohol" | "both",
                    )
                  }
                  className={INPUT_CLASS}
                >
                  <option value="sugar">Con azúcar</option>
                  <option value="alcohol">Con alcohol</option>
                  <option value="both">Las dos</option>
                </select>
              </label>
            ) : null}

            <label className="block">
              <span className={LABEL_CLASS}>
                18. ¿Cuántas veces al día te acomoda comer?
              </span>
              <select
                value={preferredMealsPerDay}
                onChange={(e) =>
                  setPreferredMealsPerDay(Number(e.target.value) as 2 | 3 | 4 | 5)
                }
                className={INPUT_CLASS}
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
                <option value={5}>5 o más</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                19. ¿Cuántas veces por semana comes fuera o a domicilio?
              </span>
              <select
                value={eatingOutPerWeek}
                onChange={(e) =>
                  setEatingOutPerWeek(
                    e.target.value as NonNullable<
                      NutritionPart2Input["eatingOutPerWeek"]
                    >,
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="almost_never">Casi nunca</option>
                <option value="1_3">De 1 a 3</option>
                <option value="4_6">De 4 a 6</option>
                <option value="7_plus">7 o más</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>20. ¿Qué te complica más cocinar?</span>
              <select
                value={cookingBarrier}
                onChange={(e) =>
                  setCookingBarrier(
                    e.target.value as NonNullable<
                      NutritionPart2Input["cookingBarrier"]
                    >,
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="none">Nada, cocino sin problema</option>
                <option value="time">El tiempo</option>
                <option value="money">El dinero</option>
                <option value="dont_know">No sé cocinar</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>21. ¿Qué prefieres comer más?</span>
              <select
                value={macroPreference}
                onChange={(e) =>
                  setMacroPreference(
                    e.target.value as NonNullable<
                      NutritionPart2Input["macroPreference"]
                    >,
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="balanced">De todo un poco</option>
                <option value="carbs">Arroz, tortilla, pan y fruta</option>
                <option value="fats">Aguacate, nueces y queso</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>22. ¿Cómo quieres seguir tu dieta?</span>
              <select
                data-testid="assess-style-select"
                value={trackingStyle}
                onChange={(e) =>
                  setTrackingStyle(
                    e.target.value as NonNullable<
                      NutritionPart2Input["trackingStyle"]
                    >,
                  )
                }
                className={INPUT_CLASS}
              >
                {part1Profile.limits.allowFixedMenu ? (
                  <option value="fixed_menu">Con un menú fijo</option>
                ) : null}
                {!part1Profile.limits.hideNumbers ? (
                  <option value="flexible_numbers">Elijo yo y registro mis números</option>
                ) : null}
                <option value="portions_no_counting">Por porciones, sin contar</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>
                23. ¿Qué te ha hecho dejar una dieta? (opcional)
              </span>
              <select
                value={pastDropoutReason}
                onChange={(e) =>
                  setPastDropoutReason(
                    e.target.value as
                      | ""
                      | "hunger"
                      | "boredom"
                      | "time_or_money"
                      | "stress_emotions",
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="">Prefiero saltarla</option>
                <option value="hunger">El hambre</option>
                <option value="boredom">Me aburrió o no me gustaba</option>
                <option value="time_or_money">No tuve tiempo o dinero</option>
                <option value="stress_emotions">Comí por estrés o emociones</option>
              </select>
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>24. ¿Cuánto duermes normalmente?</span>
              <select
                value={sleepHours}
                onChange={(e) =>
                  setSleepHours(
                    e.target.value as NonNullable<NutritionPart2Input["sleepHours"]>,
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="under_6">Menos de 6 horas</option>
                <option value="6_7">De 6 a 7 horas</option>
                <option value="over_7">Más de 7 horas</option>
              </select>
            </label>
          </div>

          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" data-testid="submit-assessment-part2-btn">
              Guardar Parte 2 y ver plan
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onComplete(part1Profile)}
            >
              Finalizar con Parte 1
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
