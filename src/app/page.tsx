import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Calculator,
  Check,
  ChevronDown,
  Timer,
  Users,
} from "lucide-react";
import { APP_NAME, HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

const PROOF_METRICS = [
  { value: "100%", label: "Operación sin señal" },
  { value: "708", label: "Ejercicios ilustrados MX" },
  { value: "1.0 / 0.5", label: "Crédito muscular real" },
  { value: "$0", label: "Sin muro de suscripción" },
];

const REST_PRIORITIES = [
  { rule: "Calentamiento", time: "60 s" },
  { rule: "1ª extremidad unilateral", time: "90 s" },
  { rule: "Descanso del ejercicio", time: "180 s" },
  { rule: "Preferencia global", time: "180 s" },
];

const MUSCLE_CREDITS = [
  { group: "Pectoral mayor", role: "Primario ×1.0", sets: "8.0 eff", barWidth: "w-4/5" },
  { group: "Deltoides anterior", role: "Secundario ×0.5", sets: "4.0 eff", barWidth: "w-2/5" },
  { group: "Tríceps braquial", role: "Secundario ×0.5", sets: "4.0 eff", barWidth: "w-2/5" },
];

const RELIABILITY_PILLARS = [
  {
    title: "Reemplazos seguros ante molestias",
    description:
      "Si una articulación molesta, marca la limitación en un toque. Recibirás alertas claras sin bloquear tu serie y alternativas seguras en primer lugar.",
  },
  {
    title: "Programas independientes del historial",
    description:
      "Organiza bloques por mesociclo, semana y día. Editar o renombrar una rutina jamás altera lo que ya levantaste en sesiones anteriores.",
  },
  {
    title: "Importación y respaldo abiertos",
    description:
      "Trae tus historiales CSV de Strong o Hevy con vista previa y descarga copias completas en JSON o CSV cuando quieras, sin candados.",
  },
];

const FAQ_ITEMS = [
  {
    question: "¿Funciona en modo avión o en un gimnasio sin señal?",
    answer:
      "Sí. Tras la primera carga, toda la interfaz y tus entrenamientos viven en tu dispositivo. Puedes iniciar sesiones, registrar series y usar el temporizador sin cobertura.",
  },
  {
    question: "¿Necesito crear una cuenta para entrenar?",
    answer:
      "No. Empieza gratis y sin registro desde el primer segundo. Cuando quieras respaldar y sincronizar entre dispositivos, puedes iniciar sesión con Google de forma opcional.",
  },
  {
    question: "¿Puedo importar mi historial desde Strong o Hevy?",
    answer:
      "Sí. En Ajustes puedes cargar tu archivo CSV, confirmar la unidad original (kg o lb), revisar la vista previa y guardar todo normalizado a kilogramos.",
  },
  {
    question: "¿Qué ocurre si cambio entre kg y lb o edito una rutina?",
    answer:
      "Cada peso se almacena siempre en kilogramos y cambiar a libras solo ajusta la visualización. Además, cada sesión guarda su propia foto histórica para proteger tus registros pasados.",
  },
];

export default function HomePage() {
  return (
    <div className="safe-area-pad min-h-dvh bg-canvas text-foreground">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center gap-2.5 rounded-xl pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-fill font-mono text-xs font-bold tracking-tight text-on-accent">
              IL
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-foreground">
              {APP_NAME}
            </span>
          </Link>

          <nav aria-label="Navegación principal" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href="/calculators"
              aria-label="Calculadoras de fuerza 1RM"
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "shrink-0 px-2.5 text-sm sm:px-4",
              )}
            >
              <Calculator aria-hidden="true" className="h-4 w-4" />
              <span className="hidden sm:inline">Calculadoras</span>
            </Link>
            <Link
              href="/app/workout"
              className={cn(
                buttonVariants({ variant: "primary" }),
                "shrink-0 px-3.5 text-sm sm:px-5",
              )}
            >
              <Activity aria-hidden="true" className="h-4 w-4" />
              <span>Entrenar</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col px-4 sm:px-6">
        {/* Hero asimétrico editorial */}
        <section className="il-enter grid grid-cols-1 items-center gap-10 py-10 sm:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
          <div className="min-w-0">
            <h1 className="font-display text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-5xl">
              Entrena con una mano, incluso sin señal en el gimnasio
            </h1>
            <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-foreground-secondary sm:text-[17px]">
              Registra cada serie al instante en tu dispositivo, mide sobrecarga real con
              e1RM y volumen muscular ponderado, y sincroniza en la nube solo cuando tú
              lo decidas.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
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
            </div>
          </div>

          {/* Firma visual: vista real de registro de fuerza */}
          <aside
            aria-label="Vista previa de una sesión en curso"
            className="il-hero-forge overflow-hidden rounded-2xl border border-accent/40 bg-surface"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border bg-subtle">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/exercises/flat/bench-press-start.webp"
                    alt="Ilustración de press de banca plano con barra"
                    width={48}
                    height={48}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-base font-semibold tracking-tight text-foreground sm:text-lg">
                    Torso Fuerza · Press Banca
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Ejemplo de sesión · Guardado local instantáneo
                  </p>
                </div>
              </div>
              <StatusBadge tone="positive" symbol="+2 ▲" label="Mejora" />
            </div>

            <div className="divide-y divide-border/70 px-5 text-sm sm:px-6">
              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-subtle font-mono text-xs font-bold tabular-nums text-foreground-secondary">
                    1
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    100 kg × 6
                  </span>
                </div>
                <span className="font-mono text-xs tabular-nums text-muted">@ 2 RIR</span>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-accent/35 bg-accent-subtle font-mono text-xs font-bold tabular-nums text-accent">
                    2
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    102.5 kg × 5
                  </span>
                </div>
                <span className="font-mono text-xs tabular-nums text-muted">@ 1 RIR</span>
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-border border-t border-border/80 bg-subtle/30">
              <div className="px-5 py-3.5 sm:px-6">
                <p className="text-[11px] font-medium text-muted">1RM estimado</p>
                <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-foreground">
                  124.0 kg
                </p>
              </div>
              <div className="px-5 py-3.5 sm:px-6">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                  <Timer aria-hidden="true" className="h-3.5 w-3.5 text-accent" />
                  Descanso activo
                </p>
                <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-foreground">
                  02:30
                </p>
              </div>
            </div>

            <div className="h-1 w-full bg-subtle">
              <div className="h-full w-3/4 bg-accent-fill" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-surface px-5 py-3 text-xs text-foreground-secondary sm:px-6">
              <span>Doble progresión: subir a 105 kg al completar 3×6</span>
              <span className="font-medium text-positive">Listo sin señal</span>
            </div>
          </aside>
        </section>

        {/* Tira de evidencia sin tarjetas */}
        <section
          aria-label="Indicadores clave"
          className="grid grid-cols-2 gap-6 border-y border-border/80 py-7 sm:grid-cols-4"
        >
          {PROOF_METRICS.map((item) => (
            <div key={item.label}>
              <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
                {item.value}
              </p>
              <p className="mt-1 text-xs text-foreground-secondary sm:text-sm">
                {item.label}
              </p>
            </div>
          ))}
        </section>

        {/* Secciones editoriales asimétricas */}
        <div className="flex flex-col gap-16 py-16 sm:gap-20 sm:py-20">
          {/* Bloque 1 */}
          <section
            aria-labelledby="offline-flow-heading"
            className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12"
          >
            <div>
              <h2
                id="offline-flow-heading"
                className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              >
                Diseñado para sótanos, racks ocupados y descansos cortos
              </h2>
              <p className="mt-3 max-w-[54ch] text-sm leading-relaxed text-foreground-secondary sm:text-[15px]">
                Cuando la cobertura cae a mitad de la sesión, perder una serie o esperar
                una pantalla en blanco rompe el ritmo. Cada cambio se escribe al instante
                en tu teléfono y el temporizador se sincroniza contra el reloj real del
                sistema para no atrasarse aunque bloquees la pantalla.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-foreground-secondary">
                <li className="flex items-start gap-2.5">
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-positive" />
                  <span>Autorrelleno seguro que solo completa campos vacíos</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-positive" />
                  <span>Series de calentamiento y lados L/R independientes</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between border-b border-border/80 pb-3">
                <p className="text-sm font-semibold text-foreground">
                  Prioridad automática de descanso
                </p>
                <StatusBadge tone="offline" label="Sin deriva" />
              </div>
              <dl className="divide-y divide-border/70 text-sm">
                {REST_PRIORITIES.map((row) => (
                  <div
                    key={row.rule}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <dt className="text-foreground-secondary">{row.rule}</dt>
                    <dd className="font-mono font-semibold tabular-nums text-foreground">
                      {row.time}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* Bloque 2 */}
          <section
            aria-labelledby="analytics-flow-heading"
            className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12"
          >
            <div className="order-2 rounded-2xl border border-border bg-surface p-5 lg:order-1">
              <div className="flex items-center justify-between border-b border-border/80 pb-3">
                <p className="text-sm font-semibold text-foreground">
                  Reparto de 8 series de Press Banca
                </p>
                <StatusBadge tone="accent" label="Sin calentamientos" />
              </div>
              <div className="mt-4 space-y-4">
                {MUSCLE_CREDITS.map((row) => (
                  <div key={row.group} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground">{row.group}</span>
                      <span className="font-mono tabular-nums text-muted">
                        {row.role} · <strong className="text-foreground">{row.sets}</strong>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                      <div className={cn("h-full rounded-full bg-accent-fill", row.barWidth)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <h2
                id="analytics-flow-heading"
                className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              >
                Analítica de fuerza clara, sin suscripción obligatoria
              </h2>
              <p className="mt-3 max-w-[54ch] text-sm leading-relaxed text-foreground-secondary sm:text-[15px]">
                Evalúa tu progreso con rigor: estimación de 1RM conservadora limitada a 12
                repeticiones efectivas, comparación directa serie contra serie, mapa
                anatómico frontal y posterior, y sugerencias locales de doble progresión.
              </p>
              <div className="mt-5">
                <Link
                  href="/calculators"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
                >
                  Probar calculadoras sin registro
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>

          {/* Bloque 3: 3 pilares abiertos con línea superior */}
          <section
            aria-labelledby="reliability-heading"
            className="grid grid-cols-1 gap-8 border-t border-border/80 pt-10 md:grid-cols-3"
          >
            <h2 id="reliability-heading" className="sr-only">
              Seguridad, estructura y portabilidad
            </h2>
            {RELIABILITY_PILLARS.map((pillar) => (
              <div key={pillar.title} className="space-y-2">
                <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">
                  {pillar.title}
                </h3>
                <p className="text-sm leading-relaxed text-foreground-secondary">
                  {pillar.description}
                </p>
              </div>
            ))}
          </section>

          {/* Oferta transparente */}
          <section aria-labelledby="pricing-heading" className="space-y-6">
            <div>
              <h2
                id="pricing-heading"
                className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              >
                Gratis para entrenar. Tuyo para siempre.
              </h2>
              <p className="mt-1.5 text-sm text-foreground-secondary">
                Todas las funciones principales, respaldo opcional y herramientas de
                coaching están activas hoy.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <article className="flex flex-col justify-between gap-6 rounded-2xl border border-accent/60 bg-surface p-6">
                <div>
                  <StatusBadge tone="positive" symbol="✓" label="Disponible hoy" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                    Atleta Offline + Nube
                  </h3>
                  <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-foreground">
                    $0 <span className="font-sans text-sm font-normal text-muted">/ siempre</span>
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm text-foreground-secondary">
                    {[
                      "Registro ilimitado sin señal con temporizador inteligente",
                      "e1RM, récords por rango, progresión neta y doble progresión",
                      "Mapa muscular 2D ponderado y reemplazos seguros ante molestias",
                      "Peso corporal con tendencia suavizada, macros y evaluación guiada",
                      "Sincronización privada opcional con Google e importación CSV",
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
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
                  Abrir panel de entrenamiento
                </Link>
              </article>

              <article className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6">
                <div>
                  <StatusBadge tone="accent" label="Incluido en el panel" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                    Escritorio de Coaching
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground-secondary">
                    Gestiona atletas desde el mismo espacio de trabajo sin alterar tus
                    plantillas maestras.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm text-foreground-secondary">
                    {[
                      "Asignación de programas mediante copia independiente por atleta",
                      "Check-ins semanales de sueño, energía, recuperación y adherencia",
                      "Notas de seguimiento y evolución de peso corporal por atleta",
                      "Exportación abierta en JSON y CSV en cualquier momento",
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <Users
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/app/coaching"
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "lg" }),
                    "w-full",
                  )}
                >
                  Ir al escritorio de coaching
                </Link>
              </article>
            </div>
          </section>

          {/* FAQ en acordeón hairline sobre canvas */}
          <section aria-labelledby="faq-heading" className="max-w-3xl">
            <h2
              id="faq-heading"
              className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              Preguntas frecuentes
            </h2>
            <div className="mt-5 divide-y divide-border border-y border-border">
              {FAQ_ITEMS.map((item) => (
                <details key={item.question} className="group py-1">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-[15px]">
                    <span>{item.question}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
                    />
                  </summary>
                  <p className="pb-4 pr-6 text-sm leading-relaxed text-foreground-secondary">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        </div>

        {/* CTA final y pie legal */}
        <section className="flex flex-col items-start justify-between gap-5 border-t border-border/80 py-10 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              Empieza tu próxima sesión sin fricción
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Tus registros viven primero en tu dispositivo desde el primer toque.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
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
              Importar CSV
            </Link>
          </div>
        </section>

        <footer className="space-y-4 border-t border-border/80 py-8 text-xs leading-relaxed text-foreground-secondary">
          <p className="max-w-3xl">{HEALTH_DISCLAIMER}</p>
          <nav
            aria-label="Enlaces legales y de sistema"
            className="flex flex-wrap gap-1 sm:gap-2"
          >
            <Link href="/calculators" className={buttonVariants({ variant: "ghost" })}>
              Calculadoras
            </Link>
            <Link href="/design" className={buttonVariants({ variant: "ghost" })}>
              Sistema UI
            </Link>
            <Link href="/privacy" className={buttonVariants({ variant: "ghost" })}>
              Privacidad
            </Link>
            <Link href="/terms" className={buttonVariants({ variant: "ghost" })}>
              Términos y Aviso
            </Link>
          </nav>
        </footer>
      </main>
    </div>
  );
}
