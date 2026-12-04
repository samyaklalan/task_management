"use client";

import { CalendarDays } from "lucide-react";
import { memo } from "react";

import { Avatar } from "@/components/ui/avatar";
import { KeyLabel, PriorityMark } from "@/components/ui/markers";
import { cn } from "@/lib/cn";
import { formatDate, isOverdue } from "@/lib/format";
import type { TaskSummary } from "@/types/api";

/**
 * One board card (the design's card: key + priority, title, space · due · assignee).
 * Memoized: a column re-render only re-renders cards whose task object changed.
 */
export const TaskCard = memo(function TaskCard({ task }: { task: TaskSummary }) {
  const overdue = isOverdue(task.end_date, task.status.category === "done");
  return (
    <article className="relative flex flex-col gap-2.5 rounded-[10px] border border-zinc-200 bg-white p-3 shadow-[0_1px_2px_rgba(24,24,27,0.05)]">
      <div className="flex items-center justify-between gap-2">
        <KeyLabel>{task.key}</KeyLabel>
        <PriorityMark priority={task.priority} />
      </div>
      <h3 className="text-sm leading-snug font-medium text-zinc-900">{task.title}</h3>
      <div className="flex items-center gap-2 text-xs text-zinc-600">
        <span className="max-w-[120px] truncate rounded bg-zinc-100 px-1.5 py-0.5">{task.space.name}</span>
        {task.end_date && (
          <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-red-700")} title={overdue ? "Overdue" : "Due date"}>
            <CalendarDays className="size-3" aria-hidden="true" />
            {formatDate(task.end_date)}
            {overdue && <span className="sr-only">(overdue)</span>}
          </span>
        )}
        <Avatar user={task.assignee} className="ml-auto" />
      </div>
    </article>
  );
});
