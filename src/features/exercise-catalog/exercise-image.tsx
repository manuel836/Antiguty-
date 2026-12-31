"use client";

import { useEffect, useState } from "react";
import { Dumbbell } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export interface ExerciseImageProps {
  src?: string | null;
  alt: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ExerciseImageProps["size"]>, string> = {
  sm: "h-11 w-11 rounded-xl",
  md: "h-16 w-16 rounded-xl",
  lg: "aspect-square w-full max-w-[320px] rounded-2xl",
};

const ICON_CLASSES: Record<NonNullable<ExerciseImageProps["size"]>, string> = {
  sm: "h-5 w-5",
  md: "h-6 w-6",
  lg: "h-10 w-10",
};

/**
 * Ilustración de ejercicio segura en modo offline:
 * - Online: carga el archivo WebP local y el Service Worker lo cachea (CacheFirst).
 * - Offline: solo monta el elemento <img> si la imagen ya existe en Cache Storage,
 *   evitando errores de red en consola para ilustraciones aún no visitadas.
 */
export function ExerciseImage({
  src,
  alt,
  size = "md",
  className,
}: ExerciseImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [offlineVerifiedSrc, setOfflineVerifiedSrc] = useState<string | null>(null);

  const isOffline =
    typeof navigator !== "undefined" && navigator.onLine === false;

  useEffect(() => {
    if (!src || !isOffline) {
      return;
    }

    let cancelled = false;
    const checkCache = async () => {
      try {
        if (typeof caches !== "undefined") {
          const match = await caches.match(src, { ignoreSearch: true });
          if (!cancelled && match) {
            setOfflineVerifiedSrc(src);
          }
        }
      } catch {
        // Fallback silencioso si Cache API no está disponible
      }
    };
    void checkCache();
    return () => {
      cancelled = true;
    };
  }, [src, isOffline]);

  const resolvedSrc = !src
    ? null
    : !isOffline
      ? src
      : offlineVerifiedSrc === src
        ? src
        : null;
  const showImage = Boolean(resolvedSrc) && failedSrc !== resolvedSrc;

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden border border-border/80 bg-subtle",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {showImage && resolvedSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolvedSrc}
          alt={alt}
          loading={size === "lg" ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailedSrc(resolvedSrc)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Dumbbell
          aria-hidden="true"
          className={cn("text-muted", ICON_CLASSES[size])}
        />
      )}
    </div>
  );
}
