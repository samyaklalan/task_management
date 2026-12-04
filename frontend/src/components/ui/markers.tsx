import { memo } from "react";

import { cn } from "@/lib/cn";
import type { Priority } from "@/types/api";

const PRIORITY: Record<Priority, { label: string; bars: number; className: string }> = {
  urgent: { label: "Urgent", bars: 4, className: "text-red-700" },
  high: { label: "High", bars: 3, className: "text-orange-700" },
  medium: { label: "Medium", bars: 2, className: "text-zinc-700" },
  low: { label: "Low", bars: 1, className: "text-zinc-500" },
};

export const priorityLabel = (p: Priority) => PRIORITY[p].label;

/** Bars + word, so priority never depends on colour alone. */
export const PriorityMark = memo(function PriorityMark({ priority, className }: { priority: Priority; className?: string }) {
  const { label, bars, className: tone } = PRIORITY[priority];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", tone, className)}>
      <span aria-hidden="true" className="flex h-2.5 items-end gap-px">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={cn("w-[3px] rounded-[1px]", n <= bars ? "bg-current" : "bg-current opacity-20")} style={{ height: `${n * 25}%` }} />
        ))}
      </span>
      {label}
    </span>
  );
});

export function StatusDot({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ background: color }} />;
}

export function KeyLabel({ children, className }: { children: string; className?: string }) {
  return <span className={cn("font-mono text-xs text-zinc-600", className)}>{children}</span>;
}