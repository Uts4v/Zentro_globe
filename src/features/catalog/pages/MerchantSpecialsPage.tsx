import { useState, useEffect } from "react";
import { Plus, Pencil, Trash2, Loader2, Sparkles, Tag } from "lucide-react";
import { specialApi } from "@/features/catalog/api/specials";
import { menuApi } from "@/features/catalog/api/menu";
import { loyaltyApi } from "@/features/loyalty-engine/api/rewards";
import {
  type TodaySpecial,
  type MenuItem,
  type Reward,
} from "@/shared/types/api.types";


import { useAuth } from "@/shared/lib/auth";
import { formatCurrency } from "@/shared/lib/currency";
import { Button } from "@/shared/components/ui/button";
import { toast } from "sonner";
import { IconBtn } from "../components/SpecialActionButton";
import { Toggle, SpecialModal } from "../components/SpecialFormDialog";

export function MerchantSpecialsPage() {
  const { merchantProfile } = useAuth();
  const currencySymbol = merchantProfile?.currency_symbol || "Rs";
  const [specials, setSpecials] = useState<TodaySpecial[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<"new" | TodaySpecial | null>(null);

  useEffect(() => {
    Promise.all([specialApi.list(), menuApi.myItems(), loyaltyApi.getRewards()])
      .then(([s, m, r]) => {
        setSpecials(s);
        setMenuItems(m);
        setRewards(r);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id: string) {
    await specialApi.delete(id);
    setSpecials((prev) => prev.filter((s) => s.id !== id));
    toast.success("Special deleted.");
  }

  async function handleToggle(special: TodaySpecial) {
    const updated = await specialApi.update(special.id, { is_active: !special.is_active });
    setSpecials((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }

  async function handleSave(data: Partial<TodaySpecial>) {
    if (typeof modal === "object" && modal !== null) {
      const updated = await specialApi.update(modal.id, data);
      setSpecials((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      toast.success("Special updated.");
    } else {
      const created = await specialApi.create(data);
      setSpecials((prev) => [created, ...prev]);
      toast.success("Special created.");
    }
    setModal(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Promotions</p>
          <h1 className="font-display mt-1 text-3xl sm:text-4xl text-foreground">
            Today's Special
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            A popup banner shown to customers when they first open your store page. Add multiple
            specials — customers can swipe through them all.
          </p>
        </div>
        <Button onClick={() => setModal("new")} className="h-10 rounded-full px-5">
          <Plus className="h-4 w-4" /> New special
        </Button>
      </div>

      {specials.length === 0 ? (
        <div className="glass-strong flex flex-col items-center rounded-3xl py-16 text-center">
          <Sparkles className="h-10 w-10 text-muted-foreground/30" />
          <p className="mt-4 text-sm font-medium text-foreground">No specials yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Create your first banner to surprise customers.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {specials.map((s) => (
            <div
              key={s.id}
              className={`glass-strong overflow-hidden rounded-3xl transition-opacity ${
                s.is_active ? "" : "opacity-60"
              }`}
            >
              {s.image_url && (
                <img src={s.image_url} alt={s.title} className="h-40 w-full object-cover" />
              )}
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{s.title}</p>
                    {s.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {s.description}
                      </p>
                    )}
                    {(s.linked_menu_item_name || s.linked_reward_name) && (
                      <p className="mt-2 text-xs text-ember">
                        Linked to: {s.linked_menu_item_name ?? s.linked_reward_name}
                      </p>
                    )}
                    {s.discount_type !== "none" && s.discount_value != null && (
                      <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        <Tag className="h-3 w-3" />
                        {s.discount_type === "percentage"
                          ? `${s.discount_value}% off`
                          : `${formatCurrency(s.discount_value, currencySymbol, 0)} off`}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <IconBtn onClick={() => setModal(s)} label={`Edit ${s.title}`}>
                      <Pencil className="h-4 w-4" />
                    </IconBtn>
                    <IconBtn onClick={() => handleDelete(s.id)} danger label={`Delete ${s.title}`}>
                      <Trash2 className="h-4 w-4" />
                    </IconBtn>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span
                    className={`text-xs ${s.is_active ? "text-emerald-600" : "text-muted-foreground"}`}
                  >
                    {s.is_active ? "Active — visible to customers" : "Inactive"}
                  </span>
                  <Toggle
                    active={s.is_active}
                    onToggle={() => handleToggle(s)}
                    label={`${s.title} active`}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal !== null && (
        <SpecialModal
          initial={modal === "new" ? null : modal}
          menuItems={menuItems}
          rewards={rewards}
          merchantId={String(merchantProfile?.id ?? "")}
          onSave={handleSave}
          onClose={() => setModal(null)}
          currencySymbol={currencySymbol}
        />
      )}
    </div>
  );
}
