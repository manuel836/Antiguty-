"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Calculator,
  CheckCircle2,
  CloudOff,
  Dumbbell,
  History,
  Layers,
  LayoutGrid,
  LineChart,
  Menu,
  Moon,
  Scale,
  Settings,
  ShieldAlert,
  Sun,
  Users,
  X,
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

const MOBILE_DRAWER_ITEMS = [
  {
    href: "/app/programs",
    label: "Programas y plantillas",
    description: "Mesociclos, semanas y días",
    icon: Layers,
  },
  {
    href: "/app/muscles",
    label: "Mapa muscular 2D",
    description: "Volumen efectivo frontal y posterior",
    icon: Activity,
  },
  {
    href: "/app/nutrition",
    label: "Peso y Macros",
    description: "Tendencia EMA y objetivos seguros",
    icon: Scale,
  },
  {
    href: "/app/limitations",
    label: "Lesiones y reemplazos",
    description: "Alertas articulares y Smart Swap",
    icon: ShieldAlert,
  },
  {
    href: "/app/coaching",
    label: "Escritorio de coaching",
    description: "Atletas, check-ins y clones",
    icon: Users,
  },
  {
    href: "/calculators",
    label: "Calculadoras 1RM",
    description: "e1RM, discos por lado y volumen",
    icon: Calculator,
  },
  {
    href: "/app/settings",
    label: "Ajustes y respaldo",
    description: "Unidades, CSV, JSON y nube",
    icon: Settings,
  },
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
    items: [
      { href: "/calculators", label: "Calculadoras 1RM", icon: Calculator },
      { href: "/app/settings", label: "Ajustes", icon: Settings },
    ],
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", prefs.theme !== "light");
  }, [prefs.theme]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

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
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
          <div className="flex h-16 items-center justify-between border-b border-border/80 px-4">
            <Link
              href="/"
              prefetch={isOnline ? undefined : false}
              className="inline-flex min-h-11 min-w-11 items-center gap-2.5 rounded-xl pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-fill font-mono text-xs font-bold text-on-accent">
                IL
              </span>
              <div className="min-w-0">
                <span className="block font-display text-base font-semibold leading-tight tracking-tight text-foreground">
                  {APP_NAME}
                </span>
                <span className="block text-[11px] text-muted">
                  Libro de fuerza
                </span>
              </div>
            </Link>
          </div>

          <nav
            aria-label="Navegación principal"
            className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
          >
            {DESKTOP_NAV_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">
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
                          ? "bg-accent-subtle font-semibold text-foreground"
                          : "text-foreground-secondary hover:bg-surface-hover hover:text-foreground",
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

          <div className="border-t border-border/80 px-4 py-3 text-xs text-muted">
            <p className="font-medium text-foreground-secondary">
              Modo offline-first activo
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums">
              {isOnline ? "Conexión lista" : "Sin cobertura"} ·{" "}
              {outboxCount === 0
                ? "Todo guardado"
                : `${outboxCount} pendientes`}
            </p>
          </div>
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
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-fill font-mono text-xs font-bold text-on-accent">
                  IL
                </span>
                <span className="hidden font-display text-sm font-semibold tracking-tight text-foreground sm:inline">
                  {APP_NAME}
                </span>
              </Link>

              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                <span data-testid="outbox-status-badge" className="shrink-0">
                  {isOnline ? (
                    <span
                      title={
                        outboxCount > 0
                          ? `${outboxCount} registros guardados en este dispositivo`
                          : "Todos tus datos están guardados localmente"
                      }
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground-secondary"
                    >
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-positive"
                      />
                      <span>Guardado</span>
                    </span>
                  ) : (
                    <StatusBadge
                      tone="offline"
                      symbol={`${outboxCount}`}
                      label="Offline"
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

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Abrir menú de secciones"
                  aria-expanded={mobileMenuOpen}
                  data-testid="mobile-more-menu-btn"
                  className="shrink-0 lg:hidden"
                >
                  <Menu aria-hidden="true" className="h-5 w-5" />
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
                    "hidden shrink-0 sm:inline-flex lg:hidden",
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

        {/* Panel móvil "Más secciones" */}
        {mobileMenuOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-sections-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-canvas/85 p-3 backdrop-blur-sm lg:hidden"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setMobileMenuOpen(false);
              }
            }}
          >
            <div className="il-enter flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border-strong bg-elevated">
              <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
                <h2
                  id="mobile-sections-title"
                  className="font-display text-base font-semibold text-foreground"
                >
                  Todas las secciones
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Cerrar menú de secciones"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <X aria-hidden="true" className="h-5 w-5" />
                </Button>
              </div>

              <div className="flex-1 divide-y divide-border/75 overflow-y-auto px-2 py-2">
                {MOBILE_DRAWER_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={isOnline ? undefined : false}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex min-h-14 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                        active
                          ? "bg-accent-subtle text-foreground"
                          : "hover:bg-surface-hover",
                      )}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                        <Icon aria-hidden="true" className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {item.label}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {item.description}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3">
                <span className="text-xs text-foreground-secondary">
                  Apariencia del gimnasio
                </span>
                <Button variant="secondary" onClick={toggleTheme} className="text-xs">
                  {prefs.theme === "light" ? (
                    <>
                      <Moon aria-hidden="true" className="h-4 w-4" />
                      Modo oscuro
                    </>
                  ) : (
                    <>
                      <Sun aria-hidden="true" className="h-4 w-4" />
                      Modo claro
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        ) : null}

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
