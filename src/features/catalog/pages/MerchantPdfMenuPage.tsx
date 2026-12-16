import { useMerchantPdfMenu } from "../hooks/useMerchantPdfMenu";
import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";

import { pdfMenuApi } from "@/features/catalog/api/pdf-menu";
import { useAuth } from "@/shared/lib/auth";
import { toast } from "sonner";
import { MerchantModal } from "@/shared/components/MerchantModal";
import { Button } from "@/shared/components/ui/button";
import { PdfMenuUploadPanel } from "../components/PdfMenuUploadPanel";
import { PdfMenuQrPanel } from "../components/PdfMenuQrPanel";

function showLoadError() {
  toast.error("Failed to load PDF menu info");
}

export function MerchantPdfMenuPage() {
  const { merchantProfile } = useAuth();
  const { info, setInfo, loading } = useMerchantPdfMenu(showLoadError);
  const [uploading, setUploading] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const removingRef = useRef(false);
  const [uploadingProgress, setUploadingProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pageUrl =
    info?.pdf_menu_token && merchantProfile?.slug
      ? `${window.location.origin}/m/${encodeURIComponent(merchantProfile.slug)}/pdf-menu/${info.pdf_menu_token}`
      : (info?.pdf_menu_page_url ?? "");

  async function handleUpload(file: File) {
    if (file.type !== "application/pdf") {
      toast.error("Only PDF files are allowed");
      return;
    }
    setUploading(true);
    setUploadingProgress(0);
    try {
      const progressTimer = setInterval(() => {
        setUploadingProgress((p) => Math.min(95, p + 10));
      }, 200);
      const data = await pdfMenuApi.upload(file);
      clearInterval(progressTimer);
      setUploadingProgress(100);
      setInfo(data);
      toast.success("PDF menu uploaded!");
    } catch (e: unknown) {
      toast.error((e as { message?: string } | null)?.message || "Failed to upload PDF menu");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleRemove() {
    if (removingRef.current) return;
    removingRef.current = true;
    setRemoving(true);
    try {
      const data = await pdfMenuApi.remove();
      setInfo(data);
      toast.success("PDF menu removed");
    } catch (e: unknown) {
      toast.error((e as { message?: string } | null)?.message || "Failed to remove PDF menu");
    } finally {
      removingRef.current = false;
      setRemoving(false);
      setConfirmRemove(false);
    }
  }

  async function handleDownloadQR() {
    if (!pageUrl) return;
    const svgEl = document.getElementById("pdf-menu-qr")?.querySelector("svg");
    if (!svgEl) return;
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.onload = () => {
      canvas.width = 400;
      canvas.height = 500;
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 400, 500);
        const qrSize = 320;
        ctx.drawImage(img, (400 - qrSize) / 2, 60, qrSize, qrSize);
        ctx.fillStyle = "#000000";
        ctx.font = "bold 28px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Scan to view menu", 200, 410);
        ctx.font = "18px system-ui, sans-serif";
        ctx.fillStyle = "#555555";
        ctx.fillText(pageUrl, 200, 445);
      }
      const link = document.createElement("a");
      link.download = "pdf-menu-qr.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgData)}`;
  }

  async function handleCopyUrl() {
    if (!pageUrl) return;
    try {
      await navigator.clipboard.writeText(pageUrl);
      toast.success("Menu link copied");
    } catch {
      toast.error("Could not copy link");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const hasPdf = !!info?.has_pdf && !!info?.pdf_url;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-foreground">PDF Menu</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload your menu as a PDF and give customers a printable, high-quality menu through a QR
            code — no app or login required.
          </p>
        </div>
      </div>

      {/* Upload / replace card */}
      <PdfMenuUploadPanel
        hasPdf={hasPdf}
        uploading={uploading}
        fileInputRef={fileInputRef}
        handleUpload={handleUpload}
        uploadingProgress={uploadingProgress}
        onRemove={() => setConfirmRemove(true)}
      />

      {/* QR code card */}
      <PdfMenuQrPanel
        info={info}
        pageUrl={pageUrl}
        handleDownloadQR={handleDownloadQR}
        handleCopyUrl={handleCopyUrl}
      />
      <MerchantModal
        isOpen={confirmRemove}
        onClose={() => {
          if (!removingRef.current) setConfirmRemove(false);
        }}
        title="Remove this PDF menu?"
        description="The QR code will no longer show a menu."
        size="max-w-sm"
        dismissible={!removing}
        closeOnBackdrop={false}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmRemove(false)} disabled={removing}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleRemove} disabled={removing}>
            {removing ? "Removing…" : "Remove PDF"}
          </Button>
        </div>
      </MerchantModal>
    </div>
  );
}
