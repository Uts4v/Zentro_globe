import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { uploadMerchantGalleryPhoto } from "@/shared/lib/image-upload";
import type { MerchantPhoto } from "@/shared/types/api.types";

const MAX_PHOTOS = 8;

function PhotoTile({
  photo,
  index,
  total,
  busy,
  onMove,
  onRemove,
  onCaption,
}: {
  photo: MerchantPhoto;
  index: number;
  total: number;
  busy: boolean;
  onMove: (index: number, delta: number) => void;
  onRemove: (photo: MerchantPhoto) => void;
  onCaption: (photo: MerchantPhoto, caption: string) => void;
}) {
  const [caption, setCaption] = useState(photo.caption ?? "");

  useEffect(() => {
    setCaption(photo.caption ?? "");
  }, [photo.caption]);

  function saveCaption() {
    const next = caption.trim();
    if (next !== (photo.caption ?? "")) onCaption(photo, next);
  }

  return (
    <div className="group overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-mist">
        <img
          src={photo.image_url}
          alt={photo.caption || "Store photo"}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        {index === 0 && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink-contrast/85 px-2 py-1 text-[10px] font-semibold text-primary-foreground backdrop-blur">
            <Star className="h-3 w-3 fill-current" /> Cover
          </span>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-black/40">
            <Loader2 className="h-5 w-5 animate-spin text-white" />
          </div>
        )}
      </div>
      <div className="space-y-2 p-3">
        <input
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          onBlur={saveCaption}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
          maxLength={120}
          disabled={busy}
          placeholder="Add a caption…"
          aria-label={`Caption for photo ${index + 1}`}
          className="h-9 w-full rounded-xl bg-mist px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:ring-2 focus:ring-ember/30"
        />
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onMove(index, -1)}
              disabled={busy || index === 0}
              aria-label={index === 1 ? "Make cover photo" : "Move photo earlier"}
              title={index === 1 ? "Make cover photo" : "Move earlier"}
              className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-mist hover:text-foreground disabled:opacity-35"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onMove(index, 1)}
              disabled={busy || index === total - 1}
              aria-label="Move photo later"
              title="Move later"
              className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-mist hover:text-foreground disabled:opacity-35"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onRemove(photo)}
            disabled={busy}
            aria-label="Delete photo"
            className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 dark:hover:bg-rose-950/30"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function MerchantGalleryManager({ merchantId }: { merchantId: string }) {
  const [photos, setPhotos] = useState<MerchantPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!merchantId) return;
    setLoading(true);
    try {
      setPhotos(await merchantApi.photos());
    } catch {
      toast.error("Couldn't load your store photos.");
    } finally {
      setLoading(false);
    }
  }, [merchantId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      toast.error(`You can add up to ${MAX_PHOTOS} store photos.`);
      return;
    }
    const chosen = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      toast.info(`Only ${remaining} more photo${remaining === 1 ? "" : "s"} can be added.`);
    }
    setUploading(true);
    for (let i = 0; i < chosen.length; i++) {
      try {
        const { publicUrl } = await uploadMerchantGalleryPhoto(
          chosen[i],
          merchantId,
          Date.now() + i,
        );
        const created = await merchantApi.addPhoto({ image_url: publicUrl });
        setPhotos((prev) => [...prev, created]);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Couldn't upload that photo.");
      }
    }
    setUploading(false);
  }

  async function movePhoto(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    setBusyId(next[target]?.id ?? null);
    try {
      const saved = await merchantApi.reorderPhotos(next.map((p) => p.id));
      setPhotos(saved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't reorder photos.");
    } finally {
      setBusyId(null);
    }
  }

  async function updateCaption(photo: MerchantPhoto, caption: string) {
    setBusyId(photo.id);
    try {
      const saved = await merchantApi.updatePhoto(photo.id, { caption });
      setPhotos((prev) => prev.map((p) => (p.id === photo.id ? saved : p)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the caption.");
    } finally {
      setBusyId(null);
    }
  }

  async function removePhoto(photo: MerchantPhoto) {
    if (!window.confirm("Delete this store photo?")) return;
    setBusyId(photo.id);
    try {
      await merchantApi.removePhoto(photo.id);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      toast.success("Photo removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't remove the photo.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="glass-strong space-y-5 rounded-3xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-ink">Store photos</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Show customers your space, food and team. The first photo is the cover on Discover and
            your store page.
          </p>
        </div>
        <span className="rounded-full bg-mist px-3 py-1 text-xs font-medium text-muted-foreground">
          {photos.length}/{MAX_PHOTOS}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading photos…
        </div>
      ) : photos.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-mist/40 px-6 py-10 text-center transition-colors hover:border-ink/30 disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          ) : (
            <ImagePlus className="h-7 w-7 text-muted-foreground" />
          )}
          <span className="text-sm font-medium text-foreground">
            {uploading ? "Uploading…" : "Add your first store photo"}
          </span>
          <span className="text-xs text-muted-foreground">
            JPG, PNG or WebP · up to 5 MB · max {MAX_PHOTOS} photos
          </span>
        </button>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {photos.map((photo, index) => (
              <PhotoTile
                key={photo.id}
                photo={photo}
                index={index}
                total={photos.length}
                busy={busyId === photo.id}
                onMove={(i, delta) => void movePhoto(i, delta)}
                onRemove={(p) => void removePhoto(p)}
                onCaption={(p, caption) => void updateCaption(p, caption)}
              />
            ))}
          </div>
          {photos.length < MAX_PHOTOS && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-mist disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploading ? "Uploading…" : "Add more photos"}
            </button>
          )}
        </>
      )}
    </section>
  );
}
