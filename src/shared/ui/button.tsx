import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export const buttonVariants = cva(
  "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-accent-fill text-on-accent hover:opacity-90",
        secondary:
          "border border-border-strong bg-surface text-foreground hover:bg-subtle",
        subtle: "bg-subtle text-foreground hover:opacity-90",
        danger: "border border-danger bg-danger-subtle text-danger hover:opacity-90",
        ghost: "text-foreground-secondary hover:bg-subtle hover:text-foreground",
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

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
