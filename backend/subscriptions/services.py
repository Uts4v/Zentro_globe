"""
subscriptions/services.py

Core subscription business logic:
- Market auto-detection & trial provisioning (14-day free trial)
- Database-driven pricing quote calculator (Nepal/India/International, tax,
  60% second-branch rate, NPR 2,000 setup fee waived on yearly, first-50 launch
  discount with mandatory written disclosure, AI assistant add-on, mid-cycle
  upgrade proration credit, Nepal IRD compliance gate)
- Payment creation, merchant reference submission, atomic Super Admin / webhook
  verification & activation, and rejection
- Safe plan upgrades & downgrades (preserving all customer/staff/order data)
"""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone

from .entitlements import (
    get_active_staff_count,
    is_additional_branch,
    refresh_subscription_status,
    sync_merchant_flags,
)
from .models import (
    MarketPricing,
    MerchantSubscription,
    PlanPrice,
    SubscriptionEvent,
    SubscriptionPayment,
    SubscriptionPlan,
)
from .providers import create_hosted_checkout_if_configured

ZERO = Decimal("0.00")
CENT = Decimal("0.01")


class SubscriptionError(ValueError):
    def __init__(self, message: str, *, code: str = "subscription_error", status: int = 400):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status = status


def _q(val: Decimal) -> Decimal:
    return Decimal(val).quantize(CENT, rounding=ROUND_HALF_UP)


def detect_market_for_merchant(merchant) -> MarketPricing:
    """Resolve MarketPricing from merchant currency_code / timezone, falling back to Nepal."""
    cur = (getattr(merchant, "currency_code", "") or "").upper()
    tz = (getattr(merchant, "timezone", "") or "").lower()
    if cur == "INR" or "kolkata" in tz or "calcutta" in tz:
        code = MarketPricing.MARKET_INDIA
    elif cur == "NPR" or "kathmandu" in tz:
        code = MarketPricing.MARKET_NEPAL
    elif cur and cur not in ("NPR", "INR"):
        code = MarketPricing.MARKET_INTERNATIONAL
    else:
        code = MarketPricing.MARKET_NEPAL

    return (
        MarketPricing.objects.filter(market_code=code, is_active=True).first()
        or MarketPricing.objects.filter(market_code=MarketPricing.MARKET_NEPAL).first()
        or MarketPricing.objects.first()
    )


def ensure_merchant_subscription(merchant, *, plan_code: str | None = None, trial_days: int | None = None) -> MerchantSubscription | None:
    """Idempotently provision a 14-day trial subscription for a merchant if missing."""
    existing = (
        MerchantSubscription.objects.select_related("plan", "market")
        .filter(merchant=merchant)
        .first()
    )
    if existing:
        return existing

    market = detect_market_for_merchant(merchant)
    if market is None:
        return None

    chosen_code = plan_code or (
        SubscriptionPlan.CODE_POS
        if (merchant.pos_enabled and market.pos_self_serve_allowed)
        else SubscriptionPlan.CODE_ORDER
    )
    plan = (
        SubscriptionPlan.objects.filter(code=chosen_code, is_active=True).first()
        or SubscriptionPlan.objects.filter(code=SubscriptionPlan.CODE_ORDER).first()
        or SubscriptionPlan.objects.first()
    )
    if plan is None:
        return None

    now = timezone.now()
    days = trial_days if trial_days is not None else (market.trial_days or 14)

    with transaction.atomic():
        sub, created = MerchantSubscription.objects.get_or_create(
            merchant=merchant,
            defaults={
                "plan": plan,
                "market": market,
                "billing_cycle": PlanPrice.CYCLE_YEARLY,
                "status": MerchantSubscription.STATUS_TRIALING,
                "trial_started_at": now,
                "trial_ends_at": now + timedelta(days=days),
                "current_period_start": now,
                "current_period_end": now + timedelta(days=days),
            },
        )
        if created:
            SubscriptionEvent.objects.create(
                subscription=sub,
                merchant=merchant,
                event_type="trial_started",
                summary=f"Started {days}-day free trial on {plan.name} ({market.market_name}).",
                metadata={"plan": plan.code, "market": market.market_code, "trial_days": days},
            )
            sync_merchant_flags(sub)
    return sub


def launch_slots_used(market: MarketPricing) -> int:
    return MerchantSubscription.objects.filter(
        market=market,
        launch_offer_applied=True,
    ).count()


def launch_slots_remaining(market: MarketPricing) -> int:
    if not market.launch_offer_enabled:
        return 0
    return max(0, market.launch_offer_quota - launch_slots_used(market))


def _calculate_upgrade_proration_credit(subscription: MerchantSubscription, target_plan: SubscriptionPlan, now=None) -> Decimal:
    """Credit remaining paid days when upgrading mid-cycle from Order -> POS."""
    now = now or timezone.now()
    if subscription.status != MerchantSubscription.STATUS_ACTIVE:
        return ZERO
    if subscription.plan_id == target_plan.id:
        return ZERO
    if not target_plan.includes_pos or subscription.plan.includes_pos:
        return ZERO
    if not subscription.current_period_start or not subscription.current_period_end:
        return ZERO
    if subscription.current_period_end <= now:
        return ZERO

    total_seconds = (subscription.current_period_end - subscription.current_period_start).total_seconds()
    remaining_seconds = (subscription.current_period_end - now).total_seconds()
    if total_seconds <= 0 or remaining_seconds <= 0:
        return ZERO

    last_payment = (
        SubscriptionPayment.objects.filter(
            subscription=subscription,
            status=SubscriptionPayment.STATUS_VERIFIED,
            target_plan=subscription.plan,
        )
        .order_by("-verified_at", "-created_at")
        .first()
    )
    if not last_payment:
        return ZERO

    paid_plan_net = max(
        ZERO,
        last_payment.base_plan_amount
        - last_payment.launch_discount_amount
        - last_payment.branch_discount_amount,
    )
    if paid_plan_net <= ZERO:
        return ZERO

    ratio = Decimal(str(remaining_seconds)) / Decimal(str(total_seconds))
    return _q(paid_plan_net * ratio)


def calculate_subscription_quote(
    merchant,
    *,
    plan_code: str,
    billing_cycle: str,
    market_code: str | None = None,
    include_ai_addon: bool = False,
    apply_launch_offer: bool = True,
    ai_only: bool = False,
) -> dict:
    """Compute a complete, DB-driven pre-tax & post-tax quote for a merchant."""
    sub = ensure_merchant_subscription(merchant)
    if sub is None:
        raise SubscriptionError("Subscription plans are not configured yet.", status=500)
    refresh_subscription_status(sub)

    market = (
        MarketPricing.objects.filter(market_code=market_code.upper(), is_active=True).first()
        if market_code
        else sub.market
    )
    if market is None:
        raise SubscriptionError("Selected market pricing is not available.", code="invalid_market")

    plan = SubscriptionPlan.objects.filter(code=plan_code, is_active=True).first()
    if plan is None:
        raise SubscriptionError("Selected subscription plan not found.", code="invalid_plan")

    # Enforce Nepal IRD regulatory gate for Zentro POS self-serve checkout
    ird_blocked = bool(
        plan.includes_pos
        and market.pos_requires_regulatory_approval
        and not (market.pos_regulatory_approved or sub.ird_pos_override)
    )

    plan_price = PlanPrice.objects.filter(
        plan=plan,
        market=market,
        billing_cycle=billing_cycle,
        is_active=True,
    ).first()
    if plan_price is None:
        available = list(
            PlanPrice.objects.filter(plan=plan, market=market, is_active=True)
            .values_list("billing_cycle", flat=True)
        )
        raise SubscriptionError(
            f"Billing cycle '{billing_cycle}' is not offered for {plan.name} in {market.market_name}. "
            f"Available cycles: {', '.join(available) or 'none'}.",
            code="invalid_billing_cycle",
        )

    cycle_months = plan_price.cycle_months
    extra_branch = is_additional_branch(merchant, sub)

    if ai_only:
        base_plan = ZERO
        launch_eligible = False
        launch_discount = ZERO
        branch_discount = ZERO
        setup_fee = ZERO
        setup_fee_waived = False
        proration_credit = ZERO
        ai_addon_amount = _q(market.ai_addon_monthly_price * Decimal(cycle_months))
        payment_type = SubscriptionPayment.TYPE_AI_ADDON
        renewal_disclosure = ""
        slots_left = launch_slots_remaining(market)
    else:
        base_plan = _q(plan_price.amount)

        # Launch offer: Year 1 only, first N outlets (50), yearly billing, not already used by this outlet
        slots_left = launch_slots_remaining(market)
        launch_eligible = bool(
            apply_launch_offer
            and market.launch_offer_enabled
            and billing_cycle == PlanPrice.CYCLE_YEARLY
            and plan_price.launch_year_one_amount is not None
            and not sub.launch_offer_applied
            and slots_left > 0
        )
        launch_discount = (
            _q(max(ZERO, base_plan - plan_price.launch_year_one_amount))
            if launch_eligible
            else ZERO
        )
        after_launch = _q(max(ZERO, base_plan - launch_discount))

        # Second+ branch discount (40% off => pays 60%)
        branch_discount = (
            _q(after_launch * market.branch_discount_percent / Decimal("100"))
            if extra_branch and market.branch_discount_percent > ZERO
            else ZERO
        )
        net_plan = _q(max(ZERO, after_launch - branch_discount))

        # Setup fee (NPR 2,000 on monthly/3-month; free on yearly; never re-charged once paid/waived)
        setup_fee_waived = bool(
            not sub.setup_fee_paid
            and market.setup_fee_amount > ZERO
            and billing_cycle == PlanPrice.CYCLE_YEARLY
            and market.setup_fee_waived_on_yearly
        )
        setup_fee = (
            _q(market.setup_fee_amount)
            if (
                not sub.setup_fee_paid
                and market.setup_fee_amount > ZERO
                and not setup_fee_waived
            )
            else ZERO
        )

        # AI assistant add-on (optional, priced per month * cycle_months)
        ai_addon_amount = (
            _q(market.ai_addon_monthly_price * Decimal(cycle_months))
            if include_ai_addon
            else ZERO
        )

        # Upgrade proration credit (Order -> POS mid-cycle)
        proration_credit = _calculate_upgrade_proration_credit(sub, plan)
        proration_credit = min(proration_credit, net_plan)

        if sub.status == MerchantSubscription.STATUS_TRIALING and not sub.setup_fee_paid:
            payment_type = SubscriptionPayment.TYPE_INITIAL
        elif plan.includes_pos and not sub.plan.includes_pos:
            payment_type = SubscriptionPayment.TYPE_UPGRADE
        else:
            payment_type = SubscriptionPayment.TYPE_RENEWAL

        renewal_disclosure = ""
        if launch_eligible:
            renewal_disclosure = (
                f"Year 1 launch rate: {market.currency_symbol} {after_launch} "
                f"(before tax). From Year 2 onwards, this plan renews at the standard "
                f"rate of {market.currency_symbol} {base_plan}/year. {market.launch_offer_terms}"
            )

    subtotal = _q(
        max(
            ZERO,
            base_plan - launch_discount - branch_discount - proration_credit + setup_fee + ai_addon_amount,
        )
    )
    tax_rate = market.tax_rate_percent if not market.tax_handled_externally else ZERO
    tax_amount = _q(subtotal * tax_rate / Decimal("100"))
    total = _q(subtotal + tax_amount)

    # Downgrade warnings (e.g., POS -> Order when >5 active staff)
    warnings = []
    if not ai_only and sub.plan.includes_pos and not plan.includes_pos:
        active_staff = get_active_staff_count(merchant)
        if plan.max_staff_logins > 0 and active_staff > plan.max_staff_logins:
            warnings.append(
                f"You currently have {active_staff} active staff logins, while {plan.name} includes up to "
                f"{plan.max_staff_logins}. Existing staff will NOT be deleted, but you won't be able to "
                f"add or reactivate staff until active logins are at or below {plan.max_staff_logins}."
            )
        warnings.append(
            "Downgrading to Zentro Order disables POS billing, receipt printing, cash shifts, and offline billing "
            "while preserving all your historical orders, reports, inventory, loyalty, and customer data."
        )

    return {
        "plan_code": plan.code,
        "plan_name": plan.name,
        "market_code": market.market_code,
        "market_name": market.market_name,
        "billing_cycle": billing_cycle,
        "cycle_months": cycle_months,
        "currency_code": market.currency_code,
        "currency_symbol": market.currency_symbol,
        "payment_type": payment_type,
        "include_ai_addon": include_ai_addon or ai_only,
        "is_additional_branch": extra_branch,
        "branch_discount_percent": str(market.branch_discount_percent),
        "base_plan_amount": str(base_plan),
        "launch_offer_applied": launch_eligible,
        "launch_slots_remaining": slots_left,
        "launch_discount_amount": str(launch_discount),
        "branch_discount_amount": str(branch_discount),
        "setup_fee_amount": str(setup_fee),
        "setup_fee_waived": setup_fee_waived,
        "ai_addon_amount": str(ai_addon_amount),
        "proration_credit_amount": str(proration_credit),
        "subtotal_amount": str(subtotal),
        "tax_label": market.tax_label,
        "tax_rate_percent": str(tax_rate),
        "tax_handled_externally": market.tax_handled_externally,
        "tax_amount": str(tax_amount),
        "total_amount": str(total),
        "renewal_disclosure": renewal_disclosure,
        "ird_blocked": ird_blocked,
        "ird_notice": market.pos_regulatory_notice if ird_blocked else "",
        "warnings": warnings,
    }


@transaction.atomic
def create_subscription_checkout(
    merchant,
    *,
    plan_code: str,
    billing_cycle: str,
    provider: str,
    market_code: str | None = None,
    include_ai_addon: bool = False,
    apply_launch_offer: bool = True,
    launch_terms_acknowledged: bool = False,
    external_reference: str = "",
    proof_url: str = "",
    payer_note: str = "",
    ai_only: bool = False,
    actor=None,
) -> tuple[SubscriptionPayment, dict]:
    """Create a SubscriptionPayment invoice (and optional hosted checkout or manual submission)."""
    sub = ensure_merchant_subscription(merchant)
    if sub is None:
        raise SubscriptionError("Subscription plans are not configured yet.", status=500)

    quote = calculate_subscription_quote(
        merchant,
        plan_code=plan_code,
        billing_cycle=billing_cycle,
        market_code=market_code,
        include_ai_addon=include_ai_addon,
        apply_launch_offer=apply_launch_offer,
        ai_only=ai_only,
    )

    if quote["ird_blocked"]:
        raise SubscriptionError(
            quote["ird_notice"]
            or "Zentro POS billing in Nepal is awaiting IRD software compliance approval. You can subscribe to Zentro Order now.",
            code="ird_approval_required",
            status=403,
        )

    if quote["launch_offer_applied"] and not launch_terms_acknowledged:
        raise SubscriptionError(
            "Please acknowledge the Year-2 standard renewal pricing terms before applying the launch discount.",
            code="launch_terms_required",
            status=400,
        )

    market = MarketPricing.objects.get(market_code=quote["market_code"])
    plan = SubscriptionPlan.objects.get(code=quote["plan_code"])

    valid_providers = set(market.supported_payment_providers or []) | {SubscriptionPayment.PROVIDER_ADMIN}
    if provider not in valid_providers:
        raise SubscriptionError(
            f"Payment provider '{provider}' is not enabled for {market.market_name}.",
            code="invalid_provider",
            status=400,
        )

    is_manual = provider in (
        SubscriptionPayment.PROVIDER_FONEPAY,
        SubscriptionPayment.PROVIDER_ESEWA,
        SubscriptionPayment.PROVIDER_BANK,
    )
    ref_clean = (external_reference or "").strip()
    initial_status = (
        SubscriptionPayment.STATUS_SUBMITTED
        if (is_manual and (ref_clean or proof_url))
        else SubscriptionPayment.STATUS_PENDING
    )

    payment = SubscriptionPayment.objects.create(
        subscription=sub,
        merchant=merchant,
        target_plan=plan,
        market=market,
        target_billing_cycle=billing_cycle,
        include_ai_addon=quote["include_ai_addon"],
        payment_type=quote["payment_type"],
        provider=provider,
        status=initial_status,
        currency_code=quote["currency_code"],
        base_plan_amount=Decimal(quote["base_plan_amount"]),
        branch_discount_amount=Decimal(quote["branch_discount_amount"]),
        launch_discount_amount=Decimal(quote["launch_discount_amount"]),
        setup_fee_amount=Decimal(quote["setup_fee_amount"]),
        ai_addon_amount=Decimal(quote["ai_addon_amount"]),
        proration_credit_amount=Decimal(quote["proration_credit_amount"]),
        subtotal_amount=Decimal(quote["subtotal_amount"]),
        tax_label=quote["tax_label"],
        tax_rate_percent=Decimal(quote["tax_rate_percent"]),
        tax_amount=Decimal(quote["tax_amount"]),
        total_amount=Decimal(quote["total_amount"]),
        apply_launch_offer=quote["launch_offer_applied"],
        launch_terms_acknowledged=bool(launch_terms_acknowledged),
        external_reference=ref_clean,
        proof_url=(proof_url or "").strip(),
        payer_note=(payer_note or "").strip(),
    )

    gateway_info = {}
    if provider in (SubscriptionPayment.PROVIDER_PADDLE, SubscriptionPayment.PROVIDER_DODO):
        gateway_info = create_hosted_checkout_if_configured(payment)
        if gateway_info.get("checkout_url") or gateway_info.get("external_id"):
            payment.provider_checkout_url = gateway_info.get("checkout_url", "")
            if gateway_info.get("external_id"):
                payment.external_reference = gateway_info["external_id"]
            payment.provider_payload = gateway_info
            payment.save(update_fields=["provider_checkout_url", "external_reference", "provider_payload", "updated_at"])

    SubscriptionEvent.objects.create(
        subscription=sub,
        merchant=merchant,
        actor=actor,
        event_type="payment_submitted" if initial_status == SubscriptionPayment.STATUS_SUBMITTED else "invoice_created",
        summary=(
            f"Invoice {payment.invoice_number} ({plan.name}, {billing_cycle}, "
            f"{payment.currency_code} {payment.total_amount}) via {provider}."
        ),
        metadata={
            "invoice_number": payment.invoice_number,
            "provider": provider,
            "status": initial_status,
            "total": str(payment.total_amount),
        },
    )

    return payment, {"quote": quote, "gateway": gateway_info}


@transaction.atomic
def submit_manual_payment_proof(
    payment: SubscriptionPayment,
    *,
    external_reference: str,
    proof_url: str = "",
    payer_note: str = "",
    actor=None,
) -> SubscriptionPayment:
    """Attach a Fonepay/eSewa/bank reference to a pending invoice for Super Admin verification."""
    if payment.status not in (SubscriptionPayment.STATUS_PENDING, SubscriptionPayment.STATUS_REJECTED):
        raise SubscriptionError(
            f"Invoice {payment.invoice_number} cannot be updated in status '{payment.status}'.",
            code="invalid_payment_state",
        )
    ref_clean = (external_reference or "").strip()
    if not ref_clean and not proof_url:
        raise SubscriptionError(
            "Provide a transaction reference number or upload a payment receipt.",
            code="reference_required",
        )
    payment.external_reference = ref_clean
    if proof_url:
        payment.proof_url = proof_url.strip()
    if payer_note:
        payment.payer_note = payer_note.strip()
    payment.rejection_reason = ""
    payment.status = SubscriptionPayment.STATUS_SUBMITTED
    payment.save(
        update_fields=[
            "external_reference",
            "proof_url",
            "payer_note",
            "rejection_reason",
            "status",
            "updated_at",
        ]
    )
    SubscriptionEvent.objects.create(
        subscription=payment.subscription,
        merchant=payment.merchant,
        actor=actor,
        event_type="payment_submitted",
        summary=f"Payment proof submitted for {payment.invoice_number} (ref: {ref_clean or 'receipt uploaded'}).",
        metadata={"invoice_number": payment.invoice_number, "external_reference": ref_clean},
    )
    return payment


@transaction.atomic
def verify_and_activate_payment(
    payment: SubscriptionPayment,
    *,
    verified_by=None,
    provider_payload: dict | None = None,
    now=None,
) -> MerchantSubscription:
    """Atomically verify a SubscriptionPayment and activate/renew/upgrade the subscription.

    Idempotent: if ``payment`` is already verified, returns the subscription safely
    without double-extending the billing period.
    """
    now = now or timezone.now()
    payment = SubscriptionPayment.objects.select_for_update().select_related(
        "subscription", "merchant", "target_plan", "market",
    ).get(pk=payment.pk)

    sub = MerchantSubscription.objects.select_for_update().select_related(
        "plan", "market", "merchant",
    ).get(pk=payment.subscription_id)

    if payment.status == SubscriptionPayment.STATUS_VERIFIED:
        return sub
    if payment.status in (SubscriptionPayment.STATUS_REFUNDED, SubscriptionPayment.STATUS_EXPIRED):
        raise SubscriptionError(
            f"Cannot verify invoice {payment.invoice_number} in status '{payment.status}'.",
            code="invalid_payment_state",
        )

    cycle_days = PlanPrice.CYCLE_DAYS.get(payment.target_billing_cycle, 30)

    # Mark payment verified
    payment.status = SubscriptionPayment.STATUS_VERIFIED
    payment.verified_by = verified_by
    payment.verified_at = now
    payment.rejection_reason = ""
    if provider_payload:
        payment.provider_payload = {**(payment.provider_payload or {}), **provider_payload}
    payment.save(
        update_fields=[
            "status",
            "verified_by",
            "verified_at",
            "rejection_reason",
            "provider_payload",
            "updated_at",
        ]
    )

    # Compute new period boundaries
    if payment.payment_type == SubscriptionPayment.TYPE_AI_ADDON:
        # Extend AI add-on only
        base_start = (
            sub.ai_addon_expires_at
            if (sub.ai_addon_expires_at and sub.ai_addon_expires_at > now)
            else now
        )
        sub.ai_addon_enabled = True
        sub.ai_addon_expires_at = base_start + timedelta(days=cycle_days)
    else:
        same_plan_renewal = (
            payment.payment_type == SubscriptionPayment.TYPE_RENEWAL
            and sub.status == MerchantSubscription.STATUS_ACTIVE
            and sub.plan_id == payment.target_plan_id
            and sub.current_period_end
            and sub.current_period_end > now
        )
        period_start = sub.current_period_end if same_plan_renewal else now
        period_end = period_start + timedelta(days=cycle_days)

        sub.plan = payment.target_plan
        sub.market = payment.market
        sub.billing_cycle = payment.target_billing_cycle
        sub.status = MerchantSubscription.STATUS_ACTIVE
        sub.current_period_start = sub.current_period_start if same_plan_renewal else now
        sub.current_period_end = period_end
        sub.grace_period_ends_at = None
        sub.cancel_at_period_end = False
        sub.scheduled_plan = None
        sub.scheduled_billing_cycle = ""
        sub.last_reminder_stage = ""

        # Setup fee is considered satisfied on any verified initial/renewal/upgrade payment
        if payment.setup_fee_amount > ZERO or payment.target_billing_cycle == PlanPrice.CYCLE_YEARLY:
            sub.setup_fee_paid = True

        # Allocate launch slot atomically if applicable and quota remains
        if payment.apply_launch_offer and not sub.launch_offer_applied:
            used = launch_slots_used(payment.market)
            if used < payment.market.launch_offer_quota:
                sub.launch_offer_applied = True
                sub.launch_offer_slot_number = used + 1
                sub.launch_terms_accepted_at = now

        # Sync AI add-on if included
        if payment.include_ai_addon:
            sub.ai_addon_enabled = True
            sub.ai_addon_expires_at = period_end

    sub.save()
    sync_merchant_flags(sub)

    SubscriptionEvent.objects.create(
        subscription=sub,
        merchant=sub.merchant,
        actor=verified_by,
        event_type="payment_verified",
        summary=(
            f"Verified {payment.invoice_number} ({payment.currency_code} {payment.total_amount}). "
            f"{sub.plan.name} active until {sub.current_period_end:%Y-%m-%d}."
        ),
        metadata={
            "invoice_number": payment.invoice_number,
            "plan": sub.plan.code,
            "billing_cycle": sub.billing_cycle,
            "ai_addon": sub.ai_addon_enabled,
            "launch_slot": sub.launch_offer_slot_number,
        },
    )

    # Notify merchant in-app
    try:
        from notifications.models import Notification
        from notifications.services import send_notification

        send_notification(
            user=sub.merchant.user,
            title="Subscription Activated",
            message=(
                f"Payment {payment.invoice_number} verified. Your {sub.plan.name} plan is active "
                f"until {sub.current_period_end:%d %b %Y}."
            ),
            notification_type=Notification.TYPE_GENERAL,
            merchant_name=sub.merchant.business_name,
            context_url="/merchant/subscription",
            merchant_id=sub.merchant.id,
        )
    except Exception:
        pass

    return sub


@transaction.atomic
def reject_payment(
    payment: SubscriptionPayment,
    *,
    reason: str,
    rejected_by=None,
) -> SubscriptionPayment:
    if payment.status == SubscriptionPayment.STATUS_VERIFIED:
        raise SubscriptionError("Cannot reject an already verified payment.", code="already_verified")

    payment.status = SubscriptionPayment.STATUS_REJECTED
    payment.rejection_reason = (reason or "Payment could not be verified.").strip()
    payment.verified_by = rejected_by
    payment.save(update_fields=["status", "rejection_reason", "verified_by", "updated_at"])

    SubscriptionEvent.objects.create(
        subscription=payment.subscription,
        merchant=payment.merchant,
        actor=rejected_by,
        event_type="payment_rejected",
        summary=f"Rejected invoice {payment.invoice_number}: {payment.rejection_reason}",
        metadata={"invoice_number": payment.invoice_number, "reason": payment.rejection_reason},
    )

    try:
        from notifications.models import Notification
        from notifications.services import send_notification

        send_notification(
            user=payment.merchant.user,
            title="Subscription Payment Needs Attention",
            message=f"Invoice {payment.invoice_number} was not verified: {payment.rejection_reason}",
            notification_type=Notification.TYPE_GENERAL,
            merchant_name=payment.merchant.business_name,
            context_url="/merchant/subscription",
            merchant_id=payment.merchant.id,
        )
    except Exception:
        pass

    return payment


@transaction.atomic
def schedule_plan_downgrade(
    merchant,
    *,
    target_plan_code: str,
    target_billing_cycle: str | None = None,
    immediate: bool = False,
    actor=None,
) -> dict:
    """Safely downgrade Zentro POS -> Zentro Order without deleting any merchant data."""
    sub = ensure_merchant_subscription(merchant)
    if sub is None:
        raise SubscriptionError("Subscription not found.", status=404)
    refresh_subscription_status(sub)

    target_plan = SubscriptionPlan.objects.filter(code=target_plan_code, is_active=True).first()
    if target_plan is None:
        raise SubscriptionError("Target plan not found.", code="invalid_plan")

    cycle = target_billing_cycle or sub.billing_cycle
    if not PlanPrice.objects.filter(plan=target_plan, market=sub.market, billing_cycle=cycle, is_active=True).exists():
        cycle = PlanPrice.CYCLE_YEARLY

    active_staff = get_active_staff_count(merchant)
    staff_warning = None
    if target_plan.max_staff_logins > 0 and active_staff > target_plan.max_staff_logins:
        staff_warning = (
            f"You currently have {active_staff} active staff logins (limit for {target_plan.name}: "
            f"{target_plan.max_staff_logins}). Existing staff stay intact, and you can deactivate "
            f"excess logins in Team management."
        )

    if immediate or sub.status in (
        MerchantSubscription.STATUS_TRIALING,
        MerchantSubscription.STATUS_PAST_DUE,
        MerchantSubscription.STATUS_SUSPENDED,
    ):
        old_plan = sub.plan.name
        sub.plan = target_plan
        sub.billing_cycle = cycle
        sub.scheduled_plan = None
        sub.scheduled_billing_cycle = ""
        sub.save(update_fields=["plan", "billing_cycle", "scheduled_plan", "scheduled_billing_cycle", "updated_at"])
        sync_merchant_flags(sub)
        SubscriptionEvent.objects.create(
            subscription=sub,
            merchant=merchant,
            actor=actor,
            event_type="plan_downgraded",
            summary=f"Changed plan from {old_plan} to {target_plan.name} (effective immediately).",
            metadata={"from_plan": old_plan, "to_plan": target_plan.code, "active_staff": active_staff},
        )
        effective = "immediate"
    else:
        sub.scheduled_plan = target_plan
        sub.scheduled_billing_cycle = cycle
        sub.save(update_fields=["scheduled_plan", "scheduled_billing_cycle", "updated_at"])
        SubscriptionEvent.objects.create(
            subscription=sub,
            merchant=merchant,
            actor=actor,
            event_type="downgrade_scheduled",
            summary=(
                f"Scheduled change to {target_plan.name} ({cycle}) at period end "
                f"({sub.current_period_end:%Y-%m-%d})."
                if sub.current_period_end
                else f"Scheduled change to {target_plan.name} ({cycle})."
            ),
            metadata={"to_plan": target_plan.code, "to_cycle": cycle},
        )
        effective = "period_end"

    return {
        "effective": effective,
        "target_plan": target_plan.code,
        "target_billing_cycle": cycle,
        "staff_warning": staff_warning,
    }
