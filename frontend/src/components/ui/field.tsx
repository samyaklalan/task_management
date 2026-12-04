"use client";

import { AlertCircle, ChevronDown } from "lucide-react";
import {
  cloneElement,
  forwardRef,
  isValidElement,
  useId,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

const controlBase =
  "w-full rounded-lg border bg-white text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors " +
  "focus:outline-none focus:ring-3 focus:ring-accent/15 disabled:bg-zinc-50 disabled:text-zinc-500";

function controlClass(invalid?: boolean, className?: string) {
  return cn(
    controlBase,
    invalid ? "border-red-400 focus:border-red-500 focus:ring-red-500/15" : "border-zinc-300 hover:border-zinc-400 focus:border-accent",
    className,
  );
}

type Invalid = { invalid?: boolean };

export const Input = forwardRef<HTMLInputElement, ComponentProps<"input"> & Invalid>(function Input(
  { invalid, className, ...props },
  ref,
) {
  return <input ref={ref} aria-invalid={invalid || undefined} className={controlClass(invalid, cn("h-10 px-3", className))} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentProps<"textarea"> & Invalid>(function Textarea(
  { invalid, className, rows = 4, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={controlClass(invalid, cn("resize-y px-3 py-2.5 leading-relaxed", className))}
      {...props}
    />
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  ComponentProps<"select"> & Invalid & { controlClassName?: string }
>(function Select(
  { invalid, className, controlClassName, children, ...props },
  ref,
) {
  // Width/height classes apply to the wrapper so the chevron stays inside the box.
  return (
    <span className={cn("relative inline-flex h-10 w-full text-sm", className)}>
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={controlClass(
          invalid,
          cn("h-full min-h-8 w-full appearance-none pr-9 pl-3 text-[length:inherit]", controlClassName),
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
    </span>
  );
});

interface FieldProps {
  label: ReactNode;
  /** The control: an Input, Textarea or Select. Its id, aria-describedby are wired up here. */
  children: ReactElement<{ id?: string; "aria-describedby"?: string }>;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  /** Visually hide the label (it stays for screen readers). */
  hideLabel?: boolean;
}

/** Label + control + hint/error, linked for screen readers. */
export function Field({ label, children, hint, error, required, className, hideLabel }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  const control = isValidElement(children)
    ? cloneElement(children, { id, "aria-describedby": describedBy })
    : children;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cn("text-[13px] font-medium text-zinc-800", hideLabel && "sr-only")}>
        {label}
        {required && (
          <span className="ml-0.5 text-red-600" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {control}
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-[13px] text-red-700">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-[13px] text-zinc-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** Form-level message (server error, stale update) shown above the buttons. */
export function FormAlert({
  tone = "error",
  title,
  children,
}: {
  tone?: "error" | "warning" | "success";
  title?: string;
  children: ReactNode;
}) {
  const tones = {
    error: "border-red-200 bg-red-50 text-red-800",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    success: "border-green-200 bg-green-50 text-green-800",
  };
  return (
    <div role={tone === "success" ? "status" : "alert"} className={cn("flex gap-2.5 rounded-lg border px-3.5 py-3 text-[13px] leading-relaxed", tones[tone])}>
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}