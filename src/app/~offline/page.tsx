import Link from "next/link";
import { Database, RefreshCw } from "lucide-react";
import { StatusBadge } from "@/shared/ui/status-badge";
import { buttonVariants } from "@/shared/ui/button";
import { cn } from "@/shared/lib/cn";

export default function OfflineFallbackPage() {
  return (
    <main className="safe-area-pad mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-5 py-12 text-center">
      <div className="w-full rounded-2xl border border-border bg-surface p-6">
        <div className="mb-4 flex justify-center">
          <StatusBadge tone="offline" label="Sin conexión · Modo local activo" />
        </div>
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-subtle text-accent">
          <Database aria-hidden="true" className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Estás entrenando sin señal
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-foreground-secondary">
          El App Shell está disponible localmente. Las series confirmadas permanecen
          guardadas en IndexedDB y se encolarán para sincronizar al recuperar cobertura.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full")}
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Volver al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
