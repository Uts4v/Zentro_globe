import { useState } from "react";
import { Plus, Minus } from "lucide-react";
import { type MenuItem } from "@/shared/lib/store";

export function GuestMenuItemCard({
  item,
  qty,
  onAdd,
  onRemove,
}: {
  item: MenuItem;
  qty: number;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const hasImage = !!item.image_url && !imgError;
  const price = parseFloat(item.price as any);

  return (
    <article className="glass group relative flex flex-col rounded-3xl overflow-hidden">
      {hasImage ? (
        <img
          src={item.image_url ?? undefined}
          alt={item.name}
          className="h-32 w-full object-cover"
          onError={() => setImgError(true)}
          loading="lazy"
        />
      ) : (
        <div className="mb-0 grid h-24 place-items-center rounded-t-3xl bg-mist text-5xl">
          {item.emoji || "☕"}
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-sm font-semibold text-foreground">{item.name}</h3>
        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{item.description}</p>
        <div className="mt-3 flex items-center justify-between">
          <span className="font-display text-xl text-foreground">NPR {price.toLocaleString()}</span>
          {qty === 0 ? (
            <button
              onClick={onAdd}
              className="grid h-9 w-9 place-items-center rounded-full bg-ink-contrast text-primary-foreground transition-transform active:scale-90"
              aria-label={`Add ${item.name}`}
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={onRemove}
                className="grid h-8 w-8 place-items-center rounded-full bg-muted text-foreground transition-transform active:scale-90"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[20px] text-center text-sm font-semibold text-foreground">
                {qty}
              </span>
              <button
                onClick={onAdd}
                className="grid h-8 w-8 place-items-center rounded-full bg-ink-contrast text-primary-foreground transition-transform active:scale-90"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
