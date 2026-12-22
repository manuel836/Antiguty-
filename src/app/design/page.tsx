import Link from "next/link";
import { ArrowLeft, Check, Minus, Plus } from "lucide-react";
import { APP_NAME, HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { Button, buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

const TOKEN_SWATCHES = [
  { name: "canvas", className: "bg-canvas", role: "Fondo principal" },
  { name: "surface", className: "bg-surface", role: "Tarjetas y paneles" },
  { name: "subtle", className: "bg-subtle", role: "Inputs y superficies tenues" },
  { name: "accent-fill", className: "bg-accent-fill", role: "Acción primaria" },
  { name: "positive-subtle", className: "bg-positive-subtle", role: "Progresión positiva" },
  { name: "warning-subtle", className: "bg-warning-subtle", role: "Precaución / cola offline" },
  { name: "danger-subtle", className: "bg-danger-subtle", role: "Evitar / retroceso" },
];

export default function DesignSystemPage() {
  return (
    <div className="safe-area-pad min-h-dvh bg-canvas">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className={buttonVariants({ variant: "ghost" })}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Inicio</span>
          </Link>
          <p className="text-sm font-semibold text-foreground">
            {APP_NAME} · /design
          </p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-border bg-surface p-6">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Sistema de Diseño Semántico (OKLCH)
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-foreground-secondary">
            Todos los controles y superficies consumen exclusivamente variables CSS de{" "}
            <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-xs text-foreground">
              DESIGN.md
            </code>{" "}
            auditadas contra WCAG 2.2 AA (49 pares, 0 fallos).
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-base font-semibold text-foreground">Superficies y acentos</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOKEN_SWATCHES.map((swatch) => (
              <div
                key={swatch.name}
                className="flex items-center gap-3 rounded-xl border border-border p-3"
              >
                <div
                  className={`h-11 w-11 shrink-0 rounded-lg border border-border-strong ${swatch.className}`}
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
          <h2 className="text-base font-semibold text-foreground">
            Indicadores multi-señal (WCAG 1.4.1)
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Ningún estado depende solo del color: combinan color semántico, icono Lucide y
            etiqueta textual.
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
          <h2 className="text-base font-semibold text-foreground">
            Controles táctiles de gimnasio (mín. 44×44 px)
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary">
              <Check aria-hidden="true" className="h-4 w-4" />
              Confirmar serie
            </Button>
            <Button variant="secondary" aria-label="Restar 2.5 kilogramos" size="icon">
              <Minus aria-hidden="true" className="h-4 w-4" />
            </Button>
            <div className="min-w-28 rounded-xl border border-border-strong bg-subtle px-4 py-2.5 text-center font-mono text-base font-semibold tabular-nums text-foreground">
              100.0 kg
            </div>
            <Button variant="secondary" aria-label="Sumar 2.5 kilogramos" size="icon">
              <Plus aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button variant="subtle">+15 s</Button>
            <Button variant="danger">Reportar molestia</Button>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-base font-semibold text-foreground">
            Estados de carga y textos extensos (CLS ≤ 0.1)
          </h2>
          <div className="mt-4 space-y-3">
            <div
              aria-hidden="true"
              className="h-12 w-full rounded-xl border border-border bg-subtle"
            />
            <p className="rounded-xl border border-border bg-subtle px-4 py-3 text-sm text-foreground-secondary">
              Press inclinado con mancuernas en banco de treinta grados con pausa controlada
              de dos segundos en posición inferior
            </p>
          </div>
        </section>

        <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
          {HEALTH_DISCLAIMER}
        </footer>
      </main>
    </div>
  );
}
