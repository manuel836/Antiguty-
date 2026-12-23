import Link from "next/link";
import {
  Activity,
  Calculator,
  Database,
  Layers,
  Palette,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { APP_NAME, APP_TAGLINE, HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { cn } from "@/shared/lib/cn";

const ARCHITECTURE_PILLARS = [
  {
    icon: Database,
    title: "Persistencia local primero (INV-01)",
    description:
      "Dexie.js sobre IndexedDB con cola syncOutbox idempotente por UUID v4, importación Strong/Hevy y exportación JSON/CSV en kg.",
    status: { tone: "positive" as const, label: "Slices 1–5", symbol: "✓" },
  },
  {
    icon: ShieldCheck,
    title: "Seguridad PostgreSQL y RLS",
    description:
      "DDL de 9 tablas con libro mayor inmutable en 3 niveles, aislamiento auth.uid() y motor de reconciliación Outbox listo para Supabase.",
    status: { tone: "accent" as const, label: "SQL RLS 0000" },
  },
  {
    icon: Timer,
    title: "Ergonomía móvil de gimnasio",
    description:
      "Controles de 44×44 px, contraste WCAG 2.2 AA en 49 pares, temporizador en cascada sin deriva y mapa muscular 2D accesible.",
    status: { tone: "positive" as const, label: "WCAG 2.2 AA", symbol: "✓" },
  },
  {
    icon: Activity,
    title: "Clean-room y Spec-Driven",
    description:
      "PRD en Gherkin (UC-01..UC-05), invariantes INV-01..INV-07 y auditorías automatizadas contrast.py / sweep.py.",
    status: { tone: "positive" as const, label: "Verificado" },
  },
];

export default function HomePage() {
  return (
    <div className="safe-area-pad min-h-dvh bg-canvas">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-fill text-on-accent font-mono text-sm font-bold">
              IL
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-tight text-foreground">
                {APP_NAME}
              </p>
              <p className="hidden truncate text-xs text-muted sm:block">
                Fase 1 · PWA Offline-First
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href="/calculators"
              aria-label="Calculadoras de fuerza 1RM"
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "shrink-0 px-2.5 sm:px-4",
              )}
            >
              <Calculator aria-hidden="true" className="h-4 w-4" />
              <span className="hidden sm:inline">Calculadoras</span>
            </Link>
            <Link
              href="/design"
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "shrink-0 px-3 text-sm sm:px-4 sm:text-[15px]",
              )}
            >
              <Palette aria-hidden="true" className="h-4 w-4" />
              <span className="sm:hidden">UI</span>
              <span className="hidden sm:inline">Sistema UI</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-border bg-surface p-6">
          <div className="mb-4 flex flex-wrap gap-2">
            <StatusBadge tone="positive" symbol="49/49" label="WCAG 2.2 AA" />
            <StatusBadge tone="accent" label="Offline-first completo" />
            <StatusBadge tone="offline" label="IndexedDB + Serwist" />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Entrena con una mano, incluso sin señal
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-foreground-secondary">
            {APP_TAGLINE} Registra series en IndexedDB con autorrelleno no destructivo,
            analítica e1RM/Net Progression, mapa muscular 2D, Smart Swap de lesiones,
            programas periodizados, importador CSV y calculadoras gratuitas.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/app/workout"
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              <Activity aria-hidden="true" className="h-4 w-4" />
              Iniciar entrenamiento
            </Link>
            <Link
              href="/app/programs"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              <Layers aria-hidden="true" className="h-4 w-4" />
              Programas
            </Link>
            <Link
              href="/calculators"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              <Calculator aria-hidden="true" className="h-4 w-4" />
              Calculadoras 1RM
            </Link>
            <Link
              href="/app"
              className={buttonVariants({ variant: "subtle", size: "lg" })}
            >
              <Database aria-hidden="true" className="h-4 w-4" />
              Panel atleta
            </Link>
          </div>
        </section>

        <section
          aria-label="Pilares de arquitectura completados"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          {ARCHITECTURE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5"
              >
                <div>
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-subtle text-accent">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <StatusBadge
                      tone={pillar.status.tone}
                      label={pillar.status.label}
                      symbol={pillar.status.symbol}
                    />
                  </div>
                  <h2 className="text-base font-semibold text-foreground">
                    {pillar.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground-secondary">
                    {pillar.description}
                  </p>
                </div>
              </article>
            );
          })}
        </section>

        <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
          {HEALTH_DISCLAIMER}
        </footer>
      </main>
    </div>
  );
}
