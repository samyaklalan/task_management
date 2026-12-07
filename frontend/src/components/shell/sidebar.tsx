"use client";

import { FolderKanban, LogOut, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import { useMe, useProjects } from "@/lib/queries";

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
        active ? "border border-zinc-200 bg-white font-semibold text-zinc-900 shadow-xs" : "border border-transparent text-zinc-700 hover:bg-zinc-200/50",
      )}
    >
      {children}
    </Link>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">{children}</p>;
}

const RECENT_PROJECTS = { sort: "updated_at", order: "desc", page_size: 8 } as const;

export const Sidebar = memo(function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const me = useMe();
  const can = me.data?.org_permissions;
  const projects = useProjects(RECENT_PROJECTS);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  async function logout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await api("/auth/logout", { base: "/api", method: "POST" });
    } catch (error) {
      setLogoutError(`Couldn't log out: ${errorMessage(error)}`);
      setLoggingOut(false);
      return;
    }
    // A full page load, like goToLogin: it stops every request still running in this
    // page and drops all cached data, so nothing from the session survives.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <nav aria-label="Main" className="flex h-full flex-col gap-6 px-3.5 py-5" onClick={(e) => (e.target as HTMLElement).closest("a") && onNavigate?.()}>
      <div className="flex items-center gap-2.5 px-1.5">
        {me.data ? (
          <>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-sm font-bold text-white" aria-hidden="true">
              {initials(me.data.organization.name)}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">{me.data.organization.name}</span>
              <span className="truncate text-xs text-zinc-600">
                {me.data.name}
                {me.data.org_role ? ` · ${me.data.org_role.name}` : ""}
              </span>
            </div>
          </>
        ) : (
          <>
            <Skeleton className="size-8 rounded-lg" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </>
        )}
      </div>

      <div className="flex flex-col gap-0.5">
        <NavLink href="/projects" active={pathname === "/projects"}>
          <FolderKanban className="size-4 text-zinc-500" aria-hidden="true" />
          All projects
        </NavLink>
      </div>

      <div className="flex flex-col gap-0.5">
        <SectionLabel>Projects</SectionLabel>
        {projects.isPending &&
          [1, 2, 3].map((n) => <Skeleton key={n} className="mx-2.5 my-1.5 h-4" />)}
        {projects.data?.items.length === 0 && <p className="px-2.5 py-1 text-[13px] text-zinc-500">No projects yet</p>}
        {projects.data?.items.map((project) => {
          const href = `/projects/${project.public_id}`;
          return (
            <NavLink key={project.public_id} href={href} active={pathname.startsWith(href)}>
              <span className="min-w-0 flex-1 truncate">{project.name}</span>
              <span className="font-mono text-xs font-normal text-zinc-500">{project.task_prefix}</span>
            </NavLink>
          );
        })}
      </div>

      {can && (can.users.view || can.roles.view) && (
        <div className="flex flex-col gap-0.5">
          <SectionLabel>Organization</SectionLabel>
          {can.users.view && (
            <NavLink href="/settings/users" active={pathname.startsWith("/settings/users")}>
              <Users className="size-4 text-zinc-500" aria-hidden="true" />
              Users
            </NavLink>
          )}
          {can.roles.view && (
            <NavLink href="/settings/roles" active={pathname.startsWith("/settings/roles")}>
              <ShieldCheck className="size-4 text-zinc-500" aria-hidden="true" />
              Roles &amp; permissions
            </NavLink>
          )}
        </div>
      )}

      <div className="mt-auto flex flex-col gap-0.5 border-t border-zinc-200 pt-4">
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="flex items-center gap-2.5 rounded-md border border-transparent px-2.5 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-200/50 disabled:opacity-60"
        >
          <LogOut className="size-4 text-zinc-500" aria-hidden="true" />
          {loggingOut ? "Logging out…" : "Log out"}
        </button>
        {logoutError && (
          <p role="alert" className="px-2.5 pt-1 text-[13px] text-red-700">
            {logoutError}
          </p>
        )}
      </div>
    </nav>
  );
});