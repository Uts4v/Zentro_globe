// Team → Employees and Roles & Permissions.
//   ROLE = what the employee can do.  AREA = which tables they handle.
// One role per employee, no per-person exceptions: to give someone a
// different mix, create (copy) another role.
import { useState } from "react";






import { FilterChips } from "@/features/inventory/components/bits";
import { useAccess } from "@/features/team/access";



import { t, EmployeesTab, RolesTab } from "../components/TeamManagementTabs";

export function TeamPage() {
  const { can } = useAccess();
  const tabs = [
    ...(can("staff.manage") ? [{ value: "employees" as const, label: t.employees }] : []),
    ...(can("roles.manage") ? [{ value: "roles" as const, label: t.roles }] : []),
  ];
  const [tab, setTab] = useState<"employees" | "roles">("employees");
  const active = tabs.some((x) => x.value === tab) ? tab : tabs[0]?.value;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-foreground">{t.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose what each employee can do and where they work.
        </p>
      </div>
      {tabs.length > 1 && (
        <FilterChips
          label={t.title}
          value={active ?? "employees"}
          options={tabs}
          onChange={setTab}
        />
      )}
      {active === "employees" && <EmployeesTab />}
      {active === "roles" && <RolesTab />}
    </div>
  );
}
