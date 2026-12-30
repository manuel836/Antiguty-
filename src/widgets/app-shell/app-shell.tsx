"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CloudOff,
  CheckCircle2,
  Dumbbell,
  History,
  LayoutGrid,
  LineChart,
  Settings,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CloudSyncProvider } from "@/features/cloud-sync/cloud-sync-provider";
import { APP_NAME } from "@/shared/config/brand";
import { getOutboxPendingCount, localDb } from "@/shared/db/local-db";
import {
  saveLocalPreferences,
  useLocalPreferences,
} from "@/shared/lib/preferences";
import { cn } from "@/shared/lib/cn";
import { Button, buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";

const OUTBOX_EVENT = "ironledger:outbox-changed";

export function notifyOutboxChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OUTBOX_EVENT));
  }
}

function subscribeOnlineStatus(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function getOnlineServerSnapshot(): boolean {
  return true;
}

const NAV_ITEMS = [
  { href: "/app", label: "Panel", icon: LayoutGrid },
  { href: "/app/workout", label: "Entrenar", icon: Dumbbell },
  { href: "/app/analytics", label: "Progresión", icon: LineChart },
  { href: "/app/exercises", label: "Catálogo", icon: BookOpen },
  { href: "/app/history", label: "Historial", icon: History },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const prefs = useLocalPreferences();
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getOnlineServerSnapshot,
  );
  const [outboxCount, setOutboxCount] = useState(0);

  useEffect(() => {
    const refreshOutbox = async () => {
      try {
        const count = await getOutboxPendingCount(localDb);
        setOutboxCount(count);
      } catch {
        setOutboxCount(0);
      }
    };

    void refreshOutbox();
    window.addEventListener(OUTBOX_EVENT, refreshOutbox);

    return () => {
      window.removeEventListener(OUTBOX_EVENT, refreshOutbox);
    };
  }, [pathname]);

  const toggleWeightUnit = () => {
    const nextUnit = prefs.weightUnit === "kg" ? "lb" : "kg";
    saveLocalPreferences({ weightUnit: nextUnit });
  };

  return (
    <CloudSyncProvider onOutboxChanged={notifyOutboxChanged}>
    <div className="safe-area-pad flex min-h-dvh flex-col bg-canvas text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <Link
            href="/"
            prefetch={isOnline ? undefined : false}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-xl pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-fill font-mono text-xs font-bold text-on-accent">
              IL
            </span>
            <span className="hidden text-sm font-semibold tracking-tight text-foreground sm:inline">
              {APP_NAME}
            </span>
          </Link>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span data-testid="outbox-status-badge" className="shrink-0">
              {isOnline ? (
                <StatusBadge
                  tone={outboxCount > 0 ? "warning" : "positive"}
                  symbol={outboxCount > 0 ? `${outboxCount}` : "✓"}
                  label={outboxCount > 0 ? "En cola" : "Local listo"}
                />
              ) : (
                <StatusBadge
                  tone="offline"
                  symbol={`${outboxCount}`}
                  label="Offline · cola"
                />
              )}
            </span>

            <span className="sr-only" aria-live="polite">
              {isOnline ? "Conectado." : "Sin conexión."} {outboxCount} mutaciones en cola local.
            </span>

            <Button
              variant="secondary"
              size="default"
              onClick={toggleWeightUnit}
              aria-label={`Cambiar unidad de peso. Actual: ${prefs.weightUnit}`}
              data-testid="unit-toggle-btn"
              className="px-2.5 font-mono text-xs font-semibold uppercase sm:px-3"
            >
              {isOnline ? (
                <CheckCircle2 aria-hidden="true" className="hidden h-3.5 w-3.5 sm:inline" />
              ) : (
                <CloudOff aria-hidden="true" className="hidden h-3.5 w-3.5 sm:inline" />
              )}
              {prefs.weightUnit}
            </Button>

            <Link
              href="/app/settings"
              prefetch={isOnline ? undefined : false}
              aria-label="Ajustes de gimnasio"
              aria-current={pathname.startsWith("/app/settings") ? "page" : undefined}
              className={cn(
                buttonVariants({
                  variant: pathname.startsWith("/app/settings") ? "primary" : "ghost",
                  size: "icon",
                }),
                "shrink-0",
              )}
            >
              <Settings aria-hidden="true" className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-5 pb-48 sm:px-6">
        {children}
      </main>

      <nav
        aria-label="Navegación principal"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm"
      >
        <div className="mx-auto grid w-full max-w-4xl grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/app"
                ? pathname === "/app"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={isOnline ? undefined : false}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-14 min-w-11 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  isActive
                    ? "text-accent"
                    : "text-foreground-secondary hover:text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
    </CloudSyncProvider>
  );
}
