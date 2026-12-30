/**
 * Motor puro de evaluación nutricional y guardarraíles de seguridad basados en evidencia
 * (sin React ni almacenamiento). Nunca almacena diagnósticos ni respuestas crudas de SCOFF.
 */

export const SCOFF_QUESTIONS_ES = [
  "¿Se provoca el vómito porque se siente muy lleno/a?",
  "¿Le preocupa haber perdido el control sobre la cantidad de comida que ingiere?",
  "¿Ha perdido recientemente más de 6 kg en un periodo de 3 meses?",
  "¿Cree que está gordo/a aunque los demás digan que está demasiado delgado/a?",
  "¿Diría que la comida domina su vida?",
] as const;

export const SAFETY_MESSAGES = {
  clinicianManual:
    "Con lo que marcaste, tu dieta la debe decidir tu médico o nutriólogo. Aquí puedes registrar lo que te indique.",
  eatingDisorderOrDistress:
    "Gracias por decirlo. Contar no es la mejor ayuda ahora. Habla con un médico o con un profesional de salud mental.",
  underAgeOrLowBmi:
    "Por tu seguridad, esta app no puede armarte una dieta. Habla con un médico o nutriólogo.",
} as const;

export type NutritionGoal = "fat_loss" | "muscle_gain" | "recomp" | "maintain";
export type NutritionPace = "slow" | "normal" | "fast";
export type FoodRestrictionType =
  | "none"
  | "preference_or_belief"
  | "intolerance"
  | "allergy";

export interface NutritionNumericBasics {
  ageYears: number;
  heightCm: number;
  weightKg: number;
}

export interface NutritionPart1Input {
  medicalCondition:
    | "none"
    | "pregnancy_lactation"
    | "chronic_disease"
    | "surgery_or_prescribed_diet";
  weightMedication: "no" | "glp1_or_diabetes" | "other_medication" | "unsure";
  eatingDisorderHistory: "no" | "yes" | "prefer_not_to_say";
  countingFeeling:
    | "nothing_bad"
    | "guilt_or_anxiety"
    | "severe_distress"
    | "never_tried";
  scoffAnswers?: readonly boolean[];
  energySex: "male" | "female" | "prefer_not_to_say";
  primaryGoal: NutritionGoal;
  weightTrend3m: "stable" | "gained" | "lost" | "unknown";
  weightLossIntentional?: boolean | null;
  dailyActivity: "seated" | "mixed" | "standing_walking" | "heavy_physical";
  resistanceDays: "none" | "1_2" | "3_4" | "5_plus";
  cardioVolume: "under_30m" | "30m_2h" | "2_5h" | "over_5h";
  cardioOver10h?: boolean;
  dietPattern: "omnivore" | "pescatarian" | "vegetarian" | "vegan";
  foodRestrictions: readonly FoodRestrictionType[];
  severeAllergy?: boolean;
  excludedFoods?: readonly string[];
}

export interface NutritionPart2Input {
  pace?: NutritionPace;
  trainingExperience?: "under_6m" | "6m_2y" | "over_2y";
  proteinMealsPerDay?: "0_1" | "2" | "3" | "4_plus";
  producePortionsPerDay?: "0_1" | "2" | "3_4" | "5_plus";
  liquidCaloriesPerWeek?: "almost_none" | "1_3" | "4_7" | "over_7";
  liquidCalorieType?: "sugar" | "alcohol" | "both" | null;
  preferredMealsPerDay?: 2 | 3 | 4 | 5;
  eatingOutPerWeek?: "almost_never" | "1_3" | "4_6" | "7_plus";
  cookingBarrier?: "time" | "money" | "dont_know" | "none";
  macroPreference?: "carbs" | "balanced" | "fats";
  trackingStyle?: "fixed_menu" | "flexible_numbers" | "portions_no_counting";
  pastDropoutReason?: "hunger" | "boredom" | "time_or_money" | "stress_emotions" | null;
  sleepHours?: "under_6" | "6_7" | "over_7";
}

export type NutritionGuardrailMode =
  | "blocked_no_logging"
  | "blocked_clinician_manual"
  | "portions_only"
  | "full_targets";

export type NutritionBlockReason =
  | "under_18"
  | "low_bmi"
  | "ed_or_distress"
  | "medical_or_medication"
  | "unintentional_weight_loss"
  | null;

export interface NutritionLimits {
  noDeficit: boolean;
  noFastPace: boolean;
  hideNumbers: boolean;
  allowFixedMenu: boolean;
  allowLogging: boolean;
  allowAutoTargets: boolean;
}

export interface NutritionTargets {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  mealsPerDay: number;
}

export interface NutritionPortionGuide {
  proteinPalms: number;
  produceFists: number;
  carbCuppedHands: number;
  fatThumbs: number;
  mealsPerDay: number;
}

export interface NutritionAssessmentResult {
  bmi: number;
  mode: NutritionGuardrailMode;
  blockReason: NutritionBlockReason;
  safetyMessage: string | null;
  limits: NutritionLimits;
  effectiveGoal: NutritionGoal;
  effectivePace: NutritionPace;
  bmrKcal: number | null;
  tdeeKcal: number | null;
  targets: NutritionTargets | null;
  portions: NutritionPortionGuide | null;
  recommendations: string[];
  excludedFoods: string[];
}

export const NUTRITION_GOAL_LABELS: Record<NutritionGoal, string> = {
  fat_loss: "Bajar grasa",
  muscle_gain: "Subir masa muscular",
  recomp: "Recomposición",
  maintain: "Mantener peso",
};

export const NUTRITION_PACE_LABELS: Record<NutritionPace, string> = {
  slow: "Lento",
  normal: "Normal",
  fast: "Rápido",
};

const PAL_BY_ACTIVITY: Record<NutritionPart1Input["dailyActivity"], number> = {
  seated: 1.25,
  mixed: 1.38,
  standing_walking: 1.52,
  heavy_physical: 1.68,
};

const RESISTANCE_KCAL_BY_DAYS: Record<NutritionPart1Input["resistanceDays"], number> = {
  none: 0,
  "1_2": 60,
  "3_4": 125,
  "5_plus": 190,
};

const FAT_LOSS_DELTA_BY_PACE: Record<NutritionPace, number> = {
  slow: -275,
  normal: -450,
  fast: -600,
};

const MUSCLE_GAIN_DELTA_BY_PACE: Record<NutritionPace, number> = {
  slow: 150,
  normal: 250,
  fast: 375,
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeBmi(weightKg: number, heightCm: number): number {
  const meters = heightCm / 100;
  return round1(weightKg / (meters * meters));
}

function assertBasics(basics: NutritionNumericBasics): void {
  if (!Number.isFinite(basics.ageYears) || basics.ageYears < 10 || basics.ageYears > 120) {
    throw new RangeError("La edad debe estar entre 10 y 120 años.");
  }
  if (!Number.isFinite(basics.heightCm) || basics.heightCm < 110 || basics.heightCm > 240) {
    throw new RangeError("La estatura debe estar entre 110 y 240 cm.");
  }
  if (!Number.isFinite(basics.weightKg) || basics.weightKg < 20 || basics.weightKg > 400) {
    throw new RangeError("El peso corporal debe estar entre 20 y 400 kg.");
  }
}

function normalizeExcludedFoods(foods: readonly string[] | undefined): string[] {
  if (!foods) {
    return [];
  }
  const unique = new Set<string>();
  for (const item of foods) {
    const clean = item.trim();
    if (clean) {
      unique.add(clean);
    }
  }
  return Array.from(unique);
}

function buildBlockedResult(
  bmi: number,
  mode: "blocked_no_logging" | "blocked_clinician_manual",
  blockReason: Exclude<NutritionBlockReason, null>,
  safetyMessage: string,
  allowLogging: boolean,
  excludedFoods: string[],
  effectiveGoal: NutritionGoal,
  effectivePace: NutritionPace,
): NutritionAssessmentResult {
  return {
    bmi,
    mode,
    blockReason,
    safetyMessage,
    limits: {
      noDeficit: true,
      noFastPace: true,
      hideNumbers: !allowLogging,
      allowFixedMenu: false,
      allowLogging,
      allowAutoTargets: false,
    },
    effectiveGoal,
    effectivePace,
    bmrKcal: null,
    tdeeKcal: null,
    targets: null,
    portions: null,
    recommendations: [],
    excludedFoods,
  };
}

/**
 * Evalúa seguridad, gasto energético estimado (Mifflin-St Jeor 1990), metas o guía
 * de porciones sin números y recomendaciones de adherencia.
 */
export function evaluateNutritionAssessment(
  basics: NutritionNumericBasics,
  part1: NutritionPart1Input,
  part2?: NutritionPart2Input,
): NutritionAssessmentResult {
  assertBasics(basics);
  const bmi = computeBmi(basics.weightKg, basics.heightCm);
  const excludedFoods = normalizeExcludedFoods(part1.excludedFoods);
  const requestedPace: NutritionPace = part2?.pace ?? "normal";

  // 1. Bloqueos duros por seguridad (en orden de prioridad)
  if (basics.ageYears < 18) {
    return buildBlockedResult(
      bmi,
      "blocked_no_logging",
      "under_18",
      SAFETY_MESSAGES.underAgeOrLowBmi,
      false,
      excludedFoods,
      part1.primaryGoal,
      "normal",
    );
  }

  const scoffYesCount =
    part1.countingFeeling === "guilt_or_anxiety"
      ? (part1.scoffAnswers ?? []).filter(Boolean).length
      : 0;

  if (
    part1.eatingDisorderHistory === "yes" ||
    part1.countingFeeling === "severe_distress" ||
    scoffYesCount >= 2
  ) {
    return buildBlockedResult(
      bmi,
      "blocked_no_logging",
      "ed_or_distress",
      SAFETY_MESSAGES.eatingDisorderOrDistress,
      false,
      excludedFoods,
      part1.primaryGoal,
      "normal",
    );
  }

  if (bmi < 18.5) {
    return buildBlockedResult(
      bmi,
      "blocked_no_logging",
      "low_bmi",
      SAFETY_MESSAGES.underAgeOrLowBmi,
      false,
      excludedFoods,
      part1.primaryGoal,
      "normal",
    );
  }

  if (part1.medicalCondition !== "none" || part1.weightMedication !== "no") {
    return buildBlockedResult(
      bmi,
      "blocked_clinician_manual",
      "medical_or_medication",
      SAFETY_MESSAGES.clinicianManual,
      true,
      excludedFoods,
      part1.primaryGoal,
      "normal",
    );
  }

  if (part1.weightTrend3m === "lost" && part1.weightLossIntentional === false) {
    return buildBlockedResult(
      bmi,
      "blocked_clinician_manual",
      "unintentional_weight_loss",
      SAFETY_MESSAGES.clinicianManual,
      true,
      excludedFoods,
      part1.primaryGoal,
      "normal",
    );
  }

  // 2. Límites de prudencia (permiten continuar con ajustes)
  const cardioOver10h = part1.cardioVolume === "over_5h" && Boolean(part1.cardioOver10h);
  const noDeficit =
    cardioOver10h || part1.eatingDisorderHistory === "prefer_not_to_say" || bmi < 20;
  const noFastPace =
    part1.cardioVolume === "over_5h" ||
    part1.countingFeeling === "guilt_or_anxiety" ||
    basics.ageYears >= 65;
  const hideNumbers =
    part1.eatingDisorderHistory === "prefer_not_to_say" ||
    part1.countingFeeling === "guilt_or_anxiety" ||
    part2?.trackingStyle === "portions_no_counting";
  const severeAllergy =
    part1.foodRestrictions.includes("allergy") && Boolean(part1.severeAllergy);
  const allowFixedMenu = !severeAllergy;

  const effectiveGoal: NutritionGoal =
    noDeficit && part1.primaryGoal === "fat_loss" ? "maintain" : part1.primaryGoal;
  const effectivePace: NutritionPace =
    noFastPace && requestedPace === "fast" ? "normal" : requestedPace;

  // 3. Ecuación de Mifflin-St Jeor (1990) con punto medio para "prefiero no decirlo"
  const sexOffset =
    part1.energySex === "male" ? 5 : part1.energySex === "female" ? -161 : -78;
  const bmrKcal = Math.round(
    10 * basics.weightKg + 6.25 * basics.heightCm - 5 * basics.ageYears + sexOffset,
  );

  const cardioKcal =
    part1.cardioVolume === "under_30m"
      ? 0
      : part1.cardioVolume === "30m_2h"
        ? 70
        : part1.cardioVolume === "2_5h"
          ? 180
          : cardioOver10h
            ? 500
            : 320;

  const tdeeKcal = Math.round(
    bmrKcal * PAL_BY_ACTIVITY[part1.dailyActivity] +
      RESISTANCE_KCAL_BY_DAYS[part1.resistanceDays] +
      cardioKcal,
  );

  // 4. Calorías objetivo según meta y ritmo
  let rawTargetKcal = tdeeKcal;
  if (effectiveGoal === "recomp") {
    rawTargetKcal = noDeficit ? tdeeKcal : tdeeKcal - 125;
  } else if (effectiveGoal === "fat_loss") {
    const floorKcal = Math.max(1200, Math.round(bmrKcal * 1.05));
    rawTargetKcal = Math.max(floorKcal, tdeeKcal + FAT_LOSS_DELTA_BY_PACE[effectivePace]);
  } else if (effectiveGoal === "muscle_gain") {
    rawTargetKcal = tdeeKcal + MUSCLE_GAIN_DELTA_BY_PACE[effectivePace];
  }
  const roundedTargetKcal = Math.round(rawTargetKcal / 10) * 10;

  // 5. Proteína usando peso de referencia cuando IMC >= 30 (Aragon 2026)
  const heightM = basics.heightCm / 100;
  const idealKg = 25 * heightM * heightM;
  const proteinRefKg =
    bmi >= 30 ? idealKg + 0.25 * (basics.weightKg - idealKg) : basics.weightKg;

  let proteinPerKg = part1.resistanceDays === "none" ? 1.2 : 1.7;
  if (
    effectiveGoal === "fat_loss" &&
    part1.resistanceDays !== "none" &&
    (part2?.trainingExperience === "6m_2y" || part2?.trainingExperience === "over_2y")
  ) {
    proteinPerKg = 2.0;
  }
  if (part1.dietPattern === "vegan" && part1.resistanceDays !== "none") {
    proteinPerKg = Math.max(proteinPerKg, 1.9);
  }
  const proteinG = Math.round(proteinRefKg * proteinPerKg);

  // 6. Grasas y carbohidratos reconciliados exactamente con kcal totales
  const baseFatRatio =
    part2?.macroPreference === "carbs"
      ? 0.25
      : part2?.macroPreference === "fats"
        ? 0.35
        : 0.3;
  const highCardio = part1.cardioVolume === "2_5h" || part1.cardioVolume === "over_5h";
  const adjustedFatRatio = highCardio ? Math.max(0.22, baseFatRatio - 0.03) : baseFatRatio;
  const minFatG = Math.round(proteinRefKg * 0.7);
  const fatG = Math.max(minFatG, Math.round((roundedTargetKcal * adjustedFatRatio) / 9));
  const carbsG = Math.max(50, Math.round((roundedTargetKcal - proteinG * 4 - fatG * 9) / 4));
  const kcal = proteinG * 4 + carbsG * 4 + fatG * 9;

  const mealsPerDay = part2?.preferredMealsPerDay ?? 3;
  const targets: NutritionTargets = { kcal, proteinG, carbsG, fatG, mealsPerDay };
  const portions: NutritionPortionGuide = {
    proteinPalms: Math.max(3, Math.round(proteinG / 28)),
    produceFists: Math.max(4, Math.min(8, part2?.producePortionsPerDay === "0_1" ? 3 : 5)),
    carbCuppedHands: Math.max(2, Math.round(carbsG / 35)),
    fatThumbs: Math.max(3, Math.round(fatG / 12)),
    mealsPerDay,
  };

  // 7. Recomendaciones prácticas derivadas
  const recommendations: string[] = [];

  if (noDeficit) {
    recommendations.push(
      "Límite activo sin recorte calórico: se prioriza mantener energía para proteger salud y recuperación.",
    );
  }
  if (noFastPace) {
    recommendations.push(
      "Ritmo rápido desactivado por prudencia: se recomiendan ajustes graduales y sostenibles.",
    );
  }
  if (severeAllergy) {
    recommendations.push(
      "Alergia grave reportada: no se sugieren menús fijos; elige alimentos que ya sabes seguros y excluye por completo tus alérgenos.",
    );
  }
  if (bmi >= 30) {
    recommendations.push(
      "La meta de proteína usa un peso de referencia ajustado para evitar sobreestimar gramos diarios.",
    );
  }
  if (part1.dietPattern === "vegan" && part1.resistanceDays !== "none") {
    recommendations.push(
      "Con dieta vegana y pesas se ajustó la proteína al alza; prioriza soya, tofu, tempeh y legumbres combinadas.",
    );
  }
  if (part2?.sleepHours === "under_6") {
    recommendations.push(
      "Duermes menos de 6 h: prioriza sumar ~1 hora de sueño antes de recortar más calorías.",
    );
  }
  if (part2?.proteinMealsPerDay === "0_1" || part2?.proteinMealsPerDay === "2") {
    recommendations.push(
      "Reparte tu proteína en al menos 3 comidas al día (pollo, pescado, huevo, lácteos, frijol, lenteja o tofu).",
    );
  }
  if (part2?.producePortionsPerDay === "0_1" || part2?.producePortionsPerDay === "2") {
    recommendations.push(
      "Suma 1 a 2 porciones extra de fruta o verdura al día de forma progresiva para mejorar calidad y saciedad.",
    );
  }
  if (
    part2?.liquidCaloriesPerWeek &&
    part2.liquidCaloriesPerWeek !== "almost_none"
  ) {
    if (part2.liquidCalorieType === "alcohol" || part2.liquidCalorieType === "both") {
      recommendations.push(
        "El alcohol aporta energía aparte de proteína, carbohidratos y grasa; considéralo fuera de tus macros si deseas un margen realista.",
      );
    } else {
      recommendations.push(
        "Cambiar bebidas azucaradas por opciones sin calorías suele facilitar la adherencia sin añadir hambre.",
      );
    }
  }
  if (part2?.eatingOutPerWeek === "4_6" || part2?.eatingOutPerWeek === "7_plus") {
    recommendations.push(
      "Al comer fuera con frecuencia, reserva margen energético esos días y prioriza platos con proteína magra y guarnición vegetal.",
    );
  }
  if (part2?.cookingBarrier === "time") {
    recommendations.push("Prioriza preparaciones rápidas por lotes para ahorrar tiempo entre semana.");
  } else if (part2?.cookingBarrier === "money") {
    recommendations.push(
      "Apóyate en básicos económicos con buena proteína: huevo, legumbres, atún, pollo y avena, con lista del súper previa.",
    );
  } else if (part2?.cookingBarrier === "dont_know") {
    recommendations.push(
      "Usa platos simples de armado directo (proteína base + cereal/tubérculo + verdura) sin recetas complejas.",
    );
  }
  if (part2?.pastDropoutReason === "hunger") {
    recommendations.push("Si el hambre frenó dietas previas, sube volumen vegetal, fibra y agua antes de bajar kcal.");
  } else if (part2?.pastDropoutReason === "boredom") {
    recommendations.push("Rota condimentos y 2–3 fuentes proteicas semanales para evitar monotonía.");
  } else if (part2?.pastDropoutReason === "time_or_money") {
    recommendations.push("Prepara 2–3 comidas base repetibles y económicas para reducir fricción diaria.");
  } else if (part2?.pastDropoutReason === "stress_emotions") {
    recommendations.push(
      "Si el estrés suele influir al comer, evita recortes rígidos y apoya tus hábitos con descanso y pausas breves.",
    );
  }

  recommendations.push(
    "Punto de partida orientativo: revisa tu peso semanal al despertar, evalúa adherencia cada 2 semanas y actualiza salud o medicamentos cada mes.",
  );

  return {
    bmi,
    mode: hideNumbers ? "portions_only" : "full_targets",
    blockReason: null,
    safetyMessage: null,
    limits: {
      noDeficit,
      noFastPace,
      hideNumbers,
      allowFixedMenu,
      allowLogging: true,
      allowAutoTargets: !hideNumbers,
    },
    effectiveGoal,
    effectivePace,
    bmrKcal,
    tdeeKcal,
    targets,
    portions,
    recommendations,
    excludedFoods,
  };
}

/**
 * Recalcula el IMC cuando se guarda un nuevo peso corporal.
 * Si cae bajo 18.5 bloquea registro y metas; bajo 20 desactiva déficits.
 */
export function reevaluateNutritionProfileForWeight<
  T extends NutritionAssessmentResult & { heightCm: number },
>(profile: T, latestWeightKg: number): T {
  const newBmi = computeBmi(latestWeightKg, profile.heightCm);

  if (newBmi < 18.5) {
    return {
      ...profile,
      bmi: newBmi,
      mode: "blocked_no_logging",
      blockReason: "low_bmi",
      safetyMessage: SAFETY_MESSAGES.underAgeOrLowBmi,
      limits: {
        ...profile.limits,
        noDeficit: true,
        noFastPace: true,
        hideNumbers: true,
        allowFixedMenu: false,
        allowLogging: false,
        allowAutoTargets: false,
      },
      bmrKcal: null,
      tdeeKcal: null,
      targets: null,
      portions: null,
      recommendations: [],
    };
  }

  if (newBmi < 20 && !profile.limits.noDeficit) {
    const clampedGoal: NutritionGoal =
      profile.effectiveGoal === "fat_loss" ? "maintain" : profile.effectiveGoal;
    return {
      ...profile,
      bmi: newBmi,
      effectiveGoal: clampedGoal,
      limits: {
        ...profile.limits,
        noDeficit: true,
      },
      recommendations: [
        "Tu IMC bajó de 20: se desactivó el recorte calórico por prudencia.",
        ...profile.recommendations,
      ],
    };
  }

  return {
    ...profile,
    bmi: newBmi,
  };
}
