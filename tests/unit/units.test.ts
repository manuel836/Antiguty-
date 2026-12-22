import { describe, expect, it } from "vitest";
import {
  formatWeightDisplay,
  kgToLb,
  lbToKg,
  roundToEquipmentIncrement,
} from "@/shared/lib/units";

describe("units (INV-04)", () => {
  it("preserves null strictly and never coerces null to 0", () => {
    expect(kgToLb(null)).toBeNull();
    expect(lbToKg(null)).toBeNull();
    expect(formatWeightDisplay(null, "kg")).toBe("—");
    expect(formatWeightDisplay(null, "lb")).toBe("—");
  });

  it("converts kg to lb for display without mutating internal kg precision", () => {
    const internalKg = 100;
    expect(formatWeightDisplay(internalKg, "kg")).toBe("100 kg");
    expect(kgToLb(internalKg)).toBe(220.46);
    expect(formatWeightDisplay(internalKg, "lb")).toBe("220.46 lb");
  });

  it("converts lb input to kg rounded to NUMERIC(7,3)", () => {
    expect(lbToKg(220.462262185)).toBe(100);
    expect(lbToKg(135)).toBe(61.235);
  });

  it("rounds suggested barbell loads to loadable increments", () => {
    expect(roundToEquipmentIncrement(101.2, 2.5)).toBe(100);
    expect(roundToEquipmentIncrement(101.3, 2.5)).toBe(102.5);
    expect(roundToEquipmentIncrement(137, 5)).toBe(135);
  });
});
