"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api, type Query } from "./api";
import type { Me, Page, ProjectSummary } from "@/types/api";

/** Cache keys from docs/api.md 14.2: invalidate exactly the affected ones. */
export const keys = {
  me: ["me"] as const,
  projects: (params?: Query) => ["projects", params ?? {}] as const,
};

export const useMe = () =>
  useQuery({ queryKey: keys.me, queryFn: () => api<Me>("/users/me"), staleTime: 5 * 60_000 });

export const useProjects = (params: Query) =>
  useQuery({
    queryKey: keys.projects(params),
    queryFn: ({ signal }) => api<Page<ProjectSummary>>("/projects", { query: params, signal }),
    placeholderData: keepPreviousData,
  });
