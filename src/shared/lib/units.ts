export type WeightUnit = "kg" | "lb";

export const KG_TO_LB = 2.20462262185;

/**
 * Convierte un peso almacenado en kg a lb para presentación (INV-04).
 * Preserva estrictamente null cuando el peso no fue registrado.
 */
export function kgToLb(weightKg: number | null): number | null {
  if (weightKg === null) {
    return null;
  }
  return Math.round(weightKg * KG_TO_LB * 100) / 100;
}

/**
 * Convierte una entrada en lb a kg con precisión NUMERIC(7,3) para almacenamiento (INV-04).
 * Preserva estrictamente null cuando el campo está vacío.
 */
export function lbToKg(weightLb: number | null): number | null {
  if (weightLb === null) {
    return null;
  }
  return Math.round((weightLb / KG_TO_LB) * 1000) / 1000;
}

/**
 * Redondea una carga sugerida al incremento cargable de equipo más cercano (ej. 2.5 kg o 5 lb).
 */
export function roundToEquipmentIncrement(value: number, increment: number): number {
  if (increment <= 0) {
    return value;
  }
  const factor = Math.round(value / increment);
  return Math.round(factor * increment * 1000) / 1000;
}

/**
 * Formatea un peso almacenado en kg en la unidad preferida sin mutar el registro histórico.
 */
export function formatWeightDisplay(weightKg: number | null, unit: WeightUnit): string {
  if (weightKg === null) {
    return "—";
  }
  const displayValue = unit === "lb" ? kgToLb(weightKg) : weightKg;
  if (displayValue === null) {
    return "—";
  }
  const formatted = Number.isInteger(displayValue)
    ? displayValue.toString()
    : Number(displayValue.toFixed(2)).toString();
  return `${formatted} ${unit}`;
}
