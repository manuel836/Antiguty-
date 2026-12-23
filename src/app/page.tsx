import Link from "next/link";
import {
  Activity,
  Calculator,
  Check,
  Database,
  FileSpreadsheet,
  Layers,
  ShieldAlert,
  TrendingUp,
  WifiOff,
} from "lucide-react";
import { APP_NAME, APP_TAGLINE, HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { cn } from "@/shared/lib/cn";

const GYM_PROBLEMS = [
  {
    icon: WifiOff,
    title: "Sótanos y jaulas sin cobertura",
    description:
      "Depender de peticiones HTTP para guardar cada serie provoca pérdidas silenciosas o recargas molestas en medio del descanso cuando la señal oscila.",
  },
  {
    icon: TrendingUp,
    title: "Analítica básica encerrada en suscripciones",
    description:
      "Los levantadores autodidactas no deberían pagar una cuota mensual recurrente solo para revisar su e1RM, auditar volumen semanal o exportar su propio historial.",
  },
];

const THREE_STEPS = [
  {
    step: "01",
    title: "Elige, clona o importa tu rutina",
    description:
      "Arranca una sesión vacía, clona el programa periodizado de 4 semanas o importa tu historial CSV desde Strong o Hevy normalizado a kilogramos.",
  },
  {
    step: "02",
    title: "Registra con una mano sin deriva",
    description:
      "Toca el número de serie para autorrellenar solo campos vacíos, marca calentamientos aparte, registra lados L/R independientes y usa el temporizador de 5 prioridades.",
  },
  {
    step: "03",
    title: "Mide sobrecarga real al instante",
    description:
      "Consulta Net Progression, Doble Progresión offline, mapa muscular 2D ponderado (1.0 / 0.5) y reemplazos seguros Smart Swap ante molestias.",
  },
];

const DIFFERENTIATORS = [
  {
    icon: Database,
    title: "Persistencia local primero (INV-01)",
    description:
      "Dexie.js sobre IndexedDB + Service Worker Serwist: sobrevive a modo avión y recargas a mitad de sesión con cola syncOutbox idempotente.",
    badge: { tone: "positive" as const, label: "Offline real", symbol: "✓" },
  },
  {
    icon: TrendingUp,
    title: "e1RM y Net Progression (INV-05)",
    description:
      "Epley, Brzycki, Lander o media conservadora ajustados por RIR/RPE con tope estricto en 12 reps efectivas y Doble Progresión local.",
    badge: { tone: "accent" as const, label: "Sin paywall" },
  },
  {
    icon: Activity,
    title: "Analítica muscular 2D",
    description:
      "Crédito 1.0 primario y 0.5 secundario con frecuencia semanal deduplicada, mapa SVG frontal/posterior y controles accesibles por teclado.",
    badge: { tone: "positive" as const, label: "WCAG 2.2 AA", symbol: "✓" },
  },
  {
    icon: ShieldAlert,
    title: "Lesiones y Smart Swap (INV-06)",
    description:
      "Advertencias no bloqueantes, botón rápido \"Me dolió\", opciones a evitar ocultas por defecto y etiqueta explícita de cobertura desconocida.",
    badge: { tone: "warning" as const, label: "Seguridad" },
  },
  {
    icon: Layers,
    title: "Programas inmutables (INV-02)",
    description:
      "Jerarquía Programa → Mesociclo → Microciclo → Día. Editar o borrar una plantilla jamás modifica el historial de series ejecutadas.",
    badge: { tone: "neutral" as const, label: "3 niveles" },
  },
  {
    icon: FileSpreadsheet,
    title: "Portabilidad total CSV/JSON (INV-04)",
    description:
      "Importa Strong o Hevy con vista previa y normalización a kg; descarga tu respaldo completo en JSON o CSV sin bloqueos.",
    badge: { tone: "positive" as const, label: "Datos tuyos", symbol: "✓" },
  },
];

const FAQ_ITEMS = [
  {
    question: "¿Funciona en modo avión o en un gimnasio sin señal?",
    answer:
      "Sí. Tras la primera carga, Serwist precachea la interfaz y todas tus sesiones, series, programas y limitaciones viven en IndexedDB dentro de tu dispositivo.",
  },
  {
    question: "¿Puedo importar mi historial desde Strong o Hevy?",
    answer:
      "Sí. En Ajustes cuentas con un asistente que detecta archivos CSV de Strong o Hevy, permite elegir unidad de origen (kg o lb), muestra vista previa y normaliza todo a kg antes de guardar.",
  },
  {
    question: "¿Qué pasa si cambio entre kg y lb?",
    answer:
      "Todos los pesos se guardan internamente en kilogramos (INV-04). Alternar a lb solo cambia la presentación visual y nunca reescribe ni degrada tus registros históricos.",
  },
  {
    question: "¿Editar o borrar una plantilla altera entrenamientos pasados?",
    answer:
      "Nunca. Cada sesión crea una instantánea independiente de sus ejercicios y series (INV-02), manteniendo íntegro tu libro mayor histórico.",
  },
];

export default function HomePage() {
  return (
    <div className="safe-area-pad min-h-dvh bg-canvas text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-fill font-mono text-sm font-bold text-on-accent">
              IL
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-tight text-foreground">
                {APP_NAME}
              </p>
              <p className="hidden truncate text-xs text-muted sm:block">
                PWA Offline-First de Fuerza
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
              href="/app/workout"
              className={cn(
                buttonVariants({ variant: "primary" }),
                "shrink-0 px-3 text-sm sm:px-4 sm:text-[15px]",
              )}
            >
              <Activity aria-hidden="true" className="h-4 w-4" />
              <span>Entrenar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-8 sm:px-6 sm:py-12">
        {/* 1. Hero */}
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <div className="mb-4 flex flex-wrap gap-2">
            <StatusBadge tone="positive" symbol="49/49" label="WCAG 2.2 AA" />
            <StatusBadge tone="offline" label="IndexedDB + Serwist" />
            <StatusBadge tone="accent" label="Atleta autodidacta" />
          </div>

          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Entrena con una mano, incluso sin señal en el gimnasio
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-foreground-secondary">
            {APP_TAGLINE} Sin depender de apps nativas cerradas ni bloquear tus propios
            gráficos de progresión detrás de una suscripción.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/app/workout"
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              <Activity aria-hidden="true" className="h-4 w-4" />
              Entrenar gratis ahora
            </Link>
            <Link
              href="/calculators"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              <Calculator aria-hidden="true" className="h-4 w-4" />
              Calculadoras 1RM
            </Link>
            <Link
              href="/app/programs"
              className={buttonVariants({ variant: "subtle", size: "lg" })}
            >
              <Layers aria-hidden="true" className="h-4 w-4" />
              Programas
            </Link>
          </div>
        </section>

        {/* 2. El problema */}
        <section aria-labelledby="problem-heading" className="space-y-4">
          <div>
            <h2
              id="problem-heading"
              className="text-2xl font-semibold tracking-tight text-foreground"
            >
              Por qué los registros tradicionales fallan en la sala de pesas
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Diseñado alrededor de dos fricciones reales de quienes entrenan fuerza con constancia.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {GYM_PROBLEMS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-border bg-surface p-5"
                >
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-subtle text-warning">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground-secondary">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 3. Cómo funciona */}
        <section aria-labelledby="how-heading" className="space-y-4">
          <h2
            id="how-heading"
            className="text-2xl font-semibold tracking-tight text-foreground"
          >
            Cómo funciona en 3 pasos
          </h2>
          <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {THREE_STEPS.map((item) => (
              <li
                key={item.step}
                className="rounded-2xl border border-border bg-surface p-5"
              >
                <span className="font-mono text-sm font-bold text-accent">
                  {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-foreground-secondary">
                  {item.description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* 4. Diferenciadores clave */}
        <section aria-labelledby="features-heading" className="space-y-4">
          <div>
            <h2
              id="features-heading"
              className="text-2xl font-semibold tracking-tight text-foreground"
            >
              Ingeniería diseñada para levantar con rigor
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Cada capacidad nace de un invariante verificable con pruebas unitarias y E2E.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DIFFERENTIATORS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-subtle text-accent">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <StatusBadge
                      tone={item.badge.tone}
                      label={item.badge.label}
                      symbol={item.badge.symbol}
                    />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground-secondary">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 5. Precios transparentes */}
        <section aria-labelledby="pricing-heading" className="space-y-4">
          <div>
            <h2
              id="pricing-heading"
              className="text-2xl font-semibold tracking-tight text-foreground"
            >
              Precios claros y sin muros sobre tus datos
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              La experiencia completa de registro y analítica local es gratuita.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <article className="flex flex-col justify-between gap-5 rounded-2xl border border-accent bg-surface p-6">
              <div>
                <StatusBadge tone="positive" symbol="✓" label="Disponible hoy" />
                <h3 className="mt-3 text-xl font-semibold text-foreground">
                  Atleta Offline-First
                </h3>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-foreground">
                  $0 <span className="text-sm font-normal text-muted">/ siempre</span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-foreground-secondary">
                  {[
                    "Registro ilimitado offline en IndexedDB + temporizador 5 prioridades",
                    "e1RM, PRs por rango, Net Progression y Doble Progresión local",
                    "Mapa muscular 2D ponderado (1.0 / 0.5) y Smart Swap de lesiones",
                    "Programas periodizados ilimitados con clon inmutable (INV-02)",
                    "Importador CSV Strong/Hevy, exportación JSON/CSV y calculadoras SEO",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-positive"
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/app"
                className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full")}
              >
                Abrir panel atleta
              </Link>
            </article>

            <article className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-surface p-6">
              <div>
                <StatusBadge tone="neutral" label="Próximamente · Fase final" />
                <h3 className="mt-3 text-xl font-semibold text-foreground">
                  Sync Nube y Coaching
                </h3>
                <p className="mt-1 text-sm text-foreground-secondary">
                  Extensión opcional para respaldo multi-dispositivo y entrenadores, sin
                  restar funciones al plan local gratuito.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-foreground-secondary">
                  {[
                    "Reconciliación automática syncOutbox con Supabase Auth + PostgreSQL RLS",
                    "Aislamiento estricto por usuario mediante auth.uid()",
                    "Panel de coaching para asignar programas por copia independiente",
                    "Cancelación en un clic y exportación abierta sin retención de datos",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/calculators"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "lg" }),
                  "w-full",
                )}
              >
                Explorar calculadoras gratuitas
              </Link>
            </article>
          </div>
        </section>

        {/* 6. FAQ */}
        <section aria-labelledby="faq-heading" className="space-y-3">
          <h2
            id="faq-heading"
            className="text-2xl font-semibold tracking-tight text-foreground"
          >
            Preguntas frecuentes
          </h2>
          <div className="space-y-2">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.question}
                className="rounded-2xl border border-border bg-surface px-5 py-2"
              >
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  {item.question}
                </summary>
                <p className="pb-3 text-sm leading-relaxed text-foreground-secondary">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* 7. CTA final + Footer legal */}
        <section className="rounded-2xl border border-border bg-surface p-6 text-center">
          <h2 className="text-xl font-semibold text-foreground">
            Empieza tu próxima sesión sin fricción
          </h2>
          <p className="mt-1.5 text-sm text-foreground-secondary">
            Tus datos se quedan en tu dispositivo desde el primer segundo.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link
              href="/app/workout"
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              <Activity aria-hidden="true" className="h-4 w-4" />
              Iniciar entrenamiento
            </Link>
            <Link
              href="/app/settings"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              Importar CSV Strong / Hevy
            </Link>
          </div>
        </section>

        <footer className="space-y-4 rounded-2xl border border-border bg-subtle p-5 text-xs leading-relaxed text-foreground-secondary">
          <p>{HEALTH_DISCLAIMER}</p>
          <nav
            aria-label="Enlaces legales y de sistema"
            className="flex flex-wrap gap-2"
          >
            <Link
              href="/calculators"
              className={buttonVariants({ variant: "ghost" })}
            >
              Calculadoras
            </Link>
            <Link
              href="/design"
              className={buttonVariants({ variant: "ghost" })}
            >
              Sistema UI
            </Link>
            <Link
              href="/privacy"
              className={buttonVariants({ variant: "ghost" })}
            >
              Privacidad
            </Link>
            <Link
              href="/terms"
              className={buttonVariants({ variant: "ghost" })}
            >
              Términos y Aviso
            </Link>
          </nav>
        </footer>
      </main>
    </div>
  );
}
