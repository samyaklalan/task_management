import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthHeading } from "@/components/auth/auth-heading";
import { Skeleton } from "@/components/ui/skeleton";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

/** Shown until the form's JavaScript has loaded, so the card is never empty. */
function LoginFormSkeleton() {
  return (
    <>
      <AuthHeading title="Log in">Welcome back. Log in to your workspace.</AuthHeading>
      <div className="flex flex-col gap-4" aria-busy="true">
        {["Email", "Password"].map((label) => (
          <div key={label} className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-zinc-800">{label}</span>
            <Skeleton className="h-10 rounded-lg" />
          </div>
        ))}
        <Skeleton className="h-10 rounded-lg" />
      </div>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFormSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}
