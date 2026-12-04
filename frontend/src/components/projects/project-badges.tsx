import { Badge } from "@/components/ui/badge";
import type { ProjectStatus } from "@/types/api";

const LABELS: Record<ProjectStatus, { label: string; tone: "green" | "amber" | "accent" | "outline" }> = {
  active: { label: "Active", tone: "green" },
  on_hold: { label: "On hold", tone: "amber" },
  completed: { label: "Completed", tone: "accent" },
  archived: { label: "Archived", tone: "outline" },
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { label, tone } = LABELS[status];
  return <Badge tone={tone}>{label}</Badge>;
}
