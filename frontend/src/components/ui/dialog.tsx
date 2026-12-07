"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { Button } from "./button";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  /** "modal" is centred; "drawer" slides in from the right, full height. */
  variant?: "modal" | "drawer";
  size?: "sm" | "md" | "lg" | "xl";
  /** Extra content in the header row, next to the close button. */
  headerExtra?: ReactNode;
}

const widths = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-3xl" };

/**
 * Built on the native <dialog>: focus is trapped and restored, Esc closes it,
 * and the rest of the page is inert while it is open.
 */
export function Dialog({ open, onClose, title, description, children, variant = "modal", size = "md", headerExtra }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const drawer = variant === "drawer";
  return (
    <dialog
      ref={ref}
      // Only this dialog's own close/cancel: React also hands these events to the
      // dialogs around a nested one (a confirm inside the task panel), which must stay open.
      onClose={(event) => {
        if (event.target === ref.current) onClose();
      }}
      onCancel={(event) => {
        if (event.target !== ref.current) return;
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // click on the backdrop
      }}
      aria-labelledby={titleId}
      className={cn(
        "m-0 bg-white p-0 text-zinc-900 shadow-2xl backdrop:backdrop-blur-[1px]",
        drawer
          ? "fixed inset-y-0 right-0 left-auto h-dvh max-h-dvh w-full max-w-[560px] border-l border-zinc-200"
          : cn("fixed inset-0 m-auto h-fit max-h-[90dvh] w-[calc(100%-2rem)] rounded-2xl border border-zinc-200", widths[size]),
      )}
    >
      {open && (
        <div className={cn("flex flex-col", drawer ? "h-full" : "max-h-[90dvh]")}>
          <header className="flex items-start gap-3 border-b border-zinc-200 px-6 py-4">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-base font-semibold leading-6">
                {title}
              </h2>
              {description && <p className="mt-0.5 text-[13px] text-zinc-600">{description}</p>}
            </div>
            {headerExtra}
            <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
              <X className="size-4" aria-hidden="true" />
            </Button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
}

/** Body + sticky footer layout for forms inside a Dialog. */
export function DialogBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-5 px-6 py-5", className)}>{children}</div>;
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-zinc-200 bg-zinc-50/80 px-6 py-3.5 backdrop-blur">
      {children}
    </div>
  );
}

interface ConfirmProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Text of the button that backs out; "Cancel" by default. */
  cancelLabel?: string;
  loading?: boolean;
  danger?: boolean;
}

export function ConfirmDialog({ open, onClose, onConfirm, title, children, confirmLabel, cancelLabel = "Cancel", loading, danger = true }: ConfirmProps) {
  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm">
      <DialogBody>
        <div className="text-sm leading-relaxed text-zinc-700">{children}</div>
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? "danger" : "primary"} size="md" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
