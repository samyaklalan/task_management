"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Field, FormAlert, Input } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { applyServerErrors } from "@/lib/forms";
import { keys, useMe, useRoles } from "@/lib/queries";
import { requiredText } from "@/lib/schemas";
import { ADMIN_ROLE, FEATURES, type Action, type Feature, type Role, type RolePermission } from "@/types/api";

const ACTIONS: Action[] = ["view", "create", "edit", "delete"];

const FEATURE_INFO: Record<Feature, { label: string; scope: "Organization" | "Project" | "Both"; note?: string }> = {
  organization: { label: "Organization", scope: "Organization", note: "Organization name and description" },
  users: { label: "Users", scope: "Organization", note: "Invite, deactivate, see emails" },
  roles: { label: "Roles", scope: "Organization", note: "Role definitions and org-wide roles" },
  projects: { label: "Projects", scope: "Both", note: "Create needs an organization role; delete = archive" },
  members: { label: "Members", scope: "Project", note: "Who is in a project" },
  teams: { label: "Teams", scope: "Project" },
  spaces: { label: "Spaces", scope: "Project", note: "Delete isn't used: spaces are never deleted" },
  task_statuses: { label: "Board columns", scope: "Project", note: "Task statuses" },
  tasks: { label: "Tasks", scope: "Project" },
  comments: { label: "Comments", scope: "Project", note: "Edit = own comments; delete = anyone's" },
};

type Matrix = Record<Feature, Record<Action, boolean>>;

function toMatrix(permissions?: RolePermission[]): Matrix {
  const matrix = {} as Matrix;
  for (const feature of FEATURES) {
    const row = permissions?.find((p) => p.feature === feature);
    matrix[feature] = { view: !!row?.view, create: !!row?.create, edit: !!row?.edit, delete: !!row?.delete };
  }
  return matrix;
}

function summary(role: Role): string {
  const full = role.permissions.filter((p) => p.view && p.create && p.edit && p.delete).length;
  const viewOnly = role.permissions.filter((p) => p.view && !p.create && !p.edit && !p.delete).length;
  const none = role.permissions.filter((p) => !p.view && !p.create && !p.edit && !p.delete).length;
  if (full === FEATURES.length) return "Full access to everything";
  const parts = [];
  if (full) parts.push(`full access to ${full}`);
  if (viewOnly) parts.push(`view-only on ${viewOnly}`);
  if (none) parts.push(`no access to ${none}`);
  const partial = FEATURES.length - full - viewOnly - none;
  if (partial) parts.push(`partial on ${partial}`);
  return parts.join(", ").replace(/^./, (c) => c.toUpperCase());
}

/** ROLE-1 to ROLE-4. Only the Admin role manages roles; custom roles can't get roles.edit. */
export function RolesSettings() {
  const me = useMe();
  const can = me.data?.org_permissions.roles;
  const isAdmin = me.data?.org_role?.name === ADMIN_ROLE;
  const roles = useRoles(Boolean(can?.view));
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Role | "new" | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);

  const remove = useMutation({
    mutationFn: (role: Role) => api(`/roles/${role.id}`, { method: "DELETE" }),
    onSuccess: (_d, role) => {
      setDeleting(null);
      toast.success(`Role ${role.name} deleted`);
      queryClient.invalidateQueries({ queryKey: keys.roles });
    },
    onError: (error) =>
      toast.error(error instanceof ApiError && error.code === "role_in_use" ? "This role is still assigned to someone, so it can't be deleted." : errorMessage(error)),
  });

  if (me.data && !can?.view) {
    return (
      <PageContainer>
        <ErrorState error={new ApiError(403, "permission_denied", "You don't have permission to see roles.", null, null)} />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Roles & permissions"
        description="A role is a set of permissions. Give it to someone for the whole organization (Users) or for one project (Members)."
        actions={
          can?.create &&
          isAdmin && (
            <Button variant="primary" size="lg" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setEditing("new")}>
              New role
            </Button>
          )
        }
      />
      {!isAdmin && me.data && (
        <FormAlert tone="warning">Only people with the Admin role can create or change roles.</FormAlert>
      )}

      {roles.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : roles.isError ? (
        <ErrorState error={roles.error} onRetry={() => roles.refetch()} />
      ) : roles.data.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No roles" />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {roles.data.map((role) => {
            const builtIn = role.name === ADMIN_ROLE;
            return (
              <li key={role.id} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2 className="truncate text-[15px] font-semibold">{role.name}</h2>
                    {builtIn && (
                      <Badge tone="accent">
                        <Lock className="size-3" aria-hidden="true" />
                        Built-in
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-0.5">
                    {can?.edit && isAdmin && (
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${role.name}`} onClick={() => setEditing(role)}>
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                    )}
                    {can?.delete && isAdmin && !builtIn && (
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${role.name}`} onClick={() => setDeleting(role)}>
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-[13px] text-zinc-600">{summary(role)}</p>
                <p className="mt-auto text-xs text-zinc-500">
                  Assigned {role.assigned_count} {role.assigned_count === 1 ? "time" : "times"}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {editing && <RoleDialog role={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        title={`Delete ${deleting?.name ?? "role"}?`}
        confirmLabel="Delete role"
      >
        {deleting && deleting.assigned_count > 0
          ? `It's assigned ${deleting.assigned_count} ${deleting.assigned_count === 1 ? "time" : "times"}. Give those people another role first.`
          : "Nobody has this role, so nothing else changes."}
      </ConfirmDialog>
    </PageContainer>
  );
}

const roleSchema = z.object({ name: requiredText("Name", 50) });

function RoleDialog({ role, onClose }: { role: Role | null; onClose: () => void }) {
  const roles = useRoles();
  const queryClient = useQueryClient();
  const toast = useToast();
  const builtIn = role?.name === ADMIN_ROLE;
  const [matrix, setMatrix] = useState<Matrix>(() => toMatrix(role?.permissions));
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ name: string }>({ resolver: zodResolver(roleSchema), defaultValues: { name: role?.name ?? "" } });

  // Only the Admin role may hold roles.edit (admin-only role management).
  const locked = (feature: Feature, action: Action) => feature === "roles" && action === "edit" && !builtIn;

  const toggle = (feature: Feature, action: Action) =>
    setMatrix((m) => {
      const row = { ...m[feature], [action]: !m[feature][action] };
      if (action !== "view" && row[action]) row.view = true; // can't change what you can't see
      if (action === "view" && !row.view) Object.assign(row, { create: false, edit: false, delete: false });
      return { ...m, [feature]: row };
    });
  const setRow = (feature: Feature, on: boolean) =>
    setMatrix((m) => ({
      ...m,
      [feature]: { view: on, create: on, edit: on && !locked(feature, "edit"), delete: on },
    }));

  return (
    <Dialog open onClose={onClose} title={role ? `Edit ${role.name}` : "New role"} size="xl">
      <form
        noValidate
        onSubmit={handleSubmit(async ({ name }) => {
          setFormError(null);
          // The backend doesn't reject duplicate role names yet, so catch them here.
          const taken = roles.data?.some((r) => r.id !== role?.id && r.name.trim().toLowerCase() === name.trim().toLowerCase());
          if (taken && !builtIn) {
            setError("name", { message: "A role with this name already exists" });
            return;
          }
          const permissions = FEATURES.map((feature) => ({ feature, ...matrix[feature] }));
          try {
            if (role) {
              await api(`/roles/${role.id}`, {
                method: "PATCH",
                body: { ...(builtIn ? {} : { name }), permissions, expected_updated_at: role.updated_at },
              });
            } else {
              await api("/roles", { method: "POST", body: { name, permissions } });
            }
            queryClient.invalidateQueries({ queryKey: keys.roles });
            queryClient.invalidateQueries({ queryKey: keys.me });
            toast.success(role ? "Role saved" : `Role ${name} created`);
            onClose();
          } catch (error) {
            if (error instanceof ApiError && error.code === "stale_update") {
              setFormError("Someone else changed this role. Close the form and open it again.");
            } else setFormError(applyServerErrors(error, setError, ["name"]));
          }
        })}
      >
        <DialogBody>
          {formError && <FormAlert>{formError}</FormAlert>}
          <Field label="Role name" required error={errors.name?.message} hint={builtIn ? "The Admin role can't be renamed." : undefined} className="max-w-sm">
            <Input autoFocus={!builtIn} disabled={builtIn} placeholder="Developer" maxLength={50} invalid={!!errors.name} {...register("name")} />
          </Field>

          <div className="overflow-x-auto rounded-lg border border-zinc-200">
            <table className="w-full min-w-[600px] text-left text-sm">
              <caption className="sr-only">Permissions</caption>
              <thead className="bg-zinc-50 text-xs text-zinc-600">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-medium">Area</th>
                  {ACTIONS.map((action) => (
                    <th key={action} scope="col" className="w-[76px] px-2 py-2.5 text-center font-medium capitalize">
                      {action}
                    </th>
                  ))}
                  <th scope="col" className="w-[64px] px-2 py-2.5 text-center font-medium">
                    All
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {FEATURES.map((feature) => {
                  const info = FEATURE_INFO[feature];
                  const row = matrix[feature];
                  const allOn = ACTIONS.every((a) => row[a] || locked(feature, a));
                  return (
                    <tr key={feature}>
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="flex flex-col">
                          <span className="font-medium text-zinc-900">
                            {info.label} <span className="text-xs font-normal text-zinc-500">· {info.scope}</span>
                          </span>
                          {info.note && <span className="text-xs text-zinc-500">{info.note}</span>}
                        </span>
                      </th>
                      {ACTIONS.map((action) => (
                        <td key={action} className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${info.label}: ${action}`}
                            checked={row[action]}
                            disabled={locked(feature, action)}
                            title={locked(feature, action) ? "Only the Admin role can manage roles" : undefined}
                            onChange={() => toggle(feature, action)}
                            className={cn("size-4 cursor-pointer accent-accent disabled:cursor-not-allowed")}
                          />
                        </td>
                      ))}
                      <td className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${info.label}: all`}
                          checked={allOn}
                          onChange={() => setRow(feature, !allOn)}
                          className="size-4 cursor-pointer accent-accent"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {builtIn && <p className="text-xs text-zinc-500">The Admin role must keep “Roles: edit”, so the organization can&apos;t lose its last admin.</p>}
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" loading={isSubmitting}>
            {role ? "Save role" : "Create role"}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
