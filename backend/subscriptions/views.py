"""
subscriptions/views.py — mounted at /api/subscriptions/
"""

from __future__ import annotations

import json
import logging
from datetime import timedelta

from django.db.models import Count, Sum
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from .entitlements import get_merchant_entitlements, sync_merchant_flags
from .lifecycle import run_subscription_lifecycle
from .models import (
    MarketPricing,
    MerchantSubscription,
    PlanPrice,
    SubscriptionEvent,
    SubscriptionPayment,
    SubscriptionPlan,
)
from .providers import verify_dodo_signature, verify_paddle_signature
from .serializers import (
    CheckoutRequestSerializer,
    DowngradeRequestSerializer,
    MarketPricingSerializer,
    QuoteRequestSerializer,
    SubmitProofSerializer,
    SubscriptionEventSerializer,
    SubscriptionPaymentSerializer,
    SubscriptionPlanSerializer,
)
from .services import (
    SubscriptionError,
    calculate_subscription_quote,
    create_subscription_checkout,
    ensure_merchant_subscription,
    reject_payment,
    schedule_plan_downgrade,
    submit_manual_payment_proof,
    verify_and_activate_payment,
)

logger = logging.getLogger(__name__)


def _merchant_or_error(request):
    try:
        return request.user.merchant_profile, None
    except Exception:
        return None, Response(
            {"error": "Merchant account required."},
            status=status.HTTP_403_FORBIDDEN,
        )


def _owner_only_error(request):
    if getattr(request, "is_staff_mode", False) or getattr(request, "_staff_worker", None) is not None:
        return Response(
            {"error": "Only the business owner can manage subscription billing."},
            status=status.HTTP_403_FORBIDDEN,
        )
    return None


# ── Public Catalog ────────────────────────────────────────────────────────────


@api_view(["GET"])
@permission_classes([AllowAny])
def subscription_catalog(request):
    """GET /api/subscriptions/catalog/ — live DB-driven plans, markets, prices & launch slots."""
    plans = SubscriptionPlan.objects.filter(is_active=True).order_by("display_order", "id")
    markets = MarketPricing.objects.filter(is_active=True).prefetch_related("plan_prices__plan").order_by("id")
    return Response({
        "plans": SubscriptionPlanSerializer(plans, many=True).data,
        "markets": MarketPricingSerializer(markets, many=True).data,
    })


# ── Merchant Subscription Workspace ───────────────────────────────────────────


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_subscription(request):
    """GET /api/subscriptions/me/ — merchant's current subscription, entitlements, invoices & events."""
    merchant, err = _merchant_or_error(request)
    if err:
        return err

    sub = ensure_merchant_subscription(merchant)
    entitlements = get_merchant_entitlements(merchant)
    payments = (
        SubscriptionPayment.objects.filter(merchant=merchant)
        .select_related("target_plan", "market", "merchant")
        .order_by("-created_at")[:30]
    )
    events = (
        SubscriptionEvent.objects.filter(merchant=merchant)
        .order_by("-created_at")[:25]
    )
    plans = SubscriptionPlan.objects.filter(is_active=True).order_by("display_order", "id")
    markets = MarketPricing.objects.filter(is_active=True).prefetch_related("plan_prices__plan").order_by("id")

    return Response({
        "entitlements": entitlements,
        "market_code": sub.market.market_code if sub else "NP",
        "payments": SubscriptionPaymentSerializer(payments, many=True).data,
        "events": SubscriptionEventSerializer(events, many=True).data,
        "catalog": {
            "plans": SubscriptionPlanSerializer(plans, many=True).data,
            "markets": MarketPricingSerializer(markets, many=True).data,
        },
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def subscription_quote(request):
    """POST /api/subscriptions/quote/ — compute live pre-tax & post-tax quote from DB pricing."""
    merchant, err = _merchant_or_error(request)
    if err:
        return err

    ser = QuoteRequestSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    vd = ser.validated_data
    try:
        quote = calculate_subscription_quote(
            merchant,
            plan_code=vd["plan_code"],
            billing_cycle=vd["billing_cycle"],
            market_code=vd.get("market_code") or None,
            include_ai_addon=vd.get("include_ai_addon", False),
            apply_launch_offer=vd.get("apply_launch_offer", True),
            ai_only=vd.get("ai_only", False),
        )
    except SubscriptionError as exc:
        return Response({"error": exc.message, "code": exc.code}, status=exc.status)

    return Response(quote)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def subscription_checkout(request):
    """POST /api/subscriptions/checkout/ — create invoice + submit Nepal payment proof or start MoR checkout."""
    owner_err = _owner_only_error(request)
    if owner_err:
        return owner_err
    merchant, err = _merchant_or_error(request)
    if err:
        return err

    ser = CheckoutRequestSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    vd = ser.validated_data
    try:
        payment, extra = create_subscription_checkout(
            merchant,
            plan_code=vd["plan_code"],
            billing_cycle=vd["billing_cycle"],
            provider=vd["provider"],
            market_code=vd.get("market_code") or None,
            include_ai_addon=vd.get("include_ai_addon", False),
            apply_launch_offer=vd.get("apply_launch_offer", True),
            launch_terms_acknowledged=vd.get("launch_terms_acknowledged", False),
            external_reference=vd.get("external_reference", ""),
            proof_url=vd.get("proof_url", ""),
            payer_note=vd.get("payer_note", ""),
            ai_only=vd.get("ai_only", False),
            actor=request.user,
        )
    except SubscriptionError as exc:
        return Response({"error": exc.message, "code": exc.code}, status=exc.status)

    return Response(
        {
            "payment": SubscriptionPaymentSerializer(payment).data,
            "quote": extra["quote"],
            "gateway": extra["gateway"],
            "entitlements": get_merchant_entitlements(merchant),
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def submit_payment_proof(request, payment_id):
    """POST /api/subscriptions/payments/<uuid>/submit-proof/ — submit Fonepay/eSewa/bank ref."""
    owner_err = _owner_only_error(request)
    if owner_err:
        return owner_err
    merchant, err = _merchant_or_error(request)
    if err:
        return err

    payment = SubscriptionPayment.objects.filter(id=payment_id, merchant=merchant).first()
    if payment is None:
        return Response({"error": "Invoice not found."}, status=status.HTTP_404_NOT_FOUND)

    ser = SubmitProofSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        updated = submit_manual_payment_proof(
            payment,
            external_reference=ser.validated_data.get("external_reference", ""),
            proof_url=ser.validated_data.get("proof_url", ""),
            payer_note=ser.validated_data.get("payer_note", ""),
            actor=request.user,
        )
    except SubscriptionError as exc:
        return Response({"error": exc.message, "code": exc.code}, status=exc.status)

    return Response({"payment": SubscriptionPaymentSerializer(updated).data})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def downgrade_subscription(request):
    """POST /api/subscriptions/downgrade/ — safely move from Zentro POS to Zentro Order."""
    owner_err = _owner_only_error(request)
    if owner_err:
        return owner_err
    merchant, err = _merchant_or_error(request)
    if err:
        return err

    ser = DowngradeRequestSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        result = schedule_plan_downgrade(
            merchant,
            target_plan_code=ser.validated_data["target_plan_code"],
            target_billing_cycle=ser.validated_data.get("target_billing_cycle") or None,
            immediate=ser.validated_data.get("immediate", False),
            actor=request.user,
        )
    except SubscriptionError as exc:
        return Response({"error": exc.message, "code": exc.code}, status=exc.status)

    return Response({
        **result,
        "entitlements": get_merchant_entitlements(merchant),
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def toggle_cancel_at_period_end(request):
    """POST /api/subscriptions/cancel/ — toggle cancel_at_period_end cleanly without losing history."""
    owner_err = _owner_only_error(request)
    if owner_err:
        return owner_err
    merchant, err = _merchant_or_error(request)
    if err:
        return err

    sub = ensure_merchant_subscription(merchant)
    cancel_flag = bool(request.data.get("cancel_at_period_end", True))
    sub.cancel_at_period_end = cancel_flag
    sub.save(update_fields=["cancel_at_period_end", "updated_at"])

    SubscriptionEvent.objects.create(
        subscription=sub,
        merchant=merchant,
        actor=request.user,
        event_type="cancel_scheduled" if cancel_flag else "cancel_reverted",
        summary=(
            "Scheduled subscription cancellation at period end."
            if cancel_flag
            else "Kept subscription active for renewal."
        ),
    )
    return Response({"entitlements": get_merchant_entitlements(merchant)})


# ── International Merchant-of-Record Webhooks ─────────────────────────────────


@csrf_exempt
@api_view(["POST"])
@permission_classes([AllowAny])
def paddle_webhook(request):
    """POST /api/subscriptions/webhooks/paddle/ — HMAC-verified Paddle Billing webhook."""
    raw = request.body
    sig = request.headers.get("Paddle-Signature", "")
    if not verify_paddle_signature(raw, sig):
        return Response({"error": "Invalid Paddle webhook signature."}, status=status.HTTP_403_FORBIDDEN)

    try:
        payload = json.loads(raw.decode("utf-8"))
    except Exception:
        return Response({"error": "Malformed JSON payload."}, status=status.HTTP_400_BAD_REQUEST)

    event_type = payload.get("event_type", "")
    data = payload.get("data", {}) or {}
    custom = data.get("custom_data", {}) or {}
    invoice_no = custom.get("invoice_number") or ""
    payment_id = custom.get("payment_id") or ""
    ext_id = data.get("id", "")

    if event_type in ("transaction.completed", "transaction.paid"):
        payment = None
        if payment_id:
            payment = SubscriptionPayment.objects.filter(id=payment_id).first()
        if payment is None and invoice_no:
            payment = SubscriptionPayment.objects.filter(invoice_number=invoice_no).first()
        if payment is None and ext_id:
            payment = SubscriptionPayment.objects.filter(external_reference=ext_id).first()
        if payment is None:
            return Response({"received": True, "matched": False})

        if ext_id and not payment.external_reference:
            payment.external_reference = ext_id
            payment.save(update_fields=["external_reference", "updated_at"])

        verify_and_activate_payment(payment, provider_payload={"paddle_event": event_type, "transaction_id": ext_id})
        return Response({"received": True, "verified": True, "invoice_number": payment.invoice_number})

    return Response({"received": True, "ignored": event_type})


@csrf_exempt
@api_view(["POST"])
@permission_classes([AllowAny])
def dodo_webhook(request):
    """POST /api/subscriptions/webhooks/dodo/ — HMAC-verified Dodo Payments webhook."""
    raw = request.body
    sig = request.headers.get("webhook-signature", "") or request.headers.get("X-Dodo-Signature", "")
    wh_id = request.headers.get("webhook-id", "")
    wh_ts = request.headers.get("webhook-timestamp", "")
    if not verify_dodo_signature(raw, sig, webhook_id=wh_id, timestamp=wh_ts):
        return Response({"error": "Invalid Dodo Payments webhook signature."}, status=status.HTTP_403_FORBIDDEN)

    try:
        payload = json.loads(raw.decode("utf-8"))
    except Exception:
        return Response({"error": "Malformed JSON payload."}, status=status.HTTP_400_BAD_REQUEST)

    event_type = payload.get("type", "") or payload.get("event_type", "")
    data = payload.get("data", {}) or {}
    meta = data.get("metadata", {}) or {}
    invoice_no = meta.get("invoice_number") or ""
    payment_id = meta.get("payment_id") or ""
    ext_id = data.get("payment_id", "") or data.get("id", "")

    if event_type in ("payment.succeeded", "subscription.active", "subscription.renewed"):
        payment = None
        if payment_id:
            payment = SubscriptionPayment.objects.filter(id=payment_id).first()
        if payment is None and invoice_no:
            payment = SubscriptionPayment.objects.filter(invoice_number=invoice_no).first()
        if payment is None and ext_id:
            payment = SubscriptionPayment.objects.filter(external_reference=ext_id).first()
        if payment is None:
            return Response({"received": True, "matched": False})

        if ext_id and not payment.external_reference:
            payment.external_reference = ext_id
            payment.save(update_fields=["external_reference", "updated_at"])

        verify_and_activate_payment(payment, provider_payload={"dodo_event": event_type, "payment_id": ext_id})
        return Response({"received": True, "verified": True, "invoice_number": payment.invoice_number})

    return Response({"received": True, "ignored": event_type})


# ── Super Admin Endpoints ─────────────────────────────────────────────────────


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_overview(request):
    """GET /api/subscriptions/admin/overview/ — Super Admin metrics & pending verification queue."""
    counts = dict(
        MerchantSubscription.objects.values_list("status").annotate(n=Count("id"))
    )
    pending_payments = (
        SubscriptionPayment.objects.filter(
            status__in=[SubscriptionPayment.STATUS_SUBMITTED, SubscriptionPayment.STATUS_PENDING]
        )
        .select_related("merchant", "target_plan", "market")
        .order_by("-created_at")[:50]
    )
    verified_total = (
        SubscriptionPayment.objects.filter(status=SubscriptionPayment.STATUS_VERIFIED)
        .values("currency_code")
        .annotate(total=Sum("total_amount"), count=Count("id"))
    )
    markets = MarketPricing.objects.all().prefetch_related("plan_prices__plan")
    return Response({
        "status_counts": counts,
        "verified_revenue_by_currency": list(verified_total),
        "pending_payments": SubscriptionPaymentSerializer(pending_payments, many=True).data,
        "markets": MarketPricingSerializer(markets, many=True).data,
    })


@api_view(["POST"])
@permission_classes([IsAdminUser])
def admin_verify_payment(request, payment_id):
    """POST /api/subscriptions/admin/payments/<uuid>/verify/"""
    payment = SubscriptionPayment.objects.filter(id=payment_id).first()
    if payment is None:
        return Response({"error": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
    try:
        sub = verify_and_activate_payment(payment, verified_by=request.user)
    except SubscriptionError as exc:
        return Response({"error": exc.message, "code": exc.code}, status=exc.status)
    return Response({
        "verified": True,
        "payment": SubscriptionPaymentSerializer(
            SubscriptionPayment.objects.get(pk=payment.pk)
        ).data,
        "entitlements": get_merchant_entitlements(sub.merchant),
    })


@api_view(["POST"])
@permission_classes([IsAdminUser])
def admin_reject_payment(request, payment_id):
    """POST /api/subscriptions/admin/payments/<uuid>/reject/"""
    payment = SubscriptionPayment.objects.filter(id=payment_id).first()
    if payment is None:
        return Response({"error": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
    reason = (request.data.get("reason") or "Payment verification failed.").strip()
    try:
        updated = reject_payment(payment, reason=reason, rejected_by=request.user)
    except SubscriptionError as exc:
        return Response({"error": exc.message, "code": exc.code}, status=exc.status)
    return Response({"payment": SubscriptionPaymentSerializer(updated).data})


@api_view(["PATCH"])
@permission_classes([IsAdminUser])
def admin_override_merchant_subscription(request, merchant_id):
    """PATCH /api/subscriptions/admin/merchants/<id>/ — Super Admin manual plan/IRD/AI/period control."""
    from merchants.models import MerchantProfile

    merchant = MerchantProfile.objects.filter(id=merchant_id).first()
    if merchant is None:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)
    sub = ensure_merchant_subscription(merchant)

    data = request.data
    changes = {}

    if "plan_code" in data:
        plan = SubscriptionPlan.objects.filter(code=data["plan_code"]).first()
        if not plan:
            return Response({"error": "Invalid plan_code."}, status=status.HTTP_400_BAD_REQUEST)
        sub.plan = plan
        changes["plan"] = plan.code
    if "market_code" in data:
        mkt = MarketPricing.objects.filter(market_code=data["market_code"]).first()
        if not mkt:
            return Response({"error": "Invalid market_code."}, status=status.HTTP_400_BAD_REQUEST)
        sub.market = mkt
        changes["market"] = mkt.market_code
    if "status" in data and data["status"] in dict(MerchantSubscription.STATUS_CHOICES):
        sub.status = data["status"]
        changes["status"] = data["status"]
    if "extend_days" in data:
        days = int(data["extend_days"])
        base = sub.current_period_end if (sub.current_period_end and sub.current_period_end > timezone.now()) else timezone.now()
        sub.current_period_end = base + timedelta(days=days)
        if sub.status == MerchantSubscription.STATUS_TRIALING:
            sub.trial_ends_at = sub.current_period_end
        sub.grace_period_ends_at = None
        changes["extend_days"] = days
    if "ai_addon_enabled" in data:
        sub.ai_addon_enabled = bool(data["ai_addon_enabled"])
        changes["ai_addon_enabled"] = sub.ai_addon_enabled
    if "ai_monthly_limit_override" in data:
        val = data["ai_monthly_limit_override"]
        sub.ai_monthly_limit_override = int(val) if val not in (None, "") else None
        changes["ai_monthly_limit_override"] = sub.ai_monthly_limit_override
    if "ird_pos_override" in data:
        sub.ird_pos_override = bool(data["ird_pos_override"])
        changes["ird_pos_override"] = sub.ird_pos_override
    if "ird_pos_override_reason" in data:
        sub.ird_pos_override_reason = str(data["ird_pos_override_reason"] or "")[:255]
    if "branch_discount_override" in data:
        val = data["branch_discount_override"]
        sub.branch_discount_override = None if val is None else bool(val)
        changes["branch_discount_override"] = sub.branch_discount_override
    if "admin_notes" in data:
        sub.admin_notes = str(data["admin_notes"] or "")

    sub.save()
    sync_merchant_flags(sub)

    SubscriptionEvent.objects.create(
        subscription=sub,
        merchant=merchant,
        actor=request.user,
        event_type="admin_override",
        summary=f"Super Admin updated subscription ({', '.join(changes.keys()) or 'notes'}).",
        metadata=changes,
    )
    return Response({"entitlements": get_merchant_entitlements(merchant)})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def admin_run_lifecycle(request):
    """POST /api/subscriptions/admin/lifecycle/run/ — run reminders, grace & expiry sweep now."""
    stats = run_subscription_lifecycle()
    return Response(stats)
