import { cn } from "@/lib/cn";

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-white" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h7M4 12h11M4 17h5" />
          <path d="m15 16 2 2 4-5" />
        </svg>
      </span>
      {!compact && <span className="text-[15px] font-bold tracking-tight">Task Management</span>}
    </span>
  );
}