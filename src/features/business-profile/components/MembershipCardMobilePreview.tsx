import { Wifi } from "lucide-react";
import simImg from "@/assets/sim.png";
import { type MerchantProfile, type MembershipCardDesign } from "@/shared/types/api.types";

type MembershipCardMobilePreviewProps = {
  cardDesign: Partial<MembershipCardDesign>;
  profile: MerchantProfile | null;
};

export function MembershipCardMobilePreview({
  cardDesign,
  profile,
}: MembershipCardMobilePreviewProps) {
  return (
    <div className="lg:hidden">
      <p className="mb-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground/70">
        Live Preview
      </p>
      <div
        className="relative w-full max-w-[320px] mx-auto overflow-hidden rounded-[20px] shadow-xl shadow-foreground/8"
        style={{
          aspectRatio: "1.586 / 1",
          background:
            cardDesign.background_image && cardDesign.background_image.trim()
              ? cardDesign.show_color_overlay !== false
                ? `linear-gradient(145deg, ${cardDesign.primary_color}cc 0%, ${cardDesign.secondary_color}cc 100%), url(${cardDesign.background_image})`
                : `url(${cardDesign.background_image})`
              : `linear-gradient(145deg, ${cardDesign.primary_color} 0%, ${cardDesign.secondary_color} 100%)`,
          backgroundSize: cardDesign.background_image ? "cover" : undefined,
          backgroundPosition: cardDesign.background_image ? "center" : undefined,
          color: cardDesign.text_mode === "light" ? "#ffffff" : "#1a1a1a",
        }}
      >
        {cardDesign.background_pattern === "dots" && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"} 1.5px, transparent 1.5px)`,
              backgroundSize: "16px 16px",
            }}
          />
        )}
        {cardDesign.background_pattern === "diamonds" && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(45deg, ${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"} 25%, transparent 25%, transparent 75%, ${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"} 75%), linear-gradient(45deg, ${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"} 25%, transparent 25%, transparent 75%, ${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"} 75%)`,
              backgroundSize: "24px 24px",
              backgroundPosition: "0 0, 12px 12px",
            }}
          />
        )}
        {cardDesign.background_pattern === "geometric" && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 30px, ${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"} 30px, ${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"} 31px), repeating-linear-gradient(90deg, transparent, transparent 30px, ${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"} 30px, ${cardDesign.text_mode === "light" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"} 31px)`,
            }}
          />
        )}
        <img
          src={simImg}
          alt=""
          className="pointer-events-none absolute right-4 top-1/2 h-14 w-16 -translate-y-1/2 object-contain"
          style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.25))" }}
        />
        <Wifi
          className="pointer-events-none absolute right-[78px] top-1/2 h-5 w-5 -translate-y-1/2 -rotate-90"
          strokeWidth={1.8}
          style={{
            color: cardDesign.text_mode === "light" ? "#ffffff" : "#1a1a1a",
            opacity: 0.5,
          }}
        />
        <div className="relative flex h-full flex-col p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[8px] uppercase tracking-[0.22em] opacity-45">
                {cardDesign.card_title || "Membership"}
              </p>
              <p className="mt-0.5 font-display text-lg leading-tight">
                {profile?.business_name || "Your Store"}
              </p>
            </div>
            <span
              className="mt-0.5 shrink-0 rounded-full px-2.5 py-1 text-[8px] font-semibold uppercase tracking-widest"
              style={{ background: "rgba(255,255,255,0.15)" }}
            >
              Bronze
            </span>
          </div>
          <div className="relative mt-3">
            <p className="text-[8px] uppercase tracking-[0.22em] opacity-45">
              {cardDesign.points_label || "POINTS"}
            </p>
            <p
              className="font-display text-[40px] leading-none tracking-tight"
              style={{ letterSpacing: "-0.03em", color: cardDesign.accent_color }}
            >
              0
            </p>
          </div>
          <div
            className="relative mt-2 h-1 overflow-hidden rounded-full"
            style={{ background: "rgba(255,255,255,0.15)" }}
          >
            <div
              className="h-full w-1/4 rounded-full"
              style={{ background: "rgba(255,255,255,0.4)" }}
            />
          </div>
          <div className="relative mt-auto flex items-end justify-between">
            <div>
              <p className="text-[8px] uppercase tracking-widest opacity-35">
                {cardDesign.membership_label || "MEMBER"}
              </p>
              {cardDesign.show_joined_date && (
                <p className="mt-0.5 font-mono text-[10px] tracking-wider opacity-60">•••• ••••</p>
              )}
            </div>
            <p className="text-right text-[7px] opacity-25 tracking-wide">Powered by Zentro</p>
          </div>
        </div>
      </div>
    </div>
  );
}
