import { Badge } from "@/components/ui/badge";
import type { ProjectStatus } from "@/types/api";

const LABELS: Record<ProjectStatus, { label: string; tone: "green" | "amber" | "accent" | "outline" }> = {
  active: { label: "Active", tone: "green" },
  on_hold: { label: "On hold", tone: "amber" },
  completed: { label: "Completed", tone: "accent" },
  archived: { label: "Archived", tone: "outline" },
};

/** The statuses a person can pick; archiving has its own action in Settings. */
export const PROJECT_STATUS_OPTIONS: { value: Exclude<ProjectStatus, "archived">; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
];

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { label, tone } = LABELS[status];
  return <Badge tone={tone}>{label}</Badge>;
}
