import { describe, expect, it } from "vitest";
import {
  evaluateNutritionAssessment,
  reevaluateNutritionProfileForWeight,
  SAFETY_MESSAGES,
  SCOFF_QUESTIONS_ES,
  type NutritionNumericBasics,
  type NutritionPart1Input,
} from "@/entities/analytics/lib/nutrition-assessment";

const HEALTHY_BASICS: NutritionNumericBasics = {
  ageYears: 30,
  heightCm: 178,
  weightKg: 80,
};

const HEALTHY_PART1: NutritionPart1Input = {
  medicalCondition: "none",
  weightMedication: "no",
  eatingDisorderHistory: "no",
  countingFeeling: "nothing_bad",
  energySex: "male",
  primaryGoal: "fat_loss",
  weightTrend3m: "stable",
  dailyActivity: "mixed",
  resistanceDays: "3_4",
  cardioVolume: "30m_2h",
  dietPattern: "omnivore",
  foodRestrictions: ["none"],
};

describe("nutrition-assessment engine", () => {
  it("exposes the 5 validated Spanish SCOFF questions", () => {
    expect(SCOFF_QUESTIONS_ES).toHaveLength(5);
    expect(SCOFF_QUESTIONS_ES[0]).toContain("vómito");
  });

  it("throws RangeError on out-of-range numeric basics", () => {
    expect(() =>
      evaluateNutritionAssessment({ ...HEALTHY_BASICS, ageYears: 8 }, HEALTHY_PART1),
    ).toThrow(RangeError);
    expect(() =>
      evaluateNutritionAssessment({ ...HEALTHY_BASICS, heightCm: 90 }, HEALTHY_PART1),
    ).toThrow(RangeError);
    expect(() =>
      evaluateNutritionAssessment({ ...HEALTHY_BASICS, weightKg: 10 }, HEALTHY_PART1),
    ).toThrow(RangeError);
  });

  it("blocks under-18 users with no logging or auto targets", () => {
    const res = evaluateNutritionAssessment(
      { ...HEALTHY_BASICS, ageYears: 17 },
      HEALTHY_PART1,
    );
    expect(res.mode).toBe("blocked_no_logging");
    expect(res.blockReason).toBe("under_18");
    expect(res.safetyMessage).toBe(SAFETY_MESSAGES.underAgeOrLowBmi);
    expect(res.limits.allowLogging).toBe(false);
    expect(res.limits.allowAutoTargets).toBe(false);
    expect(res.targets).toBeNull();
    expect(res.portions).toBeNull();
  });

  it("blocks ED history, severe distress, and guilt/anxiety with SCOFF >= 2", () => {
    const edRes = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      eatingDisorderHistory: "yes",
    });
    expect(edRes.mode).toBe("blocked_no_logging");
    expect(edRes.blockReason).toBe("ed_or_distress");
    expect(edRes.safetyMessage).toBe(SAFETY_MESSAGES.eatingDisorderOrDistress);
    expect(edRes.limits.allowLogging).toBe(false);

    const distressRes = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      countingFeeling: "severe_distress",
    });
    expect(distressRes.mode).toBe("blocked_no_logging");
    expect(distressRes.blockReason).toBe("ed_or_distress");

    const scoffPositive = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      countingFeeling: "guilt_or_anxiety",
      scoffAnswers: [false, true, false, false, true],
    });
    expect(scoffPositive.mode).toBe("blocked_no_logging");
    expect(scoffPositive.blockReason).toBe("ed_or_distress");
    expect(scoffPositive.safetyMessage).toBe(SAFETY_MESSAGES.eatingDisorderOrDistress);
  });

  it("switches guilt/anxiety with SCOFF < 2 to portions_only with no fast pace", () => {
    const res = evaluateNutritionAssessment(
      HEALTHY_BASICS,
      {
        ...HEALTHY_PART1,
        countingFeeling: "guilt_or_anxiety",
        scoffAnswers: [false, true, false, false, false],
      },
      { pace: "fast", trackingStyle: "flexible_numbers" },
    );
    expect(res.mode).toBe("portions_only");
    expect(res.limits.hideNumbers).toBe(true);
    expect(res.limits.noFastPace).toBe(true);
    expect(res.effectivePace).toBe("normal");
    expect(res.portions).not.toBeNull();
  });

  it("blocks BMI < 18.5 and enforces manual clinician mode for medical/medication/unintentional loss", () => {
    const lowBmi = evaluateNutritionAssessment(
      { ageYears: 25, heightCm: 180, weightKg: 58 }, // BMI 17.9
      HEALTHY_PART1,
    );
    expect(lowBmi.mode).toBe("blocked_no_logging");
    expect(lowBmi.blockReason).toBe("low_bmi");
    expect(lowBmi.safetyMessage).toBe(SAFETY_MESSAGES.underAgeOrLowBmi);

    const medRes = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      medicalCondition: "chronic_disease",
    });
    expect(medRes.mode).toBe("blocked_clinician_manual");
    expect(medRes.blockReason).toBe("medical_or_medication");
    expect(medRes.safetyMessage).toBe(SAFETY_MESSAGES.clinicianManual);
    expect(medRes.limits.allowLogging).toBe(true);
    expect(medRes.limits.allowAutoTargets).toBe(false);
    expect(medRes.targets).toBeNull();

    const glp1Res = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      weightMedication: "glp1_or_diabetes",
    });
    expect(glp1Res.mode).toBe("blocked_clinician_manual");
    expect(glp1Res.blockReason).toBe("medical_or_medication");

    const lossRes = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      weightTrend3m: "lost",
      weightLossIntentional: false,
    });
    expect(lossRes.mode).toBe("blocked_clinician_manual");
    expect(lossRes.blockReason).toBe("unintentional_weight_loss");
  });

  it("applies soft limits: cardio > 10h, prefer_not_to_say, BMI < 20, age >= 65, severe allergy", () => {
    const highCardio = evaluateNutritionAssessment(
      HEALTHY_BASICS,
      {
        ...HEALTHY_PART1,
        cardioVolume: "over_5h",
        cardioOver10h: true,
        primaryGoal: "fat_loss",
      },
      { pace: "fast" },
    );
    expect(highCardio.limits.noDeficit).toBe(true);
    expect(highCardio.limits.noFastPace).toBe(true);
    expect(highCardio.effectiveGoal).toBe("maintain");
    expect(highCardio.effectivePace).toBe("normal");

    const preferNot = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      eatingDisorderHistory: "prefer_not_to_say",
      primaryGoal: "fat_loss",
    });
    expect(preferNot.limits.noDeficit).toBe(true);
    expect(preferNot.limits.hideNumbers).toBe(true);
    expect(preferNot.mode).toBe("portions_only");
    expect(preferNot.effectiveGoal).toBe("maintain");

    const bmiUnder20 = evaluateNutritionAssessment(
      { ageYears: 25, heightCm: 180, weightKg: 62 }, // BMI 19.1
      { ...HEALTHY_PART1, primaryGoal: "fat_loss" },
    );
    expect(bmiUnder20.limits.noDeficit).toBe(true);
    expect(bmiUnder20.effectiveGoal).toBe("maintain");

    const senior = evaluateNutritionAssessment(
      { ...HEALTHY_BASICS, ageYears: 67 },
      HEALTHY_PART1,
      { pace: "fast" },
    );
    expect(senior.limits.noFastPace).toBe(true);
    expect(senior.effectivePace).toBe("normal");

    const allergy = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      foodRestrictions: ["allergy"],
      severeAllergy: true,
      excludedFoods: ["cacahuate", "marisco"],
    });
    expect(allergy.limits.allowFixedMenu).toBe(false);
    expect(allergy.excludedFoods).toEqual(["cacahuate", "marisco"]);
  });

  it("computes Mifflin-St Jeor BMR with exact 166 kcal sex delta and midpoint for prefer_not_to_say", () => {
    const male = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      energySex: "male",
    });
    const female = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      energySex: "female",
    });
    const mid = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      energySex: "prefer_not_to_say",
    });
    expect(male.bmrKcal).toBe(1768);
    expect(female.bmrKcal).toBe(1602);
    expect(mid.bmrKcal).toBe(1685);
    expect((male.bmrKcal ?? 0) - (female.bmrKcal ?? 0)).toBe(166);
  });

  it("reconciles macro calories, applies BMI >= 30 reference weight, trained deficit protein, and vegan protein", () => {
    const normal = evaluateNutritionAssessment(
      HEALTHY_BASICS,
      { ...HEALTHY_PART1, primaryGoal: "fat_loss" },
      { trainingExperience: "over_2y", macroPreference: "carbs" },
    );
    expect(normal.mode).toBe("full_targets");
    expect(normal.targets).not.toBeNull();
    expect(normal.targets?.proteinG).toBe(160); // 80 * 2.0
    expect(normal.targets?.kcal).toBe(
      (normal.targets?.proteinG ?? 0) * 4 +
        (normal.targets?.carbsG ?? 0) * 4 +
        (normal.targets?.fatG ?? 0) * 9,
    );

    const obese = evaluateNutritionAssessment(
      { ageYears: 35, heightCm: 175, weightKg: 110 }, // BMI 35.9
      { ...HEALTHY_PART1, primaryGoal: "fat_loss", resistanceDays: "3_4" },
    );
    // idealKg = 25 * 1.75^2 = 76.5625; refKg = 76.5625 + 0.25*(110-76.5625) = 84.92
    expect(obese.targets?.proteinG).toBe(Math.round(84.921875 * 1.7));

    const vegan = evaluateNutritionAssessment(HEALTHY_BASICS, {
      ...HEALTHY_PART1,
      primaryGoal: "maintain",
      dietPattern: "vegan",
      resistanceDays: "3_4",
    });
    expect(vegan.targets?.proteinG).toBe(152); // 80 * 1.9
  });

  it("generates targeted adherence recommendations from Part 2 answers", () => {
    const res = evaluateNutritionAssessment(HEALTHY_BASICS, HEALTHY_PART1, {
      sleepHours: "under_6",
      proteinMealsPerDay: "0_1",
      producePortionsPerDay: "0_1",
      liquidCaloriesPerWeek: "4_7",
      liquidCalorieType: "alcohol",
      eatingOutPerWeek: "7_plus",
      cookingBarrier: "money",
      pastDropoutReason: "hunger",
      trackingStyle: "portions_no_counting",
    });
    expect(res.mode).toBe("portions_only");
    expect(res.recommendations.some((r) => r.includes("sueño"))).toBe(true);
    expect(res.recommendations.some((r) => r.includes("alcohol"))).toBe(true);
    expect(res.recommendations.some((r) => r.includes("proteína"))).toBe(true);
    expect(res.recommendations.some((r) => r.includes("fruta"))).toBe(true);
  });

  it("reevaluates stored profile when latest bodyweight drops BMI below 20 or 18.5", () => {
    const base = evaluateNutritionAssessment(
      { ageYears: 28, heightCm: 180, weightKg: 72 }, // BMI 22.2
      { ...HEALTHY_PART1, primaryGoal: "fat_loss" },
    );
    const profileBase = { ...base, heightCm: 180 };

    const under20 = reevaluateNutritionProfileForWeight(profileBase, 63); // BMI 19.4
    expect(under20.bmi).toBe(19.4);
    expect(under20.limits.noDeficit).toBe(true);
    expect(under20.effectiveGoal).toBe("maintain");
    expect(under20.mode).toBe("full_targets");

    const under185 = reevaluateNutritionProfileForWeight(profileBase, 59); // BMI 18.2
    expect(under185.bmi).toBe(18.2);
    expect(under185.mode).toBe("blocked_no_logging");
    expect(under185.blockReason).toBe("low_bmi");
    expect(under185.safetyMessage).toBe(SAFETY_MESSAGES.underAgeOrLowBmi);
    expect(under185.limits.allowLogging).toBe(false);
    expect(under185.targets).toBeNull();
    expect(under185.portions).toBeNull();
  });
});
