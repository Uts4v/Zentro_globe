import { useState, useEffect, useRef } from "react";
import { Loader2, X, ImageIcon, Upload, Percent, Clock3 } from "lucide-react";
import { type TodaySpecial, type MenuItem, type Reward } from "@/shared/types/api.types";
import { uploadImage } from "@/shared/lib/image-upload";
import { optimizeImage } from "@/shared/lib/image-optimize";
import { Button } from "@/shared/components/ui/button";

export function SpecialModal({
  initial,
  menuItems,
  rewards,
  merchantId,
  onSave,
  onClose,
  currencySymbol = "Rs",
}: {
  initial: TodaySpecial | null;
  menuItems: MenuItem[];
  rewards: Reward[];
  merchantId: string;
  onSave: (data: Partial<TodaySpecial>) => Promise<void>;
  onClose: () => void;
  currencySymbol?: string;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDesc] = useState(initial?.description ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? "");
  const [linkedItem, setLinkedItem] = useState(initial?.linked_menu_item ?? "");
  const [linkedReward, setLinkedReward] = useState(initial?.linked_reward ?? "");
  const [discountType, setDiscountType] = useState<"none" | "percentage" | "fixed">(
    initial?.discount_type ?? "none",
  );
  const [discountValue, setDiscountValue] = useState(
    initial?.discount_value != null ? String(initial.discount_value) : "",
  );
  const [ctaLabel, setCtaLabel] = useState(initial?.cta_label ?? "");
  const toLocalInput = (iso?: string | null) => (iso ? iso.slice(0, 16) : "");
  const [startsAt, setStartsAt] = useState(toLocalInput(initial?.starts_at));
  const [endsAt, setEndsAt] = useState(toLocalInput(initial?.ends_at));
  const [saving, setSaving] = useState(false);
  const [imgState, setImgState] = useState<"idle" | "processing" | "uploading" | "done" | "error">(
    initial?.image_url ? "done" : "idle",
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  async function handleImageFile(file: File) {
    setImgState("processing");
    try {
      const optimized = await optimizeImage(file, "banner");
      setImgState("uploading");
      const { publicUrl } = await uploadImage(
        file,
        "banner",
        "special-images",
        `${merchantId}/special-${Date.now()}.webp`,
      );
      setImageUrl(publicUrl);
      setImgState("done");
    } catch {
      setImgState("error");
    }
  }

  async function handleSubmit() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave({
        title,
        description,
        image_url: imageUrl,
        linked_menu_item: linkedItem === "" || linkedItem == null ? null : Number(linkedItem),
        linked_reward: linkedReward || null,
        discount_type: discountType,
        discount_value:
          discountType === "none" ? null : discountValue ? Number(discountValue) : null,
        cta_label: ctaLabel.trim() || undefined,
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
        is_active: initial?.is_active ?? true,
      });
    } finally {
      setSaving(false);
    }
  }

  const imgBusy = imgState === "processing" || imgState === "uploading";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg space-y-4 rounded-t-3xl bg-background p-6 shadow-2xl sm:rounded-3xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="special-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="special-dialog-title" className="font-display text-xl text-foreground">
            {initial ? "Edit special" : "New special"}
          </h3>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-mist"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          {/* Image upload */}
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Banner image
            </p>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImageFile(f);
                e.target.value = "";
              }}
            />
            <div
              onClick={() => !imgBusy && inputRef.current?.click()}
              className={`relative mt-1.5 flex h-36 w-full cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-colors ${
                imgBusy ? "cursor-wait" : "hover:border-ink/40"
              } ${imgState === "done" ? "border-emerald-400" : "border-border"}`}
            >
              {imageUrl ? (
                <img src={imageUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex flex-col items-center gap-2 text-center">
                  <ImageIcon className="h-6 w-6 text-muted-foreground/40" />
                  <p className="text-xs text-muted-foreground">Click to upload banner</p>
                </div>
              )}
              {imgBusy && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                  <Loader2 className="h-6 w-6 animate-spin text-white" />
                </div>
              )}
              {imageUrl && !imgBusy && (
                <button
                  type="button"
                  aria-label="Remove banner image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageUrl("");
                    setImgState("idle");
                  }}
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {imageUrl && !imgBusy && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <Upload className="h-3 w-3" /> Change image
              </button>
            )}
          </div>

          {/* Title */}
          <div>
            <label
              htmlFor="special-title"
              className="text-xs uppercase tracking-[0.18em] text-muted-foreground"
            >
              Title
            </label>
            <input
              id="special-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Buy one get one free today!"
              className="mt-1.5 h-11 w-full rounded-2xl bg-mist px-4 text-sm text-foreground outline-none focus:ring-2 focus:ring-ember/40"
            />
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="special-description"
              className="text-xs uppercase tracking-[0.18em] text-muted-foreground"
            >
              Description (optional)
            </label>
            <textarea
              id="special-description"
              value={description}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Add more details about the offer…"
              rows={3}
              className="mt-1.5 w-full resize-none rounded-2xl bg-mist px-4 py-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ember/40"
            />
          </div>

          {/* Link to menu item */}
          <div>
            <label
              htmlFor="special-linked-item"
              className="text-xs uppercase tracking-[0.18em] text-muted-foreground"
            >
              Link to menu item (optional)
            </label>
            <select
              id="special-linked-item"
              value={linkedItem}
              onChange={(e) => {
                setLinkedItem(e.target.value);
                if (e.target.value) setLinkedReward("");
              }}
              className="mt-1.5 h-11 w-full rounded-2xl bg-mist px-4 text-sm text-foreground outline-none focus:ring-2 focus:ring-ember/40"
            >
              <option value="">— None —</option>
              {menuItems.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.emoji} {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Link to reward */}
          <div>
            <label
              htmlFor="special-linked-reward"
              className="text-xs uppercase tracking-[0.18em] text-muted-foreground"
            >
              Link to reward (optional)
            </label>
            <select
              id="special-linked-reward"
              value={linkedReward}
              onChange={(e) => {
                setLinkedReward(e.target.value);
                if (e.target.value) setLinkedItem("");
              }}
              className="mt-1.5 h-11 w-full rounded-2xl bg-mist px-4 text-sm text-foreground outline-none focus:ring-2 focus:ring-ember/40"
            >
              <option value="">— None —</option>
              {rewards.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.emoji} {r.name}
                </option>
              ))}
            </select>
          </div>

          {/* CTA label */}
          <div>
            <label
              htmlFor="special-cta-label"
              className="text-xs uppercase tracking-[0.18em] text-muted-foreground"
            >
              Button label (optional)
            </label>
            <input
              id="special-cta-label"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder="e.g. Order now · Get today's deal"
              className="mt-1.5 h-11 w-full rounded-2xl bg-mist px-4 text-sm text-foreground outline-none focus:ring-2 focus:ring-ember/40"
            />
          </div>

          {/* Schedule */}
          <div className="rounded-2xl border border-dashed border-border p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Clock3 className="h-3.5 w-3.5 text-muted-foreground" />
              <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Schedule (optional window)
              </label>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor="special-starts" className="text-xs text-muted-foreground">
                  Starts
                </label>
                <input
                  id="special-starts"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="mt-1 h-10 w-full rounded-2xl bg-mist px-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-ember/40"
                />
              </div>
              <div>
                <label htmlFor="special-ends" className="text-xs text-muted-foreground">
                  Ends
                </label>
                <input
                  id="special-ends"
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="mt-1 h-10 w-full rounded-2xl bg-mist px-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-ember/40"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Leave blank for an always-on special. Outside the window the banner is hidden.
            </p>
          </div>

          {/* Discount (optional) */}
          <div className="rounded-2xl border border-dashed border-border p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Percent className="h-3.5 w-3.5 text-muted-foreground" />
              <label
                htmlFor="special-discount-type"
                className="text-xs uppercase tracking-[0.18em] text-muted-foreground"
              >
                Discount (optional)
              </label>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <select
                id="special-discount-type"
                value={discountType}
                onChange={(e) => {
                  setDiscountType(e.target.value as "none" | "percentage" | "fixed");
                  if (e.target.value === "none") setDiscountValue("");
                }}
                className="h-11 min-w-36 flex-1 rounded-2xl bg-mist px-4 text-sm text-foreground outline-none focus:ring-2 focus:ring-ember/40"
              >
                <option value="none">No discount</option>
                <option value="percentage">Percentage %</option>
                <option value="fixed">Fixed amount</option>
              </select>
              {discountType !== "none" && (
                <div className="relative min-w-36 flex-1">
                  {discountType === "fixed" && (
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      {currencySymbol}
                    </span>
                  )}
                  <input
                    type="number"
                    min="0"
                    max={discountType === "percentage" ? "100" : undefined}
                    step={discountType === "percentage" ? "1" : "0.01"}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    placeholder={discountType === "percentage" ? "0-100" : "Amount"}
                    aria-label="Discount value"
                    className={`h-11 w-full rounded-2xl bg-mist text-sm text-foreground outline-none focus:ring-2 focus:ring-ember/40 ${
                      discountType === "fixed" ? "pl-8 pr-4" : "px-4"
                    }`}
                  />
                  {discountType === "percentage" && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      %
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <Button
            variant="outline"
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl text-muted-foreground"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={saving || !title.trim() || imgBusy}
            className="h-11 flex-1 rounded-2xl"
          >
            {saving ? "Saving…" : initial ? "Save changes" : "Create"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Toggle({
  active,
  onToggle,
  label = "Active",
}: {
  active: boolean;
  onToggle: () => void;
  label?: string;
}) {
  return (
    <button
      onClick={onToggle}
      role="switch"
      aria-checked={active}
      aria-label={label}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        active ? "bg-ink" : "bg-border"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
          active ? "translate-x-4" : "translate-x-1"
        }`}
      />
    </button>
  );
}
