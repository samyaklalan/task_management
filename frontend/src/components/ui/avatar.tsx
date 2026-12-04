import { memo } from "react";

import { cn } from "@/lib/cn";
import { avatarColor, initials } from "@/lib/format";

interface AvatarProps {
  user: { id: number; name: string } | null;
  size?: "xs" | "sm" | "md";
  className?: string;
}

const sizes = { xs: "size-6 text-[10px]", sm: "size-7 text-[11px]", md: "size-9 text-xs" };

/** Initials on a colour picked from the user id, so a person keeps one colour everywhere. */
export const Avatar = memo(function Avatar({ user, size = "xs", className }: AvatarProps) {
  if (!user) {
    return (
      <span
        title="Unassigned"
        className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-zinc-300 font-bold text-white", sizes[size], className)}
      >
        <span aria-hidden="true">–</span>
        <span className="sr-only">Unassigned</span>
      </span>
    );
  }
  return (
    <span
      title={user.name}
      style={{ background: avatarColor(user.id) }}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white", sizes[size], className)}
    >
      <span aria-hidden="true">{initials(user.name)}</span>
      <span className="sr-only">{user.name}</span>
    </span>
  );
});