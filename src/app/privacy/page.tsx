import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowLeft, ShieldCheck } from "lucide-react";
import { APP_NAME, HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { buttonVariants } from "@/shared/ui/button";

export const metadata: Metadata = {
  title: "Política de Privacidad Local-First",
  description: `Cómo protege ${APP_NAME} tus registros de entrenamiento, lesiones y preferencias con almacenamiento local en IndexedDB y aislamiento RLS.`,
};

export default function PrivacyPage() {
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
          <div className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-positive">
            <ShieldCheck aria-hidden="true" className="h-4 w-4" />
            <span>Privacidad por arquitectura (Local-First)</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Política de Privacidad de {APP_NAME}
          </h1>
          <p className="mt-2 text-xs text-muted">
            Última actualización: 23 de diciembre de 2026
          </p>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-foreground-secondary">
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                1. Almacenamiento local prioritario
              </h2>
              <p>
                Todos tus entrenamientos, series, programas periodizados,
                limitaciones físicas y preferencias se almacenan localmente en tu
                navegador mediante IndexedDB (<code>TrainingAppOfflineDB</code>) y{" "}
                <code>localStorage</code>. En la versión actual local-first no se
                envían tus series a servidores de terceros.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                2. Cero rastreadores publicitarios
              </h2>
              <p>
                {APP_NAME} no incluye píxeles publicitarios, venta de datos ni
                seguimiento entre sitios. Las calculadoras públicas en{" "}
                <code>/calculators</code> funcionan directamente en tu navegador sin
                exigir registro.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                3. Portabilidad y borrado bajo tu control
              </h2>
              <p>
                Puedes exportar en cualquier momento tu historial completo en formato
                JSON o CSV normalizado a kilogramos desde <strong>Ajustes</strong>.
                Para eliminar tus datos locales basta con borrar los datos del sitio
                en la configuración de tu navegador.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                4. Sincronización opcional en la nube (futura)
              </h2>
              <p>
                Cuando habilites la sincronización opcional con cuenta, cada tabla
                en PostgreSQL aplica aislamiento estricto mediante{" "}
                <em>Row Level Security (RLS)</em> basado en tu identificador{" "}
                <code>auth.uid()</code>, de modo que ninguna otra cuenta pueda leer o
                modificar tus registros.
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
