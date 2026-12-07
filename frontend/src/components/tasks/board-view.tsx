"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Inbox, Plus } from "lucide-react";
import { memo, useCallback, useState } from "react";

import { useProjectContext } from "@/components/project/project-context";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/markers";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, errorMessage, type Query } from "@/lib/api";
import { cn } from "@/lib/cn";
import { invalidateTaskData, keys, useColumnTasks, useStatuses } from "@/lib/queries";
import type { Page, Status, TaskSummary } from "@/types/api";

import { TaskCard } from "./task-card";
import { TaskFilterBar, useTaskFilters } from "./task-filters";

type ColumnData = InfiniteData<Page<TaskSummary>, number>;
const columnKey = (publicId: string, query: Query, statusId: number) =>
  keys.tasks(publicId, { ...query, status_id: statusId, view: "column" });

export function BoardView() {
  const { publicId, can, openTask, openCreateTask } = useProjectContext();
  const statuses = useStatuses(publicId);
  const { query, active, space } = useTaskFilters();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [dragged, setDragged] = useState<TaskSummary | null>(null);
  const canEdit = can("tasks", "edit");
  const canCreate = can("tasks", "create");
  const todoStatusId = statuses.data?.find((status) => status.category === "todo")?.id;

  // Mouse: a small move threshold keeps a plain click a click. Touch: press and
  // hold to drag, so a normal swipe still scrolls the board on a phone.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
  );

  const move = useMutation({
    mutationFn: ({ task, to }: { task: TaskSummary; to: Status }) =>
      api(`/projects/${publicId}/tasks/${task.number}/status`, { method: "PATCH", body: { status_id: to.id } }),
    // Optimistic (14.2): move the card now, roll back if TSK-5 fails.
    onMutate: async ({ task, to }) => {
      const fromKey = columnKey(publicId, query, task.status.id);
      const toKey = columnKey(publicId, query, to.id);
      await Promise.all([queryClient.cancelQueries({ queryKey: fromKey }), queryClient.cancelQueries({ queryKey: toKey })]);
      const before = { from: queryClient.getQueryData<ColumnData>(fromKey), to: queryClient.getQueryData<ColumnData>(toKey) };
      const moved: TaskSummary = { ...task, status: { id: to.id, name: to.name, color: to.color, category: to.category } };

      queryClient.setQueryData<ColumnData>(fromKey, (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.filter((t) => t.number !== task.number),
            pagination: { ...page.pagination, total_items: page.pagination.total_items - 1 },
          })),
        },
      );
      queryClient.setQueryData<ColumnData>(toKey, (data) =>
        data && {
          ...data,
          pages: data.pages.map((page, i) => ({
            ...page,
            items: i === 0 ? [moved, ...page.items] : page.items,
            pagination: { ...page.pagination, total_items: page.pagination.total_items + 1 },
          })),
        },
      );
      return { before, fromKey, toKey };
    },
    onError: (error, _vars, context) => {
      if (context) {
        queryClient.setQueryData(context.fromKey, context.before.from);
        queryClient.setQueryData(context.toKey, context.before.to);
      }
      toast.error(`Couldn't move the task: ${errorMessage(error)}`);
    },
    onSettled: (_data, _error, { task, to }) =>
      invalidateTaskData(queryClient, publicId, { number: task.number, statuses: [task.status.id, to.id] }),
  });

  const onDragStart = useCallback((event: DragStartEvent) => {
    setDragged((event.active.data.current?.task as TaskSummary) ?? null);
  }, []);

  const onDragEnd = useCallback(
    (event: DragEndEvent) => {
      setDragged(null);
      const task = event.active.data.current?.task as TaskSummary | undefined;
      const to = event.over?.data.current?.status as Status | undefined;
      if (task && to && to.id !== task.status.id) move.mutate({ task, to });
    },
    [move],
  );

  if (statuses.isPending) {
    return (
      <div className="flex flex-col gap-5">
        <TaskFilterBar />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-96 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }
  if (statuses.isError) return <ErrorState error={statuses.error} onRetry={() => statuses.refetch()} />;

  return (
    <div className="flex flex-col gap-5">
      <TaskFilterBar />
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragged(null)}>
        <div className="-mx-4 grid auto-cols-[minmax(280px,1fr)] grid-flow-col items-start gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
          {statuses.data.map((status) => (
            <BoardColumn
              key={status.id}
              status={status}
              query={query}
              canEdit={canEdit}
              canCreate={canCreate && status.id === todoStatusId}
              filtered={active}
              onOpen={openTask}
              onAdd={() => openCreateTask({ space_id: space ? Number(space) : undefined })}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>{dragged && <TaskCard task={dragged} onOpen={openTask} overlay />}</DragOverlay>
      </DndContext>
      {canEdit && <p className="text-xs text-zinc-500">Drag a card to another column to change its status.</p>}
    </div>
  );
}

const BoardColumn = memo(function BoardColumn({
  status,
  query,
  canEdit,
  canCreate,
  filtered,
  onOpen,
  onAdd,
}: {
  status: Status;
  query: Query;
  canEdit: boolean;
  canCreate: boolean;
  filtered: boolean;
  onOpen: (number: number) => void;
  onAdd: () => void;
}) {
  const { publicId } = useProjectContext();
  const tasks = useColumnTasks(publicId, { ...query, status_id: status.id });
  const { setNodeRef, isOver } = useDroppable({ id: `status-${status.id}`, data: { status }, disabled: !canEdit });
  const items = tasks.data?.pages.flatMap((p) => p.items) ?? [];
  const total = tasks.data?.pages[0]?.pagination.total_items;

  return (
    <section
      ref={setNodeRef}
      aria-label={status.name}
      className={cn(
        "flex min-h-[200px] flex-col gap-2.5 rounded-xl border bg-zinc-50 p-3 transition-colors",
        isOver ? "border-accent/50 bg-accent-soft/60" : "border-zinc-200/70",
      )}
    >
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
        <EmptyState icon={filtered ? undefined : Inbox} title={filtered ? "No matching tasks" : "No tasks"} className="border-zinc-200 bg-white/50 py-8" />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {items.map((task) => (
            <li key={task.number}>
              <DraggableCard task={task} onOpen={onOpen} disabled={!canEdit} />
            </li>
          ))}
        </ul>
      )}

      {tasks.hasNextPage && (
        <Button
          size="sm"
          variant="secondary"
          className="border-black text-black disabled:text-black"
          loading={tasks.isFetchingNextPage}
          onClick={() => tasks.fetchNextPage()}
        >
          Load more
        </Button>
      )}
      {canCreate && (
        <Button
          variant="dashed"
          size="md"
          className="w-full border-accent/35 bg-accent-soft/30 font-semibold text-accent hover:border-accent hover:bg-accent-soft hover:text-accent"
          onClick={onAdd}
          icon={<Plus className="size-4" strokeWidth={2.25} aria-hidden="true" />}
        >
          Add task
        </Button>
      )}
    </section>
  );
});

const DraggableCard = memo(function DraggableCard({
  task,
  onOpen,
  disabled,
}: {
  task: TaskSummary;
  onOpen: (number: number) => void;
  disabled: boolean;
}) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: `task-${task.number}`, data: { task }, disabled });
  return (
    <div ref={setNodeRef} {...listeners} className={cn(!disabled && "cursor-grab")}>
      <TaskCard task={task} onOpen={onOpen} dragging={isDragging} />
    </div>
  );
});
