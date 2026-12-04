"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

/**
 * Where login lands for now: proves the session works end to end.
 * The projects list replaces this page.
 */
export default function ProjectsPage() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logOut() {
    setLoggingOut(true);
    await api("/auth/logout", { base: "/api", method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-zinc-50 px-4">
      <Logo />
      <div className="flex flex-col items-center gap-1.5 text-center">
        <h1 className="text-xl font-bold tracking-tight">You&apos;re logged in</h1>
        <p className="text-sm text-zinc-600">Your projects will appear here.</p>
      </div>
      <Button onClick={logOut} loading={loggingOut}>
        Log out
      </Button>
    </main>
  );
}