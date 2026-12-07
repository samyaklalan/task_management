"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";

import { api, type Query } from "./api";
import type {
  Comment,
  Me,
  Member,
  OrgUser,
  Page,
  Project,
  ProjectSummary,
  Role,
  Space,
  Status,
  Task,
  TaskSummary,
  Team,
  TeamMember,
} from "@/types/api";

/** Cache keys from docs/api.md 14.2: invalidate exactly the affected ones. */
export const keys = {
  me: ["me"] as const,
  users: (params?: Query) => ["users", params ?? {}] as const,
  roles: ["roles"] as const,
  projects: (params?: Query) => ["projects", params ?? {}] as const,
  project: (id: string) => ["project", id] as const,
  statuses: (id: string) => ["statuses", id] as const,
  spaces: (id: string) => ["spaces", id] as const,
  members: (id: string, params?: Query) => ["members", id, params ?? {}] as const,
  teams: (id: string) => ["teams", id] as const,
  teamMembers: (id: string, teamId: number) => ["teams", id, teamId, "members"] as const,
  tasks: (id: string, params?: Query) =>
    (params ? ["tasks", id, params] : ["tasks", id]) as readonly unknown[],
  task: (id: string, number: number) => ["task", id, number] as const,
  comments: (id: string, number: number) => ["comments", id, number] as const,
};

const base = (publicId: string) => `/projects/${publicId}`;

export const useMe = () =>
  useQuery({ queryKey: keys.me, queryFn: () => api<Me>("/users/me"), staleTime: 5 * 60_000 });

export const useUsers = (params: Query, enabled = true) =>
  useQuery({
    queryKey: keys.users(params),
    queryFn: ({ signal }) => api<Page<OrgUser>>("/users", { query: params, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useRoles = (enabled = true) =>
  useQuery({
    queryKey: keys.roles,
    queryFn: () => api<{ items: Role[] }>("/roles"),
    select: (data) => data.items,
    enabled,
  });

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

/** All spaces (SPC-1 is paginated; a project has at most 500, five pages of 100). */
export const useSpaces = (publicId: string) =>
  useQuery({
    queryKey: keys.spaces(publicId),
    queryFn: async () => {
      const all: Space[] = [];
      for (let page = 1; ; page += 1) {
        const data = await api<Page<Space>>(`${base(publicId)}/spaces`, {
          query: { page, page_size: 100 },
        });
        all.push(...data.items);
        if (page >= data.pagination.total_pages) return all;
      }
    },
  });

export const useMembers = (publicId: string, params: Query = {}, enabled = true) =>
  useQuery({
    queryKey: keys.members(publicId, params),
    queryFn: ({ signal }) =>
      api<Page<Member>>(`${base(publicId)}/members`, { query: { page_size: 100, ...params }, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useTeams = (publicId: string, enabled = true) =>
  useQuery({
    queryKey: keys.teams(publicId),
    queryFn: () => api<Page<Team>>(`${base(publicId)}/teams`, { query: { page_size: 100 } }),
    enabled,
  });

export const useTeamMembers = (publicId: string, teamId: number) =>
  useQuery({
    queryKey: keys.teamMembers(publicId, teamId),
    queryFn: () =>
      api<Page<TeamMember>>(`${base(publicId)}/teams/${teamId}/members`, { query: { page_size: 100 } }),
  });

export const useTaskPage = (publicId: string, params: Query) =>
  useQuery({
    queryKey: keys.tasks(publicId, params),
    queryFn: ({ signal }) =>
      api<Page<TaskSummary>>(`${base(publicId)}/tasks`, { query: params, signal }),
    placeholderData: keepPreviousData,
  });

/** One board column: tasks of one status, 6 at a time ("Load more"). */
export const useColumnTasks = (publicId: string, params: Query) =>
  useInfiniteQuery({
    queryKey: keys.tasks(publicId, { ...params, view: "column" }),
    queryFn: ({ pageParam, signal }) =>
      api<Page<TaskSummary>>(`${base(publicId)}/tasks`, {
        query: { ...params, page: pageParam, page_size: 6 },
        signal,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.total_pages ? last.pagination.page + 1 : undefined,
  });

export const useTask = (publicId: string, number: number | null) =>
  useQuery({
    queryKey: keys.task(publicId, number ?? 0),
    queryFn: () => api<Task>(`${base(publicId)}/tasks/${number}`),
    enabled: number !== null,
  });

export const useComments = (publicId: string, number: number, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: keys.comments(publicId, number),
    queryFn: ({ pageParam }) =>
      api<Page<Comment>>(`${base(publicId)}/tasks/${number}/comments`, {
        query: { page: pageParam, page_size: 50 },
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.total_pages ? last.pagination.page + 1 : undefined,
    enabled,
  });

/** After any task write: lists, the task itself, and counts on project/statuses/spaces. */
/**
 * After a task write, refetch only what shows the change right now (docs/api.md 14.2).
 * - Task lists: the List view, and on the Board only the columns in `statuses` (every column when not given).
 * - Counts (project, statuses, spaces, the projects list) are marked stale but not refetched now:
 *   the Board and List don't show them, and they reload when a page that does is opened.
 */
export function invalidateTaskData(
  client: QueryClient,
  publicId: string,
  { number, statuses }: { number?: number; statuses?: number[] } = {},
) {
  client.invalidateQueries({
    queryKey: ["tasks", publicId],
    predicate: (query) => {
      const params = query.queryKey[2] as Query | undefined;
      if (!statuses || params?.view !== "column") return true;
      return statuses.includes(Number(params.status_id));
    },
  });
  for (const queryKey of [keys.project(publicId), keys.statuses(publicId), keys.spaces(publicId), ["projects"]]) {
    client.invalidateQueries({ queryKey, refetchType: "none" });
  }
  if (number) client.invalidateQueries({ queryKey: keys.task(publicId, number) });
}
