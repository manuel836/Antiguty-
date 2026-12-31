"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/shared/ui/button";

export default function GlobalSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("IronLedger route error:", error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-12 text-foreground">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-surface p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold tracking-tight text-foreground">
              Ocurrió un error inesperado
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground-secondary">
              Tus entrenamientos guardados localmente siguen intactos en este dispositivo.
              Puedes reintentar cargar esta vista o volver al panel principal.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={reset}>
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            Reintentar
          </Button>
          <Link href="/app" className={buttonVariants({ variant: "secondary" })}>
            <Home aria-hidden="true" className="h-4 w-4" />
            Ir al panel
          </Link>
        </div>
      </div>
    </main>
  );
}
