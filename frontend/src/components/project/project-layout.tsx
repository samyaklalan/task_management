"use client";

import { Archive } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useMemo, type ReactNode } from "react";

import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { FormAlert } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { useProject } from "@/lib/queries";
import type { ProjectFeature } from "@/types/api";

import { ProjectStatusBadge } from "../projects/project-badges";

import { permissionChecker, ProjectProvider } from "./project-context";

const TABS: { href: string; label: string; feature?: ProjectFeature }[] = [{ href: "", label: "Board", feature: "tasks" }];

export function ProjectLayout({ children }: { children: ReactNode }) {
  const { publicId } = useParams<{ publicId: string }>();
  const pathname = usePathname();
  const project = useProject(publicId);

  const data = project.data;
  const value = useMemo(
    () => (data ? { project: data, publicId, archived: data.status === "archived", can: permissionChecker(data) } : null),
    [data, publicId],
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
        />

        {value.archived && (
          <FormAlert tone="warning" title="This project is archived">
            Everything is read-only.
          </FormAlert>
        )}

        <nav aria-label="Project views" className="-mt-1 flex gap-1 overflow-x-auto border-b border-zinc-200">
          {tabs.map((tab) => {
            const href = `${base}${tab.href}`;
            const active = tab.href === "" ? pathname === base : pathname.startsWith(href);
            return (
              <Link
                key={tab.label}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm transition-colors",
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
    </ProjectProvider>
  );
}