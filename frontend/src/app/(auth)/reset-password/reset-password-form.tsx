"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AuthHeading } from "@/components/auth/auth-heading";
import { PasswordInput } from "@/components/auth/password-input";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FormAlert } from "@/components/ui/field";
import { api, ApiError, errorMessage } from "@/lib/api";
import { password } from "@/lib/schemas";

const schema = z
  .object({ new_password: password, confirm: z.string() })
  .refine((v) => v.new_password === v.confirm, { path: ["confirm"], message: "The passwords don't match" });
type Values = z.infer<typeof schema>;

/** The "set your password" page: invited users (USR-4) and "Send password link" both land here (AUTH-6). */
export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { new_password: "", confirm: "" } });

  const onSubmit = handleSubmit(async ({ new_password }) => {
    setFormError(null);
    try {
      await api("/auth/password-reset/confirm", { method: "POST", body: { token, new_password } });
      setDone(true);
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === "invalid_token"
          ? "This link has expired or was already used. Request a new one."
          : errorMessage(error),
      );
    }
  });

  if (!token) {
    return (
      <>
        <AuthHeading title="This link is incomplete">Open the link from your email again, or request a new one.</AuthHeading>
        <ButtonLink href="/forgot-password" variant="primary" size="lg" className="w-full">
          Request a new link
        </ButtonLink>
      </>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-green-50 text-green-600">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <AuthHeading title="Password saved">You can log in with your new password. Other devices were logged out.</AuthHeading>
        <ButtonLink href="/login" variant="primary" size="lg" className="w-full">
          Log in
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <AuthHeading title="Set your password">Choose a password with 8 to 128 characters.</AuthHeading>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && (
          <FormAlert>
            {formError}{" "}
            {formError.includes("expired") && (
              <Link href="/forgot-password" className="font-semibold underline">
                Request a new link
              </Link>
            )}
          </FormAlert>
        )}
        <Field label="New password" error={errors.new_password?.message}>
          <PasswordInput autoComplete="new-password" autoFocus invalid={!!errors.new_password} {...register("new_password")} />
        </Field>
        <Field label="Confirm new password" error={errors.confirm?.message}>
          <PasswordInput autoComplete="new-password" invalid={!!errors.confirm} {...register("confirm")} />
        </Field>
        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
          Save password
        </Button>
      </form>
    </>
  );
}
