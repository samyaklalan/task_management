/** Types written from docs/api.md (the contract). If the API changes, this changes. */

export type Action = "view" | "create" | "edit" | "delete";
export type Grants = Record<Action, boolean>;

export type OrgFeature = "organization" | "users" | "roles" | "projects";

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
