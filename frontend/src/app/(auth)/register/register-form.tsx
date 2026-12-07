"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { AuthHeading } from "@/components/auth/auth-heading";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field, FormAlert, Input } from "@/components/ui/field";
import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { email, password, requiredText } from "@/lib/schemas";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const schema = z.object({
  organization_name: requiredText("Organization name", 150),
  organization_slug: z
    .string()
    .trim()
    .max(60, "Use at most 60 characters")
    .refine((v) => v === "" || SLUG.test(v), "Use lowercase letters, numbers and single hyphens, e.g. acme-corp"),
  name: requiredText("Your name", 150),
  email,
  password,
});
type Values = z.infer<typeof schema>;
const FIELDS = ["organization_name", "organization_slug", "name", "email", "password"] as const;

/** Same idea as the backend's slugify: "Acme Corp" → "acme-corp". */
function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // drop accents: "Café" → "Cafe"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Shows the generated URL as you type; lives in its own component so only it re-renders. */
function SlugPreview({ control }: { control: ReturnType<typeof useForm<Values>>["control"] }) {
  const [name, slug] = useWatch({ control, name: ["organization_name", "organization_slug"] });
  const shown = slug?.trim() || slugify(name ?? "");
  if (!shown) return <>Leave empty to make one from the organization name.</>;
  return (
    <>
      Your workspace address: <span className="font-mono text-zinc-800">{shown}</span>
    </>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { organization_name: "", organization_slug: "", name: "", email: "", password: "" },
  });

  const onSubmit = handleSubmit(async ({ organization_slug, ...values }) => {
    setFormError(null);
    try {
      await api("/auth/register", {
        base: "/api",
        method: "POST",
        body: { ...values, ...(organization_slug ? { organization_slug } : {}) },
      });
      queryClient.clear();
      router.replace("/projects");
      router.refresh();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <>
      <AuthHeading title="Create your organization">
        You&apos;ll be its first admin. You can invite your team afterwards.
      </AuthHeading>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        <Field label="Organization name" required error={errors.organization_name?.message}>
          <Input autoFocus autoComplete="organization" placeholder="Acme Corp" invalid={!!errors.organization_name} {...register("organization_name")} />
        </Field>
        <Field
          label="Workspace address (optional)"
          error={errors.organization_slug?.message}
          hint={<SlugPreview control={control} />}
        >
          <Input placeholder="acme-corp" autoCapitalize="none" spellCheck={false} invalid={!!errors.organization_slug} {...register("organization_slug")} />
        </Field>
        <div className="my-1 border-t border-zinc-200" />
        <Field label="Your name" required error={errors.name?.message}>
          <Input autoComplete="name" invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field label="Work email" required error={errors.email?.message}>
          <Input type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Password" required error={errors.password?.message} hint="8 to 128 characters. A long passphrase is best.">
          <PasswordInput autoComplete="new-password" invalid={!!errors.password} {...register("password")} />
        </Field>
        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="mt-1 w-full">
          Create organization
        </Button>
      </form>
      <p className="mt-6 text-center text-[13px] text-zinc-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-accent-text hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
