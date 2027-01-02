import { useRef } from "react";
import { ImageUploader } from "@/shared/components/image-uploader";

export function OfferBannerField({
  merchantId,
  campaignId,
  currentUrl,
  onChange,
  disabled,
}: {
  merchantId: string;
  campaignId?: number;
  currentUrl: string;
  onChange: (url: string) => void;
  disabled?: boolean;
}) {
  const draftId = useRef(`draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const storagePath = `${merchantId || "merchant"}/offer-${campaignId ?? draftId.current}`;

  return (
    <ImageUploader
      preset="offer"
      bucket="offer-images"
      storagePath={storagePath}
      currentUrl={currentUrl}
      onUpload={onChange}
      onClear={() => onChange("")}
      label="Offer banner"
      hint="Shown on Discover and the offer page. Recommended 1200 × 900 px (4:3)."
      aspectClass="aspect-[4/3]"
      disabled={disabled}
    />
  );
}
