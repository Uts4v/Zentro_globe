import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ChevronLeft,
  ChevronRight,
  Coffee,
  Ellipsis,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Pencil,
  SlidersHorizontal,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import type { MenuItem } from "@/shared/types/api.types";
import { formatCurrency } from "@/shared/lib/currency";
import { baseDiscount, menuItemStatus } from "@/shared/lib/menu-utils";

const columns = "md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_auto]";
const menuItemStyle =
  "flex min-h-[40px] cursor-pointer select-none items-center gap-2 rounded-md px-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

interface ListProps {
  items: MenuItem[];
  currencySymbol: string;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  onEdit: (item: MenuItem) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string) => void;
  deleting: string | null;
  toggling: string | null;
}

export function MenuCatalogList({
  items,
  currencySymbol,
  page,
  pageCount,
  onPageChange,
  onEdit,
  onDelete,
  onToggle,
  deleting,
  toggling,
}: ListProps) {
  const listStart = useRef<HTMLElement>(null);
  function turnPage(next: number) {
    onPageChange(next);
    listStart.current?.focus({ preventScroll: true });
    listStart.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section
      ref={listStart}
      tabIndex={-1}
      aria-label="Menu items"
      className="scroll-mt-20 rounded-xl border border-border bg-card"
    >
      <div
        aria-hidden="true"
        className={`hidden items-center gap-3 rounded-t-xl border-b border-border bg-muted/50 px-4 py-2.5 text-xs font-bold text-muted-foreground md:grid ${columns}`}
      >
        <span>Item</span>
        <span>Section</span>
        <span>Base price</span>
        <span>Status</span>
        <span className="w-[92px] text-right">Actions</span>
      </div>
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.id}>
            <MenuItemRow
              item={item}
              currencySymbol={currencySymbol}
              onEdit={() => onEdit(item)}
              onDelete={() => onDelete(item.id)}
              onToggle={() => onToggle(item.id)}
              busy={deleting === item.id || toggling === item.id}
            />
          </li>
        ))}
      </ul>
      {pageCount > 1 && (
        <nav
          aria-label="Menu pages"
          className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-border bg-muted/40 px-3 py-2 sm:px-4"
        >
          <p className="text-sm text-muted-foreground">
            Page {page} of {pageCount}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="px-2.5 text-xs"
              disabled={page <= 1}
              onClick={() => turnPage(page - 1)}
            >
              <ChevronLeft aria-hidden="true" /> Previous
            </Button>
            <Button
              variant="outline"
              className="px-2.5 text-xs"
              disabled={page >= pageCount}
              onClick={() => turnPage(page + 1)}
            >
              Next <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </nav>
      )}
    </section>
  );
}

function MenuItemRow({
  item,
  currencySymbol,
  onEdit,
  onToggle,
  onDelete,
  busy,
}: {
  item: MenuItem;
  currencySymbol: string;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const actionsTrigger = useRef<HTMLButtonElement>(null);
  const confirmDeleteAfterMenuCloses = useRef(false);
  const variantCount = item.groups?.filter((group) => group.kind === "variant").length ?? 0;
  const addOnCount = item.groups?.filter((group) => group.kind === "modifier").length ?? 0;
  const price = Number(item.price) === 0 ? "Free" : formatCurrency(item.price, currencySymbol);
  const discount = baseDiscount(item);
  const status = menuItemStatus(item);
  const isAvailable = status === "Available";

  return (
    <article
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-2 md:gap-3 md:px-4 ${columns}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <div
          className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-lg text-primary sm:size-10"
          aria-hidden="true"
        >
          {item.image_url && item.image_url !== failedImage ? (
            <img
              src={item.image_url}
              alt=""
              loading="lazy"
              className="size-full object-cover"
              onError={() => setFailedImage(item.image_url)}
            />
          ) : item.emoji ? (
            item.emoji
          ) : (
            <Coffee className="size-4" />
          )}
        </div>
        <div className="min-w-0">
          <h3 className="flex items-start gap-1.5 text-sm font-bold wrap-anywhere">
            {item.name}
            {item.is_featured && (
              <Star
                className="mt-0.5 size-3.5 shrink-0 fill-gold text-gold"
                aria-label="Featured"
              />
            )}
          </h3>
          {(variantCount > 0 || addOnCount > 0) && (
            <p className="text-xs text-muted-foreground">
              {[
                variantCount &&
                  `${variantCount} variant ${variantCount === 1 ? "group" : "groups"}`,
                addOnCount && `${addOnCount} add-on ${addOnCount === 1 ? "group" : "groups"}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      </div>
      <div className="col-start-1 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 pl-[46px] md:contents">
        <span className="min-w-0 text-xs text-muted-foreground wrap-anywhere md:text-sm">
          {item.category || "No section"}
        </span>
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1 text-xs font-semibold tabular-nums wrap-anywhere md:text-sm">
          {discount ? (
            <>
              <span className="text-primary">
                {formatCurrency(discount.discounted, currencySymbol)}
              </span>
              <span className="text-xs text-muted-foreground line-through">{price}</span>
            </>
          ) : (
            price
          )}
        </span>
        <div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${isAvailable ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
          >
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
            {status}
          </span>
        </div>
      </div>
      <div className="col-start-2 row-span-2 row-start-1 flex items-center justify-end gap-1 self-start md:col-start-auto md:row-auto md:w-[92px] md:self-center">
        <Button
          variant="ghost"
          size="icon"
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${item.name}`}
          title={`Edit ${item.name}`}
        >
          <Pencil aria-hidden="true" />
        </Button>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              variant="outline"
              size="icon"
              type="button"
              aria-busy={busy}
              aria-label={`Actions for ${item.name}`}
              ref={actionsTrigger}
            >
              {busy ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Ellipsis aria-hidden="true" />
              )}
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              collisionPadding={8}
              onCloseAutoFocus={(event) => {
                if (!confirmDeleteAfterMenuCloses.current) return;
                confirmDeleteAfterMenuCloses.current = false;
                event.preventDefault();
                actionsTrigger.current?.focus();
                onDelete();
              }}
              className="z-50 min-w-44 max-w-[calc(100vw-1rem)] rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
            >
              <DropdownMenu.Item asChild className={menuItemStyle}>
                <Link to="/merchant/menu/$itemId/variants" params={{ itemId: String(item.id) }}>
                  <Layers aria-hidden="true" /> Variants{variantCount > 0 && ` (${variantCount})`}
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item asChild className={menuItemStyle}>
                <Link to="/merchant/menu/$itemId/add-ons" params={{ itemId: String(item.id) }}>
                  <SlidersHorizontal aria-hidden="true" /> Add-ons
                  {addOnCount > 0 && ` (${addOnCount})`}
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.Item onSelect={onToggle} disabled={busy} className={menuItemStyle}>
                {item.is_available ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                {item.is_available ? "Mark unavailable" : "Mark available"}
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => {
                  confirmDeleteAfterMenuCloses.current = true;
                }}
                disabled={busy}
                className={`${menuItemStyle} text-destructive data-highlighted:text-destructive!`}
              >
                <Trash2 aria-hidden="true" /> Delete item
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </article>
  );
}
