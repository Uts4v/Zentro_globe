// C:\Users\ACER\Desktop\NTE Loyalty\zentro-glow-loyalty\src\features\customer-management\pages\CustomerProfilePage.tsx
import { Link, useNavigate } from "@tanstack/react-router";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { ThemeToggle } from "@/shared/components/ThemeToggle";
import { useAuth } from "@/shared/lib/auth";
import { Settings, Bell, Ticket, CreditCard, ChevronRight, LogOut, Loader2, ArrowLeftRight, KeyRound } from "lucide-react";
import { customerApi } from "@/features/customer-management/api/customer";
import { orderApi } from "@/features/transactions/api/orders";
import { type Order, type CustomerProfile } from "@/shared/types/api.types";

import { ChangePasswordDialog } from "@/features/auth/components/ChangePasswordDialog";
import { useState, useEffect } from "react";
import { Stat, InstallAppRow, Row } from "../components/CustomerProfileRows";

export function CustomerProfilePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      customerApi
        .profile()
        .then(setCustomerProfile)
        .catch(() => {}),
      orderApi
        .myOrders()
        .then(setOrders)
        .catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/auth", search: {} as any });
  };

  const displayName = customerProfile?.full_name || user?.first_name || "Guest";
  const displayTier = customerProfile?.tier || "Bronze";
  const displayPoints = customerProfile?.loyalty_points ?? 0;
  const displayStreak = customerProfile?.streak_days ?? 0;
  const displayVisits = customerProfile?.total_orders ?? 0;

  return (
    <MobileShell>
      <TopBar />
      <section className="px-5">
        <div className="glass-strong flex items-center gap-4 rounded-3xl p-5">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl gradient-ember text-3xl text-white shadow-ember">
            ✨
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              {displayTier} tier
            </p>
            <h1 className="font-display truncate text-3xl text-foreground">{displayName}</h1>
            <p className="text-xs text-muted-foreground">Zentro member</p>
          </div>
        </div>
      </section>

      <section className="mt-4 grid grid-cols-3 gap-2 px-5">
        <Stat label="Points" value={displayPoints.toLocaleString()} />
        <Stat label="Streak" value={`${displayStreak}d`} />
        <Stat label="Visits" value={String(displayVisits)} />
      </section>

      <section className="mt-3 px-5">
        <div className="glass rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
              Your transfer code
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-foreground tracking-[0.15em]">
              {user?.customer_profile?.transfer_code ?? customerProfile?.transfer_code ?? "—"}
            </p>
          </div>
          <Link
            to="/transfers"
            search={{ code: undefined }}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-medium text-primary-foreground"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Transfer points
          </Link>
        </div>
      </section>

      <section className="mt-6 px-5">
        <h2 className="mb-3 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          Recent orders
        </h2>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : orders.length === 0 ? (
          <div className="glass-strong rounded-3xl p-6 text-center">
            <p className="text-sm text-muted-foreground">
              No orders yet. Start by visiting a store!
            </p>
          </div>
        ) : (
          <div className="glass-strong divide-y divide-border rounded-3xl">
            {orders.slice(0, 5).map((o) => (
              <Link
                key={o.id}
                to="/orders/$id"
                params={{ id: String(o.id) }}
                className="flex items-center gap-3 p-4"
              >
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist text-lg">
                  ☕
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">Order #{o.id}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {o.items?.length ?? o.order_items?.length ?? 0} items · {o.status}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-base text-foreground">
                    NPR {parseFloat(o.total_amount).toLocaleString()}
                  </p>
                  <p className="text-[10px] text-ember">+{o.points_earned} pts</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6 px-5">
        <div className="glass-strong divide-y divide-border rounded-3xl">
          <InstallAppRow />
          <Link to="/offers/mine" className="block">
            <Row icon={Ticket} label="My Offers" />
          </Link>
          <Link to="/notifications" className="block">
            <Row icon={Bell} label="Notifications" />
          </Link>
          <button
            onClick={() => setChangePasswordOpen(true)}
            className="flex w-full items-center gap-3 p-4 text-left"
          >
            <KeyRound className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1 text-sm text-foreground">Change password</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
          <Row icon={CreditCard} label="Payment methods" />
          <div className="flex items-center gap-3 p-4">
            <Settings className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1 text-sm text-foreground">Appearance</span>
            <ThemeToggle />
          </div>
          <button onClick={handleSignOut} className="flex w-full items-center gap-3 p-4 text-left">
            <LogOut className="h-4 w-4 text-destructive" />
            <span className="flex-1 text-sm text-destructive">Sign out</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      </section>

      <ChangePasswordDialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
    </MobileShell>
  );
}
