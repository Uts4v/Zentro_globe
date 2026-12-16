import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Copy,
  Layers,
  Loader2,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { MerchantModal } from "@/shared/components/MerchantModal";
import { Input } from "@/shared/components/ui/input";
import { menuApi } from "@/features/catalog/api/menu";
import { type MenuItem, type MenuOption, type MenuOptionGroup } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { formatCurrency } from "@/shared/lib/currency";

type Kind = "variant" | "modifier";
type GroupForm = Pick<
  MenuOptionGroup,
  "name" | "required" | "min_select" | "max_select" | "is_active" | "display_order"
>;
type OptionForm = Pick<MenuOption, "name" | "is_default" | "is_available" | "display_order"> & {
  price: string;
  sku: string;
};
type Editor =
  | { type: "copy"; sourceId: string }
  | { type: "group"; id?: MenuOptionGroup["id"]; form: GroupForm }
  | { type: "option"; id?: MenuOption["id"]; group: MenuOptionGroup; form: OptionForm };

function message(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function OptionGroupsEditor({ itemId, kind }: { itemId: string; kind: Kind }) {
  const isVariant = kind === "variant";
  const label = isVariant ? "Variants" : "Add-ons";
  const groupLabel = isVariant ? "variant group" : "add-on group";
  const optionLabel = isVariant ? "variant" : "add-on";
  const Icon = isVariant ? Layers : SlidersHorizontal;
  const { merchantProfile } = useAuth();
  const currency = merchantProfile?.currency_symbol || "Rs";
  const [item, setItem] = useState<MenuItem | null>(null);
  const [groups, setGroups] = useState<MenuOptionGroup[]>([]);
  const [otherItems, setOtherItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [pageError, setPageError] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [removing, setRemoving] = useState<{
    group: MenuOptionGroup;
    option?: MenuOption;
  } | null>(null);
  const [editError, setEditError] = useState("");
  const [working, setWorking] = useState(false);
  const busy = useRef(false);
  const trigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let ignore = false;
    menuApi
      .myItems()
      .then((items) => {
        if (ignore) return;
        const found = items.find((item) => String(item.id) === itemId);
        setItem(found ?? null);
        setGroups(found?.groups ?? []);
        setOtherItems(items.filter((item) => String(item.id) !== itemId));
      })
      .catch((error: unknown) => {
        if (!ignore) setLoadError(message(error, "Couldn't load this item."));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [itemId, attempt]);

  function open(next: Editor) {
    trigger.current = document.activeElement as HTMLElement | null;
    setEditError("");
    setEditor(next);
  }

  function editGroup(group?: MenuOptionGroup) {
    open({
      type: "group",
      id: group?.id,
      form: group
        ? {
            name: group.name,
            required: group.required,
            min_select: group.min_select,
            max_select: group.max_select,
            is_active: group.is_active,
            display_order: group.display_order,
          }
        : {
            name: "",
            required: isVariant,
            min_select: isVariant ? 1 : 0,
            max_select: 1,
            is_active: true,
            display_order: 0,
          },
    });
  }

  function editOption(group: MenuOptionGroup, option?: MenuOption) {
    open({
      type: "option",
      id: option?.id,
      group,
      form: {
        name: option?.name ?? "",
        price: (isVariant ? option?.price : option?.price_delta) ?? "",
        sku: option?.sku ?? "",
        is_default: option?.is_default ?? false,
        is_available: option?.is_available ?? true,
        display_order: option?.display_order ?? 0,
      },
    });
  }

  async function refreshOptions() {
    try {
      setGroups(await menuApi.optionGroups(itemId));
    } catch (error) {
      setPageError(
        message(error, "Options couldn't be refreshed. Reload the page to see the latest changes."),
      );
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor || busy.current) return;
    if (editor.type === "copy" ? !copySource : !editor.form.name.trim()) return;
    busy.current = true;
    setWorking(true);
    setEditError("");
    setPageError("");
    try {
      if (editor.type === "copy" && copySource) {
        const { name, required, min_select, max_select, is_active, options } = copySource.group;
        const created = await menuApi.createOptionGroup(itemId, {
          name,
          kind,
          required,
          min_select,
          max_select,
          is_active,
          display_order:
            groups.reduce((last, group) => Math.max(last, group.display_order), -1) + 1,
          options: options.map((option) => ({
            name: option.name,
            sku: option.sku ?? "",
            ...(isVariant
              ? { price: option.price }
              : { price_delta: option.price_delta ?? "0.00" }),
            is_default: option.is_default,
            is_available: option.is_available,
            display_order: option.display_order,
          })),
        });
        setGroups((current) => [...current, created]);
        setEditor(null);
        return;
      }
      if (editor.type === "group") {
        const { form, id } = editor;
        const payload = {
          ...form,
          name: form.name.trim(),
          kind,
          min_select: !isVariant && !form.required ? 0 : form.min_select,
        };
        if (
          payload.min_select > payload.max_select ||
          (payload.required && payload.min_select < 1)
        ) {
          setEditError("Check the minimum and maximum number of choices.");
          return;
        }
        if (id != null) await menuApi.updateOptionGroup(itemId, id, payload);
        else await menuApi.createOptionGroup(itemId, payload);
      } else if (editor.type === "option") {
        const { form, group, id } = editor;
        const payload = {
          name: form.name.trim(),
          sku: form.sku.trim() || null,
          is_default: form.is_default,
          is_available: form.is_available,
          display_order: form.display_order,
          ...(isVariant ? { price: form.price || null } : { price_delta: form.price || "0.00" }),
        };
        if (id != null) await menuApi.updateOption(itemId, group.id, id, payload);
        else await menuApi.addOption(itemId, group.id, payload);
      }
      setEditor(null);
      await refreshOptions();
    } catch (error) {
      setEditError(message(error, "Couldn't save the changes."));
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  async function remove(group: MenuOptionGroup, option?: MenuOption) {
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    setPageError("");
    try {
      if (option) await menuApi.deleteOption(itemId, group.id, option.id);
      else await menuApi.deleteOptionGroup(itemId, group.id);
      await refreshOptions();
    } catch (error) {
      setPageError(message(error, "Couldn't delete the selection."));
    } finally {
      busy.current = false;
      setWorking(false);
      setRemoving(null);
    }
  }

  const sectionGroups = groups.filter((group) => group.kind === kind);
  const groupNames = new Set(sectionGroups.map((group) => group.name.trim().toLowerCase()));
  const copySources = otherItems.flatMap((sourceItem) =>
    (sourceItem.groups ?? [])
      .filter((group) => group.kind === kind && group.options.length > 0)
      .map((group) => ({
        sourceItem,
        group,
        alreadyAdded: groupNames.has(group.name.trim().toLowerCase()),
      })),
  );
  const copySource =
    editor?.type === "copy"
      ? copySources.find(
          (source) => String(source.group.id) === editor.sourceId && !source.alreadyAdded,
        )
      : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
        <Link to="/merchant/menu">
          <ArrowLeft aria-hidden="true" /> Back to menu
        </Link>
      </Button>
      <header className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="min-w-0">
          <p className="workspace-kicker flex items-center gap-2">
            <Icon className="size-4" aria-hidden="true" />{" "}
            <span className="wrap-anywhere">{item?.name ?? "Menu item"}</span>
          </p>
          <h1 className="workspace-title">{label}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isVariant
              ? "Set choices like Small or Large, each with its own full price."
              : "Offer extras like an extra shot or oat milk, with the price to add."}
          </p>
        </div>
        {item && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant={copySources.some((source) => !source.alreadyAdded) ? "default" : "outline"}
              onClick={() => open({ type: "copy", sourceId: "" })}
              disabled={working}
            >
              <Copy aria-hidden="true" /> Use existing group
            </Button>
            <Button
              variant={copySources.some((source) => !source.alreadyAdded) ? "outline" : "default"}
              onClick={() => editGroup()}
              disabled={working}
            >
              <Plus aria-hidden="true" /> Add {groupLabel}
            </Button>
          </div>
        )}
      </header>
      {item && (
        <nav aria-label="Item options" className="flex flex-wrap gap-2">
          <Button asChild variant={isVariant ? "secondary" : "ghost"}>
            <Link
              to="/merchant/menu/$itemId/variants"
              params={{ itemId }}
              aria-current={isVariant ? "page" : undefined}
            >
              Variants
            </Link>
          </Button>
          <Button asChild variant={isVariant ? "ghost" : "secondary"}>
            <Link
              to="/merchant/menu/$itemId/add-ons"
              params={{ itemId }}
              aria-current={isVariant ? undefined : "page"}
            >
              Add-ons
            </Link>
          </Button>
        </nav>
      )}
      {pageError && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {pageError}
        </p>
      )}
      {loading ? (
        <p role="status" className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading item…
        </p>
      ) : loadError ? (
        <div className="rounded-lg border border-border bg-card p-4">
          <p role="alert" className="text-sm text-destructive">
            {loadError}
          </p>
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => {
              setLoadError("");
              setLoading(true);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        </div>
      ) : !item ? (
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          This item wasn't found in your menu.
        </p>
      ) : sectionGroups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-4 py-7">
          <h2 className="text-base font-bold">No {label.toLowerCase()} yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Start with a group such as{" "}
            {isVariant
              ? "Size, then add choices like Small and Large."
              : "Extras, then add choices like an extra shot."}
          </p>
        </div>
      ) : (
        sectionGroups.map((group) => (
          <section
            key={group.id}
            aria-label={group.name}
            className="min-w-0 rounded-xl border border-border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4">
              <div className="min-w-0">
                <h2 className="wrap-anywhere text-base font-bold">{group.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {group.required || group.min_select > 0 ? "Required" : "Optional"} ·{" "}
                  {group.max_select === 1 ? "Choose one" : `Choose up to ${group.max_select}`}
                  {!group.is_active && " · Inactive"}
                </p>
              </div>
              <div className="flex gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Edit group ${group.name}`}
                  onClick={() => editGroup(group)}
                  disabled={working}
                >
                  <Pencil />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-destructive"
                  aria-label={`Delete group ${group.name}`}
                  onClick={() => setRemoving({ group })}
                  disabled={working}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
            {group.options.length === 0 && (
              <p className="px-3 py-3 text-sm text-muted-foreground sm:px-4">
                No choices in this group yet.
              </p>
            )}
            <ul className="divide-y divide-border">
              {group.options.map((option) => (
                <li
                  key={option.id}
                  className="flex flex-wrap items-center gap-2 px-3 py-1.5 sm:px-4"
                >
                  <div className="min-w-0 grow basis-28">
                    <p className="wrap-anywhere text-sm font-semibold">{option.name}</p>
                    {(option.is_default || !option.is_available || option.sku) && (
                      <p className="wrap-anywhere text-xs text-muted-foreground">
                        {[
                          option.is_default && "Default",
                          !option.is_available && "Unavailable",
                          option.sku,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {isVariant
                      ? option.price == null
                        ? "Base price"
                        : formatCurrency(option.price, currency)
                      : !Number(option.price_delta)
                        ? "Included"
                        : `+${formatCurrency(option.price_delta ?? 0, currency)}`}
                  </span>
                  <div className="ml-auto flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Edit ${option.name}`}
                      onClick={() => editOption(group, option)}
                      disabled={working}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      aria-label={`Delete ${option.name}`}
                      onClick={() => setRemoving({ group, option })}
                      disabled={working}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-border px-3 py-2 sm:px-4">
              <Button variant="outline" onClick={() => editOption(group)} disabled={working}>
                <Plus aria-hidden="true" /> Add {optionLabel}
              </Button>
            </div>
          </section>
        ))
      )}

      <MerchantModal
        isOpen={editor !== null}
        onClose={() => {
          if (!busy.current) setEditor(null);
        }}
        title={
          editor?.type === "copy"
            ? `Use existing ${groupLabel}`
            : editor
              ? `${editor.id != null ? "Edit" : "New"} ${editor.type === "group" ? groupLabel : optionLabel}`
              : ""
        }
        description={
          editor?.type === "copy"
            ? "Copy a group with its choices and prices. Edits to the copy won’t change the original."
            : editor?.type === "group"
              ? isVariant
                ? "Customers can choose up to one variant in this group."
                : "Set how many extras customers can choose."
              : editor?.type === "option"
                ? `Add a choice to ${editor.group.name}.`
                : undefined
        }
        size="max-w-md"
        dismissible={!working}
        onCloseAutoFocus={(event) => {
          if (trigger.current?.isConnected) {
            event.preventDefault();
            trigger.current.focus();
          }
        }}
      >
        {editor?.type === "copy" && (
          <>
            {copySources.length === 0 ? (
              <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                There are no groups with choices on other menu items yet.
              </p>
            ) : (
              <form onSubmit={save} className="space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="menu-option-copy-source" className="block text-sm font-semibold">
                    Group to copy
                  </label>
                  <select
                    id="menu-option-copy-source"
                    value={editor.sourceId}
                    onChange={(event) => setEditor({ type: "copy", sourceId: event.target.value })}
                    className="h-[44px] w-full rounded-lg border border-input bg-card px-3 text-sm"
                    required
                    disabled={working}
                  >
                    <option value="">Choose a group</option>
                    {copySources.map(({ group, sourceItem, alreadyAdded }) => (
                      <option key={group.id} value={String(group.id)} disabled={alreadyAdded}>
                        {group.name} · {sourceItem.name}
                        {alreadyAdded ? " (already on this item)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
                {copySource && (
                  <div className="rounded-lg border border-border bg-background p-3">
                    <p className="text-sm font-semibold">Choices included</p>
                    <ul className="mt-1 max-h-32 space-y-1 overflow-y-auto text-sm text-muted-foreground">
                      {copySource.group.options.map((option) => (
                        <li
                          key={option.id}
                          className="flex flex-wrap justify-between gap-x-3 wrap-anywhere"
                        >
                          <span>
                            {option.name}
                            {!option.is_available && " (unavailable)"}
                          </span>
                          <span>
                            {isVariant
                              ? option.price == null
                                ? "Base price"
                                : formatCurrency(option.price, currency)
                              : Number(option.price_delta)
                                ? `+${formatCurrency(option.price_delta ?? 0, currency)}`
                                : "Included"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {editError && (
                  <p role="alert" className="text-sm text-destructive">
                    {editError}
                  </p>
                )}
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditor(null)}
                    disabled={working}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={working || !copySource}>
                    {working && <Loader2 className="animate-spin" aria-hidden="true" />} Copy group
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
        {editor && editor.type !== "copy" && (
          <>
            <form onSubmit={save} className="space-y-3.5">
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>{editor.type === "group" ? "Group name" : "Choice name"}</span>
                <Input
                  required
                  value={editor.form.name}
                  placeholder={
                    editor.type === "group"
                      ? isVariant
                        ? "Size"
                        : "Extras"
                      : isVariant
                        ? "Large"
                        : "Extra shot"
                  }
                  onChange={(e) => {
                    const name = e.target.value;
                    setEditor(
                      editor.type === "group"
                        ? { ...editor, form: { ...editor.form, name } }
                        : { ...editor, form: { ...editor.form, name } },
                    );
                  }}
                />
              </label>
              {editor.type === "group" ? (
                <>
                  <Toggle
                    label="Require a choice"
                    checked={editor.form.required}
                    onChange={(required) =>
                      setEditor({
                        ...editor,
                        form: {
                          ...editor.form,
                          required,
                          min_select: required ? Math.max(1, editor.form.min_select) : 0,
                        },
                      })
                    }
                  />
                  {!isVariant && (
                    <div className="flex flex-wrap gap-3">
                      {editor.form.required && (
                        <label className="min-w-0 flex-1 basis-28 space-y-1.5 text-sm font-semibold">
                          <span>Minimum choices</span>
                          <Input
                            type="number"
                            min={1}
                            max={editor.form.max_select}
                            required
                            value={editor.form.min_select}
                            onChange={(e) =>
                              setEditor({
                                ...editor,
                                form: { ...editor.form, min_select: Number(e.target.value) },
                              })
                            }
                          />
                        </label>
                      )}
                      <label className="min-w-0 flex-1 basis-28 space-y-1.5 text-sm font-semibold">
                        <span>Maximum choices</span>
                        <Input
                          type="number"
                          min={1}
                          required
                          value={editor.form.max_select}
                          onChange={(e) =>
                            setEditor({
                              ...editor,
                              form: { ...editor.form, max_select: Number(e.target.value) },
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                  <Toggle
                    label="Active"
                    checked={editor.form.is_active}
                    onChange={(is_active) =>
                      setEditor({ ...editor, form: { ...editor.form, is_active } })
                    }
                  />
                </>
              ) : (
                <>
                  <label className="block space-y-1.5 text-sm font-semibold">
                    <span>
                      {isVariant ? "Full price" : "Extra price"} ({currency})
                    </span>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      inputMode="decimal"
                      value={editor.form.price}
                      placeholder={
                        isVariant
                          ? "Leave blank to use the base price"
                          : "Leave blank for no extra charge"
                      }
                      onChange={(e) =>
                        setEditor({ ...editor, form: { ...editor.form, price: e.target.value } })
                      }
                    />
                  </label>
                  <Toggle
                    label="Available"
                    checked={editor.form.is_available}
                    onChange={(is_available) =>
                      setEditor({ ...editor, form: { ...editor.form, is_available } })
                    }
                  />
                  <details className="rounded-lg border border-border p-2.5">
                    <summary className="cursor-pointer text-sm font-semibold">
                      More settings
                    </summary>
                    <label className="mt-2 block space-y-1.5 text-sm font-semibold">
                      <span>SKU (optional)</span>
                      <Input
                        value={editor.form.sku}
                        onChange={(e) =>
                          setEditor({ ...editor, form: { ...editor.form, sku: e.target.value } })
                        }
                      />
                    </label>
                    <Toggle
                      label="Selected by default"
                      checked={editor.form.is_default}
                      onChange={(is_default) =>
                        setEditor({ ...editor, form: { ...editor.form, is_default } })
                      }
                    />
                  </details>
                </>
              )}
              {editError && (
                <p role="alert" className="text-sm text-destructive">
                  {editError}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditor(null)}
                  disabled={working}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={working || !editor.form.name.trim()}>
                  {working && <Loader2 className="animate-spin" aria-hidden="true" />}
                  {editor.type === "group" ? "Save group" : "Save choice"}
                </Button>
              </div>
            </form>
          </>
        )}
      </MerchantModal>

      <MerchantModal
        isOpen={removing !== null}
        onClose={() => {
          if (!busy.current) setRemoving(null);
        }}
        title={removing ? `Delete “${removing.option?.name ?? removing.group.name}”?` : ""}
        description={
          removing && !removing.option ? "This also deletes all its choices." : undefined
        }
        size="max-w-sm"
        dismissible={!working}
        closeOnBackdrop={false}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setRemoving(null)} disabled={working}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (removing) void remove(removing.group, removing.option);
            }}
            disabled={working}
          >
            {working ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </MerchantModal>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-medium">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 shrink-0 accent-primary"
      />
      {label}
    </label>
  );
}
