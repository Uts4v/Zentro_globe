import { Plus, Pencil, Trash2, X } from "lucide-react";
import { type MenuCategory } from "@/shared/types/api.types";
import { Button } from "@/shared/components/ui/button";
import type { Dispatch, SetStateAction } from "react";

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
  return (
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
  );
}
