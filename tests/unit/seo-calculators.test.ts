import { describe, expect, it } from "vitest";
import {
  calculateBarbellPlateLoad,
  calculateSeoOneRmTable,
  calculateWeeklyVolumeCalculator,
} from "@/entities/analytics/lib/seo-calculators";

describe("seo-calculators (S03 public SSR calculators, INV-05)", () => {
  it("computes 1RM percentage table and rejects reps + RIR > 12 (INV-05)", () => {
    const empty = calculateSeoOneRmTable({
      weight: null,
      reps: 5,
      rir: 2,
      unit: "kg",
      formula: "conservative_mean",
    });
    expect(empty.state).toBe("empty");

    const outOfRange = calculateSeoOneRmTable({
      weight: 100,
      reps: 15,
      rir: 0,
      unit: "kg",
      formula: "conservative_mean",
    });
    expect(outOfRange.state).toBe("error");
    if (outOfRange.state === "error") {
      expect(outOfRange.message).toContain("12");
    }

    const ok = calculateSeoOneRmTable({
      weight: 100,
      reps: 5,
      rir: 2,
      unit: "kg",
      formula: "epley",
    });
    expect(ok.state).toBe("ok");
    if (ok.state === "ok") {
      // Epley with n = 7 effective reps: 100 * (1 + 7/30) = 123.33 kg
      expect(ok.estimated1RmDisplay).toBeCloseTo(123.33, 1);
      expect(ok.percentages).toHaveLength(10);
      expect(ok.percentages[0]?.percent).toBe(100);
      expect(ok.percentages[9]?.percent).toBe(60);
    }
  });

  it("calculates greedy barbell plate breakdown per side in kg and lb", () => {
    const kgRes = calculateBarbellPlateLoad({
      targetWeight: 100,
      barWeight: 20,
      unit: "kg",
    });
    expect(kgRes.state).toBe("ok");
    if (kgRes.state === "ok") {
      expect(kgRes.perSideWeight).toBe(40);
      expect(kgRes.perSidePlates).toEqual([{ plateWeight: 25, count: 1 }, { plateWeight: 15, count: 1 }]);
      expect(kgRes.unloadedRemainder).toBe(0);
    }

    const lbRes = calculateBarbellPlateLoad({
      targetWeight: 225,
      barWeight: 45,
      unit: "lb",
    });
    expect(lbRes.state).toBe("ok");
    if (lbRes.state === "ok") {
      expect(lbRes.perSidePlates).toEqual([{ plateWeight: 45, count: 2 }]);
    }

    const invalid = calculateBarbellPlateLoad({
      targetWeight: 15,
      barWeight: 20,
      unit: "kg",
    });
    expect(invalid.state).toBe("error");
  });

  it("computes weighted weekly effective volume (1.0 primary / 0.5 secondary)", () => {
    const rows = calculateWeeklyVolumeCalculator([
      {
        id: "1",
        label: "Press inclinado",
        primaryMuscle: "chest",
        secondaryMuscles: ["shoulders", "triceps"],
        weeklySets: 8,
      },
      {
        id: "2",
        label: "Extensiones tríceps",
        primaryMuscle: "triceps",
        secondaryMuscles: [],
        weeklySets: 6,
      },
    ]);

    const chest = rows.find((r) => r.muscleKey === "chest");
    const triceps = rows.find((r) => r.muscleKey === "triceps");
    const shoulders = rows.find((r) => r.muscleKey === "shoulders");
    expect(chest?.effectiveSets).toBe(8);
    expect(chest?.status).toBe("optimo");
    expect(triceps?.effectiveSets).toBe(10); // 4 secondary + 6 primary
    expect(shoulders?.effectiveSets).toBe(4);
  });
});
