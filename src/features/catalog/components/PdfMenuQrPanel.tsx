import type { PdfMenuInfo } from "../api/pdf-menu";
import { Download, QrCode, ExternalLink, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

type PdfMenuQrPanelProps = {
  info: PdfMenuInfo | null;
  pageUrl: string;
  handleDownloadQR: () => Promise<void>;
  handleCopyUrl: () => Promise<void>;
};

export function PdfMenuQrPanel({
  info,
  pageUrl,
  handleDownloadQR,
  handleCopyUrl,
}: PdfMenuQrPanelProps) {
  return (
    <div className="mt-6 rounded-3xl border border-border bg-card p-6">
      <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
        <QrCode className="h-4 w-4 text-ember" />
        Customer QR code
      </h2>
      {info?.has_pdf ? (
        <>
          <p className="mt-1 text-xs text-muted-foreground">
            Print this QR code and place it on tables, at the counter, or on your window — customers
            scan it and see your PDF menu instantly.
          </p>

          <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <div id="pdf-menu-qr" className="rounded-2xl border border-border bg-white p-4">
              <QRCodeSVG value={pageUrl} size={240} />
            </div>
            <div className="flex flex-col gap-2">
              <a
                href={pageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-mist"
              >
                <ExternalLink className="h-4 w-4" />
                Open menu page
              </a>
              <button
                onClick={handleDownloadQR}
                className="inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-sm font-medium text-background transition-colors hover:opacity-90"
              >
                <Download className="h-4 w-4" />
                Download QR
              </button>
              <button
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-mist"
              >
                <Copy className="h-4 w-4" />
                Copy link
              </button>
            </div>
          </div>

          <p className="mt-4 rounded-xl bg-mist px-3 py-2 text-[11px] break-all text-muted-foreground">
            {pageUrl}
          </p>
        </>
      ) : (
        <div className="mt-4 rounded-2xl bg-mist px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            Upload a PDF menu above to unlock your QR code.
          </p>
        </div>
      )}
    </div>
  );
}
