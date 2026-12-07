"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AuthHeading } from "@/components/auth/auth-heading";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FormAlert, Input } from "@/components/ui/field";
import { api, errorMessage } from "@/lib/api";
import { email } from "@/lib/schemas";

const schema = z.object({ email });
type Values = z.infer<typeof schema>;

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await api("/auth/password-reset/request", { method: "POST", body: values });
      setSentTo(values.email);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  if (sentTo) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
          <MailCheck className="size-6" aria-hidden="true" />
        </span>
        <AuthHeading title="Check your email">
          If an account exists for <strong className="text-zinc-900">{sentTo}</strong>, we&apos;ve sent a link to reset the
          password. It works for 30 minutes.
        </AuthHeading>
        <ButtonLink href="/login" variant="secondary" size="lg" className="w-full">
          Back to log in
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <AuthHeading title="Forgot your password?">Enter your email and we&apos;ll send you a reset link.</AuthHeading>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" autoFocus invalid={!!errors.email} {...register("email")} />
        </Field>
        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
          Send reset link
        </Button>
      </form>
      <p className="mt-6 text-center text-[13px] text-zinc-600">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-accent-text hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
