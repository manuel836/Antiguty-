import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

/**
 * Estado vacío instructivo (Impeccable):
 * explica con claridad qué hace esta vista y ofrece el siguiente paso concreto.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong/75 bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      {icon ? (
        <div
          aria-hidden="true"
          className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-subtle text-accent"
        >
          {icon}
        </div>
      ) : null}
      <p className="font-display text-base font-semibold text-foreground sm:text-lg">
        {title}
      </p>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-foreground-secondary">
        {description}
      </p>
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
