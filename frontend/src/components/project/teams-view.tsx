"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, UserMinus, Users } from "lucide-react";
import { useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogBody } from "@/components/ui/dialog";
import { Select } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, errorMessage } from "@/lib/api";
import { keys, useMembers, useTeamMembers, useTeams } from "@/lib/queries";
import type { Team } from "@/types/api";

import { NameDescriptionDialog, type NameDescription } from "./name-description-dialog";
import { useProjectContext } from "./project-context";

/** TEAM-1 to TEAM-8. */
export function TeamsView() {
  const { publicId, can, teamCreateRequested, clearTeamCreateRequest } = useProjectContext();
  const teams = useTeams(publicId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const [selected, setSelected] = useState<Team | "new" | null>(null);
  // The header's "New team" button asks through the project context; no effect needed.
  const editing = teamCreateRequested ? "new" : selected;
  const closeDialog = () => {
    setSelected(null);
    clearTeamCreateRequest();
  };
  const [deleting, setDeleting] = useState<Team | null>(null);
  const [managing, setManaging] = useState<Team | null>(null);
  const url = `/projects/${publicId}/teams`;


  async function save(values: NameDescription) {
    if (editing === "new") {
      await api(url, { method: "POST", body: values });
      toast.success(`Team ${values.name} created`);
    } else if (editing) {
      await api(`${url}/${editing.id}`, { method: "PATCH", body: { ...values, expected_updated_at: editing.updated_at } });
      toast.success("Team saved");
    }
    await queryClient.invalidateQueries({ queryKey: keys.teams(publicId) });
  }

  const remove = useMutation({
    mutationFn: (team: Team) => api(`${url}/${team.id}`, { method: "DELETE" }),
    onSuccess: (_d, team) => {
      setDeleting(null);
      toast.success(`Team ${team.name} deleted`);
      queryClient.invalidateQueries({ queryKey: keys.teams(publicId) });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-zinc-600">Group project members into teams. Removing a team doesn&apos;t affect its people or tasks.</p>
      </div>

      {teams.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : teams.isError ? (
        <ErrorState error={teams.error} onRetry={() => teams.refetch()} />
      ) : teams.data.items.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No teams yet"
          action={
            can("teams", "create") && (
              <Button variant="primary" size="lg" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setSelected("new")}>
                Create a team
              </Button>
            )
          }
        >
          Teams group the people who work together in this project.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {teams.data.items.map((team) => (
            <li key={team.id} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-semibold">{team.name}</h2>
                  <p className="text-xs text-zinc-600">
                    {team.member_count} {team.member_count === 1 ? "member" : "members"}
                  </p>
                </div>
                <div className="flex gap-0.5">
                  {can("teams", "edit") && (
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${team.name}`} onClick={() => setSelected(team)}>
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </Button>
                  )}
                  {can("teams", "delete") && (
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${team.name}`} onClick={() => setDeleting(team)}>
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </div>
              {team.description && <p className="line-clamp-2 text-[13px] text-zinc-600">{team.description}</p>}
              <Button size="sm" className="mt-auto self-start" icon={<Users className="size-3.5" aria-hidden="true" />} onClick={() => setManaging(team)}>
                {can("teams", "edit") ? "Manage members" : "View members"}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <NameDescriptionDialog
        open={editing !== null}
        onClose={closeDialog}
        title={editing === "new" ? "New team" : "Edit team"}
        submitLabel={editing === "new" ? "Create team" : "Save team"}
        nameLabel="Team name"
        namePlaceholder="Frontend"
        maxName={100}
        initial={editing && editing !== "new" ? editing : undefined}
        onSubmit={save}
      />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        title={`Delete ${deleting?.name ?? "team"}?`}
        confirmLabel="Delete team"
      >
        The team and its member list are removed. The people stay in the project and keep their tasks.
      </ConfirmDialog>
      {managing && <TeamMembersDialog team={managing} onClose={() => setManaging(null)} />}
    </div>
  );
}

function TeamMembersDialog({ team, onClose }: { team: Team; onClose: () => void }) {
  const { publicId, can } = useProjectContext();
  const members = useTeamMembers(publicId, team.id);
  const projectMembers = useMembers(publicId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const [selected, setSelected] = useState("");
  const canEdit = can("teams", "edit");
  const url = `/projects/${publicId}/teams/${team.id}/members`;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: keys.teamMembers(publicId, team.id) });
    queryClient.invalidateQueries({ queryKey: keys.teams(publicId) });
  };

  const add = useMutation({
    mutationFn: (userId: number) => api(url, { method: "POST", body: { user_ids: [userId] } }),
    onSuccess: () => {
      setSelected("");
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: (userId: number) => api(`${url}/${userId}`, { method: "DELETE" }),
    onSuccess: refresh,
    onError: (error) => toast.error(errorMessage(error)),
  });

  const inTeam = new Set(members.data?.items.map((m) => m.user.id));
  const candidates = projectMembers.data?.items.filter((m) => !inTeam.has(m.user.id)) ?? [];

  return (
    <Dialog open onClose={onClose} title={`${team.name} members`} description="Only people with access to this project can join its teams.">
      <DialogBody>
        {canEdit && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (selected) add.mutate(Number(selected));
            }}
          >
            <Select aria-label="Person to add" value={selected} onChange={(e) => setSelected(e.target.value)} className="flex-1">
              <option value="">{candidates.length ? "Choose a person…" : "Everyone is already in this team"}</option>
              {candidates.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
            </Select>
            <Button type="submit" variant="primary" size="lg" loading={add.isPending} disabled={!selected}>
              Add
            </Button>
          </form>
        )}
        {members.isPending ? (
          <Skeleton className="h-24" />
        ) : members.isError ? (
          <ErrorState error={members.error} onRetry={() => members.refetch()} />
        ) : members.data.items.length === 0 ? (
          <p className="py-4 text-center text-[13px] text-zinc-500">No members yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-zinc-100">
            {members.data.items.map((member) => (
              <li key={member.user.id} className="flex items-center gap-3 py-2.5">
                <Avatar user={member.user} size="sm" />
                <span className="flex-1 truncate text-sm">{member.user.name}</span>
                {canEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${member.user.name} from ${team.name}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(member.user.id)}
                    icon={<UserMinus className="size-3.5" aria-hidden="true" />}
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </DialogBody>
    </Dialog>
  );
}
