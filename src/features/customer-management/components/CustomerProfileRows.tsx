import { Bell, ChevronRight, Download } from "lucide-react";
import { usePwa } from "@/features/pwa/hooks/usePwa";
import { useState } from "react";

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-2xl p-3 text-center">
      <p className="font-display text-2xl text-foreground">{value}</p>
      <p className="mt-0.5 text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
    </div>
  );
}

export function Row({ icon: Icon, label }: { icon: typeof Bell; label: string }) {
  return (
    <button className="flex w-full items-center gap-3 p-4 text-left">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <span className="flex-1 text-sm text-foreground">{label}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </button>
  );
}

export function InstallAppRow() {
  const { isInstallable, isInstalled, isStandalone, platform, promptInstall } = usePwa();
  const [showIosHint, setShowIosHint] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installed, setInstalled] = useState(false);

  if (installed || isInstalled || isStandalone || !isInstallable) return null;

  async function handleClick() {
    if (platform === "ios") {
      setShowIosHint((v) => !v);
      return;
    }
    setInstalling(true);
    try {
      if (await promptInstall()) setInstalled(true);
    } finally {
      setInstalling(false);
    }
  }

  return (
    <div>
      <button
        onClick={handleClick}
        disabled={installing}
        className="flex w-full items-center gap-3 p-4 text-left"
      >
        <Download className="h-4 w-4 text-muted-foreground" />
        <span className="flex-1 text-sm text-foreground">
          {installing ? "Installing…" : "Download app"}
        </span>
        <ChevronRight className="h-4 w-4 text-muted-foreground rotate-90" />
      </button>
      {platform === "ios" && showIosHint && (
        <p className="px-4 pb-4 -mt-1 text-xs leading-relaxed text-muted-foreground">
          In Safari, tap the <span className="font-medium text-foreground">Share</span> icon, then{" "}
          <span className="font-medium text-foreground">Add to Home Screen</span>.
        </p>
      )}
    </div>
  );
}
