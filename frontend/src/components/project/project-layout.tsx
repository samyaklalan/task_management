"use client";

import { Archive, Plus } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";

import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { TaskDrawer } from "@/components/tasks/task-drawer";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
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
  { href: "/members", label: "Members", feature: "members" },
  { href: "/settings", label: "Settings" },
];

export function ProjectLayout({ children }: { children: ReactNode }) {
  const { publicId } = useParams<{ publicId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const project = useProject(publicId);
  const [createDefaults, setCreateDefaults] = useState<{ space_id?: number } | null>(null);
  const [teamCreateRequested, setTeamCreateRequested] = useState(false);
  const [spaceCreateRequested, setSpaceCreateRequested] = useState(false);
  const [settingsHasUnsavedChanges, setSettingsHasUnsavedChanges] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);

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
  const openCreateTask = useCallback((defaults?: { space_id?: number }) => setCreateDefaults(defaults ?? {}), []);
  const requestCreateTeam = useCallback(() => setTeamCreateRequested(true), []);
  const clearTeamCreateRequest = useCallback(() => setTeamCreateRequested(false), []);
  const requestCreateSpace = useCallback(() => setSpaceCreateRequested(true), []);
  const clearSpaceCreateRequest = useCallback(() => setSpaceCreateRequested(false), []);
  const reportSettingsUnsavedChanges = useCallback((unsaved: boolean) => setSettingsHasUnsavedChanges(unsaved), []);

  const data = project.data;
  const value = useMemo(
    () =>
      data
        ? {
            project: data,
            publicId,
            archived: data.status === "archived",
            can: permissionChecker(data),
            openTask,
            openCreateTask,
            teamCreateRequested,
            requestCreateTeam,
            clearTeamCreateRequest,
            spaceCreateRequested,
            requestCreateSpace,
            clearSpaceCreateRequest,
            settingsHasUnsavedChanges,
            reportSettingsUnsavedChanges,
          }
        : null,
    [
      data,
      publicId,
      openTask,
      openCreateTask,
      teamCreateRequested,
      requestCreateTeam,
      clearTeamCreateRequest,
      spaceCreateRequested,
      requestCreateSpace,
      clearSpaceCreateRequest,
      settingsHasUnsavedChanges,
      reportSettingsUnsavedChanges,
    ],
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
            <>
              {(pathname === base || pathname === `${base}/list`) && value.can("tasks", "create") && (
                <Button variant="primary" size="lg" icon={<Plus className="size-4" strokeWidth={2.4} aria-hidden="true" />} onClick={() => openCreateTask()}>
                  New task
                </Button>
              )}
              {pathname === `${base}/teams` && value.can("teams", "create") && (
                <Button variant="primary" size="lg" icon={<Plus className="size-4" strokeWidth={2.4} aria-hidden="true" />} onClick={value.requestCreateTeam}>
                  New team
                </Button>
              )}
              {pathname === `${base}/spaces` && value.can("spaces", "create") && (
                <Button variant="primary" size="lg" icon={<Plus className="size-4" strokeWidth={2.4} aria-hidden="true" />} onClick={value.requestCreateSpace}>
                  New space
                </Button>
              )}
            </>
          }
        />

        {value.archived && (
          <FormAlert tone="warning" title="This project is archived">
            Everything is read-only.{" "}
            {value.project.my_permissions.projects.delete && (
              <Link href={`${base}/settings`} className="font-semibold underline">
                Unarchive it in Settings
              </Link>
            )}
          </FormAlert>
        )}

        <nav aria-label="Project views" className="-mt-1 flex gap-2 overflow-x-auto border-b border-zinc-200 pb-2">
          {tabs.map((tab) => {
            const href = `${base}${tab.href}`;
            const active = tab.href === "" ? pathname === base : pathname.startsWith(href);
            return (
              <Link
                key={tab.label}
                href={href}
                onClick={(event) => {
                  if (
                    !settingsHasUnsavedChanges ||
                    href === `${base}/settings` ||
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  ) {
                    return;
                  }
                  event.preventDefault();
                  setPendingNavigation(href);
                }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-lg border px-4 py-3 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  active
                    ? "border-accent bg-accent font-semibold text-white shadow-sm"
                    : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500 hover:bg-zinc-50",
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

      <ConfirmDialog
        open={pendingNavigation !== null}
        onClose={() => setPendingNavigation(null)}
        onConfirm={() => {
          if (!pendingNavigation) return;
          const destination = pendingNavigation;
          setPendingNavigation(null);
          setSettingsHasUnsavedChanges(false);
          router.push(destination);
        }}
        title="Leave project settings?"
        confirmLabel="Leave without saving"
        cancelLabel="Keep editing"
      >
        Your project changes haven&apos;t been saved. If you leave Settings now, they&apos;ll be discarded.
      </ConfirmDialog>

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
