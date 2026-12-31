import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CloudOff,
  HelpCircle,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export type StatusTone =
  | "positive"
  | "warning"
  | "danger"
  | "neutral"
  | "accent"
  | "offline";

const TONE_CLASSES: Record<StatusTone, string> = {
  positive: "border-positive/30 bg-positive-subtle text-positive",
  warning: "border-warning/30 bg-warning-subtle text-warning",
  danger: "border-danger/30 bg-danger-subtle text-danger",
  neutral: "border-border-strong/40 bg-subtle text-foreground-secondary",
  accent: "border-accent/35 bg-accent-subtle text-accent",
  offline: "border-warning/30 bg-warning-subtle text-warning",
};

const TONE_ICONS: Record<StatusTone, ReactNode> = {
  positive: <TrendingUp aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />,
  warning: <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />,
  danger: <Ban aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />,
  neutral: <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />,
  accent: <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />,
  offline: <CloudOff aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />,
};

export interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  symbol?: string;
  icon?: "auto" | "down";
  className?: string;
}

/**
 * Badge multi-señal (WCAG 1.4.1): nunca comunica estado solo con color;
 * combina color semántico + icono Lucide + símbolo/etiqueta explícita.
 */
export function StatusBadge({
  tone,
  label,
  symbol,
  icon = "auto",
  className,
}: StatusBadgeProps) {
  const renderedIcon =
    icon === "down" ? (
      <TrendingDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
    ) : (
      TONE_ICONS[tone]
    );

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none tracking-[0.005em] whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {renderedIcon}
      {symbol ? (
        <span className="font-mono text-[11px] font-semibold tabular-nums">
          {symbol}
        </span>
      ) : null}
      <span>{label}</span>
    </span>
  );
}
