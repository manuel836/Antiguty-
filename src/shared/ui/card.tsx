import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export const cardVariants = cva(
  "rounded-2xl text-foreground transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]",
  {
    variants: {
      variant: {
        default: "il-surface border border-border bg-surface",
        elevated: "il-surface border border-border bg-elevated",
        interactive:
          "il-surface border border-border bg-surface hover:border-border-strong hover:bg-surface-hover",
        accent: "il-hero-forge border border-accent/45 bg-surface",
        live: "il-hero-live border border-positive/40 bg-surface",
        subtle: "border border-border/80 bg-subtle/60",
        dashed: "border border-dashed border-border-strong/75 bg-surface",
      },
      padding: {
        none: "",
        sm: "p-3.5 sm:p-4",
        md: "p-4 sm:p-5",
        lg: "p-5 sm:p-6",
      },
    },
    defaultVariants: {
      variant: "default",
      padding: "md",
    },
  },
);

export interface CardProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

/**
 * Superficie atlética mecanizada (Obsidiana & Naranja Forja):
 * elevación táctil con brillo especular superior de 1px y variantes semánticas
 * claras (accent = Naranja Forja, live = sesión activa en vivo).
 */
export function Card({ className, variant, padding, ...props }: CardProps) {
  return (
    <div
      className={cn(cardVariants({ variant, padding }), className)}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b border-border/75 px-4 py-3.5 sm:px-5 sm:py-4",
        className,
      )}
      {...props}
    />
  );
}

export function CardBody({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4 py-4 sm:px-5", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-border/75 bg-subtle/35 px-4 py-3 sm:px-5",
        className,
      )}
      {...props}
    />
  );
}
