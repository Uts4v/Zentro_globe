import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Send,
  Store,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { brandApi, type BrandInput } from "@/features/brands/api/brands";
import { BrandDetailsForm } from "@/features/brands/components/BrandDetailsForm";
import {
  brandFormFromOwned,
  emptyBrandForm,
  type BrandFormValues,
} from "@/features/brands/lib/brandForm";
import { BrandImageWithFallback } from "@/features/brands/components/BrandImage";
import { useAccess } from "@/features/team/access";
import { useAuth } from "@/shared/lib/auth";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import type {
  BrandDashboard,
  BrandIncomingInvitation,
  BrandManagedBranch,
  BrandMembership,
  BrandOutgoingInvitation,
} from "@/shared/types/api.types";

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}

function extractMerchantSlug(value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  try {
    if (/^https?:\/\//i.test(raw)) {
      const url = new URL(raw);
      const parts = url.pathname.split("/").filter(Boolean);
      const marker = parts.indexOf("m");
      const slug = marker >= 0 && parts[marker + 1] ? parts[marker + 1] : parts.at(-1);
      return decodeURIComponent(slug || "").toLowerCase();
    }
  } catch {
    // Fall through to path/plain-slug parsing.
  }
  const path = raw.split(/[?#]/)[0].replace(/\/+$/, "");
  const parts = path.split("/").filter(Boolean);
  const marker = parts.indexOf("m");
  const slug = marker >= 0 && parts[marker + 1] ? parts[marker + 1] : parts.at(-1);
  return decodeURIComponent(slug || "").toLowerCase();
}

function BranchThumb({
  name,
  src,
  className = "size-12 rounded-2xl",
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden bg-mist text-foreground ${className}`}
    >
      <BrandImageWithFallback
        src={src}
        alt=""
        className="h-full w-full object-cover"
        fallback={
          <span className="text-xs font-semibold">{name.slice(0, 2).toUpperCase() || "B"}</span>
        }
      />
    </span>
  );
}

function branchLocation(branch: { area?: string; city?: string; address?: string | null }): string {
  const areaCity = [branch.area, branch.city].filter(Boolean).join(", ");
  return areaCity || branch.address || "Location not set";
}

export function BrandManagementPage() {
  const { isStaff, isLoading: accessLoading } = useAccess();
  const { merchantProfile, refreshMerchantProfile } = useAuth();

  const [dashboard, setDashboard] = useState<BrandDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState<BrandFormValues>(emptyBrandForm);
  const [editForm, setEditForm] = useState<BrandFormValues>(emptyBrandForm);
  const [inviteInput, setInviteInput] = useState("");
  const [actionKey, setActionKey] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const editBrandIdRef = useRef<number | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await brandApi.dashboard();
      setDashboard(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load brand settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (accessLoading) return;
    if (isStaff) {
      setLoading(false);
      return;
    }
    void loadDashboard();
  }, [accessLoading, isStaff, loadDashboard]);

  useEffect(() => {
    const owned = dashboard?.owned_brand ?? null;
    if (owned && editBrandIdRef.current !== owned.id) {
      editBrandIdRef.current = owned.id;
      setEditForm(brandFormFromOwned(owned));
    } else if (!owned) {
      editBrandIdRef.current = null;
    }
  }, [dashboard?.owned_brand]);

  async function runAction(
    key: string,
    request: () => Promise<BrandDashboard>,
    successMessage?: string,
  ): Promise<BrandDashboard | null> {
    setActionKey(key);
    try {
      const data = await request();
      setDashboard(data);
      if (successMessage) toast.success(successMessage);
      return data;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
      return null;
    } finally {
      setActionKey(null);
    }
  }

  const handleCreate = async () => {
    if (!createForm.name.trim()) {
      toast.error("Enter a brand name.");
      return;
    }
    const payload: BrandInput = {
      name: createForm.name.trim(),
      slug: createForm.slug.trim() || undefined,
      description: createForm.description.trim(),
      logo_url: createForm.logo_url.trim(),
      banner_url: createForm.banner_url.trim(),
      theme_color: createForm.theme_color.trim(),
    };
    const data = await runAction("create", () => brandApi.create(payload), "Brand created");
    if (!data) return;
    setCreateForm(emptyBrandForm());
    if (data.owned_brand) {
      editBrandIdRef.current = data.owned_brand.id;
      setEditForm(brandFormFromOwned(data.owned_brand));
    }
    void refreshMerchantProfile();
  };

  const handleUpdate = async () => {
    if (!editForm.name.trim()) {
      toast.error("Enter a brand name.");
      return;
    }
    const payload: BrandInput = {
      name: editForm.name.trim(),
      slug: editForm.slug.trim(),
      description: editForm.description.trim(),
      logo_url: editForm.logo_url.trim(),
      banner_url: editForm.banner_url.trim(),
      theme_color: editForm.theme_color.trim(),
    };
    const data = await runAction("save-brand", () => brandApi.update(payload), "Brand updated");
    if (data?.owned_brand) {
      editBrandIdRef.current = data.owned_brand.id;
      setEditForm(brandFormFromOwned(data.owned_brand));
    }
  };

  const handleInvite = async () => {
    const merchantSlug = extractMerchantSlug(inviteInput);
    if (!merchantSlug) {
      toast.error("Enter a storefront link or slug.");
      return;
    }
    const data = await runAction(
      "invite",
      () => brandApi.inviteBranch(merchantSlug),
      "Invitation sent",
    );
    if (data) setInviteInput("");
  };

  const handleAccept = async (invitation: BrandIncomingInvitation) => {
    const data = await runAction(
      `accept-${invitation.id}`,
      () => brandApi.acceptInvite(invitation.id),
      `Joined ${invitation.brand.name}`,
    );
    if (data) void refreshMerchantProfile();
  };

  const handleDecline = async (invitation: BrandIncomingInvitation) => {
    await runAction(
      `decline-${invitation.id}`,
      () => brandApi.declineInvite(invitation.id),
      "Invitation declined",
    );
  };

  const handleLeave = async () => {
    const data = await runAction("leave", () => brandApi.leave(), "You left the brand");
    if (data) void refreshMerchantProfile();
  };

  const handleDelete = async () => {
    const data = await runAction("delete-brand", () => brandApi.remove(), "Brand deleted");
    if (data) {
      setCreateForm(emptyBrandForm());
      void refreshMerchantProfile();
    }
  };

  const askRemoveBranch = (branch: BrandManagedBranch) => {
    setConfirm({
      title: `Remove ${branch.business_name}?`,
      description:
        "This branch will be removed from your brand page and will become an independent storefront. Its menu, team and customer data stay intact.",
      confirmLabel: "Remove branch",
      destructive: true,
      onConfirm: () => {
        void runAction(
          `remove-${branch.id}`,
          () => brandApi.removeBranch(branch.id),
          "Branch removed",
        );
      },
    });
  };

  const askCancelInvite = (invitation: BrandOutgoingInvitation) => {
    void runAction(
      `cancel-${invitation.id}`,
      () => brandApi.cancelInvite(invitation.id),
      "Invitation cancelled",
    );
  };

  const askLeave = (brandName: string) => {
    setConfirm({
      title: `Leave ${brandName}?`,
      description:
        "Your storefront will be removed from this brand's public page and become an independent store again. Your menu, team and customer data stay with your storefront.",
      confirmLabel: "Leave brand",
      destructive: true,
      onConfirm: () => {
        void handleLeave();
      },
    });
  };

  const askDeleteBrand = (brandName: string) => {
    setConfirm({
      title: `Delete ${brandName}?`,
      description:
        "All branches will be unlinked and the public brand page will be removed. Branch storefronts keep their own menus, teams and customer data.",
      confirmLabel: "Delete brand",
      destructive: true,
      onConfirm: () => {
        void handleDelete();
      },
    });
  };

  if (accessLoading || loading) {
    return (
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading brand settings…
      </div>
    );
  }

  if (isStaff) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card px-6 py-12 text-center shadow-soft">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Lock className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold text-foreground">
          Owner-only page
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Brand &amp; branches can only be managed by the store owner. Switch back to the owner
          account to make changes.
        </p>
      </div>
    );
  }

  if (loadError || !dashboard) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card px-6 py-10 text-center shadow-soft">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Building2 className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold text-foreground">
          Couldn&apos;t load brand settings
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {loadError || "Check your connection and try again."}
        </p>
        <Button className="mt-5" onClick={() => void loadDashboard()}>
          Try again
        </Button>
      </div>
    );
  }

  const owned = dashboard.owned_brand;
  const membership = dashboard.current_brand;
  const incoming = dashboard.incoming_invitations;
  const pending = owned?.pending_invitations ?? [];
  const disabledAll = actionKey !== null;
  const merchantId = String(merchantProfile?.id ?? "brand");

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
            <Building2 className="size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Team &amp; settings
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Brand &amp; branches
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Group your storefronts under one public brand page. Each branch keeps its own menu,
              team, loyalty and offers.
            </p>
          </div>
        </div>
        {owned && (
          <Link
            to="/b/$brandSlug"
            params={{ brandSlug: owned.slug }}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-soft transition-colors hover:border-ink/30"
          >
            View public page
            <ExternalLink className="size-4" aria-hidden="true" />
          </Link>
        )}
      </header>

      {owned && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5">
            <Store className="size-3.5" aria-hidden="true" />
            {owned.branches.length} {owned.branches.length === 1 ? "branch" : "branches"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5">
            <Clock className="size-3.5" aria-hidden="true" />
            {pending.length} pending {pending.length === 1 ? "invitation" : "invitations"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-mono">
            /b/{owned.slug}
          </span>
        </div>
      )}

      {incoming.length > 0 && (
        <section className="rounded-3xl border border-primary/25 bg-card p-5 shadow-soft sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
              <UserPlus className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-2xl text-foreground">Brand invitations</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Another brand owner wants to list your storefront as one of their branches.
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {incoming.map((invitation) => (
              <div
                key={invitation.id}
                className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <BranchThumb
                    name={invitation.brand.name}
                    src={invitation.brand.logo_url}
                    className="size-11 rounded-xl"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                      Brand invitation
                    </p>
                    <p className="mt-0.5 font-display text-xl text-foreground">
                      {invitation.brand.name}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      Join as a branch of {invitation.brand.name}. Your storefront appears on their
                      public brand page. Your menu, loyalty and offers stay yours.
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2 sm:justify-end">
                  <Button
                    variant="outline"
                    onClick={() => void handleDecline(invitation)}
                    disabled={disabledAll}
                  >
                    {actionKey === `decline-${invitation.id}` ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <X aria-hidden="true" />
                    )}
                    Decline
                  </Button>
                  <Button onClick={() => void handleAccept(invitation)} disabled={disabledAll}>
                    {actionKey === `accept-${invitation.id}` ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 aria-hidden="true" />
                    )}
                    Accept
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {owned ? (
        <>
          <BrandDetailsForm
            mode="edit"
            value={editForm}
            onChange={setEditForm}
            onSubmit={() => void handleUpdate()}
            saving={actionKey === "save-brand"}
            merchantId={merchantId}
            businessName={merchantProfile?.business_name}
          />

          <section className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                  <Store className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-2xl text-foreground">Branches</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Approved branches appear on your public brand page. Each branch stays
                    independent.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">
                {owned.branches.length}
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {owned.branches.map((branch) => (
                <article
                  key={branch.id}
                  className="flex items-start gap-3 rounded-2xl border border-border bg-background p-3.5"
                >
                  <BranchThumb
                    name={branch.business_name}
                    src={branch.logo_url || branch.cover_url}
                    className="size-12 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-sm font-semibold text-foreground">
                        {branch.business_name}
                      </h3>
                      {branch.is_owner_branch && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
                          Home
                        </span>
                      )}
                      {!branch.is_approved && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Pending approval
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
                      <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                      <span className="line-clamp-2">{branchLocation(branch)}</span>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={`size-1.5 rounded-full ${
                            branch.is_open_now ? "bg-emerald-500" : "bg-muted-foreground/50"
                          }`}
                          aria-hidden="true"
                        />
                        {branch.is_open_now ? "Open now" : branch.is_open ? "Closed now" : "Closed"}
                      </span>
                      {!branch.is_approved && <span>Hidden from public page until approved</span>}
                    </div>
                  </div>
                  {!branch.is_owner_branch && (
                    <button
                      type="button"
                      onClick={() => askRemoveBranch(branch)}
                      disabled={disabledAll}
                      aria-label={`Remove ${branch.business_name} from brand`}
                      title="Remove branch"
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                    >
                      {actionKey === `remove-${branch.id}` ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                <Link2 className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl text-foreground">Invite a branch</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ask another storefront owner to join your brand. Paste their storefront link or
                  enter their storefront slug.
                </p>
              </div>
            </div>

            <form
              className="mt-4 flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                void handleInvite();
              }}
            >
              <div className="relative flex-1">
                <Link2
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  value={inviteInput}
                  onChange={(event) => setInviteInput(event.target.value)}
                  placeholder="branch-cafe or paste a storefront link"
                  aria-label="Branch storefront link or slug"
                  disabled={disabledAll}
                  className="h-[44px] w-full rounded-lg border border-input bg-card pl-9 pr-3 text-[16px] text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-offset-1 focus:outline-ring disabled:opacity-50 md:text-sm"
                />
              </div>
              <Button
                type="submit"
                disabled={disabledAll || !inviteInput.trim()}
                className="shrink-0"
              >
                {actionKey === "invite" ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                Send invite
              </Button>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">
              The branch owner must accept before their storefront appears on your public brand
              page.
            </p>

            <div className="mt-5">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Pending invitations
              </h3>
              {pending.length === 0 ? (
                <p className="mt-2 rounded-2xl border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">
                  No pending invitations.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {pending.map((invitation) => (
                    <div
                      key={invitation.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <BranchThumb
                          name={invitation.merchant.business_name}
                          src={invitation.merchant.logo_url || invitation.merchant.cover_url}
                          className="size-10 rounded-xl"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {invitation.merchant.business_name}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            /m/{invitation.merchant.slug} · Waiting for response
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => askCancelInvite(invitation)}
                        disabled={disabledAll}
                      >
                        {actionKey === `cancel-${invitation.id}` ? (
                          <Loader2 className="animate-spin" aria-hidden="true" />
                        ) : (
                          <X aria-hidden="true" />
                        )}
                        Cancel invite
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-destructive/25 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-xl text-destructive">Delete brand</h2>
                <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                  Unlinks every branch and removes the public brand page. Branch storefronts keep
                  their own data.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => askDeleteBrand(owned.name)}
                disabled={disabledAll}
                className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                {actionKey === "delete-brand" ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 aria-hidden="true" />
                )}
                Delete brand
              </Button>
            </div>
          </section>
        </>
      ) : membership ? (
        <MembershipCard
          membership={membership}
          actionKey={actionKey}
          disabledAll={disabledAll}
          onLeave={() => askLeave(membership.brand.name)}
        />
      ) : (
        <>
          {incoming.length > 0 && (
            <p className="rounded-2xl border border-border bg-mist/60 px-4 py-3 text-xs text-muted-foreground">
              Creating your own brand will cancel the pending invitation
              {incoming.length === 1 ? "" : "s"} above.
            </p>
          )}
          <BrandDetailsForm
            mode="create"
            value={createForm}
            onChange={setCreateForm}
            onSubmit={() => void handleCreate()}
            saving={actionKey === "create"}
            merchantId={merchantId}
            businessName={merchantProfile?.business_name}
          />
        </>
      )}

      <Dialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
      >
        <DialogContent className="max-w-sm rounded-3xl border-border bg-card p-6">
          <DialogTitle className="font-display text-2xl">{confirm?.title}</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            {confirm?.description}
          </DialogDescription>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant={confirm?.destructive ? "destructive" : "default"}
              onClick={() => {
                const action = confirm?.onConfirm;
                setConfirm(null);
                action?.();
              }}
            >
              {confirm?.confirmLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MembershipCard({
  membership,
  actionKey,
  disabledAll,
  onLeave,
}: {
  membership: BrandMembership;
  actionKey: string | null;
  disabledAll: boolean;
  onLeave: () => void;
}) {
  const brand = membership.brand;
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <BranchThumb name={brand.name} src={brand.logo_url} className="size-16 rounded-2xl" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Your brand
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
              {brand.name}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Your storefront is listed as a branch of {brand.name}. Your menu, team, loyalty and
              offers remain independent.
            </p>
            <Link
              to="/b/$brandSlug"
              params={{ brandSlug: brand.slug }}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground underline-offset-4 hover:underline"
            >
              View public brand page
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={onLeave}
          disabled={disabledAll}
          className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          {actionKey === "leave" ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <LogOut aria-hidden="true" />
          )}
          Leave brand
        </Button>
      </div>
    </section>
  );
}
