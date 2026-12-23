export const APP_NAME = "IronLedger";

export const APP_TAGLINE =
  "Registro de fuerza offline-first, sobrecarga progresiva medible y analítica muscular.";

export const HEALTH_DISCLAIMER =
  "Aviso informativo: IronLedger es una herramienta de registro y seguimiento de entrenamiento. Los cálculos de e1RM, sugerencias de carga y etiquetas de limitaciones no constituyen consejo, diagnóstico ni tratamiento médico.";

export const THEME_CANVAS_RGB = "rgb(17, 19, 23)";

/**
 * Equivalentes RGB exactos de replica/design/tokens.json (tema oscuro + shared)
 * para renderizadores de imagen fuera de CSS (p. ej. next/og Satori).
 */
export const OG_IMAGE_PALETTE = {
  canvas: "rgb(17, 19, 23)",
  surface: "rgb(24, 27, 33)",
  subtle: "rgb(33, 37, 45)",
  foreground: "rgb(244, 243, 238)",
  secondary: "rgb(199, 204, 214)",
  accentFill: "rgb(29, 78, 216)",
  accentText: "rgb(96, 165, 250)",
  positiveText: "rgb(45, 212, 191)",
  borderStrong: "rgb(117, 126, 145)",
  onAccent: "rgb(255, 255, 255)",
} as const;
