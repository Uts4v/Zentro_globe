import { useState, useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
  ImageIcon,
  ChevronDown,
  SlidersHorizontal,
  FileType,
  Layers,
  ScanLine,
  Search,
} from "lucide-react";
import {
  menuApi,
  merchantApi,
  type MenuItem,
  type MenuCategory,
  type MenuItemInput,
} from "@/lib/api";
import { optimizeImage } from "@/lib/image-optimize";
import { uploadImage } from "@/lib/image-upload";
import { usePreparationAreas, usePreparationSettings } from "@/features/preparation/hooks";
import { MenuScannerDialog } from "@/features/catalog/components/MenuScannerDialog";
import { MenuCatalogList } from "@/features/catalog/components/MenuCatalogList";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { menuItemStatus } from "@/lib/menu-utils";

const PAGE_SIZE = 20;

const EMPTY_FORM = {
  name: "",
  description: "",
  short_description: "",
  price: "",
  discount_type: "none" as "none" | "percentage" | "fixed",
  discount_value: "",
  discount_source: "manual" as "manual" | "special",
  category: "",
  category_ref: "" as string,
  dietary_tags: "",
  allergens: "",
  calories: "",
  tax_class: "standard" as "standard" | "exempt" | "zero_rated",
  status: "active",
  emoji: "☕",
  points_per_item: 1,
  loyalty_reward: true,
  is_available: true,
  is_featured: false,
  image_url: "",
  preparation_area: "" as string,
  requires_preparation: true,
};

type FormState = typeof EMPTY_FORM;

type ImgStatus =
  | { status: "idle" }
  | { status: "processing" }
  | { status: "uploading"; previewUrl: string }
  | { status: "done"; previewUrl: string }
  | { status: "error"; error: string };

function errMessage(e: unknown): string {
  return (e as { message?: string }).message || "Something went wrong.";
}

export function MerchantMenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [merchantId, setMerchantId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState<MenuCategory[]>([]);

  const [createdItem, setCreatedItem] = useState<MenuItem | null>(null);
  const [customSection, setCustomSection] = useState(false);
  const [saveError, setSaveError] = useState("");
  const savingRef = useRef(false);
  const [showScanner, setShowScanner] = useState(false);

  const [imgState, setImgState] = useState<ImgStatus>({ status: "idle" });
  const imgInputRef = useRef<HTMLInputElement>(null);
  const itemTrigger = useRef<HTMLElement | null>(null);

  const { data: prepSettings } = usePreparationSettings();
  const { data: prepAreas = [] } = usePreparationAreas();
  const showPrepFields = prepSettings?.preparation_routing_enabled && prepAreas.length > 0;
  const { merchantProfile } = useAuth();
  const currencySymbol = merchantProfile?.currency_symbol || "Rs";

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [itemsData, merchantData, catData] = await Promise.all([
        menuApi.myItems(),
        merchantApi.me(),
        menuApi.categories().catch(() => [] as MenuCategory[]),
      ]);
      setItems(itemsData);
      setMerchantId(merchantData.id);
      setCategories(catData);
    } catch (e: unknown) {
      setError(errMessage(e));
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    itemTrigger.current = document.activeElement as HTMLElement | null;
    setSaveError("");
    setCreatedItem(null);
    setCustomSection(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setImgState({ status: "idle" });
    setShowForm(true);
  }

  function openEdit(item: MenuItem) {
    itemTrigger.current = document.activeElement as HTMLElement | null;
    setSaveError("");
    setCreatedItem(null);
    setCustomSection(Boolean(item.category && item.category_ref == null));
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description,
      short_description: item.short_description ?? "",
      price: item.price,
      discount_type: item.discount_type ?? "none",
      discount_value: item.discount_value ?? "",
      discount_source: item.discount_source ?? "manual",
      category: item.category,
      category_ref: item.category_ref != null ? String(item.category_ref) : "",
      dietary_tags: (item.dietary_tags ?? []).join(", "),
      allergens: (item.allergens ?? []).join(", "),
      calories: item.calories != null ? String(item.calories) : "",
      tax_class: item.tax_class ?? "standard",
      status: item.status ?? "active",
      emoji: item.emoji,
      points_per_item: item.points_per_item,
      loyalty_reward: item.loyalty_reward,
      is_available: item.is_available,
      is_featured: item.is_featured,
      image_url: item.image_url,
      preparation_area: item.preparation_area ? String(item.preparation_area) : "",
      requires_preparation: item.requires_preparation ?? true,
    });
    setImgState(
      item.image_url ? { status: "done", previewUrl: item.image_url } : { status: "idle" },
    );
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setCreatedItem(null);
    setEditing(null);
    setForm(EMPTY_FORM);
    setImgState({ status: "idle" });
  }

  const [showLayout, setShowLayout] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatEmoji, setNewCatEmoji] = useState("🍽️");

  function openLayoutManager() {
    setShowLayout(true);
    menuApi
      .categories()
      .then(setCategories)
      .catch(() => {});
  }

  const sortedCats = [...categories].sort((a, b) => a.display_order - b.display_order);

  useEffect(() => {
    if (!showLayout) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowLayout(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [showLayout]);

  async function createCat() {
    if (!newCatName.trim()) return;
    try {
      const created = await menuApi.createCategory({
        name: newCatName.trim(),
        emoji: newCatEmoji || "🍽️",
      });
      setCategories((prev) => [...prev, created]);
      setNewCatName("");
      setNewCatEmoji("🍽️");
    } catch (e: unknown) {
      setError(errMessage(e));
    }
  }

  async function deleteCat(cat: MenuCategory) {
    if (cat.item_count > 0) {
      setError("Move items out of this section before deleting it.");
      return;
    }
    if (!confirm(`Delete section "${cat.name}"?`)) return;
    try {
      await menuApi.deleteCategory(cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
    } catch (e: unknown) {
      setError(errMessage(e));
    }
  }

  async function moveCat(index: number, dir: number) {
    const next = [...sortedCats];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    try {
      await menuApi.reorderCategories(next.map((c) => Number(c.id)));
      setCategories(await menuApi.categories());
    } catch (e: unknown) {
      setError(errMessage(e));
    }
  }

  async function handleImageFile(file: File) {
    if (!merchantId || imgUploading || savingRef.current) return;
    setImgState({ status: "processing" });
    let optimized;
    try {
      optimized = await optimizeImage(file, "product");
    } catch (err: unknown) {
      setImgState({ status: "error", error: errMessage(err) });
      return;
    }
    setImgState({ status: "uploading", previewUrl: optimized.previewUrl });
    try {
      const productKey = editing?.id ?? `tmp-${Date.now()}`;
      const { publicUrl } = await uploadImage(
        file,
        "product",
        "product-images",
        `${merchantId}/${productKey}.webp`,
      );
      setForm((f) => ({ ...f, image_url: publicUrl }));
      setImgState({ status: "done", previewUrl: optimized.previewUrl });
    } catch (err: unknown) {
      setImgState({ status: "error", error: errMessage(err) });
    }
  }

  function handleImgInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleImageFile(file);
    e.target.value = "";
  }

  function handleImgDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleImageFile(file);
  }

  function clearImage() {
    setForm((f) => ({ ...f, image_url: "" }));
    setImgState({ status: "idle" });
  }

  async function handleSave() {
    if (savingRef.current || imgUploading || !form.name.trim() || !form.price) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const payload: Partial<MenuItemInput> = {
        ...form,
        price: form.price,
        points_per_item: Number(form.points_per_item),
        preparation_area: form.preparation_area ? Number(form.preparation_area) : null,
        requires_preparation: form.requires_preparation,
        category_ref: form.category_ref ? Number(form.category_ref) : null,
        dietary_tags: form.dietary_tags
          .split(",")
          .map((t: string) => t.trim())
          .filter(Boolean),
        allergens: form.allergens
          .split(",")
          .map((t: string) => t.trim())
          .filter(Boolean),
        calories: form.calories.trim() ? Math.round(Number(form.calories)) : null,
        short_description: form.short_description,
        status: form.status as MenuItemInput["status"],
        discount_source: undefined,
        discount_type: form.discount_type,
        discount_value:
          form.discount_type === "none" || !form.discount_value ? null : form.discount_value,
      };
      if (editing) {
        const updated = await menuApi.update(editing.id, payload);
        setItems((list) => list.map((item) => (item.id === editing.id ? updated : item)));
        closeForm();
      } else {
        const created = await menuApi.create(payload);
        setItems((list) => [...list, created]);
        setCreatedItem(created);
      }
      if (customSection) {
        void menuApi
          .categories()
          .then(setCategories)
          .catch(() => {});
      }
    } catch (e: unknown) {
      setSaveError(errMessage(e));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this item? This cannot be undone.")) return;
    setDeleting(id);
    try {
      await menuApi.delete(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (e: unknown) {
      setError(errMessage(e));
    } finally {
      setDeleting(null);
    }
  }

  async function handleToggle(id: string) {
    setToggling(id);
    try {
      const updated = await menuApi.toggleAvailability(id);
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
    } catch (e: unknown) {
      setError(errMessage(e));
    } finally {
      setToggling(null);
    }
  }

  const sectionNames = [...new Set(items.map((item) => item.category || ""))].sort((a, b) =>
    a.localeCompare(b),
  );
  // A section can disappear after moving or deleting its last item.
  const sections =
    filterCat != null && !sectionNames.includes(filterCat)
      ? [...sectionNames, filterCat]
      : sectionNames;
  const search = query.trim().toLocaleLowerCase();
  const visible = items.filter(
    (item) =>
      (filterCat === null || (item.category || "") === filterCat) &&
      (!filterStatus || menuItemStatus(item) === filterStatus) &&
      (!search ||
        [item.name, item.category].some((value) => value?.toLocaleLowerCase().includes(search))),
  );
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const pageItems = visible.slice(firstIndex, firstIndex + PAGE_SIZE);
  const hasFilters = Boolean(search || filterCat !== null || filterStatus);

  function clearFilters() {
    setQuery("");
    setFilterCat(null);
    setFilterStatus("");
    setPage(1);
  }

  const imgUploading = imgState.status === "processing" || imgState.status === "uploading";
  const imgPreviewUrl =
    imgState.status === "uploading" || imgState.status === "done"
      ? imgState.previewUrl
      : form.image_url || null;

  return (
    <div className="space-y-5">
      <div className="workspace-heading">
        <div className="min-w-0">
          <p className="workspace-kicker">Catalog</p>
          <h1 className="workspace-title">Menu</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage items, prices, and availability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={openLayoutManager}
            className="h-11 rounded-2xl text-muted-foreground"
          >
            <Layers className="h-4 w-4" /> Layout
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowScanner(true)}
            className="h-11 rounded-2xl"
          >
            <ScanLine className="h-4 w-4" /> Scan menu
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add item
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
          <button onClick={() => setError("")} className="ml-3 underline">
            Dismiss
          </button>
        </div>
      )}

      <section
        aria-label="Menu filters"
        className="space-y-2 rounded-xl border border-border bg-card p-3 sm:p-4"
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="relative col-span-2 min-w-0 sm:col-span-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              aria-label="Search menu items"
              placeholder="Search items or sections"
              className="pl-9"
            />
          </div>
          <select
            aria-label="Menu section filter"
            value={filterCat === null ? "" : `section:${filterCat}`}
            onChange={(event) => {
              setFilterCat(event.target.value ? event.target.value.slice("section:".length) : null);
              setPage(1);
            }}
            className="h-[44px] min-w-0 w-full rounded-lg border border-input bg-card px-2 text-sm"
          >
            <option value="">All sections</option>
            {sections.map((section) => (
              <option key={section} value={`section:${section}`}>
                {section || "No section"}
              </option>
            ))}
          </select>
          <select
            aria-label="Item status filter"
            value={filterStatus}
            onChange={(event) => {
              setFilterStatus(event.target.value);
              setPage(1);
            }}
            className="h-[44px] min-w-0 w-full rounded-lg border border-input bg-card px-2 text-sm"
          >
            <option value="">All statuses</option>
            <option>Available</option>
            <option>Unavailable</option>
            <option>Draft</option>
            <option>Archived</option>
          </select>
        </div>
        <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2">
            {!loading && (
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {pageItems.length
                  ? `Showing ${firstIndex + 1}–${firstIndex + pageItems.length} of ${visible.length} ${hasFilters ? "matching items" : "items"}`
                  : "0 items"}
              </p>
            )}
            {hasFilters && (
              <Button
                variant="ghost"
                type="button"
                onClick={clearFilters}
                className="px-2 text-xs text-primary"
              >
                Clear filters
              </Button>
            )}
          </div>
          <Button asChild variant="ghost" className="px-2 text-xs text-primary">
            <Link to="/merchant/pdf-menu">
              <FileType aria-hidden="true" /> PDF menu
            </Link>
          </Button>
        </div>
      </section>

      {loading ? (
        <div role="status" aria-label="Loading menu items" className="flex justify-center py-16">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center">
          <h2 className="text-lg font-bold text-foreground">
            {items.length === 0 ? "Your menu is empty" : "No matching items"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length === 0
              ? "Add your first item to start building the menu."
              : "Try a different search, section, or status."}
          </p>
        </div>
      ) : (
        <MenuCatalogList
          items={pageItems}
          currencySymbol={currencySymbol}
          page={currentPage}
          pageCount={pageCount}
          onPageChange={setPage}
          onEdit={openEdit}
          onDelete={handleDelete}
          onToggle={handleToggle}
          deleting={deleting}
          toggling={toggling}
        />
      )}

      <Dialog
        open={showForm}
        onOpenChange={(open) => {
          if (!open && !saving && !imgUploading) closeForm();
        }}
      >
        <DialogContent
          className="flex max-h-[94dvh] w-[calc(100%-1rem)] max-w-[580px] flex-col gap-0 overflow-hidden rounded-2xl bg-card p-0"
          onCloseAutoFocus={(event) => {
            if (itemTrigger.current?.isConnected) {
              event.preventDefault();
              itemTrigger.current.focus();
            }
          }}
        >
          <div className="shrink-0 border-b border-border bg-accent/55 px-4 py-4 pr-12 sm:px-6 sm:pr-12">
            <p className="workspace-kicker">Menu / Item details</p>
            <DialogTitle className="wrap-break-word text-2xl font-bold">
              {createdItem ? "Item added" : editing ? "Edit item" : "New item"}
            </DialogTitle>
            <DialogDescription className="mt-1">
              {createdItem
                ? `“${createdItem.name}” is saved.`
                : "Start with the basics. Customize the rest only if you need to."}
            </DialogDescription>
          </div>
          {createdItem ? (
            <div className="min-h-0 overflow-y-auto px-4 py-5 sm:px-6">
              <p className="text-sm text-muted-foreground">
                Does this item come in different sizes or have extras? Set them up separately, or
                finish now.
              </p>
              <ItemOptionLinks item={createdItem} />
              <Button type="button" onClick={closeForm} className="mt-4 w-full">
                Done
              </Button>
            </div>
          ) : (
            <form
              className="flex min-h-0 flex-col"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSave();
              }}
            >
              <div className="min-h-0 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-6">
                <label className="block space-y-1.5 text-sm font-semibold">
                  <span>Item name</span>
                  <Input
                    required
                    maxLength={255}
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Flat white"
                  />
                </label>
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-3">
                  <label className="min-w-0 space-y-1.5 text-sm font-semibold">
                    <span>Base price ({currencySymbol})</span>
                    <Input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={form.price}
                      onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                      placeholder="0.00"
                    />
                  </label>
                  <div className="min-w-0 space-y-1.5 text-sm font-semibold">
                    <label htmlFor="menu-item-section" className="block">
                      Menu section
                    </label>
                    <select
                      id="menu-item-section"
                      value={customSection ? "__new" : form.category_ref}
                      onChange={(e) => {
                        const value = e.target.value;
                        const category = categories.find((c) => String(c.id) === value);
                        setCustomSection(value === "__new");
                        setForm((f) => ({
                          ...f,
                          category_ref: category ? String(category.id) : "",
                          category: category?.name ?? "",
                        }));
                      }}
                      className="h-[44px] w-full rounded-lg border border-input bg-card px-2 text-sm font-normal"
                    >
                      <option value="">No section</option>
                      {form.category_ref &&
                        !categories.some((c) => String(c.id) === form.category_ref) && (
                          <option value={form.category_ref}>{form.category}</option>
                        )}
                      {sortedCats.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                      <option value="__new">Type a new section…</option>
                    </select>
                  </div>
                </div>
                {customSection && (
                  <label className="block space-y-1.5 text-sm font-semibold">
                    <span>New section name</span>
                    <Input
                      maxLength={100}
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      placeholder="e.g. Pastries"
                    />
                  </label>
                )}
                <label className="block space-y-1.5 text-sm font-semibold">
                  <span>
                    Description{" "}
                    <span className="font-normal text-muted-foreground">· Optional</span>
                  </span>
                  <Textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="What makes it special?"
                    className="min-h-16 resize-y font-normal"
                  />
                </label>
                <div
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-2.5"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleImgDrop}
                >
                  <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-primary">
                    {imgPreviewUrl ? (
                      <img
                        src={imgPreviewUrl}
                        alt="Item preview"
                        className="size-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="size-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 grow basis-28">
                    <p className="text-sm font-semibold">Item photo</p>
                    <p role="status" className="text-xs text-muted-foreground">
                      {imgUploading ? "Preparing photo…" : "Optional · JPG, PNG or WebP"}
                    </p>
                    {imgState.status === "error" && (
                      <p role="alert" className="wrap-break-word text-xs text-destructive">
                        {imgState.error}
                      </p>
                    )}
                  </div>
                  <input
                    ref={imgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={handleImgInputChange}
                    disabled={imgUploading || saving}
                  />
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="px-2 text-xs"
                      disabled={!merchantId || imgUploading || saving}
                      onClick={() => imgInputRef.current?.click()}
                    >
                      {imgPreviewUrl ? "Change photo" : "Add photo"}
                    </Button>
                    {imgPreviewUrl && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Remove photo"
                        disabled={imgUploading || saving}
                        onClick={clearImage}
                      >
                        <X />
                      </Button>
                    )}
                  </div>
                </div>
                <details
                  className="group rounded-xl border border-border"
                  onInvalidCapture={(event) => {
                    event.currentTarget.open = true;
                  }}
                >
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" /> More
                    settings
                    <ChevronDown
                      className="ml-auto size-4 text-muted-foreground group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="space-y-4 border-t border-border px-3 py-4">
                    <p className="text-xs text-muted-foreground">
                      Appearance, discounts, dietary information, tax and availability.
                    </p>
                    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      Emoji fallback
                      <Input
                        value={form.emoji}
                        maxLength={2}
                        onChange={(e) => setForm((f) => ({ ...f, emoji: e.target.value }))}
                        className="w-16 text-center"
                      />
                    </label>
                    {/* Short description (menu cards) */}
                    <div>
                      <label
                        htmlFor="menu-item-short-description"
                        className="mb-1.5 block text-sm font-medium text-foreground"
                      >
                        Menu card blurb (optional)
                      </label>
                      <textarea
                        id="menu-item-short-description"
                        value={form.short_description}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, short_description: e.target.value }))
                        }
                        placeholder="One line for the menu grid, e.g. “Double ristretto over silky milk.”"
                        rows={1}
                        maxLength={200}
                        className="w-full resize-none rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                      />
                    </div>

                    {/* Discount */}
                    <div>
                      <label
                        htmlFor="menu-item-discount-type"
                        className="mb-1.5 block text-sm font-medium text-foreground"
                      >
                        Discount
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <select
                          id="menu-item-discount-type"
                          value={form.discount_type}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              discount_type: e.target.value as FormState["discount_type"],
                              discount_value: e.target.value === "none" ? "" : f.discount_value,
                            }))
                          }
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                        >
                          <option value="none">No discount</option>
                          <option value="percentage">Percentage (%)</option>
                          <option value="fixed">Fixed amount ({currencySymbol})</option>
                        </select>
                        <input
                          id="menu-item-discount-value"
                          type="number"
                          min="0"
                          step="0.01"
                          disabled={form.discount_type === "none"}
                          value={form.discount_value}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, discount_value: e.target.value }))
                          }
                          placeholder={form.discount_type === "percentage" ? "10" : "50.00"}
                          aria-label="Discount value"
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20 disabled:opacity-40"
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {form.discount_source === "special"
                          ? "Managed by an active Today's Special — editing it will switch to a manual discount."
                          : "Applies to the base price; variants keep their own price."}
                      </p>
                    </div>

                    {/* Dietary + allergens */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="menu-item-dietary"
                          className="mb-1.5 block text-sm font-medium text-foreground"
                        >
                          Dietary tags
                        </label>
                        <input
                          id="menu-item-dietary"
                          value={form.dietary_tags}
                          onChange={(e) => setForm((f) => ({ ...f, dietary_tags: e.target.value }))}
                          placeholder="Vegan, Gluten-free…"
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                        />
                        <p className="mt-1 text-xs text-muted-foreground">Comma separated</p>
                      </div>
                      <div>
                        <label
                          htmlFor="menu-item-allergens"
                          className="mb-1.5 block text-sm font-medium text-foreground"
                        >
                          Allergens
                        </label>
                        <input
                          id="menu-item-allergens"
                          value={form.allergens}
                          onChange={(e) => setForm((f) => ({ ...f, allergens: e.target.value }))}
                          placeholder="Milk, Nuts…"
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                        />
                        <p className="mt-1 text-xs text-muted-foreground">Comma separated</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <div className="w-40">
                        <label
                          htmlFor="menu-item-calories"
                          className="mb-1.5 block text-sm font-medium text-foreground"
                        >
                          Calories (kCal)
                        </label>
                        <input
                          id="menu-item-calories"
                          type="number"
                          min={0}
                          step={1}
                          inputMode="numeric"
                          value={form.calories}
                          onChange={(e) => setForm((f) => ({ ...f, calories: e.target.value }))}
                          placeholder="Optional"
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                        />
                      </div>
                      <div className="w-48">
                        <label
                          htmlFor="menu-item-tax-class"
                          className="mb-1.5 block text-sm font-medium text-foreground"
                        >
                          Tax
                        </label>
                        <select
                          id="menu-item-tax-class"
                          value={form.tax_class}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              tax_class: e.target.value as FormState["tax_class"],
                            }))
                          }
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                        >
                          <option value="standard">Taxed (standard)</option>
                          <option value="exempt">Tax exempt</option>
                          <option value="zero_rated">Zero-rated</option>
                        </select>
                      </div>
                    </div>

                    {/* Points */}
                    <div className="flex flex-wrap gap-3">
                      <div className="min-w-0 basis-40 flex-1">
                        <label
                          htmlFor="menu-item-points"
                          className="mb-1.5 block text-sm font-medium text-foreground"
                        >
                          Points per item
                        </label>
                        <input
                          id="menu-item-points"
                          type="number"
                          min="0"
                          value={form.points_per_item}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, points_per_item: Number(e.target.value) }))
                          }
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                        />
                      </div>
                      <div className="min-w-0 basis-40 flex-1">
                        <label
                          htmlFor="menu-item-status"
                          className="mb-1.5 block text-sm font-medium text-foreground"
                        >
                          Status
                        </label>
                        <select
                          id="menu-item-status"
                          value={form.status}
                          onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                        >
                          <option value="active">Active</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Draft hides from customers; archived hides everywhere.
                        </p>
                      </div>
                    </div>

                    {/* Preparation Area (only shown when routing is enabled) */}
                    {showPrepFields && (
                      <div className="space-y-2">
                        <label
                          htmlFor="menu-item-prep-area"
                          className="mb-1.5 block text-sm font-medium text-foreground"
                        >
                          Preparation Area
                        </label>
                        <select
                          id="menu-item-prep-area"
                          value={form.preparation_area}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, preparation_area: e.target.value }))
                          }
                          className="h-11 w-full rounded-xl border border-border bg-muted px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
                        >
                          <option value="">No specific area</option>
                          {prepAreas
                            .filter((a) => a.is_active)
                            .map((area) => (
                              <option key={area.id} value={String(area.id)}>
                                {area.name}
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={form.requires_preparation}
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              requires_preparation: !f.requires_preparation,
                            }))
                          }
                          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                            form.requires_preparation
                              ? "border-ink bg-ink text-primary-foreground"
                              : "border-border bg-muted text-muted-foreground"
                          }`}
                        >
                          {form.requires_preparation ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <X className="h-3.5 w-3.5" />
                          )}
                          Requires preparation
                        </button>
                      </div>
                    )}

                    {/* Toggles */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(
                        [
                          ["loyalty_reward", "Earns points"],
                          ["is_available", "Available"],
                          ["is_featured", "Featured"],
                        ] as [
                          keyof FormState & ("loyalty_reward" | "is_available" | "is_featured"),
                          string,
                        ][]
                      ).map(([key, label]) => {
                        const on = Boolean(form[key]);
                        return (
                          <button
                            key={key}
                            type="button"
                            role="switch"
                            aria-checked={on}
                            aria-label={label}
                            onClick={() => setForm((f) => ({ ...f, [key]: !f[key] }))}
                            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium transition-colors ${
                              on
                                ? "border-ink bg-ink text-primary-foreground"
                                : "border-border bg-muted text-muted-foreground"
                            }`}
                          >
                            {on ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </details>
              </div>
              <div className="shrink-0 space-y-2 border-t border-border bg-card px-4 py-3 sm:px-6">
                {saveError && (
                  <p role="alert" className="wrap-break-word text-sm text-destructive">
                    {saveError}
                  </p>
                )}
                {!editing && (
                  <p className="text-xs text-muted-foreground">
                    Variants and add-ons can be set up after saving.
                  </p>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeForm}
                    disabled={saving || imgUploading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving || imgUploading || !form.name.trim() || !form.price}
                  >
                    {(saving || imgUploading) && (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    )}
                    {imgUploading
                      ? "Uploading photo…"
                      : saving
                        ? "Saving…"
                        : editing
                          ? "Save changes"
                          : "Save item"}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <MenuScannerDialog
        open={showScanner}
        onClose={() => setShowScanner(false)}
        onScanned={loadAll}
      />

      {/* Layout manager */}
      {showLayout && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center"
          onClick={(e) => e.target === e.currentTarget && setShowLayout(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-layout-dialog-title"
            className="glass-strong w-full max-w-lg rounded-t-3xl p-6 sm:rounded-3xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 id="menu-layout-dialog-title" className="font-display text-2xl text-foreground">
                  Menu layout
                </h2>
                <p className="text-xs text-muted-foreground">
                  Reorder sections — customers see them in this order.
                </p>
              </div>
              <button
                onClick={() => setShowLayout(false)}
                aria-label="Close dialog"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mist text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
              {categories.length === 0 && (
                <p className="rounded-2xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
                  No sections yet. Categories are created automatically as you write a category on
                  an item, or add one below.
                </p>
              )}
              {[...categories]
                .sort((a, b) => a.display_order - b.display_order)
                .map((c, i) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted px-3 py-2.5"
                  >
                    <span className="text-lg">{c.emoji}</span>
                    <span className="text-sm font-medium text-foreground">{c.name}</span>
                    <span className="rounded-full bg-mist px-2 py-0.5 text-xs text-muted-foreground">
                      {c.item_count} items
                    </span>
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        disabled={i === 0}
                        onClick={() => moveCat(i, -1)}
                        aria-label={`Move ${c.name} up`}
                        className="grid h-10 w-10 place-items-center rounded-lg bg-mist text-muted-foreground hover:text-foreground disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        disabled={i === categories.length - 1}
                        onClick={() => moveCat(i, 1)}
                        aria-label={`Move ${c.name} down`}
                        className="grid h-10 w-10 place-items-center rounded-lg bg-mist text-muted-foreground hover:text-foreground disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        onClick={() => setNewCatName(c.name)}
                        aria-label={`Rename ${c.name}`}
                        className="grid h-10 w-10 place-items-center rounded-lg bg-mist text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        disabled={c.item_count > 0}
                        onClick={() => deleteCat(c)}
                        aria-label={`Delete ${c.name}`}
                        className="grid h-10 w-10 place-items-center rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New section name (e.g. Pastries)"
                aria-label="New section name"
                className="h-11 min-w-40 flex-1 rounded-2xl bg-mist px-4 text-sm text-foreground outline-none focus:ring-2 focus:ring-ember/40"
              />
              <input
                value={newCatEmoji}
                onChange={(e) => setNewCatEmoji(e.target.value)}
                aria-label="Section emoji"
                className="h-11 w-14 rounded-2xl bg-mist text-center text-lg outline-none focus:ring-2 focus:ring-ember/40"
                maxLength={4}
              />
              <Button
                onClick={createCat}
                disabled={!newCatName.trim()}
                className="h-11 rounded-2xl px-4"
              >
                <Plus className="h-4 w-4" /> Add
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ItemOptionLinks({ item }: { item: MenuItem }) {
  const variants = item.groups?.filter((group) => group.kind === "variant").length ?? 0;
  const addOns = item.groups?.filter((group) => group.kind === "modifier").length ?? 0;
  return (
    <div
      role="group"
      aria-label={`Customize ${item.name}`}
      className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3"
    >
      <Button asChild variant="outline" className="min-w-0 px-2 text-xs">
        <Link to="/merchant/menu/$itemId/variants" params={{ itemId: String(item.id) }}>
          Variants{variants > 0 && ` (${variants})`}
        </Link>
      </Button>
      <Button asChild variant="outline" className="min-w-0 px-2 text-xs">
        <Link to="/merchant/menu/$itemId/add-ons" params={{ itemId: String(item.id) }}>
          Add-ons{addOns > 0 && ` (${addOns})`}
        </Link>
      </Button>
    </div>
  );
}
