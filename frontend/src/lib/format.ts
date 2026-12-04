const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const dateYearFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

/** "2026-12-10" → "Dec 10" (this year) or "Dec 10, 2027". Dates have no time zone. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === new Date().getFullYear()
    ? dateFormat.format(date)
    : dateYearFormat.format(date);
}

export function timeAgo(iso: string): string {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return formatDate(iso);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const AVATAR_COLORS = ["#0E7490", "#7C3AED", "#BE185D", "#B45309", "#15803D", "#4338CA", "#B91C1C", "#0F766E"];
export function avatarColor(id: number): string {
  return AVATAR_COLORS[Math.abs(id) % AVATAR_COLORS.length];
}

export function isOverdue(endDate: string | null, done: boolean): boolean {
  if (!endDate || done) return false;
  return endDate < new Date().toISOString().slice(0, 10);
}