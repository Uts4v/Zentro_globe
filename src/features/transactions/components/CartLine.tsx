import type { CartItem } from "@/shared/lib/store";
import { Minus, Plus, Pencil, Trash2 } from "lucide-react";
import type { MenuItem } from "@/shared/types/api.types";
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
  const name = item?.name || "Unknown item";
  const options = item ? lineSelectionsText(item, line.selections) : "";

  return (
    <li className="glass flex items-center gap-3 rounded-2xl p-3">
      <span
        aria-hidden="true"
        className="grid size-14 shrink-0 place-items-center rounded-xl bg-mist text-2xl"
      >
        {item?.emoji || "🍽️"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-sm font-semibold text-foreground">{name}</p>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${name}`}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <Pencil className="size-3" aria-hidden="true" />
            </button>
          )}
        </div>
        {options && (
          <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{options}</p>
        )}
        {line.specialInstructions && (
          <p className="mt-0.5 line-clamp-1 text-[11px] text-ember">“{line.specialInstructions}”</p>
        )}
        <p className="font-display wrap-break-word text-base text-foreground">
          {line.unitPrice === 0 ? (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-sm font-bold text-emerald-700">
              FREE
            </span>
          ) : (
            total
          )}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <div className="glass flex items-center gap-1 rounded-full p-1">
          <button
            type="button"
            onClick={() => onQuantity(line.qty - 1)}
            aria-label={`Decrease quantity of ${name}`}
            className="grid size-7 place-items-center rounded-full bg-white text-black"
          >
            <Minus className="size-3" aria-hidden="true" />
          </button>
          <span className="min-w-5 text-center text-sm font-medium">{line.qty}</span>
          <button
            type="button"
            onClick={() => onQuantity(line.qty + 1)}
            aria-label={`Increase quantity of ${name}`}
            className="grid size-7 place-items-center rounded-full bg-ink-contrast text-primary-foreground"
          >
            <Plus className="size-3" aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="text-rose-400 hover:text-rose-600"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
