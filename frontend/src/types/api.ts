/** Types written from docs/api.md (the contract). If the API changes, this changes. */

/** The built-in role created at sign-up; only it can manage roles (A-2). */
export const ADMIN_ROLE = "Admin";

export type Action = "view" | "create" | "edit" | "delete";
export type Grants = Record<Action, boolean>;

export const FEATURES = [
  "organization",
  "users",
  "roles",
  "projects",
  "members",
  "teams",
  "spaces",
  "task_statuses",
  "tasks",
  "comments",
] as const;
export type Feature = (typeof FEATURES)[number];

export type OrgFeature = "organization" | "users" | "roles" | "projects";
export type ProjectFeature = Exclude<Feature, "organization" | "users" | "roles">;

export interface Ref {
  id: number;
  name: string;
}

export interface Pagination {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}

export interface Page<T> {
  items: T[];
  pagination: Pagination;
}

export interface Me {
  id: number;
  name: string;
  email: string;
  organization: { name: string; slug: string };
  org_role: Ref | null;
  org_permissions: Record<OrgFeature, Grants>;
}

export type ProjectStatus = "active" | "on_hold" | "completed" | "archived";

export interface ProjectSummary {
  public_id: string;
  name: string;
  status: ProjectStatus;
  task_prefix: string;
  start_date: string | null;
  end_date: string | null;
  updated_at: string;
}

export interface Project extends ProjectSummary {
  description: string | null;
  created_at: string;
  task_counts: { todo: number; in_progress: number; done: number; total: number };
  my_permissions: Record<ProjectFeature, Grants>;
}

export interface Member {
  user: Ref;
  role: Ref;
  scope: "project" | "organization";
}

export interface Team {
  id: number;
  name: string;
  description: string | null;
  member_count: number;
  created_at: string;
  updated_at: string;
}

export interface TeamMember {
  user: Ref;
  joined_at: string;
}

export interface Space {
  id: number;
  name: string;
  description: string | null;
  position: number;
  task_count: number;
  created_at: string;
  updated_at: string;
}

export type Category = "todo" | "in_progress" | "done";

export interface Status {
  id: number;
  name: string;
  color: string;
  category: Category;
  position: number;
  task_count: number;
  updated_at: string;
}

export type Priority = "low" | "medium" | "high" | "urgent";
export const PRIORITIES: Priority[] = ["urgent", "high", "medium", "low"];

export interface StatusRef {
  id: number;
  name: string;
  color: string;
  category: Category;
}

export interface TaskSummary {
  number: number;
  key: string;
  title: string;
  priority: Priority;
  space: Ref;
  status: StatusRef;
  assignee: Ref | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task extends TaskSummary {
  description: string | null;
  created_by: Ref;
  comment_count: number;
}

export interface Comment {
  id: number;
  body: string;
  author: Ref;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrgUser {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  org_role: Ref | null;
  created_at: string;
  updated_at: string;
}

export interface RolePermission extends Grants {
  feature: Feature;
}

export interface Role {
  id: number;
  name: string;
  assigned_count: number;
  permissions: RolePermission[];
  created_at: string;
  updated_at: string;
}
