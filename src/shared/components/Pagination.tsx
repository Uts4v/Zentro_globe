import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
  totalCount?: number;
  pageSize?: number;
  noun?: string;
  className?: string;
};

function pageList(page: number, totalPages: number): Array<number | "…"> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const out: Array<number | "…"> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) out.push("…");
  for (let n = start; n <= end; n++) out.push(n);
  if (end < totalPages - 1) out.push("…");
  return [...out, totalPages];
}

export function Pagination({
  page,
  totalPages,
  onPage,
  totalCount,
  pageSize,
  noun = "items",
  className = "",
}: Props) {
  if (totalPages <= 1) return null;
  const from = totalCount != null && pageSize != null ? (page - 1) * pageSize + 1 : undefined;
  const to =
    totalCount != null && pageSize != null ? Math.min(page * pageSize, totalCount) : undefined;

  return (
    <div className={`mt-6 flex flex-col items-center gap-2 ${className}`}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPage(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
          className="flex h-9 items-center gap-1 rounded-xl border border-border px-3 text-sm font-medium text-muted-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          Prev
        </button>
        {pageList(page, totalPages).map((n, i) =>
          n === "…" ? (
            <span key={`e${i}`} className="px-1 text-sm text-muted-foreground">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onPage(n)}
              aria-label={`Go to page ${n}`}
              aria-current={n === page ? "page" : undefined}
              className={`h-9 min-w-9 rounded-xl px-3 text-sm font-medium ${
                n === page
                  ? "bg-primary text-primary-foreground"
                  : "border border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => onPage(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="flex h-9 items-center gap-1 rounded-xl border border-border px-3 text-sm font-medium text-muted-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        {from != null && to != null && totalCount != null
          ? `${from}-${to} of ${totalCount} ${noun}`
          : `Page ${page} of ${totalPages}${totalCount != null ? ` · ${totalCount} ${noun}` : ""}`}
      </p>
    </div>
  );
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: safePage,
    totalPages,
    totalCount: items.length,
    pageSize,
  };
}
