"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AuthHeading } from "@/components/auth/auth-heading";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field, FormAlert, Input } from "@/components/ui/field";
import { api, ApiError, errorMessage } from "@/lib/api";
import { email } from "@/lib/schemas";

const schema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});
type Values = z.infer<typeof schema>;

/**
 * Where to go after login: `next` only if it stays on this site (no open redirect).
 * The browser's own URL parser decides, so tricks like "//evil.com" or "/\evil.com"
 * (which browsers read as another host) are caught too.
 */
function safeNext(next: string | null): string {
  if (!next) return "/projects";
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return "/projects";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/projects";
  }
}

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await api("/auth/login", { base: "/api", method: "POST", body: values });
      queryClient.clear();
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === "invalid_credentials"
          ? "That email and password don't match an active account."
          : errorMessage(error),
      );
    }
  });

  return (
    <>
      <AuthHeading title="Log in">Welcome back. Log in to your workspace.</AuthHeading>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" autoFocus invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" invalid={!!errors.password} {...register("password")} />
        </Field>
        <div className="-mt-1 flex justify-end">
          <Link href="/forgot-password" prefetch={false} className="text-[13px] font-medium text-accent-text hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
          Log in
        </Button>
      </form>
      <p className="mt-6 text-center text-[13px] text-zinc-600">
        New here?{" "}
        <Link href="/register" prefetch={false} className="font-medium text-accent-text hover:underline">
          Create an organization
        </Link>
      </p>
    </>
  );
}
