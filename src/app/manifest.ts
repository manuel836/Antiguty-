import type { MetadataRoute } from "next";
import { APP_NAME, APP_TAGLINE } from "@/shared/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME} — Entrenamiento de Fuerza Offline-First`,
    short_name: APP_NAME,
    description: APP_TAGLINE,
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0A0A0B",
    theme_color: "#0A0A0B",
    lang: "es",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Entrenar ahora",
        short_name: "Entrenar",
        description: "Inicia o reanuda tu sesión de fuerza sin conexión",
        url: "/app/workout",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Calculadoras 1RM",
        short_name: "Calculadoras",
        description: "Estima 1RM, discos en barra y volumen semanal",
        url: "/calculators",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
