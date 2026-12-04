"use client";

import { CalendarDays, FolderKanban } from "lucide-react";
import Link from "next/link";
import { memo } from "react";

import { ProjectStatusBadge } from "@/components/projects/project-badges";
import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { formatDate, timeAgo } from "@/lib/format";
import { useProjects } from "@/lib/queries";
import type { ProjectSummary } from "@/types/api";

const QUERY = { sort: "updated_at", order: "desc", page: 1, page_size: 24 } as const;

const ProjectCard = memo(function ProjectCard({ project }: { project: ProjectSummary }) {
  return (
    <Link
      href={`/projects/${project.public_id}`}
      className="group flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-xs transition hover:border-zinc-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft font-mono text-xs font-semibold text-accent-text">
          {project.task_prefix}
        </span>
        <ProjectStatusBadge status={project.status} />
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-[15px] font-semibold text-zinc-900 group-hover:text-accent-text">{project.name}</h2>
        <p className="text-xs text-zinc-500">Updated {timeAgo(project.updated_at)}</p>
      </div>
      {(project.start_date || project.end_date) && (
        <p className="flex items-center gap-1.5 text-xs text-zinc-600">
          <CalendarDays className="size-3.5" aria-hidden="true" />
          {formatDate(project.start_date) || "…"} – {formatDate(project.end_date) || "…"}
        </p>
      )}
    </Link>
  );
});

export function ProjectsView() {
  const projects = useProjects(QUERY);

  return (
    <PageContainer>
      <PageHeader title="Projects" description="Every project you have access to in your organization." />

      {projects.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[150px] rounded-xl" />
          ))}
        </div>
      ) : projects.isError ? (
        <ErrorState error={projects.error} onRetry={() => projects.refetch()} />
      ) : projects.data.items.length === 0 ? (
        <EmptyState icon={FolderKanban} title="No projects yet">
          Projects you have access to will appear here.
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.data.items.map((project) => (
            <ProjectCard key={project.public_id} project={project} />
          ))}
        </div>
      )}
    </PageContainer>
  );
}