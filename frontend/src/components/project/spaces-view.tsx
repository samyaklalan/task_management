"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Layers, Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, errorMessage } from "@/lib/api";
import { keys, useSpaces } from "@/lib/queries";
import type { Space } from "@/types/api";

import { NameDescriptionDialog, type NameDescription } from "./name-description-dialog";
import { useProjectContext } from "./project-context";

/** SPC-1 to SPC-5. Spaces split a project into work areas; they're never deleted (S-4). */
export function SpacesView() {
  const { publicId, can, spaceCreateRequested, clearSpaceCreateRequest } = useProjectContext();
  const spaces = useSpaces(publicId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const [selected, setSelected] = useState<Space | "new" | null>(null);
  // The header's "New space" button asks through the project context; no effect needed.
  const editing = spaceCreateRequested ? "new" : selected;
  const closeDialog = () => {
    setSelected(null);
    clearSpaceCreateRequest();
  };
  const url = `/projects/${publicId}/spaces`;


  const reorder = useMutation({
    mutationFn: (ids: number[]) => api(`${url}/order`, { method: "PUT", body: { space_ids: ids } }),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: keys.spaces(publicId) });
      const before = queryClient.getQueryData<Space[]>(keys.spaces(publicId));
      if (before) queryClient.setQueryData(keys.spaces(publicId), ids.map((id) => before.find((s) => s.id === id)!));
      return { before };
    },
    onError: (error, _ids, context) => {
      queryClient.setQueryData(keys.spaces(publicId), context?.before);
      toast.error(errorMessage(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.spaces(publicId) }),
  });

  function move(index: number, by: -1 | 1) {
    const list = spaces.data ?? [];
    const ids = list.map((s) => s.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    reorder.mutate(ids);
  }

  async function save(values: NameDescription) {
    if (editing === "new") {
      await api(url, { method: "POST", body: values });
      toast.success(`Space ${values.name} created`);
    } else if (editing) {
      await api(`${url}/${editing.id}`, { method: "PATCH", body: { ...values, expected_updated_at: editing.updated_at } });
      toast.success("Space saved");
    }
    await queryClient.invalidateQueries({ queryKey: keys.spaces(publicId) });
    queryClient.invalidateQueries({ queryKey: ["tasks", publicId] });
  }

  const canEdit = can("spaces", "edit");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-zinc-600">
          Spaces split the project into work areas, like one per team. New tasks go into the first space unless you pick another.
        </p>
      </div>

      {spaces.isPending ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : spaces.isError ? (
        <ErrorState error={spaces.error} onRetry={() => spaces.refetch()} />
      ) : spaces.data.length === 0 ? (
        <EmptyState icon={Layers} title="No spaces" />
      ) : (
        <ol className="flex flex-col divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {spaces.data.map((space, index) => (
            <li key={space.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold">{space.name}</span>
                  {index === 0 && <span className="text-xs text-zinc-500">Default for new tasks</span>}
                </div>
                {space.description && <p className="truncate text-[13px] text-zinc-600">{space.description}</p>}
              </div>
              <Link
                href={`/projects/${publicId}?space_id=${space.id}`}
                className="text-[13px] font-medium text-accent-text hover:underline"
              >
                {space.task_count} {space.task_count === 1 ? "task" : "tasks"}
              </Link>
              {canEdit && (
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon-sm" aria-label={`Move ${space.name} up`} disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)}>
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Move ${space.name} down`}
                    disabled={index === spaces.data.length - 1 || reorder.isPending}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown className="size-4" aria-hidden="true" />
                  </Button>
                  <Button size="sm" icon={<Pencil className="size-3.5" aria-hidden="true" />} onClick={() => setSelected(space)}>
                    Edit
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      <NameDescriptionDialog
        open={editing !== null}
        onClose={closeDialog}
        title={editing === "new" ? "New space" : "Edit space"}
        submitLabel={editing === "new" ? "Create space" : "Save space"}
        nameLabel="Space name"
        namePlaceholder="Backend"
        maxName={100}
        initial={editing && editing !== "new" ? editing : undefined}
        onSubmit={save}
      />
    </div>
  );
}
