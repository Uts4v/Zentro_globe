import { X, ImageIcon } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import type { RefObject } from "react";
import { type ImgStatus } from "./MerchantMenuPresentation";

type MenuItemPhotoProps = {
  handleImgDrop: (e: React.DragEvent) => void;
  imgPreviewUrl: string | null;
  imgUploading: boolean;
  imgState: ImgStatus;
  imgInputRef: RefObject<HTMLInputElement | null>;
  handleImgInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  saving: boolean;
  merchantId: string | null;
  clearImage: () => void;
};

export function MenuItemPhoto({
  handleImgDrop,
  imgPreviewUrl,
  imgUploading,
  imgState,
  imgInputRef,
  handleImgInputChange,
  saving,
  merchantId,
  clearImage,
}: MenuItemPhotoProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-2.5"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleImgDrop}
    >
      <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-primary">
        {imgPreviewUrl ? (
          <img src={imgPreviewUrl} alt="Item preview" className="size-full object-cover" />
        ) : (
          <ImageIcon className="size-5" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 grow basis-28">
        <p className="text-sm font-semibold">Item photo</p>
        <p role="status" className="text-xs text-muted-foreground">
          {imgUploading ? "Preparing photo…" : "Optional · JPG, PNG or WebP"}
        </p>
        {imgState.status === "error" && (
          <p role="alert" className="wrap-break-word text-xs text-destructive">
            {imgState.error}
          </p>
        )}
      </div>
      <input
        ref={imgInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={handleImgInputChange}
        disabled={imgUploading || saving}
      />
      <div className="flex gap-1">
        <Button
          type="button"
          variant="outline"
          className="px-2 text-xs"
          disabled={!merchantId || imgUploading || saving}
          onClick={() => imgInputRef.current?.click()}
        >
          {imgPreviewUrl ? "Change photo" : "Add photo"}
        </Button>
        {imgPreviewUrl && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Remove photo"
            disabled={imgUploading || saving}
            onClick={clearImage}
          >
            <X />
          </Button>
        )}
      </div>
    </div>
  );
}
