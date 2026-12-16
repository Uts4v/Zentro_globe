import { useState, useEffect, useRef } from "react";

import { Plus, Loader2, Layers, ScanLine } from "lucide-react";
import { menuApi } from "@/features/catalog/api/menu";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import {
  type MenuItem,
  type MenuCategory,
  type MenuItemInput,
} from "@/shared/types/api.types";
import { optimizeImage } from "@/shared/lib/image-optimize";
import { uploadImage } from "@/shared/lib/image-upload";
import { usePreparationAreas, usePreparationSettings } from "@/features/preparation/hooks/usePreparation";
import { MenuScannerDialog } from "@/features/catalog/components/MenuScannerDialog";
import { MenuCatalogList } from "@/features/catalog/components/MenuCatalogList";
import { Button } from "@/shared/components/ui/button";
import { MerchantModal } from "@/shared/components/MerchantModal";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { useAuth } from "@/shared/lib/auth";
import { menuItemStatus } from "@/shared/lib/menu-utils";
import { merchantMenuDefaults, type MerchantMenuFormValues } from "../defaults/merchant-menu.defaults";
import { canSubmitMenuItem } from "../schema/merchant-menu.schema";
import { ItemOptionLinks } from "../components/ItemOptionLinks";
import { MerchantMenuFilters } from "../components/MerchantMenuFilters";
import { MenuItemCoreFields } from "../components/MenuItemCoreFields";
import { MenuItemPhoto } from "../components/MenuItemPhoto";
import { MenuItemAdvancedFields } from "../components/MenuItemAdvancedFields";
import { MenuItemSaveActions } from "../components/MenuItemSaveActions";
import { MenuSectionLayoutDialog } from "../components/MenuSectionLayoutDialog";
import { type ImgStatus } from "../components/MerchantMenuPresentation";

const PAGE_SIZE = 20;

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
  const [form, setForm] = useState<MerchantMenuFormValues>(merchantMenuDefaults);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const deletingRef = useRef(false);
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
    setForm(merchantMenuDefaults);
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
    setForm(merchantMenuDefaults);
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
    if (savingRef.current || imgUploading || !canSubmitMenuItem(form)) return;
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
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(id);
    try {
      await menuApi.delete(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (e: unknown) {
      setError(errMessage(e));
    } finally {
      deletingRef.current = false;
      setDeleting(null);
      setItemToDelete(null);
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

      <MerchantMenuFilters
        query={query}
        setQuery={setQuery}
        setPage={setPage}
        filterCat={filterCat}
        setFilterCat={setFilterCat}
        sections={sections}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        loading={loading}
        pageItems={pageItems}
        firstIndex={firstIndex}
        visible={visible}
        hasFilters={hasFilters}
        clearFilters={clearFilters}
      />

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
          onDelete={setItemToDelete}
          onToggle={handleToggle}
          deleting={deleting}
          toggling={toggling}
        />
      )}

      <MerchantModal
        isOpen={showForm}
        onClose={() => {
          if (!savingRef.current && !imgUploading) closeForm();
        }}
        title={createdItem ? "Item added" : editing ? "Edit item" : "New item"}
        description={
          createdItem
            ? `“${createdItem.name}” is saved.`
            : "Start with the basics. Customize the rest only if you need to."
        }
        size="max-w-[580px]"
        dismissible={!saving && !imgUploading}
        bodyClassName="flex flex-col overflow-hidden p-0 sm:p-0"
        onCloseAutoFocus={(event) => {
          if (itemTrigger.current?.isConnected) {
            event.preventDefault();
            itemTrigger.current.focus();
          }
        }}
      >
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
              <MenuItemCoreFields
                currencySymbol={currencySymbol}
                form={form}
                setForm={setForm}
                customSection={customSection}
                categories={categories}
                setCustomSection={setCustomSection}
                sortedCats={sortedCats}
              />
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
                  Description <span className="font-normal text-muted-foreground">· Optional</span>
                </span>
                <Textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="What makes it special?"
                  className="min-h-16 resize-y font-normal"
                />
              </label>
              <MenuItemPhoto
                handleImgDrop={handleImgDrop}
                imgPreviewUrl={imgPreviewUrl}
                imgUploading={imgUploading}
                imgState={imgState}
                imgInputRef={imgInputRef}
                handleImgInputChange={handleImgInputChange}
                saving={saving}
                merchantId={merchantId}
                clearImage={clearImage}
              />
              <MenuItemAdvancedFields
                form={form}
                setForm={setForm}
                currencySymbol={currencySymbol}
                showPrepFields={showPrepFields}
                prepAreas={prepAreas}
              />
            </div>
            <MenuItemSaveActions
              saveError={saveError}
              editing={editing}
              closeForm={closeForm}
              saving={saving}
              imgUploading={imgUploading}
              form={form}
            />
          </form>
        )}
      </MerchantModal>

      <MerchantModal
        isOpen={itemToDelete !== null}
        onClose={() => {
          if (!deletingRef.current) setItemToDelete(null);
        }}
        title="Delete this item?"
        description="This cannot be undone."
        size="max-w-sm"
        dismissible={deleting === null}
        closeOnBackdrop={false}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            disabled={deleting !== null}
            onClick={() => setItemToDelete(null)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={deleting !== null}
            onClick={() => {
              if (itemToDelete !== null) void handleDelete(itemToDelete);
            }}
          >
            {deleting !== null ? "Deleting…" : "Delete item"}
          </Button>
        </div>
      </MerchantModal>

      <MenuScannerDialog
        open={showScanner}
        onClose={() => setShowScanner(false)}
        onScanned={loadAll}
      />

      {/* Layout manager */}
      {showLayout && (
        <MenuSectionLayoutDialog
          setShowLayout={setShowLayout}
          categories={categories}
          moveCat={moveCat}
          setNewCatName={setNewCatName}
          deleteCat={deleteCat}
          newCatName={newCatName}
          newCatEmoji={newCatEmoji}
          setNewCatEmoji={setNewCatEmoji}
          createCat={createCat}
        />
      )}
    </div>
  );
}
