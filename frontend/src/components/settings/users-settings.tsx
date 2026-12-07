"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MailPlus, UserPlus, Users } from "lucide-react";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Field, FormAlert, Input, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { applyServerErrors } from "@/lib/forms";
import { keys, useMe, useRoles, useUsers } from "@/lib/queries";
import { email, requiredText } from "@/lib/schemas";
import { ADMIN_ROLE, type OrgUser } from "@/types/api";

/** USR-3 to USR-7: people in the organization, their org-wide role, and access. */
export function UsersSettings() {
  const me = useMe();
  const can = me.data?.org_permissions;
  const queryClient = useQueryClient();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);
  const [inviting, setInviting] = useState(false);
  const [toggling, setToggling] = useState<OrgUser | null>(null);
  const users = useUsers({ q, is_active: active || undefined, page, page_size: 25, sort: "name" }, Boolean(can?.users.view));
  const roles = useRoles(Boolean(can?.roles.view));
  // Org roles are managed by the Admin role only (require_org_admin in the backend).
  const isAdmin = me.data?.org_role?.name === ADMIN_ROLE;
  const canEditRoles = Boolean(can?.roles.edit && isAdmin && roles.data);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["users"] });
    queryClient.invalidateQueries({ queryKey: keys.roles });
    queryClient.invalidateQueries({ queryKey: ["members"] });
  };

  const setRole = useMutation({
    mutationFn: ({ user, roleId }: { user: OrgUser; roleId: string }) =>
      roleId
        ? api(`/users/${user.id}/org-role`, { method: "PUT", body: { role_id: Number(roleId) } })
        : api(`/users/${user.id}/org-role`, { method: "DELETE" }),
    onSuccess: (_d, { user }) => {
      toast.success(`${user.name}'s role changed`);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const toggleActive = useMutation({
    mutationFn: (user: OrgUser) =>
      api(`/users/${user.id}`, { method: "PATCH", body: { is_active: !user.is_active, expected_updated_at: user.updated_at } }),
    onSuccess: (_d, user) => {
      setToggling(null);
      toast.success(user.is_active ? `${user.name} deactivated` : `${user.name} reactivated`);
      refresh();
    },
    onError: (error) => {
      toast.error(error instanceof ApiError && error.code === "stale_update" ? "This user changed in the meantime. Try again." : errorMessage(error));
      refresh();
    },
  });

  const sendLink = useMutation({
    mutationFn: (user: OrgUser) => api("/auth/password-reset/request", { method: "POST", body: { email: user.email } }),
    onSuccess: (_d, user) => toast.success(`Password link sent to ${user.email}`),
    onError: (error) => toast.error(errorMessage(error)),
  });

  const onSearch = useCallback((value: string) => {
    setQ(value);
    setPage(1);
  }, []);

  if (me.data && !can?.users.view) {
    return (
      <PageContainer>
        <ErrorState error={new ApiError(403, "permission_denied", "You don't have permission to see users.", null, null)} />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Users"
        description="Everyone in your organization. An organization role gives access to every project; others only see projects they're added to."
        actions={
          can?.users.create && (
            <Button variant="primary" size="lg" icon={<UserPlus className="size-4" aria-hidden="true" />} onClick={() => setInviting(true)}>
              Invite user
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-2.5">
        <SearchInput value={q} onSearch={onSearch} label="Search users" placeholder="Search by name or email" className="w-full sm:w-[320px]" />
        <Select
          aria-label="Account status"
          value={active}
          onChange={(e) => {
            setActive(e.target.value);
            setPage(1);
          }}
          className="h-[38px] w-auto text-[13px]"
        >
          <option value="">All accounts</option>
          <option value="true">Active</option>
          <option value="false">Deactivated</option>
        </Select>
      </div>

      {users.isPending ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <Skeleton key={n} className="h-14" />
          ))}
        </div>
      ) : users.isError ? (
        <ErrorState error={users.error} onRetry={() => users.refetch()} />
      ) : users.data.items.length === 0 ? (
        <EmptyState icon={Users} title={q ? `No users match "${q}"` : "No users"} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-zinc-200">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-600">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">User</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Organization role</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Joined</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.data.items.map((user) => {
                  const self = user.id === me.data?.id;
                  return (
                    <tr key={user.id} className={user.is_active ? "" : "bg-zinc-50/60"}>
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2.5">
                          <Avatar user={user} size="sm" />
                          <span className="flex min-w-0 flex-col">
                            <span className="font-medium">
                              {user.name} {self && <span className="text-xs font-normal text-zinc-500">(you)</span>}
                            </span>
                            <span className="truncate text-xs text-zinc-600">{user.email}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        {canEditRoles && !self ? (
                          <Select
                            aria-label={`Organization role of ${user.name}`}
                            value={user.org_role?.id ?? ""}
                            disabled={setRole.isPending}
                            onChange={(e) => setRole.mutate({ user, roleId: e.target.value })}
                            className="h-8 w-auto min-w-[150px] text-[13px]"
                          >
                            <option value="">No organization role</option>
                            {roles.data?.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <span className="text-[13px]">{user.org_role?.name ?? <span className="text-zinc-500">None</span>}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">{user.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="outline">Deactivated</Badge>}</td>
                      <td className="px-4 py-2.5 text-[13px] text-zinc-600">{formatDate(user.created_at)}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1.5">
                          {can?.users.edit && user.is_active && (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={<MailPlus className="size-3.5" aria-hidden="true" />}
                              loading={sendLink.isPending && sendLink.variables?.id === user.id}
                              onClick={() => sendLink.mutate(user)}
                            >
                              Send password link
                            </Button>
                          )}
                          {can?.users.edit && !self && (
                            <Button size="sm" variant={user.is_active ? "danger-outline" : "secondary"} onClick={() => setToggling(user)}>
                              {user.is_active ? "Deactivate" : "Reactivate"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination data={users.data.pagination} onPage={setPage} noun="users" query={q} />
        </>
      )}

      {inviting && <InviteDialog onClose={() => setInviting(false)} onInvited={refresh} canSetRole={canEditRoles} />}
      <ConfirmDialog
        open={toggling !== null}
        onClose={() => setToggling(null)}
        onConfirm={() => toggling && toggleActive.mutate(toggling)}
        loading={toggleActive.isPending}
        danger={toggling?.is_active ?? true}
        title={toggling?.is_active ? `Deactivate ${toggling?.name}?` : `Reactivate ${toggling?.name}?`}
        confirmLabel={toggling?.is_active ? "Deactivate" : "Reactivate"}
      >
        {toggling?.is_active
          ? "They're logged out everywhere at once and can't log in until reactivated. Their tasks and comments stay."
          : "They can log in again with their existing password."}
      </ConfirmDialog>
    </PageContainer>
  );
}

const inviteSchema = z.object({ name: requiredText("Name", 150), email, role_id: z.string() });
type InviteValues = z.infer<typeof inviteSchema>;

function InviteDialog({ onClose, onInvited, canSetRole }: { onClose: () => void; onInvited: () => void; canSetRole: boolean }) {
  const roles = useRoles(canSetRole);
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InviteValues>({ resolver: zodResolver(inviteSchema), defaultValues: { name: "", email: "", role_id: "" } });

  return (
    <Dialog open onClose={onClose} title="Invite a user" description="They get an email with a link to set their password (valid for 30 minutes).">
      <form
        noValidate
        onSubmit={handleSubmit(async ({ role_id, ...values }) => {
          setFormError(null);
          let created: OrgUser;
          try {
            created = await api<OrgUser>("/users", { method: "POST", body: values });
          } catch (error) {
            setFormError(applyServerErrors(error, setError, ["name", "email"]));
            return;
          }
          if (role_id) {
            await api(`/users/${created.id}/org-role`, { method: "PUT", body: { role_id: Number(role_id) } }).catch((error) =>
              toast.error(`${created.name} was invited, but the role wasn't set: ${errorMessage(error)}`),
            );
          }
          toast.success(`Invitation sent to ${created.email}`);
          onInvited();
          onClose();
        })}
      >
        <DialogBody>
          {formError && <FormAlert>{formError}</FormAlert>}
          <Field label="Name" required error={errors.name?.message}>
            <Input autoFocus autoComplete="off" invalid={!!errors.name} {...register("name")} />
          </Field>
          <Field label="Email" required error={errors.email?.message}>
            <Input type="email" autoComplete="off" invalid={!!errors.email} {...register("email")} />
          </Field>
          {canSetRole && (
            <Field label="Organization role" hint="Optional. Without one, they only see projects they're added to.">
              <Select {...register("role_id")}>
                <option value="">No organization role</option>
                {roles.data?.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" loading={isSubmitting}>
            Send invitation
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
