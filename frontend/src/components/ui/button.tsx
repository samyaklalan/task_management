import Link from "next/link";
import { forwardRef, type ComponentProps, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { Spinner } from "./spinner";

/**
 * Buttons from the approved design (A · Calm workspace):
 * - primary:   indigo, white text, semibold ("+ New task")
 * - secondary: white with a zinc border ("Space: All", "Priority", "Sort")
 * - ghost:     no border, for low-emphasis actions
 * - danger / danger-outline: destructive actions
 * - dashed:    the "+ Add task" placeholder at the bottom of a column
 */
type Variant = "primary" | "secondary" | "ghost" | "danger" | "danger-outline" | "dashed";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

const variants: Record<Variant, string> = {
  primary:
    "bg-accent text-white font-semibold shadow-sm hover:bg-accent-hover active:bg-accent-hover disabled:bg-accent/60",
  secondary:
    "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 hover:border-zinc-400 disabled:text-zinc-400",
  ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:text-zinc-400",
  danger: "bg-red-600 text-white font-semibold shadow-sm hover:bg-red-700 disabled:bg-red-600/60",
  "danger-outline":
    "border border-red-200 bg-white text-red-700 hover:bg-red-50 hover:border-red-300 disabled:opacity-60",
  dashed:
    "border border-dashed border-zinc-300 bg-transparent text-zinc-600 hover:border-zinc-400 hover:bg-white hover:text-zinc-900",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-md",
  md: "h-[38px] px-3.5 text-[13px] gap-2 rounded-lg",
  lg: "h-10 px-4 text-sm gap-2 rounded-lg",
  icon: "h-[38px] w-[38px] rounded-lg",
  "icon-sm": "h-8 w-8 rounded-md",
};

const baseClass =
  "inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium transition-colors disabled:cursor-not-allowed select-none";

export function buttonClass(variant: Variant = "secondary", size: Size = "md", className?: string) {
  return cn(baseClass, variants[variant], sizes[size], className);
}

interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, className, children, disabled, type, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner className="size-4" /> : icon}
      {children}
    </button>
  );
});

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

/** A link that looks like a button (same variants and sizes). */
export function ButtonLink({ variant = "secondary", size = "md", icon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...props}>
      {icon}
      {children}
    </Link>
  );
}
