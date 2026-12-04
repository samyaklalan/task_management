import { AlertTriangle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ApiError, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";

import { Button } from "./button";

/** "No tasks yet: create the first one" (14.5). */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-zinc-300 px-6 py-12 text-center", className)}>
      {Icon && (
        <span className="flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      )}
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-sm font-semibold text-zinc-900">{title}</p>
        {children && <div className="text-[13px] text-zinc-600">{children}</div>}
      </div>
      {action}
    </div>
  );
}

/** Message + Retry, with the request id in small text for support (14.5). */
export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const requestId = error instanceof ApiError ? error.requestId : null;
  const notFound = error instanceof ApiError && error.status === 404;
  const forbidden = error instanceof ApiError && error.status === 403;
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-3 rounded-xl border border-zinc-200 bg-white px-6 py-12 text-center", className)}>
      <span className="flex size-11 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </span>
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-sm font-semibold">
          {notFound ? "Not found" : forbidden ? "You don't have permission" : "Something went wrong"}
        </p>
        <p className="text-[13px] text-zinc-600">
          {notFound ? "It doesn't exist, or you don't have access to it." : errorMessage(error)}
        </p>
      </div>
      {onRetry && !notFound && !forbidden && (
        <Button onClick={onRetry} size="md">
          Retry
        </Button>
      )}
      {requestId && <p className="font-mono text-[11px] text-zinc-500">Request ID: {requestId}</p>}
    </div>
  );
}
