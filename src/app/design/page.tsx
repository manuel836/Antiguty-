import Link from "next/link";
import { ArrowLeft, Check, Minus, Plus } from "lucide-react";
import { APP_NAME, HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { Button, buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

const TOKEN_SWATCHES = [
  { name: "canvas", className: "bg-canvas", role: "Fondo principal" },
  { name: "surface", className: "bg-surface", role: "Paneles y filas elevadas" },
  { name: "subtle", className: "bg-subtle", role: "Bandas tonales e inputs" },
  { name: "accent-fill", className: "bg-accent-fill", role: "Acción primaria" },
  { name: "positive-subtle", className: "bg-positive-subtle", role: "Progresión positiva" },
  { name: "warning-subtle", className: "bg-warning-subtle", role: "Precaución / sin señal" },
  { name: "danger-subtle", className: "bg-danger-subtle", role: "Evitar / retroceso" },
];

export default function DesignSystemPage() {
  return (
    <div className="safe-area-pad min-h-dvh bg-canvas">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className={buttonVariants({ variant: "ghost" })}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Inicio</span>
          </Link>
          <p className="font-display text-sm font-semibold text-foreground">
            {APP_NAME} · Sistema UI
          </p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
        <header className="border-b border-border/80 pb-6">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Sistema visual semántico
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground-secondary sm:text-[15px]">
            Tokens OKLCH con contraste verificado WCAG 2.2 AA (49 pares, 0 fallos),
            tipografía propia y controles táctiles pensados para el gimnasio.
          </p>
        </header>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">Tipografía</h2>
          <div className="mt-4 divide-y divide-border/70">
            <div className="flex flex-wrap items-baseline justify-between gap-2 py-3">
              <p className="font-display text-2xl font-semibold tracking-tight text-foreground">
                Space Grotesk
              </p>
              <span className="font-mono text-xs text-muted">Titulares y jerarquía</span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 py-3">
              <p className="font-sans text-lg font-medium text-foreground">
                Plus Jakarta Sans
              </p>
              <span className="font-mono text-xs text-muted">Interfaz y lectura</span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 py-3">
              <p className="font-mono text-xl font-bold tabular-nums text-foreground">
                102.5 kg × 6 @ 1 RIR
              </p>
              <span className="font-mono text-xs text-muted">JetBrains Mono · tabular</span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Superficies y acentos
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOKEN_SWATCHES.map((swatch) => (
              <div
                key={swatch.name}
                className="flex items-center gap-3 rounded-xl bg-subtle/60 p-3"
              >
                <div
                  className={`h-11 w-11 shrink-0 rounded-lg border border-border-strong/50 ${swatch.className}`}
                />
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-semibold text-foreground">
                    {swatch.name}
                  </p>
                  <p className="truncate text-xs text-muted">{swatch.role}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Indicadores multi-señal
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Cada estado combina color semántico, icono Lucide y etiqueta explícita.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <StatusBadge tone="positive" symbol="+2 ▲" label="Mejora" />
            <StatusBadge tone="danger" icon="down" symbol="-1 ▼" label="Retroceso" />
            <StatusBadge tone="danger" label="Evitar · Hombro" />
            <StatusBadge tone="warning" label="Precaución · Lumbar" />
            <StatusBadge tone="neutral" label="Cobertura desconocida" />
            <StatusBadge tone="offline" label="Offline · En cola" />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Controles táctiles (mín. 44×44 px)
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary">
              <Check aria-hidden="true" className="h-4 w-4" />
              Confirmar serie
            </Button>
            <Button variant="secondary" aria-label="Restar 2.5 kilogramos" size="icon">
              <Minus aria-hidden="true" className="h-4 w-4" />
            </Button>
            <div className="min-w-28 rounded-xl bg-subtle px-4 py-2.5 text-center font-mono text-base font-semibold tabular-nums text-foreground">
              100.0 kg
            </div>
            <Button variant="secondary" aria-label="Sumar 2.5 kilogramos" size="icon">
              <Plus aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button variant="subtle">+15 s</Button>
            <Button variant="danger">Reportar molestia</Button>
          </div>
        </section>

        <footer className="border-t border-border/80 pt-6 text-xs leading-relaxed text-foreground-secondary">
          {HEALTH_DISCLAIMER}
        </footer>
      </main>
    </div>
  );
}
