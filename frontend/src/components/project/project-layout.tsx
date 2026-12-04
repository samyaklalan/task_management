"use client";

import { Archive, Plus } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";

import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { TaskDrawer } from "@/components/tasks/task-drawer";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { useProject } from "@/lib/queries";
import type { ProjectFeature } from "@/types/api";

import { ProjectStatusBadge } from "../projects/project-badges";

import { permissionChecker, ProjectProvider } from "./project-context";

const TABS: { href: string; label: string; feature?: ProjectFeature }[] = [
  { href: "", label: "Board", feature: "tasks" },
  { href: "/list", label: "List", feature: "tasks" },
  { href: "/spaces", label: "Spaces", feature: "spaces" },
  { href: "/teams", label: "Teams", feature: "teams" },
];

export function ProjectLayout({ children }: { children: ReactNode }) {
  const { publicId } = useParams<{ publicId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const project = useProject(publicId);
  const [createDefaults, setCreateDefaults] = useState<{ status_id?: number; space_id?: number } | null>(null);

  const taskParam = Number(searchParams.get("task"));
  const openNumber = Number.isInteger(taskParam) && taskParam > 0 ? taskParam : null;

  const setTaskParam = useCallback(
    (number: number | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (number) next.set("task", String(number));
      else next.delete("task");
      const query = next.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const openTask = useCallback((number: number) => setTaskParam(number), [setTaskParam]);
  const openCreateTask = useCallback((defaults?: { status_id?: number; space_id?: number }) => setCreateDefaults(defaults ?? {}), []);

  const data = project.data;
  const value = useMemo(
    () =>
      data
        ? { project: data, publicId, archived: data.status === "archived", can: permissionChecker(data), openTask, openCreateTask }
        : null,
    [data, publicId, openTask, openCreateTask],
  );

  if (project.isPending) {
    return (
      <PageContainer>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-8 w-72" />
        </div>
        <Skeleton className="h-10 w-full max-w-xl" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-80 rounded-xl" />
          ))}
        </div>
      </PageContainer>
    );
  }
  if (project.isError || !value) {
    return (
      <PageContainer>
        <ErrorState error={project.error} onRetry={() => project.refetch()} />
      </PageContainer>
    );
  }

  const base = `/projects/${publicId}`;
  const tabs = TABS.filter((tab) => !tab.feature || value.can(tab.feature, "view"));

  return (
    <ProjectProvider value={value}>
      <PageContainer>
        <PageHeader
          breadcrumb={
            <>
              <Link href="/projects" className="hover:text-zinc-900 hover:underline">
                Projects
              </Link>{" "}
              / {value.project.name}
            </>
          }
          title={
            <span className="flex flex-wrap items-center gap-3">
              {value.project.name}
              <span className="font-mono text-sm font-medium text-zinc-500">{value.project.task_prefix}</span>
              {value.project.status !== "active" && <ProjectStatusBadge status={value.project.status} />}
            </span>
          }
          actions={
            value.can("tasks", "create") && (
              <Button variant="primary" size="lg" icon={<Plus className="size-4" strokeWidth={2.4} aria-hidden="true" />} onClick={() => openCreateTask()}>
                New task
              </Button>
            )
          }
        />

        {value.archived && (
          <FormAlert tone="warning" title="This project is archived">
            Everything is read-only.
          </FormAlert>
        )}

        {/* The grey line is an inset shadow, not a border: the tabs' 2px underline sits on it
            without overflowing, so no scrollbar appears where scrollbars take up space. */}
        <nav aria-label="Project views" className="-mt-1 flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-zinc-200)]">
          {tabs.map((tab) => {
            const href = `${base}${tab.href}`;
            const active = tab.href === "" ? pathname === base : pathname.startsWith(href);
            return (
              <Link
                key={tab.label}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 border-b-2 px-3 py-2.5 text-sm transition-colors",
                  active ? "border-accent font-semibold text-zinc-900" : "border-transparent text-zinc-600 hover:text-zinc-900",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
          {value.archived && <Archive className="my-auto ml-auto size-4 shrink-0 text-zinc-400" aria-hidden="true" />}
        </nav>

        {children}
      </PageContainer>

      <TaskDrawer number={openNumber} onClose={() => setTaskParam(null)} />
      {createDefaults && (
        <CreateTaskDialog
          defaults={createDefaults}
          onClose={() => setCreateDefaults(null)}
          onCreated={() => setCreateDefaults(null)}
        />
      )}
    </ProjectProvider>
  );
}
