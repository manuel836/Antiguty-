import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export const buttonVariants = cva(
  "inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold tracking-[-0.01em] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-accent-fill font-bold text-on-accent hover:opacity-92",
        secondary:
          "il-surface border border-border-strong/75 bg-surface text-foreground hover:border-border-strong hover:bg-surface-hover",
        subtle: "bg-subtle text-foreground hover:bg-surface-hover",
        danger:
          "border border-danger/55 bg-danger-subtle text-danger hover:border-danger hover:opacity-92",
        ghost:
          "font-medium text-foreground-secondary hover:bg-subtle hover:text-foreground",
      },
      size: {
        default: "min-h-11 px-4 py-2.5",
        lg: "min-h-12 px-5 py-3 text-base",
        icon: "h-11 w-11 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
