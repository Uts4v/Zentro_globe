import { Plus, Pencil, Trash2 } from "lucide-react";
import { type MenuCategory } from "@/shared/types/api.types";
import { Button } from "@/shared/components/ui/button";
import { MerchantModal } from "@/shared/components/MerchantModal";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

type MenuSectionLayoutDialogProps = {
  setShowLayout: Dispatch<SetStateAction<boolean>>;
  categories: MenuCategory[];
  moveCat: (index: number, dir: number) => Promise<void>;
  setNewCatName: Dispatch<SetStateAction<string>>;
  deleteCat: (cat: MenuCategory) => Promise<void>;
  newCatName: string;
  newCatEmoji: string;
  setNewCatEmoji: Dispatch<SetStateAction<string>>;
  createCat: () => Promise<void>;
};

export function MenuSectionLayoutDialog({
  setShowLayout,
  categories,
  moveCat,
  setNewCatName,
  deleteCat,
  newCatName,
  newCatEmoji,
  setNewCatEmoji,
  createCat,
}: MenuSectionLayoutDialogProps) {
  const [sectionToDelete, setSectionToDelete] = useState<MenuCategory | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const deleteTrigger = useRef<HTMLButtonElement | null>(null);
  const cancelDelete = useRef<HTMLButtonElement>(null);
  const sectionName = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sectionToDelete) {
      cancelDelete.current?.focus();
    } else if (deleteTrigger.current) {
      (deleteTrigger.current.isConnected ? deleteTrigger.current : sectionName.current)?.focus();
      deleteTrigger.current = null;
    }
  }, [sectionToDelete]);

  function close() {
    if (deletingRef.current) return;
    if (sectionToDelete) setSectionToDelete(null);
    else setShowLayout(false);
  }

  async function confirmDelete() {
    if (!sectionToDelete || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteCat(sectionToDelete);
    } finally {
      deletingRef.current = false;
      setDeleting(false);
      setSectionToDelete(null);
    }
  }

  return (
    <MerchantModal
      isOpen
      onClose={close}
      title={sectionToDelete ? `Delete section “${sectionToDelete.name}”?` : "Menu layout"}
      description={
        sectionToDelete ? undefined : "Reorder sections — customers see them in this order."
      }
      dismissible={!deleting}
      closeOnBackdrop={!sectionToDelete}
      bodyClassName="flex flex-col overflow-hidden p-0 sm:p-0"
    >
      <div className={sectionToDelete ? "hidden" : "flex min-h-0 flex-col"}>
        <div className="min-h-0 space-y-2 overflow-y-auto px-4 py-4 sm:px-6">
          {categories.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
              No sections yet. Categories are created automatically as you write a category on an
              item, or add one below.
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
                    onClick={(event) => {
                      deleteTrigger.current = event.currentTarget;
                      setSectionToDelete(c);
                    }}
                    aria-label={`Delete ${c.name}`}
                    className="grid h-10 w-10 place-items-center rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 border-t border-border px-4 py-3 sm:px-6">
          <input
            ref={sectionName}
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
      {sectionToDelete && (
        <div className="flex flex-wrap justify-end gap-2 px-4 py-3 sm:px-6">
          <Button ref={cancelDelete} variant="outline" onClick={close} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete section"}
          </Button>
        </div>
      )}
    </MerchantModal>
  );
}
