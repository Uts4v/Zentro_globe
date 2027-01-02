import { type CSSProperties, type ReactNode } from "react";
import {
  QrCode,
  Gift,
  Coffee,
  Check,
  Flame,
  ScanLine,
  Home as HomeIcon,
  Map as MapIcon,
  Utensils,
  Trophy,
  User as UserIcon,
  type LucideIcon,
} from "lucide-react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";

export function Phone({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={`relative h-[540px] w-[260px] shrink-0 overflow-hidden rounded-[2.6rem] border-[7px] border-black bg-[#f3faf6] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.5)] ${className}`}
      style={style}
    >
      <div className="absolute left-1/2 top-2 z-30 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
      {children}
    </div>
  );
}

function AppNav({ active = 0 }: { active?: number }) {
  const items: LucideIcon[] = [HomeIcon, MapIcon, Utensils, Gift, Trophy, UserIcon];
  const left = items.slice(0, 3);
  const right = items.slice(3);
  const cell = (Icon: LucideIcon, i: number) => (
    <span
      key={i}
      className={`grid h-8 w-8 place-items-center ${i === active ? "text-[#16382b]" : "text-[#16382b]/45"}`}
    >
      <Icon className="h-4 w-4" />
    </span>
  );
  return (
    <div className="absolute inset-x-3 bottom-3 z-20 flex items-center justify-between rounded-full bg-[#fbfefd] px-3 py-2 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.25)]">
      {left.map((Icon, i) => cell(Icon, i))}
      <span className="-mt-6 grid h-12 w-12 place-items-center rounded-full bg-black text-white shadow-lg ring-4 ring-[#f3faf6]">
        <ScanLine className="h-5 w-5" />
      </span>
      {right.map((Icon, i) => cell(Icon, i + 3))}
    </div>
  );
}

function Mascot() {
  return (
    <div className="relative h-14 w-12 rounded-[50%_50%_46%_46%] bg-white shadow-[0_6px_14px_-4px_rgba(0,0,0,0.3)]">
      <span className="absolute left-3 top-5 h-1.5 w-1.5 rounded-full bg-[#16382b]" />
      <span className="absolute right-3 top-5 h-1.5 w-1.5 rounded-full bg-[#16382b]" />
      <span className="absolute left-1.5 top-7 h-1.5 w-2 rounded-full bg-pink-300/70" />
      <span className="absolute right-1.5 top-7 h-1.5 w-2 rounded-full bg-pink-300/70" />
      <span className="absolute bottom-2 left-1/2 grid h-4 w-4 -translate-x-1/2 place-items-center rounded-full bg-[#16382b] text-[8px] font-bold text-white">
        z
      </span>
    </div>
  );
}

export function HomeCardScreen() {
  return (
    <div className="relative h-full bg-[#f3faf6] px-4 pt-11 text-[#16382b]">
      <div className="flex items-start justify-between">
        <div>
          <ZentroLogo className="h-4 w-auto text-[#16382b]" title="Zentro" />
          <p className="mt-2 text-[10px] text-[#16382b]/60">Good morning,</p>
          <p className="font-display text-xl font-extrabold leading-none">Alex 👋</p>
        </div>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-[#16382b] text-[10px] font-bold text-white">
          A
        </span>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-[1.6rem] bg-gradient-to-br from-[#824d50] to-[#472f48] p-3.5 pb-14 text-white">
        <div className="absolute -right-6 -top-10 h-32 w-32 rounded-full bg-white/10" />
        <div className="flex items-start justify-between">
          <div>
            <span className="rounded-full bg-gradient-to-r from-amber-300 to-orange-300 px-2 py-0.5 text-[8px] font-bold text-[#5a3a12]">
              BRONZE
            </span>
            <p className="mt-3 text-[8px] tracking-wide text-white/80">MEMBERSHIP</p>
            <p className="font-display text-lg font-extrabold leading-tight">Fir & Leaf</p>
            <span className="mt-2 grid h-11 w-11 place-items-center rounded-full bg-white font-display text-lg font-extrabold text-[#16382b]">
              F
            </span>
          </div>
          <div className="text-right">
            <div className="mb-1 flex justify-end">
              <Mascot />
            </div>
            <p className="text-[8px] tracking-wide text-white/80">YOUR POINTS</p>
            <p className="font-display text-3xl font-extrabold leading-none">
              40<span className="ml-0.5 text-xs font-medium">pts</span>
            </p>
          </div>
        </div>
        <div className="mt-3 h-2 rounded-full bg-white/90">
          <div className="h-full w-[6%] rounded-full bg-[#16382b]" />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex justify-around rounded-t-2xl bg-[#fbfefd] py-2 text-[#16382b]">
          {[
            ["2", "Day streak"],
            ["0", "Rewards"],
            ["3", "Orders"],
          ].map(([n, l]) => (
            <div key={l} className="text-center">
              <p className="text-sm font-extrabold leading-none">{n}</p>
              <p className="mt-0.5 text-[8px] text-[#16382b]/55">{l}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-4 text-[9px] font-bold tracking-widest text-[#16382b]/60">ACTIVE MISSIONS</p>
      <div className="mt-1.5 rounded-2xl bg-[#fbfefd] p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold">Order any drink</p>
          <span className="rounded-full bg-[#16382b]/10 px-1.5 py-0.5 text-[8px] font-bold">
            +25 pts
          </span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-[#16382b]/10">
          <div className="h-full w-1/2 rounded-full bg-[#b44116]" />
        </div>
      </div>
      <AppNav active={0} />
    </div>
  );
}

export function Voucher({
  large = false,
  title = "Buy 1 flat white, get one free",
  sample = false,
}: {
  large?: boolean;
  title?: string;
  sample?: boolean;
}) {
  return (
    <div className="rounded-[1.6rem] bg-gradient-to-b from-[#d7a92c] to-[#e6c777] p-2.5 shadow-[0_24px_50px_-18px_rgba(120,80,0,0.6)]">
      <div className="flex gap-2">
        <div
          className="relative flex-1 overflow-hidden rounded-2xl bg-[#eaf7f0] p-3 text-[#16382b]"
          style={{
            backgroundImage:
              "repeating-conic-gradient(from 0deg at 62% 55%, rgba(214,170,44,.18) 0 6deg, transparent 6deg 12deg)",
          }}
        >
          <div className="flex items-center gap-1.5">
            <span
              className={`grid place-items-center rounded-full bg-[#efe6d3] ${large ? "h-9 w-9" : "h-6 w-6"}`}
            >
              <Coffee className={large ? "h-4 w-4" : "h-3 w-3"} />
            </span>
            <div>
              <p className={`font-bold leading-none ${large ? "text-sm" : "text-[9px]"}`}>
                Fir & Leaf
              </p>
              <p className={`text-[#16382b]/60 ${large ? "text-xs" : "text-[7px]"}`}>
                Zentro partner
              </p>
            </div>
          </div>
          <p
            className={`font-serif leading-[1.05] tracking-tight ${large ? "mt-5 text-4xl sm:text-5xl" : "mt-3 text-[19px]"}`}
          >
            {title}
          </p>
          <div
            className={`flex justify-between border-t border-[#16382b]/15 pt-2 ${large ? "mt-6 text-xs" : "mt-3 text-[8px]"}`}
          >
            <span>
              <span className="block text-[#16382b]/55">{sample ? "PREVIEW" : "VALIDITY"}</span>
              <b>{sample ? "Example offer" : "No expiry"}</b>
            </span>
            <span className="text-right">
              <span className="block text-[#16382b]/55">STATUS</span>
              <b>In wallet</b>
            </span>
          </div>
        </div>
        <div
          className={`flex flex-col items-center justify-between rounded-2xl bg-[#e3f1ea] p-2 ${large ? "w-20 sm:w-32" : "w-[64px]"}`}
        >
          <span className={`text-[#16382b]/55 ${large ? "text-[10px]" : "text-[6px]"}`}>
            SCAN AT COUNTER
          </span>
          <span
            className={`grid place-items-center rounded-lg bg-white ${large ? "h-14 w-14 sm:h-24 sm:w-24" : "h-11 w-11"}`}
          >
            <QrCode className={large ? "h-12 w-12 sm:h-20 sm:w-20" : "h-9 w-9"} strokeWidth={1.4} />
          </span>
          <span className={`font-mono text-[#16382b]/60 ${large ? "text-[10px]" : "text-[6px]"}`}>
            BAX3-A9E8T
          </span>
        </div>
      </div>
    </div>
  );
}

export function VoucherScreen() {
  return (
    <div className="relative h-full bg-[#4c4859] px-3 pt-11">
      <p className="mb-2 text-sm font-extrabold text-white">Fir & Leaf</p>
      <Voucher />
      <div className="mt-3 rounded-3xl bg-[#fbfefd] p-3">
        <div className="rounded-full bg-[#16382b] py-2.5 text-center text-[11px] font-bold text-white">
          Copy code ZNT-BAX3-A9E8T
        </div>
        <div className="mt-2.5 rounded-2xl bg-[#e3f1ea] p-3 text-[#16382b]">
          <p className="text-[8px] font-bold tracking-widest text-[#16382b]/55">HOW TO USE</p>
          <p className="mt-1 text-[11px] font-bold leading-snug">
            Show it at the counter, or apply it when you order in the app.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ScanScreen() {
  return (
    <div className="flex h-full flex-col bg-[#181a2c] px-5 pb-6 pt-12 text-white">
      <p className="text-center text-xs text-white/60">Point your camera at the table code</p>
      <div className="relative mx-auto mt-8 grid aspect-square w-full place-items-center rounded-3xl bg-white/5">
        {(
          [
            "left-3 top-3 border-l-2 border-t-2 rounded-tl-xl",
            "right-3 top-3 border-r-2 border-t-2 rounded-tr-xl",
            "left-3 bottom-3 border-l-2 border-b-2 rounded-bl-xl",
            "right-3 bottom-3 border-r-2 border-b-2 rounded-br-xl",
          ] as const
        ).map((c) => (
          <span key={c} className={`absolute h-7 w-7 border-[#c35128] ${c}`} />
        ))}
        <QrCode className="h-24 w-24 text-white/90" strokeWidth={1.2} />
        <span className="zt-scan absolute inset-x-6 h-0.5 rounded-full bg-ember shadow-[0_0_18px_3px_rgba(47,164,109,0.65)]" />
      </div>
      <div className="mt-auto rounded-2xl bg-white/10 p-4 text-center backdrop-blur">
        <p className="text-[11px] text-white/60">Table detected</p>
        <p className="mt-0.5 font-display text-lg font-bold">Table 12 · Opening menu</p>
      </div>
    </div>
  );
}

export function MenuScreen() {
  const items = [
    { n: "Flat white", d: "Double shot, silky milk", p: "4.20" },
    { n: "Cardamom bun", d: "Baked this morning", p: "3.60" },
    { n: "Halloumi toastie", d: "Chilli honey, sourdough", p: "8.90" },
    { n: "Iced hibiscus tea", d: "Lime, mint", p: "4.80" },
  ];
  return (
    <div className="flex h-full flex-col bg-[#f3faf6] px-4 pb-4 pt-12 text-[#16382b]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] text-[#16382b]/60">Table 12</p>
          <p className="font-display text-base font-bold">Morning menu</p>
        </div>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-ember/10 text-ember">
          <Coffee className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-4 flex gap-1.5 text-[10px] font-semibold">
        <span className="rounded-full bg-[#16382b] px-3 py-1 text-white">All</span>
        <span className="rounded-full bg-[#16382b]/10 px-3 py-1">Coffee</span>
        <span className="rounded-full bg-[#16382b]/10 px-3 py-1">Bakery</span>
      </div>
      <div className="mt-4 space-y-2.5">
        {items.map((i) => (
          <div key={i.n} className="flex items-center gap-3 rounded-2xl bg-[#fbfefd] p-2.5">
            <div className="h-12 w-12 shrink-0 rounded-xl bg-gradient-to-br from-[#c35128]/30 to-amber-400/30" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{i.n}</p>
              <p className="truncate text-[10px] text-[#16382b]/60">{i.d}</p>
              <p className="mt-0.5 text-[11px] font-bold">${i.p}</p>
            </div>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#16382b] text-sm leading-none text-white">
              +
            </span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between rounded-full bg-[#16382b] px-4 py-3 text-white">
        <span className="text-xs font-semibold">2 items</span>
        <span className="text-xs font-bold">Place order · $7.80</span>
      </div>
    </div>
  );
}

export function TrackScreen() {
  const steps = [
    { l: "Received", t: "12:04", done: true },
    { l: "Cooking", t: "12:06", done: true },
    { l: "Ready", t: "~3 min", done: false },
  ];
  return (
    <div className="flex h-full flex-col bg-[#f3faf6] px-5 pb-6 pt-12 text-[#16382b]">
      <p className="text-[10px] text-[#16382b]/60">Order #204 · Table 12</p>
      <p className="mt-1 font-display text-2xl font-extrabold leading-tight">
        Your food is on the pan.
      </p>
      <div className="relative mx-auto mt-8 grid h-32 w-32 place-items-center">
        <span className="zt-ring absolute inset-0 rounded-full border-2 border-[#c35128]/40" />
        <span
          className="zt-ring absolute inset-0 rounded-full border-2 border-[#c35128]/40"
          style={{ animationDelay: "1s" }}
        />
        <span className="grid h-20 w-20 place-items-center rounded-full bg-ember text-white shadow-lg">
          <Flame className="h-9 w-9" />
        </span>
      </div>
      <ol className="mt-8 space-y-4">
        {steps.map((s) => (
          <li key={s.l} className="flex items-center gap-3">
            <span
              className={`grid h-7 w-7 place-items-center rounded-full ${s.done ? "bg-ember text-white" : "border border-[#16382b]/20 bg-[#16382b]/5"}`}
            >
              {s.done ? <Check className="h-4 w-4" /> : null}
            </span>
            <span className={`flex-1 text-sm font-semibold ${s.done ? "" : "text-[#16382b]/50"}`}>
              {s.l}
            </span>
            <span className="text-[11px] text-[#16382b]/55">{s.t}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
