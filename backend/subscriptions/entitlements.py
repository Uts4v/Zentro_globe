"""
subscriptions/entitlements.py

Single authoritative source of truth for what a merchant's subscription allows:
- Plan features (Zentro Order vs Zentro POS)
- Staff login fair-use limits (Order: 5, POS: 15)
- AI Assistant add-on & monthly request quota
- Nepal IRD regulatory POS gate (with per-outlet Super Admin override)
- Trial, 7-day grace period, and post-grace soft-lock evaluation
"""

from __future__ import annotations

from datetime import timedelta
from django.utils import timezone


def _month_window_start(now=None):
    now = now or timezone.now()
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def get_active_staff_count(merchant) -> int:
    from pos.models import ShiftWorker

    return ShiftWorker.objects.filter(
        merchant=merchant,
        is_active=True,
        is_deleted=False,
    ).count()


def get_ai_usage_this_month(merchant, now=None) -> int:
    from ai_core.models import AIRequest

    start = _month_window_start(now)
    return (
        AIRequest.objects.filter(merchant=merchant, created_at__gte=start)
        .exclude(status="failed")
        .count()
    )


def get_subscription(merchant):
    """Return the MerchantSubscription for ``merchant`` if one exists, else None."""
    if merchant is None:
        return None
    from .models import MerchantSubscription

    try:
        return (
            MerchantSubscription.objects.select_related("plan", "market", "scheduled_plan")
            .filter(merchant=merchant)
            .first()
        )
    except Exception:
        return None


def sync_merchant_flags(subscription) -> None:
    """Mirror effective subscription capabilities onto MerchantProfile legacy booleans."""
    merchant = subscription.merchant
    locked = subscription.status in (subscription.STATUS_SUSPENDED, subscription.STATUS_CANCELLED)

    # POS is enabled when subscription isn't locked, plan includes POS, and IRD gate passes
    ird_ok = subscription.market.pos_self_serve_allowed or subscription.ird_pos_override
    effective_pos = bool(not locked and subscription.plan.includes_pos and ird_ok)

    # AI is enabled when subscription isn't locked and AI add-on is active (not expired)
    now = timezone.now()
    ai_active = bool(
        not locked
        and subscription.ai_addon_enabled
        and (subscription.ai_addon_expires_at is None or subscription.ai_addon_expires_at > now)
    )

    updates = []
    if merchant.pos_enabled != effective_pos:
        merchant.pos_enabled = effective_pos
        updates.append("pos_enabled")
    if merchant.ai_enabled != ai_active:
        merchant.ai_enabled = ai_active
        updates.append("ai_enabled")
    if updates:
        updates.append("updated_at")
        merchant.save(update_fields=updates)


def refresh_subscription_status(subscription, *, now=None) -> str:
    """Lazily apply time-based transitions (trial/period expiry -> 7-day grace -> suspended).

    Ensures enforcement is always exact even before a scheduled lifecycle job runs.
    """
    from .models import MerchantSubscription, SubscriptionEvent

    now = now or timezone.now()
    changed = False
    old_status = subscription.status

    # Apply scheduled downgrade at period rollover if still active
    if (
        subscription.status == MerchantSubscription.STATUS_ACTIVE
        and subscription.current_period_end
        and now >= subscription.current_period_end
    ):
        if subscription.cancel_at_period_end:
            subscription.status = MerchantSubscription.STATUS_CANCELLED
            subscription.cancelled_at = subscription.cancelled_at or now
            subscription.grace_period_ends_at = None
            changed = True
        else:
            grace_days = subscription.market.grace_period_days or 7
            subscription.status = MerchantSubscription.STATUS_PAST_DUE
            subscription.grace_period_ends_at = (
                subscription.current_period_end + timedelta(days=grace_days)
            )
            changed = True

    elif (
        subscription.status == MerchantSubscription.STATUS_TRIALING
        and subscription.trial_ends_at
        and now >= subscription.trial_ends_at
    ):
        grace_days = subscription.market.grace_period_days or 7
        subscription.status = MerchantSubscription.STATUS_PAST_DUE
        subscription.grace_period_ends_at = (
            subscription.trial_ends_at + timedelta(days=grace_days)
        )
        changed = True

    # If past_due and grace window has also elapsed -> suspend (soft-lock)
    if (
        subscription.status == MerchantSubscription.STATUS_PAST_DUE
        and subscription.grace_period_ends_at
        and now >= subscription.grace_period_ends_at
    ):
        subscription.status = MerchantSubscription.STATUS_SUSPENDED
        changed = True

    if changed:
        subscription.save(
            update_fields=[
                "status",
                "grace_period_ends_at",
                "cancelled_at",
                "updated_at",
            ]
        )
        SubscriptionEvent.objects.create(
            subscription=subscription,
            merchant=subscription.merchant,
            event_type=f"status_{subscription.status}",
            summary=f"Subscription automatically moved from {old_status} to {subscription.status}.",
            metadata={"from": old_status, "to": subscription.status},
        )
        sync_merchant_flags(subscription)

    return subscription.status


def is_additional_branch(merchant, subscription=None) -> bool:
    """True when this outlet is a 2nd+ branch eligible for the 60% branch rate (40% off)."""
    if subscription is not None and subscription.branch_discount_override is not None:
        return bool(subscription.branch_discount_override)
    if not merchant or not merchant.brand_id:
        return False
    from merchants.models import MerchantProfile

    brand = merchant.brand
    # Primary outlet = brand owner's own store if attached, else oldest branch in the brand
    primary = (
        MerchantProfile.objects.filter(brand_id=merchant.brand_id, user_id=brand.owner_id).first()
        or MerchantProfile.objects.filter(brand_id=merchant.brand_id).order_by("created_at", "id").first()
    )
    if primary is None:
        return False
    return primary.id != merchant.id


def get_merchant_entitlements(merchant, *, now=None) -> dict:
    """Authoritative entitlement payload consumed by both backend guards and frontend UI."""
    now = now or timezone.now()
    sub = get_subscription(merchant)

    # Legacy fallback ONLY for isolated ORM fixtures/tests that created a
    # MerchantProfile without a subscription record.
    if sub is None:
        pos_on = bool(getattr(merchant, "pos_enabled", False))
        ai_on = bool(getattr(merchant, "ai_enabled", False))
        staff_count = get_active_staff_count(merchant) if merchant else 0
        max_staff = 15 if pos_on else 5
        return {
            "has_subscription": False,
            "plan_code": "zentro_pos" if pos_on else "zentro_order",
            "plan_name": "Zentro POS" if pos_on else "Zentro Order",
            "market_code": "NP",
            "billing_cycle": "yearly",
            "status": "active",
            "is_locked": False,
            "in_grace_period": False,
            "days_remaining": None,
            "grace_days_remaining": None,
            "features": {
                "qr_app_storefront_orders": True,
                "menu_pdf_specials": True,
                "tables_preparation": True,
                "inventory": True,
                "analytics_reports_accounts": True,
                "customers_loyalty_offers": True,
                "brand_team_settings": True,
                "bill_generation_printing": pos_on,
                "pos_order_screen_discounts": pos_on,
                "cash_shifts_pos_reports": pos_on,
                "staff_schedule_sync_offline": pos_on,
                "pos_billing": pos_on,
            },
            "limits": {
                "max_staff_logins": max_staff,
                "active_staff_count": staff_count,
                "staff_slots_remaining": max(0, max_staff - staff_count),
                "unlimited_tables": True,
                "unlimited_menu_items": True,
            },
            "ai": {
                "enabled": ai_on,
                "monthly_limit": 200,
                "used_this_month": get_ai_usage_this_month(merchant, now=now) if merchant else 0,
                "remaining_this_month": 200,
                "addon_monthly_price": "300.00",
                "currency_code": "NPR",
            },
            "ird": {
                "pos_blocked_by_ird": False,
                "pos_self_serve_allowed": True,
                "has_override": False,
                "notice": "",
            },
            "is_additional_branch": is_additional_branch(merchant, None),
        }

    refresh_subscription_status(sub, now=now)
    locked = sub.status in (sub.STATUS_SUSPENDED, sub.STATUS_CANCELLED)
    in_grace = sub.status == sub.STATUS_PAST_DUE

    ird_allowed = sub.market.pos_self_serve_allowed or sub.ird_pos_override
    pos_allowed = bool(not locked and sub.plan.includes_pos and ird_allowed)

    features = sub.plan.feature_dict()
    if locked:
        for k in features:
            features[k] = False
    elif not pos_allowed:
        features["bill_generation_printing"] = False
        features["pos_order_screen_discounts"] = False
        features["cash_shifts_pos_reports"] = False
        features["staff_schedule_sync_offline"] = False
        features["pos_billing"] = False

    staff_count = get_active_staff_count(merchant)
    max_staff = sub.plan.max_staff_logins
    remaining_staff = max(0, max_staff - staff_count) if max_staff > 0 else 9999

    ai_limit = sub.ai_monthly_limit_override or sub.market.ai_monthly_request_limit or 200
    ai_used = get_ai_usage_this_month(merchant, now=now)
    ai_active = bool(
        not locked
        and sub.ai_addon_enabled
        and (sub.ai_addon_expires_at is None or sub.ai_addon_expires_at > now)
    )

    end_dt = sub.active_end_date
    days_remaining = None
    if end_dt is not None:
        days_remaining = max(0, (end_dt - now).days + (1 if (end_dt - now).seconds > 0 else 0)) if end_dt > now else 0

    grace_days_remaining = None
    if in_grace and sub.grace_period_ends_at is not None:
        delta = sub.grace_period_ends_at - now
        grace_days_remaining = max(0, delta.days + (1 if delta.seconds > 0 else 0)) if sub.grace_period_ends_at > now else 0

    return {
        "has_subscription": True,
        "subscription_id": sub.id,
        "plan_code": sub.plan.code,
        "plan_name": sub.plan.name,
        "market_code": sub.market.market_code,
        "currency_code": sub.market.currency_code,
        "currency_symbol": sub.market.currency_symbol,
        "billing_cycle": sub.billing_cycle,
        "status": sub.status,
        "is_locked": locked,
        "in_grace_period": in_grace,
        "trial_started_at": sub.trial_started_at.isoformat() if sub.trial_started_at else None,
        "trial_ends_at": sub.trial_ends_at.isoformat() if sub.trial_ends_at else None,
        "trial_total_days": int(sub.market.trial_days or 14),
        "current_period_end": sub.current_period_end.isoformat() if sub.current_period_end else None,
        "grace_period_ends_at": sub.grace_period_ends_at.isoformat() if sub.grace_period_ends_at else None,
        "days_remaining": days_remaining,
        "grace_days_remaining": grace_days_remaining,
        "cancel_at_period_end": sub.cancel_at_period_end,
        "scheduled_plan_code": sub.scheduled_plan.code if sub.scheduled_plan_id else None,
        "scheduled_plan_name": sub.scheduled_plan.name if sub.scheduled_plan_id else None,
        "scheduled_billing_cycle": sub.scheduled_billing_cycle or None,
        "features": features,
        "limits": {
            "max_staff_logins": max_staff,
            "active_staff_count": staff_count,
            "staff_slots_remaining": remaining_staff,
            "unlimited_tables": sub.plan.unlimited_tables,
            "unlimited_menu_items": sub.plan.unlimited_menu_items,
        },
        "ai": {
            "enabled": ai_active,
            "monthly_limit": ai_limit,
            "used_this_month": ai_used,
            "remaining_this_month": max(0, ai_limit - ai_used),
            "addon_monthly_price": str(sub.market.ai_addon_monthly_price),
            "currency_code": sub.market.currency_code,
            "expires_at": sub.ai_addon_expires_at.isoformat() if sub.ai_addon_expires_at else None,
        },
        "ird": {
            "pos_blocked_by_ird": bool(sub.market.pos_requires_regulatory_approval and not ird_allowed),
            "pos_self_serve_allowed": ird_allowed,
            "has_override": sub.ird_pos_override,
            "notice": sub.market.pos_regulatory_notice if (sub.market.pos_requires_regulatory_approval and not ird_allowed) else "",
        },
        "is_additional_branch": is_additional_branch(merchant, sub),
        "setup_fee_paid": sub.setup_fee_paid,
        "launch_offer_applied": sub.launch_offer_applied,
        "launch_offer_slot_number": sub.launch_offer_slot_number,
        "is_grandfathered": sub.is_grandfathered,
    }


# ── Authoritative Backend Guard Helpers ──────────────────────────────────────

def is_merchant_account_locked(merchant) -> bool:
    """True when subscription grace period has expired and account is soft-locked."""
    sub = get_subscription(merchant)
    if sub is None:
        return False
    refresh_subscription_status(sub)
    return sub.status in (sub.STATUS_SUSPENDED, sub.STATUS_CANCELLED)


def can_use_pos(merchant) -> tuple[bool, str, str]:
    """Return (allowed, error_code, message) for POS terminal / POS billing APIs."""
    if merchant is None:
        return False, "no_merchant", "Merchant profile not found."
    sub = get_subscription(merchant)
    if sub is None:
        if not merchant.pos_enabled:
            return False, "pos_disabled", "POS is not enabled."
        return True, "", ""

    refresh_subscription_status(sub)
    if sub.status in (sub.STATUS_SUSPENDED, sub.STATUS_CANCELLED):
        return (
            False,
            "subscription_suspended",
            "Your Zentro subscription has expired and the 7-day grace period has ended. Renew your plan to resume POS billing.",
        )
    if not sub.plan.includes_pos:
        return (
            False,
            "plan_upgrade_required",
            "POS billing requires the Zentro POS plan. Upgrade from Zentro Order in Subscription & Billing.",
        )
    if sub.market.pos_requires_regulatory_approval and not (
        sub.market.pos_regulatory_approved or sub.ird_pos_override
    ):
        return (
            False,
            "ird_approval_required",
            sub.market.pos_regulatory_notice
            or "POS billing in Nepal requires IRD software compliance approval.",
        )
    return True, "", ""


def can_add_active_staff(merchant) -> tuple[bool, str, dict]:
    """Return (allowed, message, detail_dict) enforcing 5 (Order) / 15 (POS) active staff logins."""
    sub = get_subscription(merchant)
    if sub is None:
        return True, "", {}
    refresh_subscription_status(sub)
    if sub.status in (sub.STATUS_SUSPENDED, sub.STATUS_CANCELLED):
        return (
            False,
            "Your subscription is suspended. Renew your plan before adding or activating staff.",
            {"code": "subscription_suspended"},
        )
    limit = sub.plan.max_staff_logins
    if limit <= 0:
        return True, "", {}
    active_count = get_active_staff_count(merchant)
    if active_count >= limit:
        return (
            False,
            f"Your {sub.plan.name} plan includes up to {limit} active staff logins ({active_count}/{limit} used). Upgrade to Zentro POS for up to 15 staff logins or deactivate an unused account.",
            {
                "code": "staff_limit_reached",
                "plan_code": sub.plan.code,
                "max_staff_logins": limit,
                "active_staff_count": active_count,
            },
        )
    return True, "", {}


def can_use_ai(merchant, *, check_quota: bool = False) -> tuple[bool, str, dict]:
    """Check AI Assistant add-on entitlement and optional monthly request quota."""
    if merchant is None:
        return False, "Merchant access required.", {"code": "no_merchant"}
    sub = get_subscription(merchant)
    if sub is None:
        if not merchant.ai_enabled:
            return False, "AI Assistant is not enabled for this merchant.", {"code": "ai_disabled"}
        return True, "", {}

    refresh_subscription_status(sub)
    if sub.status in (sub.STATUS_SUSPENDED, sub.STATUS_CANCELLED):
        return (
            False,
            "Your subscription is suspended. Renew your plan to use the AI Assistant.",
            {"code": "subscription_suspended"},
        )
    now = timezone.now()
    if not sub.ai_addon_enabled or (
        sub.ai_addon_expires_at is not None and sub.ai_addon_expires_at <= now
    ):
        return (
            False,
            f"AI Assistant is an optional add-on ({sub.market.currency_symbol} {sub.market.ai_addon_monthly_price}/month). Enable it in Subscription & Billing.",
            {"code": "ai_addon_required"},
        )
    if check_quota:
        limit = sub.ai_monthly_limit_override or sub.market.ai_monthly_request_limit or 200
        used = get_ai_usage_this_month(merchant, now=now)
        if used >= limit:
            return (
                False,
                f"Monthly AI Assistant usage limit reached ({used}/{limit} requests this month). Your quota resets on the 1st of next month.",
                {
                    "code": "ai_quota_exceeded",
                    "used": used,
                    "limit": limit,
                },
            )
    return True, "", {}
