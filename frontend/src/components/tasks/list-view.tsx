"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ListTodo, Plus } from "lucide-react";
import { memo, useCallback, useMemo } from "react";

import { useProjectContext } from "@/components/project/project-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { priorityLabel, StatusDot } from "@/components/ui/markers";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, isOverdue } from "@/lib/format";
import { invalidateTaskData, useMembers, useSpaces, useStatuses, useTaskPage } from "@/lib/queries";
import { PRIORITIES, type Priority, type Ref, type Space, type Status, type TaskSummary } from "@/types/api";

import { TaskFilterBar, useTaskFilters } from "./task-filters";

const PAGE_SIZE = 10;
const EMPTY: never[] = [];

/** One-field quick actions: TSK-5 status, TSK-6 assignee, TSK-7 priority, TSK-9 space. */
type QuickChange =
  | { number: number; field: "status"; value: number }
  | { number: number; field: "assignee"; value: number | null }
  | { number: number; field: "priority"; value: Priority }
  | { number: number; field: "space"; value: number };

const QUICK_BODY = {
  status: (v: unknown) => ({ status_id: v }),
  assignee: (v: unknown) => ({ assignee_id: v }),
  priority: (v: unknown) => ({ priority: v }),
  space: (v: unknown) => ({ space_id: v }),
};

export function ListView() {
  const { publicId, can, openTask, openCreateTask } = useProjectContext();
  const { query, active, q, sortValue, page, set } = useTaskFilters();
  const statuses = useStatuses(publicId);
  const spaces = useSpaces(publicId);
  const members = useMembers(publicId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const tasks = useTaskPage(publicId, { ...query, page, page_size: PAGE_SIZE });
  const canEdit = can("tasks", "edit");

  const quick = useMutation({
    mutationFn: (change: QuickChange) =>
      api(`/projects/${publicId}/tasks/${change.number}/${change.field}`, {
        method: "PATCH",
        body: QUICK_BODY[change.field](change.value),
      }),
    onSuccess: (_data, change) => invalidateTaskData(queryClient, publicId, { number: change.number }),
    onError: (error) => toast.error(errorMessage(error)),
  });
  const onQuick = useCallback((change: QuickChange) => quick.mutate(change), [quick]);

  // Stable reference while the member list doesn't change, so memoized rows don't re-render.
  const memberItems = members.data?.items;
  const people = useMemo(() => memberItems?.map((m) => m.user) ?? EMPTY, [memberItems]);

  const [sort, order] = sortValue.split(":");
  const sortBy = (field: string, defaultOrder: "asc" | "desc") => {
    const nextOrder = sort === field ? (order === "asc" ? "desc" : "asc") : defaultOrder;
    set({ sort: `${field}:${nextOrder}` });
  };
  const sortHeader = (field: string, label: string, defaultOrder: "asc" | "desc", className?: string) => (
    <th scope="col" aria-sort={sort === field ? (order === "asc" ? "ascending" : "descending") : "none"} className={cn("px-3 py-2.5 font-medium", className)}>
      <button type="button" onClick={() => sortBy(field, defaultOrder)} className="inline-flex items-center gap-1 rounded hover:text-zinc-900">
        {label}
        {sort === field && (order === "asc" ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />)}
      </button>
    </th>
  );

  return (
    <div className="flex flex-col gap-5">
      <TaskFilterBar />
      {tasks.isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : tasks.isError ? (
        <ErrorState error={tasks.error} onRetry={() => tasks.refetch()} />
      ) : tasks.data.items.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title={active ? (q ? `No results for "${q}"` : "No tasks match these filters") : "No tasks yet"}
          action={
            !active &&
            can("tasks", "create") && (
              <Button variant="primary" size="lg" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => openCreateTask()}>
                Create the first task
              </Button>
            )
          }
        >
          {active ? "Try another search or clear the filters." : "Tasks you create appear here."}
        </EmptyState>
      ) : (
        <>
          <div className={cn("overflow-x-auto rounded-xl border border-zinc-200", tasks.isPlaceholderData && "opacity-60")}>
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-600">
                <tr>
                  {sortHeader("number", "Key", "asc", "w-[92px]")}
                  {sortHeader("title", "Title", "asc")}
                  <th scope="col" className="w-[160px] px-3 py-2.5 font-medium">
                    Status
                  </th>
                  {sortHeader("priority", "Priority", "desc", "w-[130px]")}
                  <th scope="col" className="w-[190px] px-3 py-2.5 font-medium">
                    Assignee
                  </th>
                  <th scope="col" className="w-[130px] px-3 py-2.5 font-medium">
                    Space
                  </th>
                  {sortHeader("end_date", "Due", "asc", "w-[100px]")}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {tasks.data.items.map((task) => (
                  <TaskRow
                    key={task.number}
                    task={task}
                    statuses={statuses.data ?? EMPTY}
                    spaces={spaces.data ?? EMPTY}
                    people={people}
                    canEdit={canEdit}
                    onOpen={openTask}
                    onQuick={onQuick}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination data={tasks.data.pagination} onPage={(p) => set({ page: String(p) })} noun="tasks" query={q} />
        </>
      )}
    </div>
  );
}

const quickSelect =
  "h-8 rounded-md border border-transparent bg-transparent px-1.5 text-[13px] hover:border-zinc-300 hover:bg-white focus:border-accent focus:outline-none disabled:hover:border-transparent";

const TaskRow = memo(function TaskRow({
  task,
  statuses,
  spaces,
  people,
  canEdit,
  onOpen,
  onQuick,
}: {
  task: TaskSummary;
  statuses: Status[];
  spaces: Space[];
  people: Ref[];
  canEdit: boolean;
  onOpen: (number: number) => void;
  onQuick: (change: QuickChange) => void;
}) {
  const overdue = isOverdue(task.end_date, task.status.category === "done");
  return (
    <tr className="group hover:bg-zinc-50/80">
      <td className="px-3 py-2 font-mono text-xs text-zinc-600">{task.key}</td>
      <td className="max-w-0 px-3 py-2">
        <button
          type="button"
          onClick={() => onOpen(task.number)}
          className="block w-full cursor-pointer truncate text-left font-medium text-accent-text underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
        >
          {task.title}
        </button>
      </td>
      <td className="px-3 py-2">
        <span className="flex items-center gap-1.5">
          <StatusDot color={task.status.color} />
          {canEdit ? (
            <select
              aria-label={`Status of ${task.key}`}
              value={task.status.id}
              onChange={(e) => onQuick({ number: task.number, field: "status", value: Number(e.target.value) })}
              className={cn(quickSelect, "min-w-0 flex-1")}
            >
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[13px]">{task.status.name}</span>
          )}
        </span>
      </td>
      <td className="px-3 py-2">
        {canEdit ? (
          <select
            aria-label={`Priority of ${task.key}`}
            value={task.priority}
            onChange={(e) => onQuick({ number: task.number, field: "priority", value: e.target.value as Priority })}
            className={cn(quickSelect, "w-full")}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {priorityLabel(p)}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-[13px]">{priorityLabel(task.priority)}</span>
        )}
      </td>
      <td className="px-3 py-2">
        <span className="flex items-center gap-2 text-[13px]">
          <Avatar user={task.assignee} />
          {canEdit ? (
            <select
              aria-label={`Assignee of ${task.key}`}
              value={task.assignee?.id ?? ""}
              onChange={(e) => onQuick({ number: task.number, field: "assignee", value: e.target.value ? Number(e.target.value) : null })}
              className={cn(quickSelect, "min-w-0 flex-1")}
            >
              <option value="">Unassigned</option>
              {task.assignee && !people.some((u) => u.id === task.assignee!.id) && <option value={task.assignee.id}>{task.assignee.name}</option>}
              {people.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          ) : (
            <span className={cn("truncate", !task.assignee && "text-zinc-500")}>{task.assignee?.name ?? "Unassigned"}</span>
          )}
        </span>
      </td>
      <td className="px-3 py-2">
        {canEdit ? (
          <select
            aria-label={`Space of ${task.key}`}
            value={task.space.id}
            onChange={(e) => onQuick({ number: task.number, field: "space", value: Number(e.target.value) })}
            className={cn(quickSelect, "w-full")}
          >
            {spaces.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="truncate text-[13px] text-zinc-700">{task.space.name}</span>
        )}
      </td>
      <td className={cn("px-3 py-2 text-[13px]", overdue ? "font-medium text-red-700" : "text-zinc-700")}>
        {formatDate(task.end_date) || <span className="text-zinc-400">—</span>}
        {overdue && <span className="sr-only"> (overdue)</span>}
      </td>
    </tr>
  );
});
