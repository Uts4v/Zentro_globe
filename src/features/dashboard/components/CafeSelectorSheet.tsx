import { Link } from "@tanstack/react-router";
import { type MerchantProfile } from "@/shared/types/api.types";
import { X as XIcon, Loader2, ArrowRight, Store } from "lucide-react";
import { toast } from "sonner";
import type { Dispatch, SetStateAction } from "react";

type CafeSelectorSheetProps = {
  setShowStoreSwitcher: Dispatch<SetStateAction<boolean>>;
  allStores: MerchantProfile[];
  selectedMerchantId: string | null;
  setSelectedMerchant: (id: string | null) => void;
};

export function CafeSelectorSheet({
  setShowStoreSwitcher,
  allStores,
  selectedMerchantId,
  setSelectedMerchant,
}: CafeSelectorSheetProps) {
  return (
    <div
      className="fixed inset-0 z-100 flex items-end sm:items-center justify-center bg-black/60 px-0 sm:px-4 backdrop-blur-sm animate-fade-in"
      onClick={() => setShowStoreSwitcher(false)}
    >
      <div
        className="glass-strong relative w-full max-w-md rounded-t-[32px] sm:rounded-[32px] p-6 max-h-[85vh] flex flex-col bg-background/95 border border-border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-ember" />
            <h3 className="font-display text-xl text-foreground">Select Café</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowStoreSwitcher(false)}
            className="grid h-8 w-8 place-items-center rounded-full bg-muted text-muted-foreground hover:bg-muted/80"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto py-3 space-y-2.5 flex-1 pr-1">
          {allStores.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-ember" />
              Loading cafés…
            </div>
          ) : (
            allStores.map((store) => {
              const isSelected = String(store.id) === String(selectedMerchantId);
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => {
                    setSelectedMerchant(String(store.id));
                    setShowStoreSwitcher(false);
                    toast.success(`Switched to ${store.business_name}`);
                  }}
                  className={`w-full flex items-center justify-between p-3.5 rounded-2xl transition-all text-left ${
                    isSelected
                      ? "bg-foreground/5 border-2 border-primary/40 shadow-sm"
                      : "hover:bg-muted/60 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-11 w-11 shrink-0 rounded-xl grid place-items-center bg-mist text-lg overflow-hidden border border-border/40"
                      style={
                        store.logo_url
                          ? {
                              backgroundImage: `url(${store.logo_url})`,
                              backgroundSize: "cover",
                              backgroundPosition: "center",
                            }
                          : undefined
                      }
                    >
                      {!store.logo_url && "☕"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-foreground truncate">
                        {store.business_name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {store.address || store.business_type || "Café"}
                      </p>
                    </div>
                  </div>
                  {isSelected ? (
                    <span className="shrink-0 text-xs font-semibold text-primary px-2.5 py-1 rounded-full bg-primary/10">
                      Active
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs text-muted-foreground px-2.5 py-1">
                      Select
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
          <Link
            to="/stores" search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
            onClick={() => setShowStoreSwitcher(false)}
            className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            Browse all cafés <ArrowRight className="h-3 w-3" />
          </Link>
          <Link
            to="/map"
            onClick={() => setShowStoreSwitcher(false)}
            className="inline-flex h-9 items-center justify-center rounded-full bg-ink-contrast px-4 text-xs font-medium text-primary-foreground active:scale-95"
          >
            Explore on Map
          </Link>
        </div>
      </div>
    </div>
  );
}
