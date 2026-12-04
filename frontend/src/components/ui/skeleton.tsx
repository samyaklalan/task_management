import { cn } from "@/lib/cn";

/** Grey placeholder shaped like the content that is loading (14.5). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-zinc-200/70", className)} />;
}
