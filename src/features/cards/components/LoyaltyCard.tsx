import { useState } from "react";
import { Flame, Wifi } from "lucide-react";
import type { MembershipCard } from "@/shared/types/api.types";
import simImg from "@/assets/sim.png";
import "./membership-wallet.css";

function MerchantMark({ logo, name }: { logo?: string | null; name: string }) {
  const [failed, setFailed] = useState<string>();
  return (
    <span className="wallet-mark">
      {logo && failed !== logo ? (
        <img
          src={logo}
          alt=""
          className="size-full object-cover"
          loading="lazy"
          onError={() => setFailed(logo)}
        />
      ) : (
        name.trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}

export function LoyaltyCard({ card }: { card: MembershipCard }) {
  const { merchant, wallet, membership, card_design: design } = card;
  const name = merchant.name || "Zentro";
  const points = (wallet.points_balance ?? 0).toLocaleString();
  const primary = design?.primary_color || "#185e48";
  const secondary = design?.secondary_color || "#082e29";
  const image = design?.background_image?.trim();
  const gradient = `linear-gradient(120deg,${primary},${secondary})`;
  const darkText = design?.text_mode === "dark";

  return (
    <span className="wallet-card">
      <span
        className="wallet-face"
        style={{ background: gradient, color: darkText ? "#16241e" : "#fff" }}
      >
        {image && (
          <img
            src={image}
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-10 size-full object-cover"
            style={{ opacity: design?.show_color_overlay === false ? 1 : 0.2 }}
          />
        )}
        {!image && (
          <svg
            className="absolute inset-0 -z-10 size-full"
            viewBox="0 0 480 300"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden="true"
          >
            <g
              transform="rotate(-32 365 206)"
              stroke="currentColor"
              strokeWidth=".85"
              opacity=".19"
            >
              {Array.from({ length: 23 }, (_, i) => (
                <ellipse
                  key={i}
                  cx={368 + i * 3.8}
                  cy={260 + i * 2.7}
                  rx={245 - i * 4}
                  ry={94 + i * 3}
                />
              ))}
            </g>
            <circle cx="418" cy="12" r="147" fill="currentColor" opacity=".04" />
          </svg>
        )}
        <span className="flex min-w-0 items-center gap-[2.5cqw]">
          <MerchantMark logo={design?.logo || merchant.logo} name={name} />
          <span className="min-w-0 flex-1">
            <span className="wallet-caption">{design?.card_title || "Membership"}</span>
            <span
              className="mt-[.6cqw] block truncate text-[5cqw] leading-tight font-bold tracking-tight"
              title={name}
            >
              {name}
            </span>
          </span>
          <span className="inline-flex max-w-[30%] shrink-0 items-center gap-[1.5cqw] rounded-full border border-current/15 bg-current/10 px-[2.8cqw] py-[1.6cqw] text-[max(10px,3cqw)] font-bold tracking-wider uppercase">
            <span
              className="size-[1.7cqw] rounded-full bg-current"
              style={{
                backgroundColor: design?.accent_color || (darkText ? "#8f5327" : "#ffda91"),
              }}
            />
            <span className="truncate">{wallet.tier || "Bronze"}</span>
          </span>
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className="min-w-0">
            <span className="wallet-caption">{design?.points_label || "Available points"}</span>
            <span
              className="mt-[1cqw] block leading-none font-bold tracking-[-.045em] tabular-nums"
              style={{ fontSize: `${Math.min(13.5, 96 / points.length)}cqw` }}
            >
              {points}
            </span>
          </span>
          <span aria-hidden="true" className="flex shrink-0 items-center gap-[3cqw]">
            <Wifi className="size-[7cqw] -rotate-90 opacity-80" strokeWidth={1.6} />
            <span className="size-[10cqw] overflow-hidden">
              <img src={simImg} alt="" className="size-full scale-[2] object-contain" />
            </span>
          </span>
        </span>
        <span className="flex min-w-0 items-end justify-between gap-2">
          <span className="min-w-0">
            <span className="wallet-caption">{design?.membership_label || "Member"}</span>
            <span className="mt-[1cqw] block truncate font-mono text-[3.7cqw] tracking-[.12em]">
              {membership.membership_number_masked}
            </span>
          </span>
          {wallet.streak_days > 0 && (
            <span className="inline-flex shrink-0 items-center gap-[1cqw] rounded-full bg-current/10 px-[2cqw] py-[1.3cqw] text-[3.2cqw] font-semibold">
              <Flame className="size-[4cqw]" strokeWidth={2} aria-hidden="true" />
              {wallet.streak_days} day streak
            </span>
          )}
        </span>
      </span>
    </span>
  );
}
