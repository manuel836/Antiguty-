import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export const cardVariants = cva(
  "rounded-2xl text-foreground transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]",
  {
    variants: {
      variant: {
        default: "border border-border bg-surface",
        elevated: "border border-border bg-elevated",
        interactive:
          "border border-border bg-surface hover:border-border-strong hover:bg-surface-hover",
        accent: "border border-accent/40 bg-accent-subtle",
        subtle: "border border-border/70 bg-subtle/55",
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
 * Superficie arquitectónica única (Impeccable Operate mode):
 * declara la elevación una sola vez mediante capa de superficie + borde nítido,
 * evitando sombras difusas pesadas o tarjetas anidadas innecesarias.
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
  return (
    <div className={cn("px-4 py-4 sm:px-5", className)} {...props} />
  );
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
