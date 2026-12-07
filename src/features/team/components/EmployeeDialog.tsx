import { useRef, useState, type FormEvent } from "react";
import {
  ChevronDown,
  KeyRound,
  Loader2,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Field, errorMessage } from "@/features/inventory/components/bits";
import {
  teamApi,
  type Employee,
  type StaffRole,
  type TableArea,
} from "@/features/team/api/team";

interface Props {
  employee: Employee | null;
  roles: StaffRole[];
  areas: TableArea[];
  rolesLoading: boolean;
  rolesFailed: boolean;
  areasFailed: boolean;
  retryRoles: () => void;
  retryAreas: () => void;
  onClose: () => void;
  onSaved: (employee: Employee) => void;
  returnFocus: HTMLElement | null;
}

function worksWithTables(role: StaffRole | undefined) {
  return Boolean(
    role &&
    !role.is_admin &&
    !role.permissions.includes("tables.manage") &&
    (role.permissions.includes("tables.view") || role.permissions.includes("orders.create")),
  );
}

export function EmployeeDialog({
  employee,
  roles,
  areas,
  rolesLoading,
  rolesFailed,
  areasFailed,
  retryRoles,
  retryAreas,
  onClose,
  onSaved,
  returnFocus,
}: Props) {
  const [draft, setDraft] = useState(() => ({
    name: employee?.display_name ?? "",
    role: employee?.staff_role ?? null,
    staffCode: employee?.staff_code ?? "",
    phone: employee?.phone ?? "",
    email: employee?.email ?? "",
    pin: "",
    active: employee?.is_active ?? true,
    areas: new Set(employee?.area_ids ?? []),
  }));
  const [changePin, setChangePin] = useState(false);
  const [areasEdited, setAreasEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const saveLock = useRef(false);
  const pinInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const activeRoles = roles.filter((role) => role.is_active);
  const defaultRole = activeRoles.find(
    (role) => !role.is_admin && ["Server", "Cashier"].includes(role.name),
  );
  const roleId = draft.role ?? (employee ? null : (defaultRole?.id ?? null));
  const selectedRole = roles.find((role) => role.id === roleId);
  const currentRoleMissing =
    employee?.staff_role != null && !roles.some((role) => role.id === employee.staff_role);
  const canAssignAreas = worksWithTables(selectedRole);
  const assignableAreas = canAssignAreas
    ? areas.filter((area) => area.is_active || draft.areas.has(area.id))
    : [];
  const needsPin = !employee || changePin;
  const pinValid = /^\d{4,8}$/.test(draft.pin);
  const roleValid =
    roleId != null && Boolean(selectedRole || (employee && roleId === employee.staff_role));
  const canSave = Boolean(draft.name.trim() && roleValid && (!needsPin || pinValid));
  const employeeName = draft.name.trim();
  const initials = employeeName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  const title = employee ? "Edit employee" : "Add employee";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || roleId == null || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError("");
    let saved: Employee;
    try {
      if (employee) {
        const roleChanged = roleId !== employee.staff_role;
        saved = await teamApi.updateEmployee(employee.id, {
          display_name: employeeName,
          ...(roleChanged ? { staff_role: roleId } : {}),
          staff_code: draft.staffCode.trim(),
          phone: draft.phone.trim(),
          email: draft.email.trim(),
          is_active: draft.active,
          ...(roleChanged && !canAssignAreas
            ? { area_ids: [] }
            : areasEdited && canAssignAreas
              ? { area_ids: [...draft.areas] }
              : {}),
          ...(changePin ? { pin: draft.pin } : {}),
        });
      } else {
        saved = await teamApi.createEmployee({
          display_name: employeeName,
          staff_role: roleId,
          pin: draft.pin,
          staff_code: draft.staffCode.trim() || undefined,
          phone: draft.phone.trim() || undefined,
          email: draft.email.trim() || undefined,
          area_ids: canAssignAreas ? [...draft.areas] : [],
        });
      }
    } catch (failure) {
      setError(errorMessage(failure));
      return;
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
    onSaved(saved);
  }

  function updateArea(id: number, checked: boolean) {
    setDraft((current) => {
      const next = new Set(current.areas);
      if (checked) next.add(id);
      else next.delete(id);
      return { ...current, areas: next };
    });
    setAreasEdited(true);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saveLock.current) onClose();
      }}
    >
      <DialogContent
        className="flex max-h-[94dvh] w-[calc(100%-1rem)] max-w-136 flex-col gap-0 overflow-hidden rounded-2xl bg-card p-0 [&>button]:grid [&>button]:size-[44px] [&>button]:place-items-center [&>button]:rounded-lg [&>button]:text-on-spruce [&>button[data-state=open]]:bg-white/10"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          nameInput.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          if (returnFocus?.isConnected) {
            event.preventDefault();
            returnFocus.focus();
          }
        }}
      >
        <header className="flex shrink-0 items-center gap-3 bg-spruce py-3 pl-4 pr-[62px] text-on-spruce sm:gap-4 sm:py-5 sm:pl-6">
          <div
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-xl border border-gold-soft/40 bg-white/10 text-base font-bold text-gold-soft sm:size-14"
          >
            {initials || <UserRound className="size-6" />}
          </div>
          <div className="min-w-0">
            <p className="hidden text-xs font-bold uppercase tracking-[0.14em] text-gold-soft sm:block">
              Team / Staff profile
            </p>
            <DialogTitle className="mt-1 text-xl font-bold text-on-spruce sm:text-2xl">
              {title}
            </DialogTitle>
            <DialogDescription className="mt-1 wrap-anywhere text-sm text-on-spruce/85">
              {employee
                ? `Manage ${employee.display_name}’s access and details.`
                : "Set up POS access."}
            </DialogDescription>
          </div>
        </header>
        <form onSubmit={save} className="flex min-h-0 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <fieldset
              disabled={saving}
              className="min-w-0 space-y-3 px-4 py-3 sm:space-y-4 sm:px-6 sm:py-4"
            >
              <Field label="Full name" htmlFor="emp-name">
                <Input
                  ref={nameInput}
                  id="emp-name"
                  autoComplete="off"
                  required
                  maxLength={120}
                  placeholder="e.g. Maya Rai"
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                />
              </Field>
              <Field label="Role" htmlFor="emp-role">
                <select
                  id="emp-role"
                  required
                  disabled={rolesLoading && !employee}
                  className="h-[44px] w-full rounded-lg border border-input bg-background px-3 text-base sm:text-sm"
                  value={roleId ?? ""}
                  onChange={(event) => setDraft({ ...draft, role: Number(event.target.value) })}
                >
                  <option value="" disabled>
                    {rolesLoading ? "Loading roles…" : "Choose a role"}
                  </option>
                  {currentRoleMissing && (
                    <option value={employee?.staff_role ?? ""}>
                      {employee?.role_name || "Current role"}
                    </option>
                  )}
                  {roles
                    .filter((role) => role.is_active || role.id === employee?.staff_role)
                    .map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                        {role.is_admin ? " · Full access" : !role.is_active ? " · Inactive" : ""}
                      </option>
                    ))}
                </select>
                {!rolesFailed && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {selectedRole?.description || "The role controls what the employee can do."}
                  </p>
                )}
                {rolesFailed && (
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2">
                    <p role="status" className="text-xs text-muted-foreground">
                      Couldn't load roles.{" "}
                      {employee ? "The current role can be kept." : "Retry to choose a role."}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={retryRoles}
                      className="px-2 text-xs text-primary"
                    >
                      Retry roles
                    </Button>
                  </div>
                )}
              </Field>
              <section
                aria-label="POS sign-in"
                className="space-y-2 rounded-xl border border-border bg-accent/40 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <div className="flex min-w-0 items-start gap-2">
                    <KeyRound className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold">POS sign-in</h3>
                      <p className="text-xs text-muted-foreground">
                        {employee
                          ? "The current PIN stays in place unless you change it."
                          : "Use this PIN at the register."}
                      </p>
                    </div>
                  </div>
                  {employee && (
                    <Button
                      type="button"
                      variant="outline"
                      className="px-2.5 text-xs"
                      onClick={() => {
                        if (!changePin) {
                          setChangePin(true);
                          requestAnimationFrame(() => pinInput.current?.focus());
                        } else {
                          setChangePin(false);
                          setDraft({ ...draft, pin: "" });
                        }
                      }}
                    >
                      {changePin ? "Keep current PIN" : "Change PIN"}
                    </Button>
                  )}
                </div>
                {needsPin && (
                  <Field label={employee ? "New POS PIN" : "POS PIN"} htmlFor="emp-pin">
                    <Input
                      ref={pinInput}
                      id="emp-pin"
                      type="password"
                      autoComplete="new-password"
                      inputMode="numeric"
                      required
                      minLength={4}
                      maxLength={8}
                      pattern="[0-9]{4,8}"
                      aria-describedby="emp-pin-hint"
                      value={draft.pin}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          pin: event.target.value.replace(/\D/g, "").slice(0, 8),
                        })
                      }
                    />
                    <p id="emp-pin-hint" className="mt-1 text-xs text-muted-foreground">
                      Use 4–8 digits.
                    </p>
                  </Field>
                )}
              </section>
              {employee && (
                <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                  <span>
                    <span id="emp-active-label" className="block text-sm font-semibold">
                      Active employee
                    </span>
                    <span id="emp-active-hint" className="block text-xs text-muted-foreground">
                      Inactive employees can’t sign in.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    aria-labelledby="emp-active-label"
                    aria-describedby="emp-active-hint"
                    checked={draft.active}
                    onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
                    className="size-4 shrink-0 accent-primary"
                  />
                </label>
              )}
              <details
                className="group rounded-xl border border-border"
                onInvalidCapture={(event) => {
                  event.currentTarget.open = true;
                }}
              >
                <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 [&::-webkit-details-marker]:hidden">
                  <SlidersHorizontal className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-semibold">More settings</span>
                    <span className="text-xs text-muted-foreground">
                      Staff code, contact details{canAssignAreas ? ", and work areas" : ""}
                    </span>
                  </span>
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="space-y-4 border-t border-border p-3">
                  <Field
                    label="Staff code"
                    htmlFor="emp-code"
                    hint={
                      employee
                        ? "Leave unchanged to keep their current code."
                        : "Leave blank to generate a code automatically."
                    }
                  >
                    <Input
                      id="emp-code"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="e.g. 1001"
                      value={draft.staffCode}
                      onChange={(event) =>
                        setDraft({ ...draft, staffCode: event.target.value.replace(/\D/g, "") })
                      }
                    />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Phone" optional htmlFor="emp-phone">
                      <Input
                        id="emp-phone"
                        type="tel"
                        autoComplete="off"
                        maxLength={30}
                        value={draft.phone}
                        onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
                      />
                    </Field>
                    <Field label="Email" optional htmlFor="emp-email">
                      <Input
                        id="emp-email"
                        type="email"
                        autoComplete="off"
                        maxLength={120}
                        value={draft.email}
                        onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                      />
                    </Field>
                  </div>
                  {canAssignAreas && (assignableAreas.length > 0 || areasFailed) && (
                    <fieldset className="min-w-0 space-y-2">
                      <legend className="text-sm font-semibold">Work areas</legend>
                      {areasFailed && (
                        <div className="flex flex-wrap items-center justify-between gap-x-2">
                          <p role="status" className="text-xs text-muted-foreground">
                            Couldn't load work areas. Existing assignments are kept.
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={retryAreas}
                            className="px-2 text-xs text-primary"
                          >
                            Retry areas
                          </Button>
                        </div>
                      )}
                      {assignableAreas.length > 0 && (
                        <>
                          <p className="text-xs text-muted-foreground">
                            Leave all unchecked to work in every area.
                          </p>
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            {assignableAreas.map((area) => (
                              <label
                                key={area.id}
                                className="flex min-h-[44px] min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-border px-2 py-1.5 text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={draft.areas.has(area.id)}
                                  onChange={(event) => updateArea(area.id, event.target.checked)}
                                  className="size-4 shrink-0 accent-primary"
                                />
                                <span className="min-w-0 wrap-anywhere">
                                  {area.name}
                                  {!area.is_active && " (inactive)"}
                                </span>
                              </label>
                            ))}
                          </div>
                        </>
                      )}
                    </fieldset>
                  )}
                </div>
              </details>
            </fieldset>
          </div>
          <footer className="shrink-0 space-y-2 border-t border-border bg-card px-4 py-3 sm:px-6">
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive wrap-anywhere"
              >
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !canSave}>
                {saving ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck aria-hidden="true" />
                )}
                {saving ? "Saving…" : employee ? "Save changes" : "Add employee"}
              </Button>
            </div>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
