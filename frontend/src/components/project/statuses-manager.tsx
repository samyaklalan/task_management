"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Field, FormAlert, Input, Select } from "@/components/ui/field";
import { StatusDot } from "@/components/ui/markers";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { invalidateTaskData, keys, useStatuses } from "@/lib/queries";
import { requiredText } from "@/lib/schemas";
import type { Category, Status } from "@/types/api";

import { useProjectContext } from "./project-context";

const CATEGORIES: { value: Category; label: string; hint: string }[] = [
  { value: "todo", label: "To do", hint: "Not started" },
  { value: "in_progress", label: "In progress", hint: "Being worked on" },
  { value: "done", label: "Done", hint: "Finished" },
];
const SWATCHES = ["#64748B", "#3B82F6", "#22C55E", "#A855F7", "#F59E0B", "#EF4444", "#14B8A6", "#EC4899"];

/** STS-1 to STS-5: the board's columns. */
export function StatusesManager() {
  const { publicId, can } = useProjectContext();
  const statuses = useStatuses(publicId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Status | "new" | null>(null);
  const [deleting, setDeleting] = useState<Status | null>(null);
  const url = `/projects/${publicId}/statuses`;

  const reorder = useMutation({
    mutationFn: (ids: number[]) => api(`${url}/order`, { method: "PUT", body: { status_ids: ids } }),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: keys.statuses(publicId) });
      const before = queryClient.getQueryData<{ items: Status[] }>(keys.statuses(publicId));
      if (before) {
        queryClient.setQueryData(keys.statuses(publicId), { items: ids.map((id) => before.items.find((s) => s.id === id)!) });
      }
      return { before };
    },
    onError: (error, _ids, context) => {
      queryClient.setQueryData(keys.statuses(publicId), context?.before);
      toast.error(errorMessage(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.statuses(publicId) }),
  });

  function move(index: number, by: -1 | 1) {
    const ids = (statuses.data ?? []).map((s) => s.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    reorder.mutate(ids);
  }

  const canEdit = can("task_statuses", "edit");
  const canDelete = can("task_statuses", "delete");

  return (
    <section aria-labelledby="statuses-heading" className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="statuses-heading" className="text-base font-semibold">
            Board columns
          </h2>
          <p className="text-[13px] text-zinc-600">Statuses a task moves through. Each belongs to a category used for progress counts.</p>
        </div>
        {can("task_statuses", "create") && (
          <Button
            variant="primary"
            size="md"
            className="shadow-sm"
            icon={<Plus className="size-4" strokeWidth={2.25} aria-hidden="true" />}
            onClick={() => setEditing("new")}
          >
            Add status
          </Button>
        )}
      </div>

      {statuses.isPending ? (
        <Skeleton className="h-40" />
      ) : statuses.isError ? (
        <ErrorState error={statuses.error} onRetry={() => statuses.refetch()} />
      ) : (
        <ol className="flex flex-col divide-y divide-zinc-100 rounded-lg border border-zinc-200">
          {statuses.data.map((status, index) => (
            <li key={status.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
              <StatusDot color={status.color} className="size-3" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{status.name}</span>
              <span className="text-xs text-zinc-600">{CATEGORIES.find((c) => c.value === status.category)?.label}</span>
              <span className="w-16 text-right text-xs text-zinc-500">
                {status.task_count} {status.task_count === 1 ? "task" : "tasks"}
              </span>
              <div className="flex items-center gap-0.5">
                {canEdit && (
                  <>
                    <Button variant="ghost" size="icon-sm" aria-label={`Move ${status.name} earlier`} disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)}>
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${status.name} later`}
                      disabled={index === statuses.data.length - 1 || reorder.isPending}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${status.name}`} onClick={() => setEditing(status)}>
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </Button>
                  </>
                )}
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${status.name}`}
                    disabled={statuses.data.length === 1}
                    title={statuses.data.length === 1 ? "A project needs at least one status" : undefined}
                    onClick={() => setDeleting(status)}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {editing && <StatusDialog status={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && statuses.data && (
        <DeleteStatusDialog status={deleting} others={statuses.data.filter((s) => s.id !== deleting.id)} onClose={() => setDeleting(null)} />
      )}
    </section>
  );
}

const statusSchema = z.object({
  name: requiredText("Name", 50),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a colour like #3B82F6"),
  category: z.enum(["todo", "in_progress", "done"]),
});
type StatusValues = z.infer<typeof statusSchema>;

function StatusDialog({ status, onClose }: { status: Status | null; onClose: () => void }) {
  const { publicId } = useProjectContext();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<StatusValues>({
    resolver: zodResolver(statusSchema),
    defaultValues: { name: status?.name ?? "", color: status?.color ?? SWATCHES[3], category: status?.category ?? "in_progress" },
  });
  const color = useWatch({ control, name: "color" });

  return (
    <Dialog open onClose={onClose} title={status ? "Edit status" : "Add a status"} size="sm">
      <form
        noValidate
        onSubmit={handleSubmit(async (values) => {
          setFormError(null);
          try {
            const url = `/projects/${publicId}/statuses`;
            const body = { ...values, color: values.color.toUpperCase() };
            if (status) await api(`${url}/${status.id}`, { method: "PATCH", body: { ...body, expected_updated_at: status.updated_at } });
            else await api(url, { method: "POST", body });
            invalidateTaskData(queryClient, publicId);
            queryClient.invalidateQueries({ queryKey: keys.statuses(publicId) });
            toast.success(status ? "Status saved" : `Status ${values.name} added`);
            onClose();
          } catch (error) {
            if (error instanceof ApiError && error.code === "stale_update") {
              setFormError("Someone else changed this status. Close the form and open it again.");
            } else if (error instanceof ApiError && error.code === "limit_reached") {
              setFormError(error.message);
            } else setFormError(applyServerErrors(error, setError, ["name", "color", "category"]));
          }
        })}
      >
        <DialogBody>
          {formError && <FormAlert>{formError}</FormAlert>}
          <Field label="Name" required error={errors.name?.message}>
            <Input autoFocus placeholder="In Review" maxLength={50} invalid={!!errors.name} {...register("name")} />
          </Field>
          <Field label="Category" error={errors.category?.message} hint="Decides how tasks here count in progress (to do, in progress, done).">
            <Select {...register("category")}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label} · {c.hint}
                </option>
              ))}
            </Select>
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-[13px] font-medium text-zinc-800">Colour</legend>
            <div className="flex flex-wrap items-center gap-2">
              {SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={swatch}
                  aria-pressed={color?.toUpperCase() === swatch}
                  onClick={() => setValue("color", swatch, { shouldDirty: true, shouldValidate: true })}
                  className="size-8 rounded-full ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-zinc-900"
                  style={{ background: swatch }}
                />
              ))}
              <Input aria-label="Colour code" className="h-8 w-28 font-mono text-xs uppercase" maxLength={7} invalid={!!errors.color} {...register("color")} />
            </div>
            {errors.color && <p className="text-[13px] text-red-700">{errors.color.message}</p>}
          </fieldset>
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" loading={isSubmitting}>
            {status ? "Save status" : "Add status"}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/** STS-5: a status in use can only go once its tasks have somewhere to move. */
function DeleteStatusDialog({ status, others, onClose }: { status: Status; others: Status[]; onClose: () => void }) {
  const { publicId } = useProjectContext();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [moveTo, setMoveTo] = useState(String(others[0]?.id ?? ""));
  const inUse = status.task_count > 0;

  const remove = useMutation({
    mutationFn: () =>
      api(`/projects/${publicId}/statuses/${status.id}`, { method: "DELETE", query: inUse ? { move_to: moveTo } : undefined }),
    onSuccess: () => {
      invalidateTaskData(queryClient, publicId);
      queryClient.invalidateQueries({ queryKey: keys.statuses(publicId) });
      toast.success(`Status ${status.name} deleted`);
      onClose();
    },
  });

  return (
    <Dialog open onClose={onClose} title={`Delete ${status.name}?`} size="sm">
      <DialogBody>
        {remove.isError && <FormAlert>{errorMessage(remove.error)}</FormAlert>}
        {inUse ? (
          <>
            <p className="text-sm text-zinc-700">
              {status.task_count} {status.task_count === 1 ? "task uses" : "tasks use"} this status. Choose where to move{" "}
              {status.task_count === 1 ? "it" : "them"} first.
            </p>
            <Field label="Move tasks to">
              <Select value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
                {others.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        ) : (
          <p className="text-sm text-zinc-700">No tasks use this status, so nothing else changes.</p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose} disabled={remove.isPending}>
          Cancel
        </Button>
        <Button variant="danger" size="md" loading={remove.isPending} onClick={() => remove.mutate()}>
          {inUse ? "Move tasks and delete" : "Delete status"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
