"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Field, FormAlert, Input, Textarea } from "@/components/ui/field";
import { ApiError } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { optionalText, requiredText } from "@/lib/schemas";

export interface NameDescription {
  name: string;
  description: string | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  submitLabel: string;
  nameLabel: string;
  namePlaceholder?: string;
  maxName: number;
  initial?: NameDescription;
  /** Throws ApiError on failure; the dialog shows it in the right place. */
  onSubmit: (values: NameDescription) => Promise<unknown>;
}

/** Create/edit form for things with a name and description (spaces, teams). */
export function NameDescriptionDialog({ open, onClose, ...props }: Props) {
  return (
    <Dialog open={open} onClose={onClose} title={props.title} description={props.description}>
      {open && <NameDescriptionForm onClose={onClose} {...props} />}
    </Dialog>
  );
}

function NameDescriptionForm({ onClose, submitLabel, nameLabel, namePlaceholder, maxName, initial, onSubmit }: Omit<Props, "open" | "title" | "description">) {
  const schema = z.object({ name: requiredText(nameLabel, maxName), description: optionalText("Description", 2000) });
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: initial?.name ?? "", description: initial?.description ?? "" },
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (values) => {
        setFormError(null);
        try {
          await onSubmit({ name: values.name.trim(), description: values.description.trim() || null });
          onClose();
        } catch (error) {
          if (error instanceof ApiError && error.code === "stale_update") setStale(true);
          else setFormError(applyServerErrors(error, setError, ["name", "description"]));
        }
      })}
    >
      <DialogBody>
        {stale && (
          <FormAlert tone="warning" title="Someone else changed this">
            Close this form and open it again to see their version.
          </FormAlert>
        )}
        {formError && <FormAlert>{formError}</FormAlert>}
        <Field label={nameLabel} required error={errors.name?.message}>
          <Input autoFocus placeholder={namePlaceholder} maxLength={maxName} invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field label="Description" error={errors.description?.message}>
          <Textarea rows={3} invalid={!!errors.description} {...register("description")} />
        </Field>
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="md" loading={isSubmitting} disabled={stale}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
