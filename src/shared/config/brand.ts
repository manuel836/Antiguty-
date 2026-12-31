export const APP_NAME = "IronLedger";

export const DEFAULT_APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://ironledger-app.cloud.run";

export const APP_TAGLINE =
  "Registro de fuerza offline-first, sobrecarga progresiva medible y analítica muscular.";

export const HEALTH_DISCLAIMER =
  "Aviso informativo: IronLedger es una herramienta de registro y seguimiento de entrenamiento. Los cálculos de e1RM, sugerencias de carga y etiquetas de limitaciones no constituyen consejo, diagnóstico ni tratamiento médico.";

export const THEME_CANVAS_RGB = "rgb(10, 10, 11)";
export const THEME_CANVAS_LIGHT_RGB = "rgb(246, 245, 240)";

/**
 * Equivalentes RGB exactos de replica/design/tokens.json (Obsidiana & Naranja Forja)
 * para renderizadores de imagen fuera de CSS (p. ej. next/og Satori).
 */
export const OG_IMAGE_PALETTE = {
  canvas: "rgb(10, 10, 11)",
  surface: "rgb(19, 19, 22)",
  subtle: "rgb(30, 30, 35)",
  foreground: "rgb(247, 246, 242)",
  secondary: "rgb(198, 198, 204)",
  accentFill: "rgb(255, 107, 26)",
  accentText: "rgb(255, 122, 47)",
  positiveText: "rgb(46, 230, 166)",
  borderStrong: "rgb(118, 118, 130)",
  onAccent: "rgb(10, 10, 11)",
} as const;
