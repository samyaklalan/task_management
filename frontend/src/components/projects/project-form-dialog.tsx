"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Field, FormAlert, Input, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { applyServerErrors, emptyToNull } from "@/lib/forms";
import { keys } from "@/lib/queries";
import { datesInOrder, optionalDate, optionalText, requiredText } from "@/lib/schemas";
import type { Project } from "@/types/api";

const schema = z
  .object({
    name: requiredText("Name", 150),
    task_prefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z][A-Z0-9]{1,9}$/, "2–10 letters or digits, starting with a letter, e.g. WEB"),
    description: optionalText("Description", 2000),
    start_date: optionalDate,
    end_date: optionalDate,
  })
  .superRefine(datesInOrder);
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "task_prefix", "description", "start_date", "end_date"] as const;

/** "Website Redesign" → "WR", "Mobile" → "MOB": a starting point the user can change. */
function suggestPrefix(name: string): string {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length || !/^[A-Z]/.test(words[0])) return "";
  const prefix = words.length > 1 ? words.map((w) => w[0]).join("") : words[0].slice(0, 3);
  return prefix.slice(0, 10);
}

/** PRJ-1: create a project (it gets To Do / In Progress / Done and a "General" space). */
export function CreateProjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getFieldState,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", task_prefix: "", description: "", start_date: "", end_date: "" },
  });

  const create = useMutation({
    mutationFn: (values: Values) =>
      api<Project>("/projects", {
        method: "POST",
        body: {
          name: values.name,
          task_prefix: values.task_prefix,
          description: emptyToNull(values.description),
          start_date: emptyToNull(values.start_date),
          end_date: emptyToNull(values.end_date),
        },
      }),
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.setQueryData(keys.project(project.public_id), project);
      toast.success(`Project ${project.name} created`);
      close();
      router.push(`/projects/${project.public_id}`);
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, FIELDS)),
  });

  function close() {
    reset();
    setFormError(null);
    onClose();
  }

  const nameField = register("name");
  return (
    <Dialog open={open} onClose={close} title="New project" description="It starts with To Do, In Progress and Done columns and a General space.">
      <form
        noValidate
        onSubmit={handleSubmit((values) => {
          setFormError(null);
          create.mutate(values);
        })}
      >
        <DialogBody>
          {formError && <FormAlert>{formError}</FormAlert>}
          <Field label="Project name" required error={errors.name?.message}>
            <Input
              autoFocus
              placeholder="Website Redesign"
              invalid={!!errors.name}
              {...nameField}
              onChange={(event) => {
                nameField.onChange(event);
                if (!getFieldState("task_prefix").isDirty) setValue("task_prefix", suggestPrefix(event.target.value));
              }}
            />
          </Field>
          <Field
            label="Task key prefix"
            required
            error={errors.task_prefix?.message}
            hint="Tasks are numbered with it, like WEB-12. It can't be changed later."
          >
            <Input
              placeholder="WEB"
              maxLength={10}
              autoCapitalize="characters"
              spellCheck={false}
              className="font-mono uppercase"
              invalid={!!errors.task_prefix}
              {...register("task_prefix", { setValueAs: (v: string) => v.toUpperCase() })}
            />
          </Field>
          <Field label="Description" error={errors.description?.message}>
            <Textarea rows={3} placeholder="What is this project about?" invalid={!!errors.description} {...register("description")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" error={errors.start_date?.message}>
              <Input type="date" invalid={!!errors.start_date} {...register("start_date")} />
            </Field>
            <Field label="End date" error={errors.end_date?.message}>
              <Input type="date" invalid={!!errors.end_date} {...register("end_date")} />
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button onClick={close} disabled={create.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" loading={create.isPending}>
            Create project
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
