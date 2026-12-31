"use client";

import { useSyncExternalStore } from "react";
import { Cloud, ExternalLink, LogOut, RefreshCw } from "lucide-react";
import { useCloudSync } from "@/features/cloud-sync/cloud-sync-provider";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { StatusBadge } from "@/shared/ui/status-badge";

function subscribeNoop(): () => void {
  return () => {};
}

function getIsEmbedded(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function getStandaloneHref(): string {
  if (typeof window === "undefined") {
    return "/";
  }
  const url = new URL(window.location.href);
  if (url.hostname === "127.0.0.1") {
    url.hostname = "localhost";
  }
  return url.toString();
}

export function CloudSyncCard() {
  const cloud = useCloudSync();
  const isEmbedded = useSyncExternalStore(
    subscribeNoop,
    getIsEmbedded,
    () => false,
  );
  const standaloneHref = useSyncExternalStore(
    subscribeNoop,
    getStandaloneHref,
    () => "/",
  );

  if (!cloud) {
    return null;
  }

  const showBrowserLink = isEmbedded || cloud.needsExternalBrowser;

  return (
    <Card
      variant="default"
      padding="none"
      aria-label="Respaldo y sincronización en la nube"
      className="overflow-hidden"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:flex-nowrap sm:px-5">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-accent-subtle text-accent">
            <Cloud aria-hidden="true" className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-semibold text-foreground">
              Cuenta y respaldo en la nube
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
              Entrena 100 % sin conexión y sin cuenta. Al iniciar sesión con
              Google se respaldan tus sesiones, programas, medidas y notas de
              forma privada entre dispositivos.
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <StatusBadge
            tone={
              cloud.syncing
                ? "warning"
                : cloud.user
                  ? "positive"
                  : "neutral"
            }
            label={
              cloud.syncing
                ? "Sincronizando"
                : cloud.user
                  ? "Conectada"
                  : "Solo local"
            }
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/75 bg-subtle/35 px-4 py-3 sm:px-5">
        {cloud.user ? (
          <>
            <div className="min-w-0 text-xs">
              <p className="truncate font-semibold text-foreground">
                {cloud.user.displayName || cloud.user.email || "Cuenta de Google"}
              </p>
              {cloud.user.email ? (
                <p className="truncate text-muted">{cloud.user.email}</p>
              ) : null}
              {cloud.lastSyncedAt ? (
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted">
                  Última sincronización:{" "}
                  {new Date(cloud.lastSyncedAt).toLocaleTimeString("es-MX", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                data-testid="cloud-sync-now-btn"
                disabled={cloud.syncing}
                onClick={() => void cloud.syncNow()}
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                Sincronizar ahora
              </Button>
              <Button
                variant="secondary"
                data-testid="google-signout-btn"
                onClick={() => void cloud.signOutAccount()}
              >
                <LogOut aria-hidden="true" className="h-4 w-4" />
                Cerrar sesión
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              data-testid="google-signin-sync-btn"
              disabled={!cloud.authReady || cloud.syncing}
              onClick={() => void cloud.signInAndSync()}
            >
              Iniciar sesión con Google
            </Button>
            {showBrowserLink ? (
              <a
                href={standaloneHref}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "secondary" })}
              >
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
                Abrir en el navegador para iniciar sesión
              </a>
            ) : null}
          </div>
        )}
      </div>

      {cloud.syncError ? (
        <p
          role="alert"
          className="border-t border-danger/30 bg-danger-subtle/50 px-4 py-2.5 text-xs font-medium text-danger sm:px-5"
        >
          {cloud.syncError}
        </p>
      ) : null}
    </Card>
  );
}
