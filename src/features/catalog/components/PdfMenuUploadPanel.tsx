import { FileText, UploadCloud, Trash2, CheckCircle2 } from "lucide-react";
import type { RefObject } from "react";

type PdfMenuUploadPanelProps = {
  hasPdf: boolean;
  uploading: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handleUpload: (file: File) => Promise<void>;
  uploadingProgress: number;
  handleRemove: () => Promise<void>;
};

export function PdfMenuUploadPanel({
  hasPdf,
  uploading,
  fileInputRef,
  handleUpload,
  uploadingProgress,
  handleRemove,
}: PdfMenuUploadPanelProps) {
  return (
    <div className="mt-6 rounded-3xl border border-border bg-card p-6">
      <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
        <FileText className="h-4 w-4 text-ember" />
        {hasPdf ? "Replace your PDF menu" : "Upload your PDF menu"}
      </h2>

      <label
        htmlFor="pdf-menu-file"
        className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-mist/50 px-6 py-10 text-center transition-colors hover:border-ember/40 hover:bg-mist"
      >
        <UploadCloud className="h-8 w-8 text-muted-foreground" />
        <span className="text-sm font-medium text-foreground">
          {uploading ? "Uploading..." : "Click to choose a PDF file"}
        </span>
        <span className="text-xs text-muted-foreground">
          .pdf up to 10MB — your full menu with prices, photos and offers.
        </span>
        <input
          id="pdf-menu-file"
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleUpload(f);
          }}
        />
      </label>

      {uploading && (
        <div className="mt-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-ember transition-all duration-300"
              style={{ width: `${uploadingProgress}%` }}
            />
          </div>
          <p className="mt-1 text-right text-xs text-muted-foreground">{uploadingProgress}%</p>
        </div>
      )}

      {hasPdf && (
        <>
          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>PDF menu is live and ready to scan</span>
          </div>
          <button
            onClick={handleRemove}
            disabled={uploading}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove PDF menu
          </button>
        </>
      )}
    </div>
  );
}
