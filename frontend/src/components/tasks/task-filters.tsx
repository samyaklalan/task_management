"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useCallback, useMemo } from "react";

import { useProjectContext } from "@/components/project/project-context";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { PriorityMark } from "@/components/ui/markers";
import { Popover } from "@/components/ui/popover";
import { SearchInput } from "@/components/ui/search-input";
import type { Query } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useMembers, useSpaces } from "@/lib/queries";
import { PRIORITIES, type Priority } from "@/types/api";
import { useUrlState } from "@/lib/use-url-state";

export const TASK_SORTS = [
  { value: "created_at:desc", label: "Newest" },
  { value: "updated_at:desc", label: "Recently updated" },
  { value: "priority:desc", label: "Priority" },
  { value: "end_date:asc", label: "Due date" },
  { value: "number:asc", label: "Key" },
  { value: "title:asc", label: "Title" },
] as const;

/** Reads the task filters from the URL and turns them into TSK-1 query parameters. */
export function useTaskFilters() {
  const { params, set } = useUrlState();
  const q = params.get("q") ?? "";
  const space = params.get("space_id") ?? "";
  const assignee = params.get("assignee") ?? "";
  const priorities = params.getAll("priority").filter((p): p is Priority => (PRIORITIES as string[]).includes(p));
  const sortValue = params.get("sort") ?? TASK_SORTS[0].value;
  const [sort, order] = sortValue.split(":");

  const priorityKey = priorities.join(",");
  const query = useMemo<Query>(
    () => ({
      q: q || undefined,
      space_id: space || undefined,
      assignee_id: assignee && assignee !== "none" ? assignee : undefined,
      unassigned: assignee === "none" ? true : undefined,
      priority: priorityKey ? priorityKey.split(",") : undefined,
      sort,
      order,
    }),
    // The joined text, not the array (a new array every render), is the dependency.
    [q, space, assignee, priorityKey, sort, order],
  );

  const page = Math.max(1, Number(params.get("page") ?? 1) || 1);
  const active = Boolean(q || space || assignee || priorities.length);
  return { q, space, assignee, priorities, sortValue, page, query, set, active };
}

export function TaskFilterBar({ showSort = true }: { showSort?: boolean }) {
  const { publicId } = useProjectContext();
  const { q, space, assignee, priorities, sortValue, set, active } = useTaskFilters();
  const spaces = useSpaces(publicId);
  const members = useMembers(publicId);
  const onSearch = useCallback((value: string) => set({ q: value }), [set]);

  const togglePriority = (p: Priority) =>
    set({ priority: priorities.includes(p) ? priorities.filter((x) => x !== p) : [...priorities, p] });

  const priorityLabel =
    priorities.length === 0 ? "Priority" : priorities.length === 1 ? `Priority: ${priorities[0][0].toUpperCase()}${priorities[0].slice(1)}` : `Priority: ${priorities.length}`;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <SearchInput
        value={q}
        onSearch={onSearch}
        label="Search tasks"
        placeholder="Search title or key, e.g. WEB-12"
        className="w-full sm:w-[360px]"
        controlClassName="border-black hover:border-black focus-within:border-black"
      />
      <Select
        aria-label="Space"
        value={space}
        onChange={(e) => set({ space_id: e.target.value })}
        className="h-[38px] w-auto max-w-[200px] text-[13px] text-zinc-700"
        controlClassName="border-black hover:border-black focus:border-black"
      >
        <option value="">Space: All</option>
        {spaces.data?.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Assignee"
        value={assignee}
        onChange={(e) => set({ assignee: e.target.value })}
        className="h-[38px] w-auto max-w-[200px] text-[13px] text-zinc-700"
        controlClassName="border-black hover:border-black focus:border-black"
      >
        <option value="">Assignee: Anyone</option>
        <option value="none">Unassigned</option>
        {members.data?.items.map((m) => (
          <option key={m.user.id} value={m.user.id}>
            {m.user.name}
          </option>
        ))}
      </Select>
      <Popover
        label="Priority"
        trigger={({ open, toggle, id }) => (
          <Button
            onClick={toggle}
            aria-expanded={open}
            aria-controls={id}
            className={cn("border-black", priorities.length > 0 && "bg-accent-soft text-accent-text")}
          >
            {priorityLabel}
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </Button>
        )}
      >
        {PRIORITIES.map((p) => {
          const checked = priorities.includes(p);
          return (
            <button
              key={p}
              type="button"
              role="menuitemcheckbox"
              aria-checked={checked}
              onClick={() => togglePriority(p)}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-zinc-100"
            >
              <span className={cn("flex size-4 items-center justify-center rounded border", checked ? "border-accent bg-accent text-white" : "border-zinc-300")}>
                {checked && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
              </span>
              <PriorityMark priority={p} />
            </button>
          );
        })}
      </Popover>
      {showSort && (
        <Select
          aria-label="Sort"
          value={sortValue}
          onChange={(e) => set({ sort: e.target.value })}
          className="h-[38px] w-auto text-[13px] text-zinc-700"
          controlClassName="border-black hover:border-black focus:border-black"
        >
          {TASK_SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              Sort: {s.label}
            </option>
          ))}
        </Select>
      )}
      {active && (
        <Button variant="ghost" onClick={() => set({ q: null, space_id: null, assignee: null, priority: null })} icon={<X className="size-3.5" aria-hidden="true" />}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
