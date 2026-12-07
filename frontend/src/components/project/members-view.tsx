"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserPlus, Users } from "lucide-react";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Field, FormAlert, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { useMe, useMembers, useRoles, useUsers } from "@/lib/queries";
import type { Member } from "@/types/api";

import { useProjectContext } from "./project-context";

/** MEM-1 to MEM-4: who can access this project, and with which role. */
export function MembersView() {
  const { publicId, can } = useProjectContext();
  const me = useMe();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const members = useMembers(publicId, { q, page, page_size: 25 });
  const roles = useRoles(Boolean(me.data?.org_permissions.roles.view));
  const url = `/projects/${publicId}/members`;
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["members", publicId] });
    queryClient.invalidateQueries({ queryKey: ["tasks", publicId] });
    queryClient.invalidateQueries({ queryKey: ["teams", publicId] });
  };

  const changeRole = useMutation({
    mutationFn: ({ userId, roleId }: { userId: number; roleId: number }) =>
      api(`${url}/${userId}`, { method: "PATCH", body: { role_id: roleId } }),
    onSuccess: () => {
      toast.success("Role changed");
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: (member: Member) => api(`${url}/${member.user.id}`, { method: "DELETE" }),
    onSuccess: (_d, member) => {
      setRemoving(null);
      toast.success(`${member.user.name} removed from the project`);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const onSearch = useCallback((value: string) => {
    setQ(value);
    setPage(1);
  }, []);
  const canChange = can("members", "edit") && Boolean(roles.data);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput value={q} onSearch={onSearch} label="Search members" placeholder="Search people by name" className="w-full sm:w-[320px]" />
        {can("members", "create") && (
          <Button variant="primary" size="lg" icon={<UserPlus className="size-4" aria-hidden="true" />} onClick={() => setAdding(true)}>
            Add member
          </Button>
        )}
      </div>

      {members.isPending ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-14" />
          ))}
        </div>
      ) : members.isError ? (
        <ErrorState error={members.error} onRetry={() => members.refetch()} />
      ) : members.data.items.length === 0 ? (
        <EmptyState icon={Users} title={q ? `No one matches "${q}"` : "No members yet"} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-zinc-200">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-600">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Person</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Role</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Access from</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {members.data.items.map((member) => {
                  const self = member.user.id === me.data?.id;
                  const projectRole = member.scope === "project";
                  return (
                    <tr key={member.user.id}>
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2.5">
                          <Avatar user={member.user} size="sm" />
                          <span className="font-medium">{member.user.name}</span>
                          {self && <span className="text-xs text-zinc-500">(you)</span>}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        {canChange && projectRole && !self ? (
                          <Select
                            aria-label={`Role of ${member.user.name}`}
                            value={member.role.id}
                            disabled={changeRole.isPending}
                            onChange={(e) => changeRole.mutate({ userId: member.user.id, roleId: Number(e.target.value) })}
                            className="h-8 w-auto text-[13px]"
                          >
                            {roles.data?.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <span className="text-[13px]">{member.role.name}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {projectRole ? <Badge tone="accent">This project</Badge> : <Badge tone="neutral">Organization role</Badge>}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {can("members", "delete") && projectRole && !self && (
                          <Button size="sm" variant="danger-outline" onClick={() => setRemoving(member)}>
                            Remove
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination data={members.data.pagination} onPage={setPage} noun="members" query={q} />
          <p className="text-xs text-zinc-500">People with an organization role can open every project; change their role under Organization › Users.</p>
        </>
      )}

      {adding && <AddMemberDialog onClose={() => setAdding(false)} onAdded={refresh} />}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing)}
        loading={remove.isPending}
        title={`Remove ${removing?.user.name ?? "member"}?`}
        confirmLabel="Remove from project"
      >
        They lose access to this project. Their tasks here become unassigned and they leave this project&apos;s teams.
      </ConfirmDialog>
    </div>
  );
}

const addSchema = z.object({
  user_id: z.string().min(1, "Choose a person"),
  role_id: z.string().min(1, "Choose a role"),
});
type AddValues = z.infer<typeof addSchema>;

function AddMemberDialog({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const { publicId } = useProjectContext();
  const me = useMe();
  const toast = useToast();
  const canListUsers = me.data?.org_permissions.users.view ?? false;
  const canListRoles = me.data?.org_permissions.roles.view ?? false;
  const users = useUsers({ is_active: true, page_size: 100, sort: "name" }, canListUsers);
  const roles = useRoles(canListRoles);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddValues>({ resolver: zodResolver(addSchema), defaultValues: { user_id: "", role_id: "" } });

  return (
    <Dialog open onClose={onClose} title="Add a member" description="Give someone in your organization a role in this project.">
      {!canListUsers || !canListRoles ? (
        <DialogBody>
          <FormAlert tone="warning">Adding members needs permission to see the organization&apos;s users and roles. Ask an admin.</FormAlert>
        </DialogBody>
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit(async (values) => {
            setFormError(null);
            try {
              await api(`/projects/${publicId}/members`, {
                method: "POST",
                body: { user_id: Number(values.user_id), role_id: Number(values.role_id) },
              });
              toast.success("Member added");
              onAdded();
              onClose();
            } catch (error) {
              setFormError(
                error instanceof ApiError && error.code === "already_member"
                  ? "This person is already a member of the project."
                  : applyServerErrors(error, setError, ["user_id", "role_id"]),
              );
            }
          })}
        >
          <DialogBody>
            {formError && <FormAlert>{formError}</FormAlert>}
            <Field label="Person" required error={errors.user_id?.message}>
              <Select invalid={!!errors.user_id} disabled={users.isPending} {...register("user_id")}>
                <option value="">{users.isPending ? "Loading…" : "Choose a person…"}</option>
                {users.data?.items.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Role in this project" required error={errors.role_id?.message}>
              <Select invalid={!!errors.role_id} disabled={roles.isPending} {...register("role_id")}>
                <option value="">{roles.isPending ? "Loading…" : "Choose a role…"}</option>
                {roles.data?.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" loading={isSubmitting}>
              Add member
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
