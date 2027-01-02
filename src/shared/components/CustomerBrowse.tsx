import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export function BrowseHeader({
  title,
  context,
  children,
}: {
  title: "Discover" | "Menu";
  context: ReactNode;
  children: ReactNode;
}) {
  const menu = title === "Menu";
  return (
    <header
      className={cn(
        "relative isolate overflow-hidden rounded-[24px] bg-linear-to-r p-4 md:p-7 xl:px-9",
        menu
          ? "from-[#fff2de] to-[#fae1ba] dark:from-[#362d21] dark:to-[#53412b]"
          : "from-[#e4f4e9] to-[#ceeadf] dark:from-[#193e32] dark:to-[#285b4d]",
      )}
    >
      <img
        alt=""
        src={menu ? "/menu-table.svg" : "/discover-neighborhood.svg"}
        className="pointer-events-none absolute -right-[11%] bottom-[60px] -z-10 w-[84%] max-w-[332px] select-none [mask-image:linear-gradient(to_right,transparent_20%,black_40%)] md:right-0 md:bottom-0 md:w-[58%] md:max-w-none md:[mask-image:none] dark:brightness-[.8]"
      />
      <div className="w-[64%] md:w-[56%]">
        <h1 className="text-[clamp(30px,9.3vw,38px)] leading-[1.08] font-bold tracking-[-0.045em] text-[#103e2b] md:text-[48px] xl:text-[54px] dark:text-[#effff3]">
          {title}
        </h1>
        {context}
      </div>
      <div className="mt-2 flex h-[54px] w-full gap-1 rounded-[18px] bg-card p-[5px] shadow-[0_4px_16px_rgba(22,76,51,0.09)] ring-1 ring-black/5 transition-shadow focus-within:ring-2 focus-within:ring-primary md:mt-3 md:w-[57%] md:max-w-[550px]">
        {children}
      </div>
    </header>
  );
}

export const categoryButton =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/60 focus-visible:outline-offset-2 aria-pressed:border-[#165c39] aria-pressed:bg-[#165c39] aria-pressed:text-white dark:aria-pressed:border-primary dark:aria-pressed:bg-accent dark:aria-pressed:text-accent-foreground";

function scrollRail(row: HTMLElement, left: number) {
  row.scrollBy({
    left,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });
}

export function CategoryRail({
  label,
  selected,
  sticky = true,
  children,
}: {
  label: string;
  selected: string | null | undefined;
  sticky?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const lastSelected = useRef(selected);
  const [edges, setEdges] = useState({ prev: false, next: false });
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    function measure() {
      if (!row) return;
      const prev = row.scrollLeft > 1;
      const next = row.scrollWidth - row.clientWidth - row.scrollLeft > 1;
      setEdges((last) => (last.prev === prev && last.next === next ? last : { prev, next }));
    }
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    if (row.firstElementChild) observer.observe(row.firstElementChild);
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      row.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    // When the rail is pinned, show the first result of the new category.
    if (
      sticky &&
      lastSelected.current !== selected &&
      anchor.current &&
      anchor.current.getBoundingClientRect().top < 0
    ) {
      anchor.current.scrollIntoView({ block: "start" });
    }
    lastSelected.current = selected;
    const row = ref.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    const offset = chip.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if (offset < 42 || offset + chip.offsetWidth > row.clientWidth - 42)
      scrollRail(row, offset - (row.clientWidth - chip.offsetWidth) / 2);
  }, [selected, sticky]);

  function page(direction: number) {
    if (ref.current) scrollRail(ref.current, direction * ref.current.clientWidth * 0.72);
  }

  return (
    <>
      <div ref={anchor} aria-hidden="true" className="h-3 scroll-mt-[env(safe-area-inset-top)]" />
      <div
        role="group"
        aria-label={label}
        className={cn(
          "bg-background",
          sticky ? "sticky top-[env(safe-area-inset-top)] z-20" : "relative",
        )}
      >
        <div className="no-scrollbar overflow-x-auto overscroll-x-contain scroll-px-12" ref={ref}>
          <div className="flex w-max gap-2 px-0.5 py-1">{children}</div>
        </div>
        {edges.prev && (
          <button
            type="button"
            aria-label="Previous categories"
            onClick={() => page(-1)}
            className="absolute inset-y-0 left-0 flex w-12 items-center bg-linear-to-r from-background from-65% to-transparent"
          >
            <ChevronLeft className="size-9 rounded-full border border-border bg-card p-1.5 text-foreground shadow-sm hover:bg-accent" />
          </button>
        )}
        {edges.next && (
          <button
            type="button"
            aria-label="More categories"
            onClick={() => page(1)}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-end bg-linear-to-l from-background from-65% to-transparent"
          >
            <ChevronRight className="size-9 rounded-full border border-border bg-card p-1.5 text-foreground shadow-sm hover:bg-accent" />
          </button>
        )}
      </div>
    </>
  );
}
