"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, Download, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/shared/ui/button";

export default function AppWorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("IronLedger workspace error:", error);
  }, [error]);

  return (
    <section
      role="alert"
      className="mx-auto my-8 w-full max-w-lg space-y-5 rounded-2xl border border-border bg-surface p-6"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold tracking-tight text-foreground">
            No se pudo mostrar esta pantalla
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-foreground-secondary">
            Tus datos locales no se perdieron. Puedes reintentar o abrir Ajustes para
            descargar un respaldo completo en JSON.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={reset}>
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          Reintentar
        </Button>
        <Link href="/app/settings" className={buttonVariants({ variant: "secondary" })}>
          <Download aria-hidden="true" className="h-4 w-4" />
          Ajustes y respaldo
        </Link>
      </div>
    </section>
  );
}
