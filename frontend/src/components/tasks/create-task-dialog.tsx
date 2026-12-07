"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useProjectContext } from "@/components/project/project-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { invalidateTaskData, useMembers, useSpaces, useStatuses } from "@/lib/queries";
import type { Space, Status, Task } from "@/types/api";

import { TASK_FIELDS, TaskFields, taskSchema, valuesToBody, type TaskValues } from "./task-form";

interface Props {
  defaults: { space_id?: number };
  onClose: () => void;
  onCreated: (number: number) => void;
}

/** TSK-2. Opens with the column's status or the current space already chosen. */
export function CreateTaskDialog({ defaults, onClose, onCreated }: Props) {
  const { publicId } = useProjectContext();
  const statuses = useStatuses(publicId);
  const spaces = useSpaces(publicId);
  const members = useMembers(publicId);
  const ready = statuses.data && spaces.data && members.data;

  return (
    <Dialog open onClose={onClose} title="New task" size="lg">
      {ready ? (
        <CreateTaskForm defaults={defaults} statuses={statuses.data} spaces={spaces.data} onClose={onClose} onCreated={onCreated} />
      ) : (
        <div className="flex flex-col gap-4 px-6 py-5">
          <Skeleton className="h-10" />
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-10" />
            ))}
          </div>
          <Skeleton className="h-28" />
        </div>
      )}
    </Dialog>
  );
}

function CreateTaskForm({
  defaults,
  statuses,
  spaces,
  onClose,
  onCreated,
}: Props & { statuses: Status[]; spaces: Space[] }) {
  const { publicId } = useProjectContext();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const firstTodo = statuses.find((s) => s.category === "todo") ?? statuses[0];
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<TaskValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      status_id: String(firstTodo?.id ?? ""),
      space_id: String(defaults.space_id ?? spaces[0]?.id ?? ""),
      priority: "medium",
      assignee_id: "",
      start_date: "",
      end_date: "",
    },
  });

  const create = useMutation({
    mutationFn: (values: TaskValues) => api<Task>(`/projects/${publicId}/tasks`, { method: "POST", body: valuesToBody(values) }),
    onSuccess: (task) => {
      invalidateTaskData(queryClient, publicId, { statuses: [task.status.id] });
      toast.success(`${task.key} created`);
      onCreated(task.number);
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, TASK_FIELDS)),
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => {
        setFormError(null);
        create.mutate(values);
      })}
    >
      <DialogBody>
        {formError && <FormAlert>{formError}</FormAlert>}
        <TaskFields publicId={publicId} register={register} errors={errors} autoFocusTitle showStatus={false} />
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose} disabled={create.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="md" loading={create.isPending}>
          Create task
        </Button>
      </DialogFooter>
    </form>
  );
}
