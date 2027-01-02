import { useRef, useState, type MouseEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, Loader2, Plus, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useAuth } from "@/shared/lib/auth";
import {
  teamApi,
  type Employee,
  type PermissionGroup,
  type StaffRole,
} from "@/features/team/api/team";
import { Button } from "@/shared/components/ui/button";
import { MerchantModal } from "@/shared/components/MerchantModal";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBlock,
  Field,
  ListSkeleton,
  errorMessage,
  inputCls,
} from "@/features/inventory/components/bits";
import { EmployeeDialog } from "@/features/team/components/EmployeeDialog";
import { useTeamRoles, useTeamEmployees } from "../hooks/useTeamQueries";
import { useTableAreas } from "@/features/tables/hooks/useTables";

export const t = {
  title: "Team",
  employees: "Employees",
  roles: "Roles & Permissions",
  addEmployee: "Add employee",
  active: "Active",
  noEmployees: "No employees yet.",
  noEmployeesHint: "Add the people who work here and choose what each can do.",
  allAreas: "All areas",
  inactive: "Not active",
  deleteEmployee: "Delete Employee",
  deleteEmployeeConfirm:
    "Are you sure you want to remove this employee? If they have existing shift or order history, they will be archived safely to protect audit records.",
  createRole: "Create Role",
  editRole: "Edit Role",
  roleName: "Role name",
  startFrom: "Start from",
  fullAccess: "Full Access",
  systemRole: "System Role",
  perms: (n: number) => `${n} permission${n === 1 ? "" : "s"}`,
  people: (n: number) => `${n} employee${n === 1 ? "" : "s"}`,
  adminNote: "Admin always has full access. This role cannot be changed.",
  deleteRole: "Delete Role",
  saveRole: "Save Role",
  on: "On",
  off: "Off",
  choose: "Choose…",
};

function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${
        checked ? "bg-primary" : "bg-muted-foreground/30"
      }`}
    >
      <span
        className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-6" : "translate-x-0"
        }`}
      />
    </button>
  );
}

function PermissionEditor({
  groups,
  value,
  onChange,
  disabled,
}: {
  groups: PermissionGroup[];
  value: Set<string>;
  onChange: (next: Set<string>) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(groups[0]?.key ?? null);
  return (
    <div className="divide-y divide-border rounded-2xl border border-border">
      {groups.map((group) => {
        const onCount = group.permissions.filter((p) => value.has(p.code)).length;
        const expanded = open === group.key;
        return (
          <div key={group.key}>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setOpen(expanded ? null : group.key)}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-semibold text-foreground">{group.label}</span>
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                {onCount === 0
                  ? t.off
                  : onCount === group.permissions.length
                    ? t.on
                    : `${onCount} of ${group.permissions.length}`}
                <ChevronDown
                  className={`h-4 w-4 transition ${expanded ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </span>
            </button>
            {expanded && (
              <ul className="space-y-1 px-4 pb-3">
                {group.permissions.map((p) => (
                  <li
                    key={p.code}
                    className="flex min-h-[52px] items-center justify-between gap-4 rounded-xl bg-muted/50 px-3 py-2"
                  >
                    <span>
                      <span className="block text-sm font-medium text-foreground">{p.label}</span>
                      <span className="block text-xs text-muted-foreground">{p.hint}</span>
                    </span>
                    <Switch
                      label={p.label}
                      checked={value.has(p.code)}
                      disabled={disabled}
                      onChange={(v) => {
                        const next = new Set(value);
                        if (v) next.add(p.code);
                        else next.delete(p.code);
                        onChange(next);
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function RolesTab() {
  const qc = useQueryClient();
  const data = useTeamRoles();
  const [editing, setEditing] = useState<StaffRole | "new" | null>(null);
  const [name, setName] = useState("");
  const [cloneFrom, setCloneFrom] = useState<number | "">("");
  const [perms, setPerms] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<StaffRole | null>(null);
  const roles = data.data?.roles ?? [];
  const groups = data.data?.permission_groups ?? [];
  const isNew = editing === "new";
  const role = editing && editing !== "new" ? editing : null;

  function open(target: StaffRole | "new") {
    setError("");
    setEditing(target);
    if (target === "new") {
      const cashier = roles.find((r) => r.name === "Cashier");
      setName("");
      setCloneFrom(cashier?.id ?? "");
      setPerms(new Set(cashier?.permissions ?? []));
    } else {
      setName(target.name);
      setPerms(new Set(target.permissions));
    }
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      if (isNew) {
        await teamApi.createRole({ name: name.trim(), permissions: [...perms] });
        toast.success(`${name.trim()} role created.`);
      } else if (role) {
        await teamApi.updateRole(role.id, {
          name: role.is_system ? undefined : name.trim(),
          permissions: [...perms],
        });
        toast.success(`${role.name} role saved.`);
      }
      setEditing(null);
      // Permissions changed: everything that depends on them is refetched.
      await qc.invalidateQueries();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (data.isLoading) return <ListSkeleton rows={4} />;
  if (data.isError)
    return <ErrorBlock message={errorMessage(data.error)} onRetry={() => data.refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button className="h-11" onClick={() => open("new")}>
          <Plus className="h-4 w-4" aria-hidden="true" /> {t.createRole}
        </Button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {roles.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => open(r)}
              className="flex min-h-[92px] w-full flex-col items-start justify-center gap-1 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2 text-lg font-semibold text-foreground">
                {r.is_admin && <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />}
                {r.name}
              </span>
              <span className="text-sm text-muted-foreground">
                {r.is_admin
                  ? `${t.fullAccess} · ${t.systemRole}`
                  : `${t.perms(r.permission_count)} · ${t.people(r.employee_count)}`}
              </span>
              {r.description && (
                <span className="text-xs text-muted-foreground">{r.description}</span>
              )}
            </button>
          </li>
        ))}
      </ul>

      <MerchantModal
        isOpen={editing !== null}
        onClose={() => setEditing(null)}
        title={isNew ? t.createRole : `${t.editRole} · ${role?.name ?? ""}`}
        description={role?.description}
        dismissible={!busy}
      >
        {role?.is_admin ? (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-foreground">{t.adminNote}</p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            {(isNew || (role && !role.is_system)) && (
              <Field label={t.roleName} htmlFor="role-name">
                <input
                  id="role-name"
                  className={inputCls}
                  maxLength={60}
                  placeholder="e.g. Senior Cashier"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
            )}
            {isNew && (
              <Field label={t.startFrom} htmlFor="role-clone">
                <select
                  id="role-clone"
                  className={inputCls}
                  value={cloneFrom}
                  onChange={(e) => {
                    const id = e.target.value ? Number(e.target.value) : "";
                    setCloneFrom(id);
                    const source = roles.find((r) => r.id === id);
                    setPerms(new Set(source?.permissions ?? []));
                  }}
                >
                  <option value="">{t.choose}</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <PermissionEditor groups={groups} value={perms} onChange={setPerms} disabled={busy} />
            {error && <ErrorBlock message={error} />}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              {role && !role.is_system ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 text-danger"
                  onClick={() => setDeleting(role)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> {t.deleteRole}
                </Button>
              ) : (
                <span />
              )}
              <Button
                type="submit"
                className="h-11 sm:min-w-32"
                disabled={busy || (isNew && !name.trim())}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {isNew ? t.createRole : t.saveRole}
              </Button>
            </div>
          </form>
        )}
      </MerchantModal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={`${t.deleteRole}: ${deleting?.name ?? ""}?`}
        danger
        busy={busy}
        confirmLabel={t.deleteRole}
        onConfirm={async () => {
          if (!deleting) return;
          setBusy(true);
          try {
            await teamApi.deleteRole(deleting.id);
            toast.success(`${deleting.name} role deleted.`);
            setEditing(null);
            await qc.invalidateQueries({ queryKey: ["team"] });
          } catch (e) {
            toast.error(errorMessage(e));
          } finally {
            setBusy(false);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}

export function EmployeesTab() {
  const qc = useQueryClient();
  const employees = useTeamEmployees();
  const rolesQ = useTeamRoles();
  const areasQ = useTableAreas();
  const { merchantProfile } = useAuth();
  const [editing, setEditing] = useState<Employee | "new" | null>(null);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const [busy, setBusy] = useState(false);
  const employeeTrigger = useRef<HTMLElement | null>(null);
  const areas = areasQ.data?.areas ?? [];
  const areaName = (id: number) =>
    areas.find((area) => area.id === id && area.is_active)?.name ?? "";

  function openEmployee(event: MouseEvent<HTMLElement>, employee: Employee | "new") {
    employeeTrigger.current = event.currentTarget;
    setEditing(employee);
  }

  if (employees.isLoading) return <ListSkeleton rows={4} />;
  if (employees.isError)
    return (
      <ErrorBlock message={errorMessage(employees.error)} onRetry={() => employees.refetch()} />
    );
  const list = employees.data ?? [];
  const subLimits = merchantProfile?.subscription?.limits;
  const activeCount = list.filter((e) => e.is_active).length;
  const maxStaff = subLimits?.max_staff_logins ?? 0;
  const staffAtLimit = maxStaff > 0 && activeCount >= maxStaff;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {maxStaff > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span
              className={`rounded-full border px-2.5 py-1 font-semibold ${
                staffAtLimit
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-border bg-card text-foreground"
              }`}
            >
              Active staff: {activeCount} / {maxStaff} ({merchantProfile?.subscription?.plan_name})
            </span>
            {staffAtLimit && (
              <Link
                to="/merchant/subscription"
                className="font-semibold text-primary hover:underline"
              >
                Upgrade plan for more staff →
              </Link>
            )}
          </div>
        ) : (
          <span />
        )}
        <Button
          disabled={staffAtLimit}
          title={
            staffAtLimit
              ? `Your ${merchantProfile?.subscription?.plan_name ?? "plan"} allows up to ${maxStaff} active staff logins.`
              : undefined
          }
          onClick={(event) => openEmployee(event, "new")}
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> {t.addEmployee}
        </Button>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={UserRound} title={t.noEmployees} body={t.noEmployeesHint} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => (
            <li key={e.id}>
              <div className="flex min-h-[96px] w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition hover:border-primary/40">
                <button
                  type="button"
                  onClick={(event) => openEmployee(event, e)}
                  aria-label={`Edit ${e.display_name}`}
                  className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left ${
                    e.is_active ? "" : "opacity-60"
                  }`}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-base font-semibold text-primary">
                    {e.display_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-base font-semibold text-foreground">
                        {e.display_name}
                      </span>
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                        {e.role_name}
                      </span>
                      {e.is_active ? (
                        <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-600">
                          {t.active}
                        </span>
                      ) : (
                        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                          {t.inactive}
                        </span>
                      )}
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono font-medium text-foreground">
                        Code: {e.staff_code || "—"}
                      </span>
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono font-medium text-foreground">
                        PIN: {e.pin || "—"}
                      </span>
                      {e.phone && <span>· {e.phone}</span>}
                      {e.email && <span>· {e.email}</span>}
                    </div>
                    {e.area_ids.length > 0 && (
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        Areas: {e.area_ids.map(areaName).filter(Boolean).join(", ")}
                      </span>
                    )}
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setDeleting(e);
                  }}
                  aria-label={`${t.deleteEmployee} ${e.display_name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <EmployeeDialog
          key={editing === "new" ? "new" : editing.id}
          employee={editing === "new" ? null : editing}
          roles={rolesQ.data?.roles ?? []}
          rolesLoading={rolesQ.isPending}
          rolesFailed={rolesQ.isError}
          areas={areas}
          areasFailed={areasQ.isError}
          retryRoles={() => void rolesQ.refetch()}
          retryAreas={() => void areasQ.refetch()}
          returnFocus={employeeTrigger.current}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            toast.success(`${saved.display_name} ${editing === "new" ? "added" : "saved"}.`);
            setEditing(null);
            void qc.invalidateQueries();
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(v) => !busy && !v && setDeleting(null)}
        title={`${t.deleteEmployee} · ${deleting?.display_name ?? ""}`}
        body={t.deleteEmployeeConfirm}
        confirmLabel={t.deleteEmployee}
        danger
        busy={busy}
        onConfirm={async () => {
          if (!deleting) return;
          setBusy(true);
          try {
            await teamApi.deleteEmployee(deleting.id);
            toast.success(`${deleting.display_name} removed.`);
            setDeleting(null);
            await qc.invalidateQueries({ queryKey: ["team"] });
          } catch (e) {
            toast.error(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
