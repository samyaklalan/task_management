"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { PROJECT_STATUS_OPTIONS } from "@/components/projects/project-badges";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, FormAlert, Input, Select, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { applyServerErrors, emptyToNull } from "@/lib/forms";
import { keys } from "@/lib/queries";
import { datesInOrder, optionalDate, optionalText, requiredText } from "@/lib/schemas";
import type { Project } from "@/types/api";

import { useProjectContext } from "./project-context";
import { StatusesManager } from "./statuses-manager";

const schema = z
  .object({
    name: requiredText("Name", 150),
    description: optionalText("Description", 2000),
    status: z.enum(["active", "on_hold", "completed"]),
    start_date: optionalDate,
    end_date: optionalDate,
  })
  .superRefine(datesInOrder);
type Values = z.infer<typeof schema>;

const toValues = (p: Project): Values => ({
  name: p.name,
  description: p.description ?? "",
  status: p.status === "archived" ? "active" : p.status,
  start_date: p.start_date ?? "",
  end_date: p.end_date ?? "",
});

/** PRJ-4 details, the board's statuses, and PRJ-5/6 archive. */
export function SettingsView() {
  const { project, can } = useProjectContext();
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <DetailsForm key={project.updated_at} project={project} readOnly={!can("projects", "edit")} />
      {can("task_statuses", "view") && <StatusesManager />}
      {project.my_permissions.projects.delete && <ArchiveSection project={project} />}
    </div>
  );
}

function DetailsForm({ project, readOnly }: { project: Project; readOnly: boolean }) {
  const { reportSettingsUnsavedChanges } = useProjectContext();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [version, setVersion] = useState(project.updated_at);
  const [formError, setFormError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty, dirtyFields, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(project) });

  useEffect(() => {
    reportSettingsUnsavedChanges(isDirty);
    return () => reportSettingsUnsavedChanges(false);
  }, [isDirty, reportSettingsUnsavedChanges]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body: Record<string, unknown> = { expected_updated_at: version };
    for (const key of Object.keys(values) as (keyof Values)[]) {
      if (!dirtyFields[key]) continue;
      body[key] = key === "name" || key === "status" ? values[key] : emptyToNull(values[key]);
    }
    try {
      const saved = await api<Project>(`/projects/${project.public_id}`, { method: "PATCH", body });
      queryClient.setQueryData(keys.project(project.public_id), saved);
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Project saved");
    } catch (error) {
      if (error instanceof ApiError && error.code === "stale_update" && error.current) {
        const current = error.current as Project;
        setVersion(current.updated_at);
        reset(toValues(current), { keepDirtyValues: true });
        setStale(true);
        return;
      }
      setFormError(applyServerErrors(error, setError, ["name", "description", "status", "start_date", "end_date"]));
    }
  });

  return (
    <section aria-labelledby="details-heading" className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5">
      <div>
        <h2 id="details-heading" className="text-base font-semibold">
          Project details
        </h2>
        <p className="text-[13px] text-zinc-600">
          Task key prefix: <span className="font-mono font-medium text-zinc-800">{project.task_prefix}</span> (can&apos;t be changed, so task keys stay the
          same).
        </p>
      </div>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        {stale && (
          <FormAlert tone="warning" title="Someone else changed this project">
            We loaded their version and kept your edits. Review them and save again.
          </FormAlert>
        )}
        {formError && <FormAlert>{formError}</FormAlert>}
        <fieldset disabled={readOnly} className="flex flex-col gap-4">
          <Field label="Name" required error={errors.name?.message}>
            <Input invalid={!!errors.name} {...register("name")} />
          </Field>
          <Field label="Description" error={errors.description?.message}>
            <Textarea rows={3} invalid={!!errors.description} {...register("description")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Status" error={errors.status?.message}>
              <Select {...register("status")}>
                {PROJECT_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Start date" error={errors.start_date?.message}>
              <Input type="date" invalid={!!errors.start_date} {...register("start_date")} />
            </Field>
            <Field label="End date" error={errors.end_date?.message}>
              <Input type="date" invalid={!!errors.end_date} {...register("end_date")} />
            </Field>
          </div>
        </fieldset>
        {!readOnly && (
          <div className="flex justify-end gap-2">
            <Button disabled={!isDirty || isSubmitting} onClick={() => reset(toValues(project))}>
              Discard changes
            </Button>
            <Button type="submit" variant="primary" size="md" loading={isSubmitting} disabled={!isDirty}>
              Save changes
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}

function ArchiveSection({ project }: { project: Project }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const archived = project.status === "archived";

  const toggle = useMutation({
    mutationFn: () => api<Project>(`/projects/${project.public_id}/${archived ? "unarchive" : "archive"}`, { method: "POST" }),
    onSuccess: (saved) => {
      queryClient.setQueryData(keys.project(project.public_id), saved);
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setConfirming(false);
      toast.success(archived ? "Project restored" : "Project archived");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <section aria-labelledby="archive-heading" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50/40 p-5">
      <div className="max-w-lg">
        <h2 id="archive-heading" className="text-base font-semibold">
          {archived ? "Restore this project" : "Archive this project"}
        </h2>
        <p className="text-[13px] text-zinc-700">
          {archived
            ? "Unarchiving makes the project active again, so people can change tasks."
            : "Archiving removes this project from the active list and makes it read-only. Your tasks and project data stay safe, and you can restore it anytime."}
        </p>
      </div>
      {archived ? (
        <Button variant="primary" size="md" loading={toggle.isPending} onClick={() => toggle.mutate()}>
          Unarchive project
        </Button>
      ) : (
        <Button variant="danger-outline" size="md" onClick={() => setConfirming(true)}>
          Archive project
        </Button>
      )}
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => toggle.mutate()}
        loading={toggle.isPending}
        title={`Archive ${project.name}?`}
        confirmLabel="Archive project"
      >
        This project will become read-only and leave the active project list. Nothing will be deleted, and you can restore the project later from Settings.
      </ConfirmDialog>
    </section>
  );
}
