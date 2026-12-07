"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { useProjectContext } from "@/components/project/project-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/field";
import { KeyLabel, StatusDot } from "@/components/ui/markers";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate, timeAgo } from "@/lib/format";
import { applyServerErrors } from "@/lib/forms";
import { invalidateTaskData, keys, useMembers, useSpaces, useStatuses, useTask } from "@/lib/queries";
import type { Task } from "@/types/api";

import { TaskComments } from "./task-comments";
import { TASK_FIELDS, TaskFields, taskSchema, taskToValues, valuesToBody, type TaskValues } from "./task-form";
import { UnsavedProvider, useReportUnsaved, useUnsavedTracker } from "./unsaved-changes";

/** TSK-3 details + TSK-4 edit form + comments, in a drawer on top of the board or list. */
export function TaskDrawer({ number, onClose }: { number: number | null; onClose: () => void }) {
  const { publicId, can } = useProjectContext();
  // Once deleted, stop loading it (otherwise the still-open drawer refetches it and gets a 404).
  const [deleted, setDeleted] = useState<number | null>(null);
  const task = useTask(publicId, number === deleted ? null : number);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const unsaved = useUnsavedTracker();
  const toast = useToast();
  const queryClient = useQueryClient();

  const remove = useMutation({
    mutationFn: () => api(`/projects/${publicId}/tasks/${number}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(`${task.data?.key ?? "Task"} deleted`);
      setDeleted(number);
      setConfirmDelete(false);
      queryClient.removeQueries({ queryKey: keys.task(publicId, number ?? 0) });
      invalidateTaskData(queryClient, publicId, { statuses: task.data ? [task.data.status.id] : undefined });
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  // Closing (X, Esc, a click outside) asks first when something typed in the panel isn't saved.
  const requestClose = () => (unsaved.hasUnsaved() ? setConfirmDiscard(true) : onClose());

  return (
    <Dialog
      open={number !== null}
      onClose={requestClose}
      variant="drawer"
      title={task.data ? <KeyLabel className="text-sm">{task.data.key}</KeyLabel> : "Task"}
      headerExtra={
        task.data &&
        can("tasks", "delete") && (
          <Button variant="ghost" size="icon-sm" aria-label="Delete task" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        )
      }
    >
      <UnsavedProvider value={unsaved.report}>
        {task.isPending ? (
          <div className="flex flex-col gap-4 p-6">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <div className="grid grid-cols-2 gap-4">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <Skeleton key={n} className="h-10" />
              ))}
            </div>
            <Skeleton className="h-32" />
          </div>
        ) : task.isError ? (
          <div className="p-6">
            <ErrorState error={task.error} onRetry={() => task.refetch()} />
          </div>
        ) : (
          <TaskDetails key={task.data.number} task={task.data} />
        )}
      </UnsavedProvider>

      <ConfirmDialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          unsaved.clear();
          onClose();
        }}
        title="Discard unsaved changes?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
      >
        You have changes in {task.data?.key ?? "this task"} that haven&apos;t been saved. If you close it now, they&apos;re lost.
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
        loading={remove.isPending}
        title={`Delete ${task.data?.key ?? "task"}?`}
        confirmLabel="Delete task"
      >
        The task and its comments are deleted for good. Its number won&apos;t be used again.
      </ConfirmDialog>
    </Dialog>
  );
}

function TaskDetails({ task }: { task: Task }) {
  const { publicId, can } = useProjectContext();
  const statuses = useStatuses(publicId);
  const spaces = useSpaces(publicId);
  const members = useMembers(publicId);
  const ready = statuses.data && spaces.data && members.data;

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-2 px-6 pt-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-zinc-600">
          <span className="inline-flex items-center gap-1.5">
            <StatusDot color={task.status.color} />
            {task.status.name}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Avatar user={task.created_by} size="xs" />
            Created by {task.created_by.name} · {timeAgo(task.created_at)}
          </span>
          {task.end_date && <span>Due {formatDate(task.end_date)}</span>}
        </div>
      </div>
      {ready ? (
        <EditTaskForm task={task} readOnly={!can("tasks", "edit")} />
      ) : (
        <div className="flex flex-col gap-4 p-6">
          <Skeleton className="h-10" />
          <Skeleton className="h-40" />
        </div>
      )}
      {can("comments", "view") && <TaskComments number={task.number} />}
    </div>
  );
}

function EditTaskForm({ task, readOnly }: { task: Task; readOnly: boolean }) {
  const { publicId } = useProjectContext();
  const toast = useToast();
  const queryClient = useQueryClient();
  const version = useRef(task.updated_at);
  const [formError, setFormError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<TaskValues>({ resolver: zodResolver(taskSchema), defaultValues: taskToValues(task) });
  useReportUnsaved(isDirty);

  // Someone else saved and the form is untouched: show their version.
  useEffect(() => {
    if (task.updated_at !== version.current && !isDirty) {
      version.current = task.updated_at;
      reset(taskToValues(task));
    }
  }, [task, isDirty, reset]);

  const save = useMutation({
    mutationFn: (values: Partial<TaskValues>) =>
      api<Task>(`/projects/${publicId}/tasks/${task.number}`, {
        method: "PATCH",
        body: { ...valuesToBody(values), expected_updated_at: version.current },
      }),
    onSuccess: (saved) => {
      version.current = saved.updated_at;
      queryClient.setQueryData(keys.task(publicId, saved.number), saved);
      // The column it was in and the one it's in now (the same one unless the status changed).
      invalidateTaskData(queryClient, publicId, { statuses: [task.status.id, saved.status.id] });
      reset(taskToValues(saved));
      setStale(false);
      toast.success(`${saved.key} saved`);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "stale_update" && error.current) {
        // 14.2: reload it, and keep the user's unsaved input visible.
        const current = error.current as Task;
        version.current = current.updated_at;
        queryClient.setQueryData(keys.task(publicId, task.number), current);
        // Fields the user didn't touch show the new version; their edits stay.
        reset(taskToValues(current), { keepDirtyValues: true });
        setStale(true);
        return;
      }
      setFormError(applyServerErrors(error, setError, TASK_FIELDS));
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4 border-b border-zinc-200 px-6 py-5"
      onSubmit={handleSubmit((values) => {
        setFormError(null);
        const changed = Object.fromEntries(
          Object.entries(values).filter(([key]) => dirtyFields[key as keyof TaskValues]),
        ) as Partial<TaskValues>;
        save.mutate(changed);
      })}
    >
      {stale && (
        <FormAlert tone="warning" title="Someone else changed this task">
          We loaded their version and kept your edits. Review them and save again.
        </FormAlert>
      )}
      {formError && <FormAlert>{formError}</FormAlert>}
      <TaskFields publicId={publicId} register={register} errors={errors} disabled={readOnly} currentAssignee={task.assignee} />
      {!readOnly && (
        <div className="flex justify-end gap-2">
          <Button
            disabled={!isDirty || save.isPending}
            onClick={() => {
              reset(taskToValues(task));
              setStale(false);
              setFormError(null);
            }}
          >
            Discard changes
          </Button>
          <Button type="submit" variant="primary" size="md" loading={save.isPending} disabled={!isDirty}>
            Save changes
          </Button>
        </div>
      )}
    </form>
  );
}
