import { ImageResponse } from "next/og";
import { APP_NAME, APP_TAGLINE, OG_IMAGE_PALETTE } from "@/shared/config/brand";

export const dynamic = "force-static";

export const alt = `${APP_NAME} — Entrenamiento de Fuerza Offline-First`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const FEATURE_PILLS = [
  "100% Offline IndexedDB",
  "e1RM + Net Progression",
  "Mapa Muscular 2D + Smart Swap",
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: "64px",
          backgroundColor: OG_IMAGE_PALETTE.canvas,
          color: OG_IMAGE_PALETTE.foreground,
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "68px",
                height: "68px",
                borderRadius: "18px",
                backgroundColor: OG_IMAGE_PALETTE.accentFill,
                color: OG_IMAGE_PALETTE.onAccent,
                fontSize: "28px",
                fontWeight: 700,
              }}
            >
              IL
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "30px", fontWeight: 700 }}>
                {APP_NAME}
              </span>
              <span
                style={{
                  fontSize: "18px",
                  color: OG_IMAGE_PALETTE.accentText,
                }}
              >
                PWA de Fuerza e Hipertrofia
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: "9999px",
              border: `2px solid ${OG_IMAGE_PALETTE.positiveText}`,
              backgroundColor: OG_IMAGE_PALETTE.surface,
              color: OG_IMAGE_PALETTE.positiveText,
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            WCAG 2.2 AA · Sin señal
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "960px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "62px",
              lineHeight: 1.1,
              fontWeight: 700,
              letterSpacing: "-0.02em",
            }}
          >
            Entrena con una mano, incluso sin señal
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "26px",
              lineHeight: 1.4,
              color: OG_IMAGE_PALETTE.secondary,
            }}
          >
            {APP_TAGLINE}
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          {FEATURE_PILLS.map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                padding: "12px 22px",
                borderRadius: "14px",
                backgroundColor: OG_IMAGE_PALETTE.surface,
                border: `1px solid ${OG_IMAGE_PALETTE.borderStrong}`,
                color: OG_IMAGE_PALETTE.foreground,
                fontSize: "20px",
                fontWeight: 600,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
