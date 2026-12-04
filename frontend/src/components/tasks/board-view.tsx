"use client";

import { Inbox, Plus } from "lucide-react";
import { memo } from "react";

import { useProjectContext } from "@/components/project/project-context";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/markers";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useColumnTasks, useStatuses } from "@/lib/queries";
import type { Status } from "@/types/api";

import { TaskCard } from "./task-card";

/** One column per status, each loading its own tasks (14.2: one query per column). */
export function BoardView() {
  const { publicId, can, openTask, openCreateTask } = useProjectContext();
  const statuses = useStatuses(publicId);
  const canCreate = can("tasks", "create");

  if (statuses.isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-96 rounded-xl" />
        ))}
      </div>
    );
  }
  if (statuses.isError) return <ErrorState error={statuses.error} onRetry={() => statuses.refetch()} />;

  return (
    <div className="-mx-4 grid auto-cols-[minmax(280px,1fr)] grid-flow-col items-start gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
      {statuses.data.map((status) => (
        <BoardColumn
          key={status.id}
          status={status}
          canCreate={canCreate}
          onOpen={openTask}
          onAdd={() => openCreateTask({ status_id: status.id })}
        />
      ))}
    </div>
  );
}

const BoardColumn = memo(function BoardColumn({
  status,
  canCreate,
  onOpen,
  onAdd,
}: {
  status: Status;
  canCreate: boolean;
  onOpen: (number: number) => void;
  onAdd: () => void;
}) {
  const { publicId } = useProjectContext();
  const tasks = useColumnTasks(publicId, { status_id: status.id });
  const items = tasks.data?.pages.flatMap((p) => p.items) ?? [];
  const total = tasks.data?.pages[0]?.pagination.total_items;

  return (
    <section aria-label={status.name} className="flex min-h-[200px] flex-col gap-2.5 rounded-xl border border-zinc-200/70 bg-zinc-50 p-3">
      <header className="flex items-center gap-2 px-1 pt-0.5 pb-1">
        <StatusDot color={status.color} />
        <h2 className="truncate text-sm font-semibold">{status.name}</h2>
        {total !== undefined && (
          <span className="rounded-full border border-zinc-200 bg-white px-2 text-xs text-zinc-600">{total}</span>
        )}
      </header>

      {tasks.isPending ? (
        [1, 2, 3].map((n) => <Skeleton key={n} className="h-[104px] rounded-[10px] bg-zinc-200/60" />)
      ) : tasks.isError ? (
        <ErrorState error={tasks.error} onRetry={() => tasks.refetch()} className="py-6" />
      ) : items.length === 0 ? (
        <EmptyState icon={Inbox} title="No tasks" className="border-zinc-200 bg-white/50 py-8" />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {items.map((task) => (
            <li key={task.number}>
              <TaskCard task={task} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}

      {tasks.hasNextPage && (
        <Button size="sm" variant="ghost" loading={tasks.isFetchingNextPage} onClick={() => tasks.fetchNextPage()}>
          Load more
        </Button>
      )}
      {canCreate && (
        <Button variant="dashed" size="md" onClick={onAdd} icon={<Plus className="size-3.5" aria-hidden="true" />}>
          Add task
        </Button>
      )}
    </section>
  );
});
