"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { api, type Query } from "./api";
import type { Me, Page, Project, ProjectSummary, Status, TaskSummary } from "@/types/api";

/** Cache keys from docs/api.md 14.2: invalidate exactly the affected ones. */
export const keys = {
  me: ["me"] as const,
  projects: (params?: Query) => ["projects", params ?? {}] as const,
  project: (id: string) => ["project", id] as const,
  statuses: (id: string) => ["statuses", id] as const,
  tasks: (id: string, params?: Query) =>
    (params ? ["tasks", id, params] : ["tasks", id]) as readonly unknown[],
};

const base = (publicId: string) => `/projects/${publicId}`;

export const useMe = () =>
  useQuery({ queryKey: keys.me, queryFn: () => api<Me>("/users/me"), staleTime: 5 * 60_000 });

export const useProjects = (params: Query) =>
  useQuery({
    queryKey: keys.projects(params),
    queryFn: ({ signal }) => api<Page<ProjectSummary>>("/projects", { query: params, signal }),
    placeholderData: keepPreviousData,
  });

export const useProject = (publicId: string) =>
  useQuery({ queryKey: keys.project(publicId), queryFn: () => api<Project>(base(publicId)) });

export const useStatuses = (publicId: string) =>
  useQuery({
    queryKey: keys.statuses(publicId),
    queryFn: () => api<{ items: Status[] }>(`${base(publicId)}/statuses`),
    select: (data) => data.items,
  });

/** One board column: tasks of one status, 50 at a time ("Load more"). */
export const useColumnTasks = (publicId: string, params: Query) =>
  useInfiniteQuery({
    queryKey: keys.tasks(publicId, { ...params, view: "column" }),
    queryFn: ({ pageParam, signal }) =>
      api<Page<TaskSummary>>(`${base(publicId)}/tasks`, {
        query: { ...params, page: pageParam, page_size: 50 },
        signal,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.total_pages ? last.pagination.page + 1 : undefined,
  });