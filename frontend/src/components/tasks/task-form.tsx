"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { z } from "zod";

import { priorityLabel } from "@/components/ui/markers";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useMembers, useSpaces, useStatuses } from "@/lib/queries";
import { datesInOrder, optionalDate, optionalText, requiredText } from "@/lib/schemas";
import { PRIORITIES, type Task } from "@/types/api";

/** One schema for create (TSK-2) and edit (TSK-4); selects hold ids as strings. */
export const taskSchema = z
  .object({
    title: requiredText("Title", 255),
    description: optionalText("Description", 10_000),
    status_id: z.string(),
    space_id: z.string(),
    priority: z.enum(["low", "medium", "high", "urgent"]),
    assignee_id: z.string(),
    start_date: optionalDate,
    end_date: optionalDate,
  })
  .superRefine(datesInOrder);

export type TaskValues = z.infer<typeof taskSchema>;
export const TASK_FIELDS = ["title", "description", "status_id", "space_id", "priority", "assignee_id", "start_date", "end_date"] as const;

export function taskToValues(task: Task): TaskValues {
  return {
    title: task.title,
    description: task.description ?? "",
    status_id: String(task.status.id),
    space_id: String(task.space.id),
    priority: task.priority,
    assignee_id: task.assignee ? String(task.assignee.id) : "",
    start_date: task.start_date ?? "",
    end_date: task.end_date ?? "",
  };
}

/** Form values → API body (ids as numbers, blanks as null). */
export function valuesToBody(values: Partial<TaskValues>) {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (key === "status_id" || key === "space_id") body[key] = Number(value);
    else if (key === "assignee_id") body[key] = value ? Number(value) : null;
    else if (key === "description" || key === "start_date" || key === "end_date") body[key] = value ? String(value).trim() || null : null;
    else body[key] = typeof value === "string" ? value.trim() : value;
  }
  return body;
}

interface TaskFieldsProps {
  publicId: string;
  register: UseFormRegister<TaskValues>;
  errors: FieldErrors<TaskValues>;
  disabled?: boolean;
  autoFocusTitle?: boolean;
  showStatus?: boolean;
  /** Keeps the current assignee selectable even if they're not on the first page of members. */
  currentAssignee?: { id: number; name: string } | null;
}

export function TaskFields({
  publicId,
  register,
  errors,
  disabled,
  autoFocusTitle,
  showStatus = true,
  currentAssignee,
}: TaskFieldsProps) {
  const statuses = useStatuses(publicId);
  const spaces = useSpaces(publicId);
  const members = useMembers(publicId);
  const memberOptions = members.data?.items.map((m) => m.user) ?? [];
  if (currentAssignee && !memberOptions.some((u) => u.id === currentAssignee.id)) memberOptions.unshift(currentAssignee);

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-4">
      <Field label="Title" required error={errors.title?.message}>
        <Input autoFocus={autoFocusTitle} placeholder="What needs to be done?" invalid={!!errors.title} {...register("title")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        {showStatus ? (
          <Field label="Status" error={errors.status_id?.message}>
            <Select invalid={!!errors.status_id} {...register("status_id")}>
              {statuses.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <input type="hidden" {...register("status_id")} />
        )}
        <Field label="Priority" error={errors.priority?.message}>
          <Select invalid={!!errors.priority} {...register("priority")}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {priorityLabel(p)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Assignee" error={errors.assignee_id?.message}>
          <Select invalid={!!errors.assignee_id} {...register("assignee_id")}>
            <option value="">Unassigned</option>
            {memberOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Space" error={errors.space_id?.message}>
          <Select invalid={!!errors.space_id} {...register("space_id")}>
            {spaces.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Start date" error={errors.start_date?.message}>
          <Input type="date" invalid={!!errors.start_date} {...register("start_date")} />
        </Field>
        <Field label="Due date" error={errors.end_date?.message}>
          <Input type="date" invalid={!!errors.end_date} {...register("end_date")} />
        </Field>
      </div>
      <Field label="Description" error={errors.description?.message}>
        <Textarea rows={5} placeholder="Add details, steps to reproduce, links…" invalid={!!errors.description} {...register("description")} />
      </Field>
    </fieldset>
  );
}
