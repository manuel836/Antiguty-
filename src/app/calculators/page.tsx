import type { Metadata } from "next";
import Link from "next/link";
import { Activity, Home } from "lucide-react";
import { CalculatorsHub } from "@/features/seo-calculators/calculators-hub";
import { APP_NAME, HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { buttonVariants } from "@/shared/ui/button";

export const metadata: Metadata = {
  title: `Calculadoras gratuitas de fuerza (1RM, discos y volumen) | ${APP_NAME}`,
  description:
    "Estima tu 1RM con ajuste RIR y límite de precisión de 12 repeticiones efectivas, calcula discos olímpicos por lado y audita tu volumen semanal efectivo sin registro.",
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: `${APP_NAME} — Calculadoras de Fuerza`,
  applicationCategory: "HealthApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  description:
    "Hub público y offline-ready de calculadoras de 1RM (Epley, Brzycki, Lander), discos en barra y volumen semanal efectivo.",
};

export default function CalculatorsPage() {
  return (
    <div className="safe-area-pad min-h-dvh bg-canvas text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />

      <header className="sticky top-0 z-20 border-b border-border/80 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center gap-2.5 rounded-xl pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-fill font-mono text-xs font-bold text-on-accent">
              IL
            </span>
            <span className="font-display text-sm font-semibold tracking-tight text-foreground">
              {APP_NAME}
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/"
              aria-label="Inicio"
              className={buttonVariants({ variant: "ghost" })}
            >
              <Home aria-hidden="true" className="h-4 w-4" />
              <span className="hidden sm:inline">Inicio</span>
            </Link>
            <Link
              href="/app/workout"
              className={buttonVariants({ variant: "primary" })}
            >
              <Activity aria-hidden="true" className="h-4 w-4" />
              <span>Entrenar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
        <header className="border-b border-border/80 pb-6">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Calculadoras gratuitas de fuerza e hipertrofia
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-foreground-secondary sm:text-[15px]">
            Estima tu 1RM respetando el límite de 12 repeticiones efectivas, desglosa los
            discos por lado y audita tu volumen semanal efectivo ponderado (1.0 primario y
            0.5 secundario) sin necesidad de registro.
          </p>
        </header>

        <CalculatorsHub />

        <footer className="border-t border-border/80 pt-6 text-xs leading-relaxed text-foreground-secondary">
          {HEALTH_DISCLAIMER}
        </footer>
      </main>
    </div>
  );
}
