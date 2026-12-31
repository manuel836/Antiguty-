"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  CloudOff,
  Dumbbell,
  History,
  Layers,
  LayoutGrid,
  LineChart,
  Moon,
  Scale,
  Settings,
  ShieldAlert,
  Sun,
  Users,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CloudSyncProvider } from "@/features/cloud-sync/cloud-sync-provider";
import { APP_NAME } from "@/shared/config/brand";
import { getOutboxPendingCount, localDb } from "@/shared/db/local-db";
import { cn } from "@/shared/lib/cn";
import {
  saveLocalPreferences,
  useLocalPreferences,
} from "@/shared/lib/preferences";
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

const MOBILE_NAV_ITEMS = [
  { href: "/app", label: "Panel", icon: LayoutGrid },
  { href: "/app/workout", label: "Entrenar", icon: Dumbbell },
  { href: "/app/analytics", label: "Progresión", icon: LineChart },
  { href: "/app/exercises", label: "Catálogo", icon: BookOpen },
  { href: "/app/history", label: "Historial", icon: History },
];

const DESKTOP_NAV_GROUPS = [
  {
    title: "Entrenamiento",
    items: [
      { href: "/app", label: "Panel", icon: LayoutGrid },
      { href: "/app/workout", label: "Entrenar", icon: Dumbbell },
      { href: "/app/programs", label: "Programas", icon: Layers },
      { href: "/app/exercises", label: "Catálogo", icon: BookOpen },
      { href: "/app/history", label: "Historial", icon: History },
    ],
  },
  {
    title: "Analítica y Salud",
    items: [
      { href: "/app/analytics", label: "Progresión", icon: LineChart },
      { href: "/app/muscles", label: "Mapa muscular", icon: Activity },
      { href: "/app/nutrition", label: "Peso y Macros", icon: Scale },
      { href: "/app/limitations", label: "Lesiones", icon: ShieldAlert },
      { href: "/app/coaching", label: "Coaching", icon: Users },
    ],
  },
  {
    title: "Sistema",
    items: [{ href: "/app/settings", label: "Ajustes", icon: Settings }],
  },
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
    document.documentElement.classList.toggle("dark", prefs.theme !== "light");
  }, [prefs.theme]);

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

  const toggleTheme = () => {
    const nextTheme = prefs.theme === "light" ? "dark" : "light";
    saveLocalPreferences({ theme: nextTheme });
  };

  const isRouteActive = (href: string) =>
    href === "/app" ? pathname === "/app" : pathname.startsWith(href);

  return (
    <CloudSyncProvider onOutboxChanged={notifyOutboxChanged}>
      <div className="safe-area-pad flex min-h-dvh bg-canvas text-foreground">
        {/* Rail lateral de escritorio */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
          <div className="flex h-16 items-center border-b border-border/80 px-4">
            <Link
              href="/"
              prefetch={isOnline ? undefined : false}
              className="inline-flex min-h-11 min-w-11 items-center gap-2.5 rounded-xl pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-fill font-mono text-xs font-bold text-on-accent">
                IL
              </span>
              <span className="font-display text-base font-semibold tracking-tight text-foreground">
                {APP_NAME}
              </span>
            </Link>
          </div>

          <nav
            aria-label="Navegación principal"
            className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
          >
            {DESKTOP_NAV_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-3 pb-1 text-[11px] font-semibold text-muted">
                  {group.title}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={isOnline ? undefined : false}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        active
                          ? "bg-subtle font-semibold text-foreground"
                          : "text-foreground-secondary hover:bg-subtle/70 hover:text-foreground",
                      )}
                    >
                      <Icon
                        aria-hidden="true"
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-accent" : "text-muted",
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        {/* Columna de trabajo */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-border/80 bg-canvas/90 backdrop-blur-md">
            <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-2 px-3 sm:px-6 lg:justify-end">
              <Link
                href="/"
                prefetch={isOnline ? undefined : false}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-xl pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-fill font-mono text-xs font-bold text-on-accent">
                  IL
                </span>
                <span className="hidden font-display text-sm font-semibold tracking-tight text-foreground sm:inline">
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
                  {isOnline ? "Conectado." : "Sin conexión."} {outboxCount} cambios en
                  cola local.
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
                    <CheckCircle2
                      aria-hidden="true"
                      className="hidden h-3.5 w-3.5 sm:inline"
                    />
                  ) : (
                    <CloudOff
                      aria-hidden="true"
                      className="hidden h-3.5 w-3.5 sm:inline"
                    />
                  )}
                  {prefs.weightUnit}
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleTheme}
                  data-testid="theme-toggle-btn"
                  aria-label={
                    prefs.theme === "light"
                      ? "Cambiar a modo oscuro"
                      : "Cambiar a modo claro"
                  }
                  className="hidden shrink-0 sm:inline-flex"
                >
                  {prefs.theme === "light" ? (
                    <Moon aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Sun aria-hidden="true" className="h-4 w-4" />
                  )}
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
                    "shrink-0 lg:hidden",
                  )}
                >
                  <Settings aria-hidden="true" className="h-5 w-5" />
                </Link>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-48 sm:px-6 lg:pb-28">
            {children}
          </main>
        </div>

        {/* Barra inferior móvil */}
        <nav
          aria-label="Navegación móvil"
          className="fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        >
          <div className="mx-auto grid w-full max-w-5xl grid-cols-5">
            {MOBILE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={isOnline ? undefined : false}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-14 min-w-11 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    active
                      ? "text-accent"
                      : "text-foreground-secondary hover:text-foreground",
                  )}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 right-4 left-4 h-0.5 rounded-full bg-accent"
                    />
                  ) : null}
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
