import Link from "next/link";
import { Activity, Home } from "lucide-react";
import { APP_NAME } from "@/shared/config/brand";
import { buttonVariants } from "@/shared/ui/button";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-12 text-foreground">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-surface p-6">
        <p className="font-mono text-xs font-semibold uppercase text-muted">404 · {APP_NAME}</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
          Esta página no existe
        </h1>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          El enlace puede haber cambiado o estar mal escrito. Puedes volver al inicio o
          entrar directo a tu panel de entrenamiento.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/app/workout" className={buttonVariants({ variant: "primary" })}>
            <Activity aria-hidden="true" className="h-4 w-4" />
            Entrenar ahora
          </Link>
          <Link href="/" className={buttonVariants({ variant: "secondary" })}>
            <Home aria-hidden="true" className="h-4 w-4" />
            Inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
