import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, UserX } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { DataTable } from "../../components/shared/DataTable";
import { FormDrawer } from "../../components/shared/FormDrawer";
import { PageHeader } from "../../components/shared/PageHeader";
import { StatusBadge } from "../../components/shared/StatusBadge";
import { Button } from "../../components/ui/button";
import { Field, Input, Select } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { pageItems, paymentsApi, usersApi, type UserWritePayload } from "../../lib/resources";
import { money } from "../../lib/utils";
import { useAuthStore } from "../../store/auth-store";
import type { Role, User } from "../../types/domain";

type UserFormState = Partial<UserWritePayload> & { id?: number };

const blankUser: UserFormState = {
  username: "",
  email: "",
  first_name: "",
  last_name: "",
  role: "cashier",
  is_active: true,
  password: "",
  pin: "",
  confirmation_pin: "",
};

function toUserForm(user?: User | null): UserFormState {
  if (!user) return { ...blankUser };
  return {
    id: user.id,
    username: user.username,
    email: user.email ?? "",
    first_name: user.first_name ?? "",
    last_name: user.last_name ?? "",
    role: user.role,
    is_active: user.is_active,
    password: "",
    pin: "",
    confirmation_pin: "",
  };
}

function cleanUserPayload(form: UserFormState, isEdit: boolean): Partial<UserWritePayload> {
  const payload: Partial<UserWritePayload> = {
    username: form.username?.trim() ?? "",
    email: form.email?.trim() ?? "",
    first_name: form.first_name?.trim() ?? "",
    last_name: form.last_name?.trim() ?? "",
    role: form.role ?? "cashier",
    is_active: form.is_active ?? true,
  };
  if (form.password?.trim()) payload.password = form.password.trim();
  if (form.pin?.trim()) payload.pin = form.pin.trim();
  if (form.confirmation_pin?.trim()) payload.confirmation_pin = form.confirmation_pin.trim();
  if (isEdit && !payload.password) delete payload.password;
  if (isEdit && !payload.pin) delete payload.pin;
  if (payload.is_active !== false) delete payload.confirmation_pin;
  return payload;
}

export function UsersPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const [editing, setEditing] = useState<UserFormState | null>(null);
  const [disableTarget, setDisableTarget] = useState<User | null>(null);
  const [disablePin, setDisablePin] = useState("");
  const users = useQuery({ queryKey: ["users"], queryFn: () => usersApi.list({ page_size: 100 }) });
  const rows = pageItems(users.data);
  const activeCount = useMemo(() => rows.filter((user) => user.is_active).length, [rows]);
  const saveUser = useMutation({
    mutationFn: (form: UserFormState) => {
      const payload = cleanUserPayload(form, Boolean(form.id));
      if (!payload.username) throw new Error("Username is required");
      if (!form.id && !payload.password) throw new Error("Password is required for new users");
      if (form.id === currentUser?.id && payload.is_active === false) throw new Error("You cannot disable your own account");
      if (form.id && payload.is_active === false && !payload.confirmation_pin) throw new Error("Admin PIN is required to disable a user");
      return form.id ? usersApi.update(form.id, payload) : usersApi.create(payload as UserWritePayload);
    },
    onSuccess: () => {
      toast.success("User saved");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => toast.error(apiMessage(error, error instanceof Error ? error.message : "Could not save user")),
  });
  const disableUser = useMutation({
    mutationFn: ({ user, pin }: { user: User; pin: string }) => {
      if (user.id === currentUser?.id) throw new Error("You cannot disable your own account");
      if (!pin.trim()) throw new Error("Admin PIN is required to disable a user");
      return usersApi.disable(user.id, pin.trim());
    },
    onSuccess: () => {
      toast.success("User disabled");
      setDisableTarget(null);
      setDisablePin("");
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => toast.error(apiMessage(error, error instanceof Error ? error.message : "Could not disable user")),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users"
        description={`${activeCount} active account${activeCount === 1 ? "" : "s"} with backend role permissions.`}
        actions={
          <Button onClick={() => setEditing({ ...blankUser })}>
            <Plus className="h-4 w-4" />
            Add user
          </Button>
        }
      />
      <DataTable
        rows={rows}
        columns={[
          { key: "username", header: "Username", cell: (row) => <span className="font-semibold">{row.username}</span> },
          { key: "name", header: "Name", cell: (row) => `${row.first_name} ${row.last_name}`.trim() || "N/A" },
          { key: "email", header: "Email", cell: (row) => row.email || "N/A" },
          { key: "role", header: "Role", cell: (row) => <StatusBadge value={row.role} /> },
          { key: "status", header: "Status", cell: (row) => <StatusBadge value={row.is_active ? "active" : "inactive"} /> },
          {
            key: "actions",
            header: "",
            cell: (row) => (
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditing(toUserForm(row))}>
                  <Pencil className="h-4 w-4" />
                  Edit
                </Button>
                {row.is_active ? (
                  row.id === currentUser?.id ? (
                    <span className="rounded-md bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">Current user</span>
                  ) : (
                    <Button variant="danger" size="sm" onClick={() => setDisableTarget(row)} disabled={disableUser.isPending}>
                      <UserX className="h-4 w-4" />
                      Disable
                    </Button>
                  )
                ) : null}
              </div>
            ),
            className: "text-right",
          },
        ]}
      />
      <FormDrawer open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)} title={editing?.id ? "Edit user" : "Add user"}>
        {editing ? (
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              saveUser.mutate(editing);
            }}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Username">
                <Input value={editing.username ?? ""} onChange={(event) => setEditing({ ...editing, username: event.target.value })} />
              </Field>
              <Field label="Role">
                <Select value={editing.role ?? "cashier"} onChange={(event) => setEditing({ ...editing, role: event.target.value as Role })}>
                  <option value="cashier">Cashier</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </Select>
              </Field>
              <Field label="First name">
                <Input value={editing.first_name ?? ""} onChange={(event) => setEditing({ ...editing, first_name: event.target.value })} />
              </Field>
              <Field label="Last name">
                <Input value={editing.last_name ?? ""} onChange={(event) => setEditing({ ...editing, last_name: event.target.value })} />
              </Field>
              <Field label="Email">
                <Input type="email" value={editing.email ?? ""} onChange={(event) => setEditing({ ...editing, email: event.target.value })} />
              </Field>
              <Field label="Status">
                <Select
                  value={String(editing.id === currentUser?.id ? true : editing.is_active ?? true)}
                  disabled={editing.id === currentUser?.id}
                  onChange={(event) => setEditing({ ...editing, is_active: event.target.value === "true", confirmation_pin: "" })}
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </Select>
              </Field>
              <Field label={editing.id ? "New password" : "Password"} hint={editing.id ? "Leave blank to keep current password." : undefined}>
                <Input type="password" value={editing.password ?? ""} onChange={(event) => setEditing({ ...editing, password: event.target.value })} />
              </Field>
              <Field label="PIN" hint={editing.id ? "Leave blank to keep current PIN." : "Optional cashier/admin PIN."}>
                <Input value={editing.pin ?? ""} inputMode="numeric" onChange={(event) => setEditing({ ...editing, pin: event.target.value })} />
              </Field>
              {editing.id && editing.id !== currentUser?.id && editing.is_active === false ? (
                <Field label="Admin PIN to disable" hint="Required by backend before this account can be disabled.">
                  <Input
                    type="password"
                    value={editing.confirmation_pin ?? ""}
                    inputMode="numeric"
                    onChange={(event) => setEditing({ ...editing, confirmation_pin: event.target.value })}
                  />
                </Field>
              ) : null}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveUser.isPending}>
                Save user
              </Button>
            </div>
          </form>
        ) : null}
      </FormDrawer>
      <FormDrawer open={Boolean(disableTarget)} onOpenChange={(open) => !open && setDisableTarget(null)} title={disableTarget ? `Disable ${disableTarget.username}` : "Disable user"}>
        {disableTarget ? (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              disableUser.mutate({ user: disableTarget, pin: disablePin });
            }}
          >
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              This will make the account inactive. Enter your admin PIN to confirm.
            </p>
            <Field label="Admin PIN">
              <Input type="password" value={disablePin} inputMode="numeric" onChange={(event) => setDisablePin(event.target.value)} autoFocus />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDisableTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" disabled={!disablePin.trim() || disableUser.isPending}>
                Disable user
              </Button>
            </div>
          </form>
        ) : null}
      </FormDrawer>
    </div>
  );
}

export function PaymentsPage() {
  const payments = useQuery({ queryKey: ["payments"], queryFn: () => paymentsApi.list({ page_size: 100 }) });
  return (
    <div className="space-y-5">
      <PageHeader title="Payments" description="Recent tender records by method and reference." />
      <DataTable
        rows={payments.data?.results ?? []}
        columns={[
          { key: "sale", header: "Sale", cell: (row) => `#${row.sale}` },
          { key: "method", header: "Method", cell: (row) => <StatusBadge value={row.payment_method} /> },
          { key: "amount", header: "Amount", cell: (row) => money(row.amount) },
          { key: "ref", header: "Reference", cell: (row) => row.reference_number || "N/A" },
          { key: "date", header: "Paid at", cell: (row) => new Date(row.paid_at).toLocaleString() },
        ]}
      />
    </div>
  );
}
