import { type CartItem } from "@/shared/lib/store";
import { Minus, Plus, Pencil, Trash2, Coffee } from "lucide-react";
import type { MenuItem } from "@/shared/types/api.types";
import { useState } from "react";
import { cn } from "@/shared/lib/utils";
import { lineSelectionsText } from "@/shared/lib/menu-utils";

export function CartLine({
  line,
  item,
  total,
  onQuantity,
  onRemove,
  onEdit,
}: {
  line: CartItem;
  item: MenuItem | undefined;
  total: string;
  onQuantity: (qty: number) => void;
  onRemove: () => void;
  onEdit?: () => void;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const name = item?.name || "Menu item";
  const options = item ? lineSelectionsText(item, line.selections) : "";
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
      <span
        aria-hidden="true"
        className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-xl text-primary sm:row-span-2"
      >
        {item?.image_url && failedImage !== item.image_url ? (
          <img
            src={item.image_url}
            alt=""
            className="size-full object-cover"
            loading="lazy"
            onError={() => setFailedImage(item.image_url)}
          />
        ) : (
          item?.emoji || <Coffee className="size-5" />
        )}
      </span>
      <div className="min-w-0 self-center">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <p className="min-w-0 wrap-break-word text-[15px] font-bold leading-snug">{name}</p>
          <p className="text-[15px] font-extrabold tabular-nums">{total}</p>
        </div>
        {options && <p className="mt-1 wrap-break-word text-xs text-muted-foreground">{options}</p>}
        {line.specialInstructions && (
          <p className="mt-1 wrap-break-word text-xs text-muted-foreground">
            “{line.specialInstructions}”
          </p>
        )}
      </div>
      <div className="col-span-2 flex flex-wrap items-center justify-between gap-1 sm:col-span-1 sm:col-start-2">
        <div className="inline-flex items-center gap-0.5 rounded-full border border-border bg-background">
          <button
            type="button"
            onClick={() => onQuantity(line.qty - 1)}
            aria-label={`Decrease quantity of ${name}`}
            className="grid size-[44px] place-items-center rounded-full text-primary hover:bg-muted"
          >
            <Minus className="size-4" />
          </button>
          <span className="min-w-5 text-center text-sm font-bold tabular-nums">{line.qty}</span>
          <button
            type="button"
            onClick={() => onQuantity(line.qty + 1)}
            aria-label={`Increase quantity of ${name}`}
            className="grid size-[44px] place-items-center rounded-full text-primary hover:bg-muted"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-1">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${name}`}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-2.5 text-xs font-bold text-primary hover:bg-muted"
            >
              <Pencil className="size-3" aria-hidden="true" /> Edit
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${name}`}
            className="grid size-[44px] place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

export function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3 py-1 text-sm",
        bold && "mt-3 border-t border-dashed border-border pt-3 font-bold",
      )}
    >
      <dt className={bold ? "text-foreground" : "text-muted-foreground"}>{label}</dt>
      <dd className={cn("shrink-0 text-right tabular-nums", bold && "text-xl tracking-tight")}>
        {value}
      </dd>
    </div>
  );
}
