import { useEffect, useState, type CSSProperties } from "react";
import { Check, FileText, LayoutGrid, RotateCcw, ScanLine, Sparkles } from "lucide-react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { useLandingInView } from "./useLandingInView";

const MENU = [
  { id: "chai", name: "Masala Chai", price: 120, category: "Drinks" },
  { id: "coffee", name: "Iced Flat White", price: 190, category: "Drinks" },
  { id: "momo", name: "Steamed Veg Momo", price: 220, category: "Kitchen" },
  { id: "chicken", name: "Chicken Lollipop", price: 320, category: "Kitchen" },
  { id: "croissant", name: "Butter Croissant", price: 160, category: "Bakery" },
] as const;
const categories = ["All", ...new Set(MENU.map((item) => item.category))];
type View = "initial" | "paper" | "scanning" | "pos";

function PaperMenu({ category }: { category: string }) {
  return (
    <div className="zwb-paper">
      <div className="zwb-print">
        <div className="zwb-paper-logo" aria-hidden="true">
          <svg
            viewBox="0 0 88 54"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M36 14c4-5-7-6-2-12m10 12c5-6-7-6-1-13m10 13c4-5-7-6-2-12M23 23c0 31 40 31 40 0M63 25c16-8 15 12-5 12" />
            <ellipse cx="43" cy="23" rx="20" ry="4" />
            <path d="M28 24q15-4 30 0M31 31q2 5 6 7M16 42q26 17 56 0M16 42l14-1m42 1-16-1M11 19v10m-5-5h10M73 8v9m-5-4h10" />
          </svg>
        </div>
        <strong className="zwb-paper-name">The Roastery</strong>
        <span className="zwb-paper-sub">Morning &amp; Kitchen</span>
        <ul aria-label="Original paper menu">
          {MENU.map((item) => (
            <li key={item.id} data-match={category === "All" || item.category === category}>
              <span>{item.name}</span>
              <i aria-hidden="true" />
              <b>{item.price}</b>
            </li>
          ))}
        </ul>
        <span className="zwb-paper-footer">Prices in Rs</span>
      </div>
      <span className="zwb-scan-area" aria-hidden="true">
        <span />
      </span>
    </div>
  );
}

function Register({
  category,
  filter,
  scanning,
}: {
  category: string;
  filter: (category: string) => void;
  scanning: boolean;
}) {
  const items = category === "All" ? MENU : MENU.filter((item) => item.category === category);
  return (
    <div className="zwb-register">
      <div className="zwb-register-head">
        <ZentroLogo title="Zentro" className="zwb-register-logo" />
        <span className="zwb-register-label">POS preview</span>
      </div>
      <div className="zwb-categories" role="group" aria-label="Sample menu categories">
        {categories.map((label) => (
          <button
            key={label}
            type="button"
            aria-pressed={category === label}
            onClick={() => filter(label)}
          >
            {label}
            {label === "All" && ` (${MENU.length})`}
          </button>
        ))}
      </div>
      <ul className="zwb-products" aria-label="Digitized menu">
        {items.map((item, i) => (
          <li key={item.id} style={{ "--row": i } as CSSProperties}>
            <svg className="zwb-food" aria-hidden="true" viewBox="0 0 64 64">
              <use href={`/landing/menu-dishes.svg#${item.id}`} />
            </svg>
            <span className="zwb-item">
              <strong>{item.name}</strong>
              <small>{item.category}</small>
            </span>
            <b>Rs {item.price}</b>
          </li>
        ))}
      </ul>
      {category !== "All" && (
        <button className="zwb-show-all" type="button" onClick={() => filter("All")}>
          Show all {MENU.length} items
        </button>
      )}
      <div className="zwb-result" role="status">
        {scanning ? (
          <>
            <ScanLine size={17} aria-hidden="true" />
            Reading the menu…
          </>
        ) : (
          <>
            <Check size={17} aria-hidden="true" />
            {category === "All"
              ? `${MENU.length} items · ${categories.length - 1} categories · Prices matched`
              : `${items.length} ${items.length === 1 ? "item" : "items"} in ${category}`}
          </>
        )}
      </div>
    </div>
  );
}

export function MenuDigitizeScene({ active }: { active: boolean }) {
  const { ref, inView } = useLandingInView<HTMLDivElement>(0.46);
  const [view, setView] = useState<View>("initial");
  const [category, setCategory] = useState("All");
  const scanning = view === "scanning";
  const paper = view === "paper" || scanning;

  useEffect(() => {
    if (!inView || !active || view !== "initial") return;
    setView(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "pos" : "scanning");
  }, [inView, active, view]);

  useEffect(() => {
    if (!scanning) return;
    if (!active) {
      setView("pos");
      return;
    }
    const timer = window.setTimeout(() => setView("pos"), 1800);
    return () => window.clearTimeout(timer);
  }, [active, scanning]);

  function scan() {
    if (scanning) return;
    setCategory("All");
    setView(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "pos" : "scanning");
  }

  const scanButton = (
    <button
      type="button"
      className="zwb-replay"
      onClick={scan}
      aria-disabled={scanning}
      aria-label={scanning ? "Scanning sample menu" : "Replay menu scan"}
    >
      {scanning || view === "paper" ? (
        <ScanLine size={16} aria-hidden="true" />
      ) : (
        <RotateCcw size={15} aria-hidden="true" />
      )}
      {scanning ? "Scanning" : view === "paper" ? "Scan" : "Replay"}
    </button>
  );

  return (
    <div className="zwb-demo" ref={ref} data-paper={paper} data-scanning={scanning}>
      <div className="zwb-demo-bar">
        <div role="group" aria-label="Compare menus">
          <button type="button" aria-pressed={paper} onClick={() => setView("paper")}>
            <FileText size={15} aria-hidden="true" />
            Paper
          </button>
          <button type="button" aria-pressed={!paper} onClick={() => setView("pos")}>
            <LayoutGrid size={15} aria-hidden="true" />
            POS
          </button>
        </div>
        {scanButton}
      </div>
      <div className="zwb-compare">
        <div className="zwb-source">
          <PaperMenu category={category} />
        </div>
        <div className="zwb-convert">
          <div className="zwb-connector" aria-hidden="true">
            <svg viewBox="0 0 180 80" fill="none">
              <path
                d="M3 40Q39-3 90 39T175 40"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeDasharray="5 7"
                strokeLinecap="round"
              />
              <path
                d="m158 44 17-6-2 18"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>
              <Sparkles size={30} fill="currentColor" strokeWidth={1.3} />
            </span>
          </div>
          {scanButton}
        </div>
        <Register
          category={category}
          scanning={scanning}
          filter={(value) => {
            setCategory(value);
            setView("pos");
          }}
        />
      </div>
    </div>
  );
}
