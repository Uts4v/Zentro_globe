import { useState, useEffect, useRef } from "react";
import { Loader2, Check, X, ImageIcon, Upload } from "lucide-react";
import { optimizeImage } from "@/shared/lib/image-optimize";
import { uploadImage } from "@/shared/lib/image-upload";

type ImgStatus =
  | { status: "idle" }
  | { status: "processing" }
  | { status: "uploading"; previewUrl: string }
  | { status: "done"; previewUrl: string }
  | { status: "error"; error: string };

export function InlineImageUploader({
  label,
  hint,
  currentUrl,
  onUpload,
  onClear,
  aspectClass = "aspect-video",
  shape = "square",
  disabled = false,
  merchantId,
  bucket,
  storagePath,
  preset,
}: {
  label: string;
  hint?: string;
  currentUrl?: string | null;
  onUpload: (url: string) => void;
  onClear: () => void;
  aspectClass?: string;
  shape?: "square" | "circle";
  disabled?: boolean;
  merchantId: string;
  bucket: string;
  storagePath: string;
  preset: "logo" | "banner" | "profile" | "product";
}) {
  const [imgState, setImgState] = useState<ImgStatus>(
    currentUrl ? { status: "done", previewUrl: currentUrl } : { status: "idle" },
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentUrl && imgState.status === "idle") {
      setImgState({ status: "done", previewUrl: currentUrl });
    }
  }, [currentUrl]);

  const imgUploading = imgState.status === "processing" || imgState.status === "uploading";
  const displayUrl =
    imgState.status === "uploading" || imgState.status === "done"
      ? imgState.previewUrl
      : currentUrl || null;
  const radiusCls = shape === "circle" ? "rounded-full" : "rounded-2xl";

  async function handleFile(file: File) {
    setImgState({ status: "processing" });
    let optimized;
    try {
      optimized = await optimizeImage(file, preset);
    } catch (err: any) {
      setImgState({ status: "error", error: err.message ?? "Could not process image." });
      return;
    }
    setImgState({ status: "uploading", previewUrl: optimized.previewUrl });
    try {
      const { publicUrl } = await uploadImage(file, preset, bucket, storagePath);
      setImgState({ status: "done", previewUrl: optimized.previewUrl });
      onUpload(publicUrl);
    } catch (err: any) {
      setImgState({ status: "error", error: err.message ?? "Upload failed." });
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  function handleClear() {
    setImgState({ status: "idle" });
    onClear();
  }

  return (
    <div className="space-y-2">
      <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={handleInputChange}
        disabled={disabled || imgUploading}
      />
      <div
        className={`relative ${aspectClass} w-full overflow-hidden border-2 border-dashed transition-colors
          ${radiusCls}
          ${disabled || imgUploading ? "cursor-wait" : "cursor-pointer hover:border-ink/40"}
          ${imgState.status === "error" ? "border-rose-400" : ""}
          ${imgState.status === "done" ? "border-emerald-400" : "border-border"}
        `}
        onClick={() => !disabled && !imgUploading && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        {displayUrl ? (
          <img src={displayUrl} alt={label} className={`h-full w-full object-cover ${radiusCls}`} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-mist p-4 text-center">
            <ImageIcon className="h-6 w-6 text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground">{hint ?? "Click or drag to upload"}</p>
            <p className="text-[10px] text-muted-foreground/60">JPG · PNG · WebP · max 5 MB</p>
          </div>
        )}
        {imgUploading && (
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 ${radiusCls}`}
          >
            <Loader2 className="h-7 w-7 animate-spin text-white" />
            <p className="text-xs font-medium text-white">
              {imgState.status === "processing" ? "Optimising…" : "Uploading…"}
            </p>
          </div>
        )}
        {imgState.status === "done" && (
          <div className="absolute bottom-2 right-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 shadow">
              <Check className="h-3.5 w-3.5 text-white" />
            </span>
          </div>
        )}
        {displayUrl && !imgUploading && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleClear();
            }}
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="flex min-h-[18px] items-center justify-between">
        {imgState.status === "error" && <p className="text-xs text-rose-500">{imgState.error}</p>}
        {imgState.status === "done" && <p className="text-xs text-emerald-600">Saved ✓</p>}
        {displayUrl && !imgUploading && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] text-muted-foreground hover:border-ink hover:text-ink disabled:opacity-50"
          >
            <Upload className="h-3 w-3" /> Change
          </button>
        )}
      </div>
    </div>
  );
}
