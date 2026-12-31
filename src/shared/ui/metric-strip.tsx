import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export interface MetricStripItem {
  id: string;
  label: string;
  value: ReactNode;
  hint?: string;
  href?: string;
  testId?: string;
  tone?: "default" | "accent" | "positive" | "warning" | "danger";
}

export interface MetricStripProps {
  items: MetricStripItem[];
  ariaLabel: string;
  columns?: 2 | 3 | 4;
  className?: string;
}

const GRID_COLS: Record<NonNullable<MetricStripProps["columns"]>, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
};

const VALUE_TONES: Record<NonNullable<MetricStripItem["tone"]>, string> = {
  default: "text-foreground",
  accent: "text-accent",
  positive: "text-positive",
  warning: "text-warning",
  danger: "text-danger",
};

/**
 * Tira de indicadores del libro mayor (Ledger Strip):
 * reemplaza cuadrículas repetitivas de mini-tarjetas con una sola superficie
 * dividida por líneas hairline y numerales tabulares alineados.
 */
export function MetricStrip({
  items,
  ariaLabel,
  columns = 3,
  className,
}: MetricStripProps) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        "grid overflow-hidden rounded-2xl border border-border bg-surface",
        columns === 4
          ? "grid-cols-2 divide-y divide-border lg:grid-cols-4 lg:divide-x lg:divide-y-0"
          : cn(
              GRID_COLS[columns],
              "divide-y divide-border sm:divide-x sm:divide-y-0",
            ),
        className,
      )}
    >
      {items.map((item, idx) => {
        const inner = (
          <>
            <span className="text-xs font-medium text-muted">{item.label}</span>
            <span
              data-testid={item.testId}
              className={cn(
                "mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums",
                VALUE_TONES[item.tone ?? "default"],
              )}
            >
              {item.value}
            </span>
            {item.hint ? (
              <span className="mt-1 text-xs text-foreground-secondary">
                {item.hint}
              </span>
            ) : null}
          </>
        );

        const cellClass = cn(
          "flex min-h-[84px] flex-col justify-between p-4 sm:p-5",
          columns === 4 && idx % 2 === 1 ? "border-l border-border lg:border-l-0" : "",
        );

        if (item.href) {
          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={false}
              className={cn(
                cellClass,
                "transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
              )}
            >
              {inner}
            </Link>
          );
        }

        return (
          <div key={item.id} className={cellClass}>
            {inner}
          </div>
        );
      })}
    </section>
  );
}
