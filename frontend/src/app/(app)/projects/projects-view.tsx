"use client";

import { CalendarDays, FolderKanban, Plus } from "lucide-react";
import Link from "next/link";
import { memo, useCallback, useState } from "react";

import { CreateProjectDialog } from "@/components/projects/project-form-dialog";
import { ProjectStatusBadge } from "@/components/projects/project-badges";
import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { formatDate, timeAgo } from "@/lib/format";
import { useMe, useProjects } from "@/lib/queries";
import type { ProjectSummary } from "@/types/api";
import { useUrlState } from "@/lib/use-url-state";

const SORTS = [
  { value: "updated_at", label: "Recently updated", order: "desc" },
  { value: "name", label: "Name (A–Z)", order: "asc" },
  { value: "created_at", label: "Newest", order: "desc" },
  { value: "end_date", label: "End date", order: "asc" },
] as const;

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
  const { params, set } = useUrlState();
  const [creating, setCreating] = useState(false);
  const me = useMe();
  const canCreate = me.data?.org_permissions.projects.create ?? false;

  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "";
  const sort = SORTS.find((s) => s.value === params.get("sort")) ?? SORTS[0];
  const page = Number(params.get("page") ?? 1) || 1;

  const query = { q, status, sort: sort.value, order: sort.order, page, page_size: 24 };
  const projects = useProjects(query);
  const onSearch = useCallback((value: string) => set({ q: value }), [set]);

  return (
    <PageContainer>
      <PageHeader
        title="Projects"
        description="Every project you have access to in your organization."
        actions={
          canCreate && (
            <Button variant="primary" size="lg" icon={<Plus className="size-4" strokeWidth={2.4} aria-hidden="true" />} onClick={() => setCreating(true)}>
              New project
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <SearchInput value={q} onSearch={onSearch} label="Search projects" placeholder="Search projects by name" className="w-full sm:w-[320px]" />
        <Select aria-label="Status" value={status} onChange={(e) => set({ status: e.target.value })} className="h-[38px] w-auto text-[13px]">
          <option value="">All open projects</option>
          <option value="active">Active</option>
          <option value="on_hold">On hold</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </Select>
        <Select aria-label="Sort" value={sort.value} onChange={(e) => set({ sort: e.target.value })} className="h-[38px] w-auto text-[13px]">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              Sort: {s.label}
            </option>
          ))}
        </Select>
      </div>

      {projects.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[150px] rounded-xl" />
          ))}
        </div>
      ) : projects.isError ? (
        <ErrorState error={projects.error} onRetry={() => projects.refetch()} />
      ) : projects.data.items.length === 0 ? (
        q || status ? (
          <EmptyState icon={FolderKanban} title={q ? `No projects match "${q}"` : "No projects with this status"}>
            Try another search or filter.
          </EmptyState>
        ) : (
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            action={
              canCreate && (
                <Button variant="primary" size="lg" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setCreating(true)}>
                  Create the first project
                </Button>
              )
            }
          >
            {canCreate ? "Create a project to start planning tasks." : "Ask an admin to add you to a project."}
          </EmptyState>
        )
      ) : (
        <>
          <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${projects.isPlaceholderData ? "opacity-60" : ""}`}>
            {projects.data.items.map((project) => (
              <ProjectCard key={project.public_id} project={project} />
            ))}
          </div>
          <Pagination data={projects.data.pagination} onPage={(p) => set({ page: String(p) })} noun="projects" query={q} />
        </>
      )}

      {canCreate && <CreateProjectDialog open={creating} onClose={() => setCreating(false)} />}
    </PageContainer>
  );
}
