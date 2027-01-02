import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { JoinedMerchantsSection } from "@/features/dashboard/JoinedMerchantsSection";

export function CustomerMerchantsPage() {
  return (
    <MobileShell>
      <TopBar title="Your cafés" />
      <div className="px-5 pb-10 pt-2">
        <JoinedMerchantsSection />
      </div>
    </MobileShell>
  );
}
