"""
subscriptions/lifecycle.py

Scheduled daily lifecycle engine:
- Sends renewal / trial-ending reminders at D-7, D-3, D-1
- Moves expired trials & paid subscriptions into 7-day grace period (past_due)
- Applies any scheduled plan downgrades cleanly on rollover
- Sends Day-5 grace warning (2 days left before soft-lock)
- Soft-locks accounts after the 7-day grace period ends (suspended)
"""

from __future__ import annotations

import logging
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .entitlements import refresh_subscription_status, sync_merchant_flags
from .models import MerchantSubscription, SubscriptionEvent

logger = logging.getLogger(__name__)


def _notify_owner(sub: MerchantSubscription, *, title: str, message: str, stage: str) -> None:
    """Send in-app notification + best-effort email, deduplicated by stage."""
    try:
        from notifications.models import Notification
        from notifications.services import send_notification

        send_notification(
            user=sub.merchant.user,
            title=title,
            message=message,
            notification_type=Notification.TYPE_GENERAL,
            merchant_name=sub.merchant.business_name,
            context_url="/merchant/subscription",
            merchant_id=sub.merchant.id,
        )
    except Exception as exc:
        logger.warning("In-app subscription reminder failed for merchant %s: %s", sub.merchant_id, exc)

    # Best-effort email when SMTP is configured (never fails lifecycle job)
    email = getattr(sub.merchant.user, "email", "")
    if email and getattr(settings, "EMAIL_HOST", ""):
        try:
            send_mail(
                subject=f"[Zentro] {title}",
                message=message,
                from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@zentroloyalty.app"),
                recipient_list=[email],
                fail_silently=True,
            )
        except Exception:
            pass

    now = timezone.now()
    sub.last_reminder_stage = stage
    sub.last_reminder_sent_at = now
    sub.save(update_fields=["last_reminder_stage", "last_reminder_sent_at", "updated_at"])

    SubscriptionEvent.objects.create(
        subscription=sub,
        merchant=sub.merchant,
        event_type=f"reminder_{stage}",
        summary=f"{title}: {message[:180]}",
        metadata={"stage": stage},
    )


def run_subscription_lifecycle(*, now=None) -> dict:
    """Process all subscriptions for reminders, grace transitions, and suspensions."""
    now = now or timezone.now()
    stats = {
        "checked": 0,
        "reminders_sent": 0,
        "entered_grace": 0,
        "suspended": 0,
        "downgrades_applied": 0,
    }

    subs = MerchantSubscription.objects.select_related(
        "merchant__user", "plan", "market", "scheduled_plan",
    ).exclude(status=MerchantSubscription.STATUS_CANCELLED)

    for sub in subs:
        stats["checked"] += 1
        prev_status = sub.status

        # Apply scheduled downgrade when current period ends before entering past_due
        if (
            sub.scheduled_plan_id
            and sub.status == MerchantSubscription.STATUS_ACTIVE
            and sub.current_period_end
            and now >= sub.current_period_end
        ):
            old_plan = sub.plan.name
            sub.plan = sub.scheduled_plan
            if sub.scheduled_billing_cycle:
                sub.billing_cycle = sub.scheduled_billing_cycle
            sub.scheduled_plan = None
            sub.scheduled_billing_cycle = ""
            sub.save(update_fields=["plan", "billing_cycle", "scheduled_plan", "scheduled_billing_cycle", "updated_at"])
            sync_merchant_flags(sub)
            SubscriptionEvent.objects.create(
                subscription=sub,
                merchant=sub.merchant,
                event_type="scheduled_downgrade_applied",
                summary=f"Applied scheduled downgrade from {old_plan} to {sub.plan.name}.",
            )
            stats["downgrades_applied"] += 1

        new_status = refresh_subscription_status(sub, now=now)

        # Transition notifications
        if prev_status in (MerchantSubscription.STATUS_TRIALING, MerchantSubscription.STATUS_ACTIVE) and new_status == MerchantSubscription.STATUS_PAST_DUE:
            stats["entered_grace"] += 1
            grace_days = sub.market.grace_period_days or 7
            if sub.last_reminder_stage != "grace_start":
                _notify_owner(
                    sub,
                    title="Subscription Expired — 7-Day Grace Period Active",
                    message=(
                        f"Your {sub.plan.name} {'free trial' if prev_status == MerchantSubscription.STATUS_TRIALING else 'subscription'} "
                        f"for {sub.merchant.business_name} has ended. You have {grace_days} days of grace "
                        f"(until {sub.grace_period_ends_at:%d %b %Y}) to renew before ordering and POS are paused."
                    ),
                    stage="grace_start",
                )
                stats["reminders_sent"] += 1
            continue

        if prev_status != MerchantSubscription.STATUS_SUSPENDED and new_status == MerchantSubscription.STATUS_SUSPENDED:
            stats["suspended"] += 1
            if sub.last_reminder_stage != "suspended":
                _notify_owner(
                    sub,
                    title="Account Limited — Renew to Resume",
                    message=(
                        f"Your 7-day grace period for {sub.merchant.business_name} has ended. "
                        f"POS and new orders are paused, while your historical reports and data remain safe. "
                        f"Renew anytime in Subscription & Billing to unlock immediately."
                    ),
                    stage="suspended",
                )
                stats["reminders_sent"] += 1
            continue

        # Upcoming expiry reminders (D-7, D-3, D-1) while trialing or active
        if new_status in (MerchantSubscription.STATUS_TRIALING, MerchantSubscription.STATUS_ACTIVE):
            end_dt = sub.active_end_date
            if not end_dt or end_dt <= now:
                continue
            days_left = (end_dt - now).days
            kind = "free trial" if new_status == MerchantSubscription.STATUS_TRIALING else "subscription"
            stage = None
            if days_left <= 1:
                stage = "d1"
            elif days_left <= 3:
                stage = "d3"
            elif days_left <= 7:
                stage = "d7"

            stage_rank = {"": 0, "d7": 1, "d3": 2, "d1": 3}
            if stage and stage_rank.get(stage, 0) > stage_rank.get(sub.last_reminder_stage, 0):
                _notify_owner(
                    sub,
                    title=f"Zentro {kind.title()} Ends in {max(1, days_left)} Day(s)",
                    message=(
                        f"Your {sub.plan.name} {kind} for {sub.merchant.business_name} ends on "
                        f"{end_dt:%d %b %Y}. Renew in Subscription & Billing to avoid interruption."
                    ),
                    stage=stage,
                )
                stats["reminders_sent"] += 1

        # Urgent grace-period reminder (<= 2 days remaining in 7-day grace)
        elif new_status == MerchantSubscription.STATUS_PAST_DUE and sub.grace_period_ends_at:
            grace_left = (sub.grace_period_ends_at - now).days
            if grace_left <= 2 and sub.last_reminder_stage != "grace_d5":
                _notify_owner(
                    sub,
                    title="Final Reminder: Grace Period Ends Soon",
                    message=(
                        f"Only {max(1, grace_left)} day(s) remain in your grace period for "
                        f"{sub.merchant.business_name}. Submit your renewal payment now to avoid service interruption."
                    ),
                    stage="grace_d5",
                )
                stats["reminders_sent"] += 1

    return stats
