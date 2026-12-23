import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowLeft, FileText } from "lucide-react";
import { APP_NAME, HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { buttonVariants } from "@/shared/ui/button";

export const metadata: Metadata = {
  title: "Términos de Uso y Aviso de Salud",
  description: `Condiciones de uso, propiedad de datos del atleta, aviso no médico y atribuciones de código abierto de ${APP_NAME}.`,
};

export default function TermsPage() {
  return (
    <div className="safe-area-pad min-h-dvh bg-canvas text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link href="/" className={buttonVariants({ variant: "ghost" })}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Inicio</span>
          </Link>
          <Link
            href="/app/workout"
            className={buttonVariants({ variant: "primary" })}
          >
            <Activity aria-hidden="true" className="h-4 w-4" />
            <span>Entrenar</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-border bg-surface p-6">
          <div className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-accent">
            <FileText aria-hidden="true" className="h-4 w-4" />
            <span>Condiciones de servicio y aviso informativo</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Términos de Uso de {APP_NAME}
          </h1>
          <p className="mt-2 text-xs text-muted">
            Última actualización: 23 de diciembre de 2026
          </p>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-foreground-secondary">
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                1. Aviso médico y responsabilidad física
              </h2>
              <p>{HEALTH_DISCLAIMER}</p>
              <p>
                Ante dolor agudo, lesión previa o condición cardiovascular, consulta a
                un profesional sanitario calificado antes de ejecutar o modificar un
                programa de entrenamiento. Las advertencias de <em>Smart Swap</em> son
                filtros de apoyo informativo y nunca sustituyen criterio clínico.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                2. Propiedad total de tus datos
              </h2>
              <p>
                Conservas el 100% de la propiedad sobre los entrenamientos, programas,
                notas y registros históricos que captures o importes. {APP_NAME}{" "}
                ofrece exportación abierta en JSON y CSV sin bloqueo por suscripción.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                3. Uso aceptable
              </h2>
              <p>
                La plataforma está diseñada para seguimiento personal de fuerza e
                hipertrofia. Queda prohibido intentar acceder a datos de otros
                usuarios o comprometer la integridad del servicio.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                4. Atribución de recursos abiertos
              </h2>
              <p>
                La semilla base de metadatos de ejercicios proviene del JSON de
                dominio público de <code>yuhonas/free-exercise-db</code> (The
                Unlicense), sin utilizar ni enlazar sus imágenes. Los iconos de
                interfaz provienen de <code>lucide-react</code> (MIT).
              </p>
            </section>
          </div>
        </section>

        <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
          {HEALTH_DISCLAIMER}
        </footer>
      </main>
    </div>
  );
}
