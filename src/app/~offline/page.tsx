import Link from "next/link";
import { CloudOff, RefreshCw } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

export default function OfflineFallbackPage() {
  return (
    <main className="safe-area-pad mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-5 py-12 text-center">
      <div className="w-full rounded-2xl border border-border bg-surface p-7">
        <div className="mb-5 flex justify-center">
          <StatusBadge tone="offline" label="Sin conexión · Modo local activo" />
        </div>
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-subtle text-accent">
          <CloudOff aria-hidden="true" className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
          Estás entrenando sin señal
        </h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-foreground-secondary">
          La aplicación sigue disponible en tu dispositivo. Tus series confirmadas están
          guardadas localmente y se respaldarán al recuperar conexión.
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
