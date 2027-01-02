import json
import logging
import uuid
from decimal import Decimal

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Sum, Count, Q, F
from django.db.models.functions import Coalesce
from django.db import IntegrityError
from django.utils import timezone
from zoneinfo import ZoneInfo

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from drf_spectacular.utils import extend_schema

from config.api_docs import ErrorResponseSerializer
from merchants.models import MerchantProfile, MenuItem
from merchants.serializers import MenuOptionGroupSerializer
from orders.models import Order, OrderItem, OrderItemOption, DiningSession, KitchenOrderTicket
from orders.serializers import KitchenOrderTicketSerializer, OrderSerializer
from orders.services.dining import (
    generate_next_kot_number,
    serialize_kot_items_data,
    get_active_dining_session,
    create_dining_session,
    create_kot_for_order,
    consolidate_items_into_bill,
    close_dining_session_for_order,
)
from accounts.models import CustomerProfile, User
from notifications.services import send_notification
from notifications.models import Notification
from orders.views import _award_loyalty, _deduct_reward_redemption_points
from config.order_utils import parse_quantity, QuantityValidationError
from inventory.order_stock import safe_deduct_stock_for_order, safe_restore_stock_for_order

from .models import (
    PosDevice, ShiftWorker, CashShift, PosPayment,
    PosDiscount, PosAuditLog, ProcessedClientMutation,
    CreditAccount, CreditTransaction,
    DebitAccount, DebitTransaction,
    StaffSchedule, PosCashMovement,
    StaffShift, StaffShiftArea, StaffPreparationArea,
)
from .serializers import (
    PosDeviceSerializer, RegisterDeviceSerializer,
    PosLoginSerializer, PosDeviceRegisterSerializer, PosBootstrapSerializer,
    ShiftWorkerSerializer, CreateWorkerSerializer, UpdateWorkerSerializer,
    WorkerLoginSerializer, StaffLoginSerializer,
    CashShiftSerializer, OpenShiftSerializer, CloseShiftSerializer,
    StaffShiftSerializer, OpenStaffShiftSerializer, CloseStaffShiftSerializer,
    PosPaymentSerializer, CreatePaymentSerializer, CreateSplitPaymentSerializer,
    PosDiscountSerializer, ApplyDiscountSerializer,
    PosAuditLogSerializer,
    CreditAccountSerializer, CreditSaleSerializer,
    CreditRepaymentSerializer, CreditTransactionSerializer,
    DebitAccountSerializer, DebitTopupSerializer, DebitPurchaseSerializer,
    DebitAdjustmentSerializer, DebitTransactionSerializer,
    PosSettingsSerializer,
    PosCashMovementSerializer, CreateCashMovementSerializer,
)
from .permissions import (
    IsMerchantUser, IsPosEnabled, IsPosDevice,
)

logger = logging.getLogger(__name__)

# Money is always serialised with 2 decimal places.
MONEY = Decimal("0.01")


def _report_money(value):
    """
    Format a report total as a 2dp decimal string.

    SQLite's SUM drops trailing zeros, so the same figure can arrive as "4500"
    or "4500.00" depending on whether a row happened to round. Reports must be
    byte-stable so a client can diff or re-total them.
    """
    return str((Decimal(value) if value is not None else Decimal("0")).quantize(MONEY))


# ── Helpers ────────────────────────────────────────────────────────────────────

def _loyalty_spend_rate(merchant) -> Decimal:
    """Spend points per unit of currency (LoyaltyRules.points_per_npr), or 0."""
    try:
        rate = merchant.loyalty_rules.points_per_npr
    except Exception:
        return Decimal("0")
    return Decimal(str(rate)) if rate and rate > 0 else Decimal("0")


def _perm_denied(worker, code, request=None):
    """403 response unless the employee's role allows ``code`` (pos.rbac).

    The one place POS endpoints ask "may this employee do this?". Returns
    None when allowed, or when no employee is named (the owner session).
    """
    from . import rbac

    if worker is None and request is not None:
        worker = getattr(request, "worker", None) or rbac.request_worker(request)

    if worker is None or rbac.worker_can(worker, code):
        return None
    return Response(
        {"error": "You don't have permission to do this. Ask a manager.", "code": "no_permission", "required_permission": code},
        status=status.HTTP_403_FORBIDDEN,
    )


def _worker_rbac_fields(worker):
    """Role name, permissions and dining areas for POS clients."""
    from . import rbac

    areas = rbac.allowed_area_ids(worker)
    return {
        "staff_code": worker.staff_code,
        "phone": worker.phone,
        "email": worker.email,
        "role_name": rbac.worker_role(worker).name,
        "permissions": sorted(rbac.worker_permissions(worker)),
        "area_ids": sorted(areas) if areas is not None else None,
    }


def _pos_tables(merchant):
    """Active tables with their dining area, for the POS table screen."""
    from merchants.models import MerchantTable

    tables = (
        MerchantTable.objects.filter(merchant=merchant, is_active=True)
        .filter(Q(area__isnull=True) | Q(area__is_active=True))
        .select_related("area")
        .order_by("area__display_order", "area__name", "table_number")
    )
    return [
        {
            "id": t.id, "name": t.name, "table_number": t.table_number,
            "public_token": t.public_token, "seats": t.seats,
            "area_id": t.area_id, "area_name": t.area.name if t.area_id else "",
        }
        for t in tables
    ]


def _get_merchant(request):
    try:
        return request.user.merchant_profile
    except (AttributeError, MerchantProfile.DoesNotExist):
        return None


def _reject_disabled_payment_method(merchant, method):
    """
    Return a human-readable error when `method` is not one this merchant
    accepts, otherwise None.

    QR has an extra rule: a merchant can only take a QR payment if they have
    enabled QR *and* uploaded a QR image, because staff have nothing to show
    the customer otherwise. This keeps "QR enabled but no image" from silently
    becoming an un-collectable tender.
    """
    if not method or method == PosPayment.METHOD_SPLIT:
        # `split` is never chosen directly; it is a marker for multi-tender.
        return None

    if method not in merchant.accepted_payment_method_keys():
        label = merchant.payment_method_label(method)
        return f"{label} is not enabled for this merchant."

    if method == PosPayment.METHOD_BANK_QR and not merchant.can_accept_qr_payment():
        return (
            "QR payment is not set up yet. Add and enable a payment QR in "
            "Settings → Payments first."
        )
    return None


_DEFAULT_PAYMENT_QR_INSTRUCTIONS = (
    "Scan the QR with your payment app, then show confirmation to staff."
)


def _payment_qr_payloads(merchant):
    """
    Serialise all of the merchant's enabled payment QRs for POS responses.

    The images are uploaded through `POST /api/media/upload/payment-qr/`,
    which sniffs the file with Pillow, re-encodes it and stores it under a
    server-generated name, so every URL points to a re-encoded raster image.
    No HTML is ever accepted or rendered.
    """
    if not merchant.payment_qr_enabled:
        return []
    entries = merchant.payment_qr_entries()
    if not entries:
        return []
    default_label = merchant.payment_method_label(PosPayment.METHOD_BANK_QR)
    payloads = []
    for index, entry in enumerate(entries):
        name = entry["name"] or (
            default_label if len(entries) == 1 else f"{default_label} {index + 1}"
        )
        payloads.append({
            "id": entry["id"],
            "url": entry["url"],
            "name": name,
            "instructions": entry["instructions"] or _DEFAULT_PAYMENT_QR_INSTRUCTIONS,
            "account_name": entry["account_name"],
        })
    return payloads


def _payment_qr_payload(merchant):
    """Backward-compatible single-QR payload: the first enabled QR or None."""
    payloads = _payment_qr_payloads(merchant)
    return payloads[0] if payloads else None


# Methods where a transaction reference is genuinely useful. This is a UI hint
# only — nothing is ever *required*, because Zentro records rather than
# processes the payment.
_PAYMENT_REFERENCE_HINT = {
    PosPayment.METHOD_CARD,
    PosPayment.METHOD_BANK_QR,
    PosPayment.METHOD_MOBILE_WALLET,
    PosPayment.METHOD_OTHER,
}


def _payment_methods_for_client(merchant):
    """
    Build the display list of payment methods for Collect Payment.

    Each entry is {key, label, requires_reference, is_qr}. Only methods the
    merchant accepts are returned, and QR is dropped unless a QR image is
    actually configured — staff must never be offered a QR tender with nothing
    to show the customer.
    """
    keys = merchant.accepted_payment_method_keys()
    out = []
    for key in keys:
        if key == PosPayment.METHOD_BANK_QR and not merchant.can_accept_qr_payment():
            continue
        out.append({
            "key": key,
            "label": merchant.payment_method_label(key),
            "requires_reference": key in _PAYMENT_REFERENCE_HINT,
            "is_qr": key == PosPayment.METHOD_BANK_QR,
        })
    return out


def _pos_settings_payload(merchant):
    """Serialised POS settings plus the resolved payment-recording config."""
    data = PosSettingsSerializer(merchant).data
    data = dict(data)
    data["accepted_payment_methods"] = merchant.accepted_payment_method_keys()
    data["payment_methods"] = _payment_methods_for_client(merchant)
    data["payment_qrs"] = _payment_qr_payloads(merchant)
    data["payment_qr"] = _payment_qr_payload(merchant)
    return data


def _payment_method_breakdown(merchant, payments_qs):
    """
    Per-method payment totals for reports.

    Every recordable method is present in the result, zero-filled, so the UI
    can render a stable "Cash / Card / QR / Bank Transfer / Other" table
    instead of a list whose rows appear and disappear with the day's takings.
    Methods are never merged: Card, QR, Bank Transfer and Mobile Wallet each
    keep their own bucket even though staff confirm them all by hand, because
    they share a confirmation flow, not a value.

    Amounts are returned as decimal strings — never floats — so a report total
    can be compared exactly against the payment records behind it.
    """
    totals = {
        row["payment_method"]: row
        for row in payments_qs.values("payment_method").annotate(
            count=Count("id", distinct=True),
            amount=Sum("amount"),
            change=Sum("change_amount"),
        )
    }

    def _money(value):
        return _report_money(value)

    breakdown = []
    for key, label in PosPayment.METHOD_CHOICES:
        # `split` is a marker for multi-tender orders, not a tender of its own:
        # the individual legs are already recorded under their real methods.
        if key == PosPayment.METHOD_SPLIT:
            continue
        row = totals.get(key)
        if row is None and not merchant.payment_methods_configured \
                and key not in merchant.accepted_payment_method_keys():
            # Merchant never configured methods and does not offer this one;
            # keep the response lean without hiding a method that took money.
            continue
        breakdown.append({
            "method": key,
            "label": merchant.payment_method_label(key),
            "count": int(row["count"]) if row else 0,
            "amount": _money(row["amount"] if row else None),
            "change": _money(row["change"] if row else None),
        })

    # Surface any method that received money but is no longer in METHOD_CHOICES
    # (e.g. a provider key added by a later release) so totals stay complete.
    known = {b["method"] for b in breakdown}
    for key, row in totals.items():
        if key and key not in known:
            breakdown.append({
                "method": key,
                "label": merchant.payment_method_label(key),
                "count": int(row["count"] or 0),
                "amount": _money(row["amount"]),
                "change": _money(row["change"]),
            })
    return breakdown


def _require_pos(merchant):
    if not merchant:
        return False
    from subscriptions.entitlements import can_use_pos

    allowed, _, _ = can_use_pos(merchant)
    return allowed


def _resolve_pos_device(merchant, device_id):
    """Validate a provided POS device id belongs to this merchant.

    Money/POS-authoritative endpoints attribute transactions to a device; reject
    a device that is not an active device of the current merchant (prevents
    foreign/bogus device ids from being silently accepted).
    """
    if not device_id:
        return None
    try:
        return PosDevice.objects.get(
            id=device_id, merchant=merchant, is_active=True,
        )
    except (PosDevice.DoesNotExist, ValueError):
        return None


def _audit(merchant, action, *, device=None, worker=None, user=None,
           entity_type="", entity_id="", metadata=None):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    if user is not None and not isinstance(user, User):
        user = None
    PosAuditLog.objects.create(
        merchant=merchant,
        device=device,
        worker=worker,
        user=user,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        metadata=metadata or {},
    )


def _notify_safe(**kwargs):
    try:
        send_notification(**kwargs)
    except Exception:
        logger.exception("Notification failed (POS flow continues)")


# The POS cart labels fulfillment "dine-in" / "takeaway"; map those onto the
# Order model's choices so dine-in orders aren't silently stored as pickup.
_POS_FULFILLMENT_ALIASES = {
    "dine-in": Order.FULFILLMENT_DINE_IN,
    "takeaway": Order.FULFILLMENT_PICKUP,
    "take-away": Order.FULFILLMENT_PICKUP,
}


# ── Health Check ───────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def health_check(request):
    return Response({
        "status": "ok",
        "server_time": timezone.now().isoformat(),
        "user_role": request.user.role,
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def pos_ws_token(request):
    from datetime import timedelta

    from rest_framework_simplejwt.tokens import AccessToken

    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    from . import rbac

    worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)
    denied = _perm_denied(worker, "orders.view", request)
    if denied:
        return denied

    token = AccessToken.for_user(request.user)
    token["ws_auth"] = True
    token["pos_merchant_id"] = merchant.id
    if worker is not None:
        token["pos_worker_id"] = str(worker.id)
    token.set_exp(lifetime=timedelta(seconds=60))

    return Response({"token": str(token), "expires_in": 60})


# ══════════════════════════════════════════════════════════════════════════════
# POS LOGIN & BOOTSTRAP (Phase 4)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([AllowAny])
@transaction.atomic
def pos_login(request):
    """
    POS login: merchant authenticates with email/password.
    Returns JWT tokens and merchant info.
    Device must be registered separately after login.
    """
    from django.contrib.auth import authenticate
    from rest_framework_simplejwt.tokens import RefreshToken
    from accounts.models import User

    ser = PosLoginSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    user = authenticate(
        request,
        username=ser.validated_data["email"],
        password=ser.validated_data["password"],
    )

    if user is None:
        return Response(
            {"error": "Invalid credentials."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    if not user.is_active:
        return Response(
            {"error": "This account is inactive."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if not hasattr(user, "merchant_profile"):
        return Response(
            {"error": "This account does not have merchant access."},
            status=status.HTTP_403_FORBIDDEN,
        )

    merchant = user.merchant_profile
    if not merchant.pos_enabled:
        return Response(
            {"error": "POS is not enabled for this merchant."},
            status=status.HTTP_403_FORBIDDEN,
        )

    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    refresh["email"] = user.email

    _audit(merchant, PosAuditLog.ACTION_MERCHANT_LOGIN,
           user=user, entity_type="merchant", entity_id=merchant.id)

    return Response({
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "merchant": {
            "id": merchant.id,
            "business_name": merchant.business_name,
            "slug": merchant.slug,
            "logo_url": merchant.logo_url,
            "pos_enabled": merchant.pos_enabled,
            "offline_pos_enabled": merchant.offline_pos_enabled,
            "shift_management_enabled": merchant.shift_management_enabled,
            "discounts_enabled": merchant.discounts_enabled,
            "credit_accounts_enabled": merchant.credit_accounts_enabled,
            "debit_accounts_enabled": merchant.debit_accounts_enabled,
            "receipt_printing_enabled": merchant.receipt_printing_enabled,
            "currency_code": merchant.currency_code,
            "currency_symbol": merchant.currency_symbol,
            "address": merchant.address or "",
            "phone": merchant.phone or "",
            "tagline": merchant.description or "",
            "receipt_footer_text": merchant.receipt_footer_text or "",
        },
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def pos_device_authorize(request):
    """
    Authorize a POS device after merchant login.
    If device_token is provided, re-authorize existing device.
    Otherwise register a new device.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = PosDeviceRegisterSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    existing_token = ser.validated_data.get("device_token", "")

    if existing_token:
        # Re-authorize: find device by token hash
        from .models import _hash_token
        token_hash = _hash_token(existing_token)
        try:
            device = PosDevice.objects.get(
                device_token_hash=token_hash,
                merchant=merchant,
            )
        except PosDevice.DoesNotExist:
            return Response(
                {"error": "Invalid device token. Please register a new device."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not device.is_active:
            device.is_active = True
            device.last_seen_at = timezone.now()
            device.save(update_fields=["is_active", "last_seen_at", "updated_at"])
        else:
            device.last_seen_at = timezone.now()
            device.save(update_fields=["last_seen_at", "updated_at"])

        _audit(merchant, PosAuditLog.ACTION_DEVICE_REGISTER,
               device=device, user=request.user,
               entity_type="pos_device", entity_id=device.id,
               metadata={"action": "re_authorize"})

        return Response({
            "device": PosDeviceSerializer(device).data,
            "device_token": existing_token,
        })

    # Register new device
    device, token = PosDevice.register(
        merchant=merchant,
        name=ser.validated_data["name"],
        platform=ser.validated_data.get("platform", ""),
        user_agent=ser.validated_data.get("user_agent", ""),
    )

    _audit(merchant, PosAuditLog.ACTION_DEVICE_REGISTER,
           device=device, user=request.user,
           entity_type="pos_device", entity_id=device.id,
           metadata={"name": device.name, "platform": device.platform})

    return Response({
        "device": PosDeviceSerializer(device).data,
        "device_token": token,
    }, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def pos_bootstrap(request):
    """
    Bootstrap the POS terminal with all data needed for offline readiness.
    Returns: workers, menu, settings, active shift, recent orders.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    device_id = request.data.get("device_id")
    if not device_id:
        return Response({"error": "device_id is required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        device = PosDevice.objects.get(
            id=device_id, merchant=merchant, is_active=True,
        )
    except PosDevice.DoesNotExist:
        return Response({"error": "Device not found or deactivated."},
                        status=status.HTTP_404_NOT_FOUND)

    device.last_seen_at = timezone.now()
    device.save(update_fields=["last_seen_at", "updated_at"])

    # Workers
    workers = ShiftWorker.objects.filter(merchant=merchant, is_active=True, is_deleted=False)
    workers_data = []
    for w in workers:
        workers_data.append({
            "id": str(w.id),
            "display_name": w.display_name,
            "role": w.role,
            "can_apply_discount": w.can_apply_discount,
            "can_process_refund": w.can_process_refund,
            "can_close_shift": w.can_close_shift,
            "can_view_reports": w.can_view_reports,
            "is_active": w.is_active,
            **_worker_rbac_fields(w),
        })

    # Menu items (carries variant/modifier groups so the grid can open a picker)
    categories = _pos_menu_categories(merchant)

    # Active shift for this device
    active_shift = CashShift.objects.filter(
        merchant=merchant, device=device, status=CashShift.STATUS_OPEN,
    ).first()

    # POS settings. Reuse the single resolved payload rather than repeating a
    # hand-rolled subset: the copy that used to live here was missing
    # tax_enabled and the whole payment block, so the till showed default tenders
    # and never rendered the merchant's payment QR.
    pos_settings = _pos_settings_payload(merchant)

    # Tables
    from merchants.models import MerchantTable
    tables_data = _pos_tables(merchant)

    # Recent orders (last 20)
    recent_orders = Order.objects.filter(
        merchant=merchant,
    ).select_related("customer__user").prefetch_related("items")[:20]

    from orders.serializers import OrderSerializer
    recent_orders_data = OrderSerializer(recent_orders, many=True, context={"request": request}).data

    # Incoming orders (pending/confirmed from online sources)
    incoming_orders = Order.objects.filter(
        merchant=merchant,
        source__in=["customer_app", "table_qr"],
        status__in=["pending", "confirmed"],
    ).select_related("customer__user").prefetch_related("items")[:20]
    incoming_orders_data = OrderSerializer(incoming_orders, many=True, context={"request": request}).data

    device.last_sync_at = timezone.now()
    device.save(update_fields=["last_sync_at", "updated_at"])

    return Response({
        "merchant": {
            "id": merchant.id,
            "business_name": merchant.business_name,
            "slug": merchant.slug,
            "logo_url": merchant.logo_url,
            "gst_number": getattr(merchant, "gst_number", "") or "",
            "address": merchant.address or "",
            "phone": merchant.phone or "",
            "tagline": merchant.description or "",
            "receipt_footer_text": merchant.receipt_footer_text or "",
        },
        "device": PosDeviceSerializer(device).data,
        "workers": workers_data,
        "menu": {
            "snapshot_at": timezone.now().isoformat(),
            "total_items": sum(len(v) for v in categories.values()),
            "categories": categories,
        },
        "tables": tables_data,
        "active_shift": CashShiftSerializer(active_shift).data if active_shift else None,
        "pos_settings": pos_settings,
        "subscription": __import__("subscriptions.entitlements", fromlist=["get_merchant_entitlements"]).get_merchant_entitlements(merchant),
        "recent_orders": recent_orders_data,
        "incoming_orders": incoming_orders_data,
    })


@api_view(["GET"])
@permission_classes([IsPosDevice])
@throttle_classes([])
def pos_bootstrap_device(request):
    """
    Bootstrap POS terminal using device token auth (no JWT required).
    Used for session persistence across page refreshes.

    Headers: X-Pos-Device-Id, X-Pos-Device-Token
    """
    device = request.pos_device
    merchant = request.pos_merchant

    # Workers
    workers = ShiftWorker.objects.filter(merchant=merchant, is_active=True, is_deleted=False)
    workers_data = []
    for w in workers:
        workers_data.append({
            "id": str(w.id),
            "display_name": w.display_name,
            "role": w.role,
            "can_apply_discount": w.can_apply_discount,
            "can_process_refund": w.can_process_refund,
            "can_close_shift": w.can_close_shift,
            "can_view_reports": w.can_view_reports,
            "is_active": w.is_active,
            **_worker_rbac_fields(w),
        })

    # Menu items (carries variant/modifier groups so the grid can open a picker)
    categories = _pos_menu_categories(merchant)

    # Active shift for this device
    active_shift = CashShift.objects.filter(
        merchant=merchant, device=device, status=CashShift.STATUS_OPEN,
    ).first()

    # POS settings. Reuse the single resolved payload rather than repeating a
    # hand-rolled subset: the copy that used to live here was missing
    # tax_enabled and the whole payment block, so the till showed default tenders
    # and never rendered the merchant's payment QR.
    pos_settings = _pos_settings_payload(merchant)

    # Tables
    from merchants.models import MerchantTable
    tables_data = _pos_tables(merchant)

    # Recent orders (last 20)
    recent_orders = Order.objects.filter(
        merchant=merchant,
    ).select_related("customer__user").prefetch_related("items")[:20]

    from orders.serializers import OrderSerializer
    recent_orders_data = OrderSerializer(recent_orders, many=True, context={"request": request}).data

    # Incoming orders (pending/confirmed from online sources)
    incoming_orders = Order.objects.filter(
        merchant=merchant,
        source__in=["customer_app", "table_qr"],
        status__in=["pending", "confirmed"],
    ).select_related("customer__user").prefetch_related("items")[:20]
    incoming_orders_data = OrderSerializer(incoming_orders, many=True, context={"request": request}).data

    device.last_sync_at = timezone.now()
    device.save(update_fields=["last_sync_at", "updated_at"])

    return Response({
        "merchant": {
            "id": merchant.id,
            "business_name": merchant.business_name,
            "slug": merchant.slug,
            "logo_url": merchant.logo_url,
            "gst_number": getattr(merchant, "gst_number", "") or "",
            "address": merchant.address or "",
            "phone": merchant.phone or "",
            "tagline": merchant.description or "",
            "receipt_footer_text": merchant.receipt_footer_text or "",
        },
        "device": PosDeviceSerializer(device).data,
        "workers": workers_data,
        "menu": {
            "snapshot_at": timezone.now().isoformat(),
            "total_items": sum(len(v) for v in categories.values()),
            "categories": categories,
        },
        "tables": tables_data,
        "active_shift": CashShiftSerializer(active_shift).data if active_shift else None,
        "pos_settings": pos_settings,
        "subscription": __import__("subscriptions.entitlements", fromlist=["get_merchant_entitlements"]).get_merchant_entitlements(merchant),
        "recent_orders": recent_orders_data,
        "incoming_orders": incoming_orders_data,
    })


# ══════════════════════════════════════════════════════════════════════════════
# DEVICE MANAGEMENT
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def register_device(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled for this merchant."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = RegisterDeviceSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    device, token = PosDevice.register(
        merchant=merchant,
        name=ser.validated_data["name"],
        platform=ser.validated_data.get("platform", ""),
        user_agent=ser.validated_data.get("user_agent", ""),
    )

    _audit(merchant, PosAuditLog.ACTION_DEVICE_REGISTER,
           device=device, user=request.user,
           entity_type="pos_device", entity_id=device.id,
           metadata={"name": device.name, "platform": device.platform})

    return Response({
        "device": PosDeviceSerializer(device).data,
        "device_token": token,
    }, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def verify_device(request):
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant profile not found."},
                        status=status.HTTP_404_NOT_FOUND)

    device_id = request.data.get("device_id")
    device_token = request.data.get("device_token")

    if not device_id or not device_token:
        return Response(
            {"error": "device_id and device_token are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        device = PosDevice.objects.get(id=device_id, merchant=merchant)
    except PosDevice.DoesNotExist:
        return Response({"error": "Device not found."},
                        status=status.HTTP_404_NOT_FOUND)

    if not device.is_active:
        return Response({"error": "This device has been deactivated."},
                        status=status.HTTP_403_FORBIDDEN)

    if not device.verify_token(device_token):
        return Response({"error": "Invalid device token."},
                        status=status.HTTP_403_FORBIDDEN)

    device.last_seen_at = timezone.now()
    device.save(update_fields=["last_seen_at", "updated_at"])

    return Response({"device": PosDeviceSerializer(device).data})


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_devices(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )
    devices = PosDevice.objects.filter(merchant=merchant)
    return Response(PosDeviceSerializer(devices, many=True).data)


@api_view(["PATCH"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def deactivate_device(request, device_id):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        device = PosDevice.objects.get(id=device_id, merchant=merchant)
    except PosDevice.DoesNotExist:
        return Response({"error": "Device not found."},
                        status=status.HTTP_404_NOT_FOUND)

    device.deactivate()

    _audit(merchant, PosAuditLog.ACTION_DEVICE_DEACTIVATE,
           device=device, user=request.user,
           entity_type="pos_device", entity_id=device.id)

    return Response({"status": "deactivated"})


# ══════════════════════════════════════════════════════════════════════════════
# WORKER MANAGEMENT
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_workers(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )
    workers = ShiftWorker.objects.filter(merchant=merchant, is_active=True)
    return Response(ShiftWorkerSerializer(workers, many=True).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def create_worker(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = CreateWorkerSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    from subscriptions.entitlements import can_add_active_staff
    allowed, limit_msg, detail = can_add_active_staff(merchant)
    if not allowed:
        return Response({"error": limit_msg, **detail}, status=status.HTTP_403_FORBIDDEN)

    from . import team
    try:
        role = team.resolve_role(request, merchant, ser.validated_data)
    except team.TeamError as exc:
        return Response({"error": str(exc)}, status=exc.status)

    vd = ser.validated_data
    worker = ShiftWorker(
        merchant=merchant,
        display_name=vd["display_name"],
        # staff code/phone/email are part of the staff account — dropping them
        # here meant a code set on the POS screen never saved, so code login
        # could never find the worker it was created for.
        staff_code=vd.get("staff_code", ""),
        phone=vd.get("phone", ""),
        email=vd.get("email", ""),
    )
    worker.set_pin(vd["pin"])
    worker.save()
    team.apply_role_and_areas(request, worker, role, ser.validated_data.get("area_ids"))

    _audit(merchant, PosAuditLog.ACTION_WORKER_CREATE,
           user=request.user, worker=worker,
           entity_type="shift_worker", entity_id=worker.id,
           metadata={"display_name": worker.display_name, "role": worker.role})

    return Response(ShiftWorkerSerializer(worker).data, status=status.HTTP_201_CREATED)


@api_view(["PATCH"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def update_worker(request, worker_id):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        worker = ShiftWorker.objects.get(id=worker_id, merchant=merchant)
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)

    ser = UpdateWorkerSerializer(data=request.data, partial=True)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    if ser.validated_data.get("is_active") is True and not worker.is_active:
        from subscriptions.entitlements import can_add_active_staff
        allowed, limit_msg, detail = can_add_active_staff(merchant)
        if not allowed:
            return Response({"error": limit_msg, **detail}, status=status.HTTP_403_FORBIDDEN)

    from . import team
    data = dict(ser.validated_data)
    pin = data.pop("pin", None)
    try:
        role = team.resolve_role(request, merchant, data, worker=worker)
    except team.TeamError as exc:
        return Response({"error": str(exc)}, status=exc.status)

    for attr in ("display_name", "is_active", "staff_code", "phone", "email"):
        if attr in data:
            setattr(worker, attr, data[attr])
    worker.save()
    team.apply_role_and_areas(request, worker, role, data.get("area_ids"))

    if pin:
        worker.set_pin(pin)
        worker.save(update_fields=["pin_hash", "pin_plain"])

    _audit(merchant, PosAuditLog.ACTION_WORKER_UPDATE,
           user=request.user, worker=worker,
           entity_type="shift_worker", entity_id=worker.id)

    return Response(ShiftWorkerSerializer(worker).data)


@api_view(["POST"])
@permission_classes([IsPosDevice])
@throttle_classes([ScopedRateThrottle])
def worker_login(request):
    from . import rbac

    merchant = request.pos_merchant
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = WorkerLoginSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    data = ser.validated_data
    worker = None
    if data.get("worker_id"):
        try:
            worker = ShiftWorker.objects.get(
                id=data["worker_id"],
                merchant=merchant,
                is_active=True,
                is_deleted=False,
            )
        except ShiftWorker.DoesNotExist:
            worker = None
    elif data.get("staff_code"):
        code = data["staff_code"].strip()
        worker = ShiftWorker.objects.filter(
            merchant=merchant,
            staff_code__iexact=code,
            is_active=True,
            is_deleted=False,
        ).first()

    if not worker:
        return Response({"error": "Worker not found."}, status=status.HTTP_404_NOT_FOUND)

    # Check pos.access permission
    if not rbac.worker_can(worker, "pos.access"):
        return Response(
            {"error": "You do not have permission to access the POS terminal.", "code": "pos_access_denied"},
            status=status.HTTP_403_FORBIDDEN,
        )

    if not worker.verify_pin(data["pin"]):
        remaining = 5 - worker.failed_pin_attempts
        return Response(
            {"error": f"Invalid PIN. {remaining} attempts remaining."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    _audit(merchant, PosAuditLog.ACTION_WORKER_LOGIN,
           worker=worker, user=request.user,
           entity_type="shift_worker", entity_id=worker.id)

    token = rbac.issue_staff_token(worker)

    return Response({
        "token": token,
        "worker": ShiftWorkerSerializer(worker).data,
        "permissions": sorted(rbac.worker_permissions(worker)),
        "message": "Login successful",
    })


worker_login.throttle_scope = "pin"


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ScopedRateThrottle])
def pos_staff_login(request):
    """
    Staff login on POS using Staff Code / PIN (or worker_id + PIN).
    Does NOT require merchant owner credentials.
    """
    from merchants.models import MerchantProfile
    from . import rbac

    ser = StaffLoginSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    data = ser.validated_data
    staff_code = data.get("staff_code", "").strip()
    worker_id = data.get("worker_id")
    pin = data.get("pin", "")
    store = data.get("store", "").strip()

    merchant = None
    device = None

    # 1. From device headers if present
    device_id = request.headers.get("X-Pos-Device-Id") or request.data.get("device_id")
    device_token = request.headers.get("X-Pos-Device-Token") or request.data.get("device_token")
    if device_id and device_token:
        try:
            d = PosDevice.objects.select_related("merchant").get(id=device_id, is_active=True)
            if d.verify_token(device_token):
                device = d
                merchant = d.merchant
        except Exception:
            pass

    # 2. From store if specified
    if not merchant and store:
        merchant = MerchantProfile.objects.filter(
            Q(slug__iexact=store) | Q(business_name__iexact=store)
        ).first()
        if not merchant and store.isdigit():
            merchant = MerchantProfile.objects.filter(id=int(store)).first()
        if not merchant:
            return Response({"error": f"Store '{store}' not found."}, status=status.HTTP_404_NOT_FOUND)

    worker = None
    if worker_id:
        qs = ShiftWorker.objects.select_related("merchant", "staff_role").filter(id=worker_id, is_deleted=False)
        if merchant:
            qs = qs.filter(merchant=merchant)
        worker = qs.first()
    elif staff_code:
        qs = ShiftWorker.objects.select_related("merchant", "staff_role").filter(staff_code__iexact=staff_code, is_deleted=False)
        if merchant:
            # A known till or store pins the search to that merchant: a staff
            # code can then never resolve to a worker of any other business.
            qs = qs.filter(merchant=merchant)
        candidates = list(qs)
        if len(candidates) == 1:
            worker = candidates[0]
            # Only reached without a device or store, i.e. on a fresh phone that
            # has never spoken to any merchant. The code must be unique across
            # every merchant, so it names exactly one business — the employee's
            # own. Any ambiguity demands the store name instead.
            merchant = worker.merchant
        elif len(candidates) > 1:
            return Response(
                {"error": "Multiple stores have this staff code. Please specify your store name or slug.", "code": "store_required"},
                status=status.HTTP_400_BAD_REQUEST,
            )

    if not worker:
        return Response({"error": "Staff member not found. Check your Staff Code."}, status=status.HTTP_404_NOT_FOUND)

    merchant = worker.merchant
    if not merchant.pos_enabled:
        return Response({"error": "POS is not enabled for this business."}, status=status.HTTP_403_FORBIDDEN)

    if not worker.is_active:
        return Response({"error": "This staff account is deactivated. Contact your administrator."}, status=status.HTTP_403_FORBIDDEN)

    # Granular permission check: Access POS
    if not rbac.worker_can(worker, "pos.access"):
        return Response(
            {"error": "You do not have permission to access the POS terminal. Contact your manager.", "code": "pos_access_denied"},
            status=status.HTTP_403_FORBIDDEN,
        )

    # Verify PIN
    if not worker.verify_pin(pin):
        remaining = max(0, 5 - worker.failed_pin_attempts)
        if worker.locked_until and worker.locked_until > timezone.now():
            return Response({"error": "Too many wrong PINs. Try again in 15 minutes."}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        return Response({"error": f"Invalid PIN. {remaining} attempt(s) remaining."}, status=status.HTTP_401_UNAUTHORIZED)

    # Auto-register or update device if needed
    device_token_raw = None
    if not device:
        platform = request.data.get("platform") or "web"
        user_agent = request.META.get("HTTP_USER_AGENT", "")[:200]
        device, device_token_raw = PosDevice.register(
            merchant=merchant,
            name=f"POS-{worker.display_name[:20]}-{platform}",
            platform=platform,
            user_agent=user_agent,
        )

    token = rbac.issue_staff_token(worker)

    _audit(merchant, PosAuditLog.ACTION_WORKER_LOGIN,
           worker=worker, user=merchant.user,
           entity_type="shift_worker", entity_id=worker.id)

    return Response({
        "token": token,
        "worker": ShiftWorkerSerializer(worker).data,
        "permissions": sorted(rbac.worker_permissions(worker)),
        "merchant": {
            "id": merchant.id,
            "business_name": merchant.business_name,
            "slug": merchant.slug,
            "logo_url": merchant.logo_url,
            "pos_enabled": merchant.pos_enabled,
            "currency_code": merchant.currency_code,
            "currency_symbol": merchant.currency_symbol,
            "discounts_enabled": merchant.discounts_enabled,
        },
        "device": PosDeviceSerializer(device).data if device else None,
        "device_token": device_token_raw,
        "message": "Login successful",
    })


pos_staff_login.throttle_scope = "pin"


@api_view(["POST"])
@permission_classes([IsPosDevice])
@throttle_classes([])
def worker_logout(request):
    merchant = request.pos_merchant
    worker_id = request.data.get("worker_id")

    if not worker_id:
        return Response({"error": "worker_id is required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        worker = ShiftWorker.objects.get(id=worker_id, merchant=merchant)
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)

    _audit(merchant, PosAuditLog.ACTION_WORKER_LOGOUT,
           worker=worker, user=request.user,
           entity_type="shift_worker", entity_id=worker.id)

    return Response({"message": "Logged out"})


# ══════════════════════════════════════════════════════════════════════════════
# SHIFT MANAGEMENT
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def active_shift(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    device_id = request.query_params.get("device_id")
    if not device_id:
        return Response({"error": "device_id query param required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        device = PosDevice.objects.get(id=device_id, merchant=merchant, is_active=True)
    except PosDevice.DoesNotExist:
        return Response({"error": "Device not found."},
                        status=status.HTTP_404_NOT_FOUND)

    shift = CashShift.objects.filter(
        merchant=merchant, device=device, status=CashShift.STATUS_OPEN
    ).first()

    if not shift:
        return Response({"shift": None})

    return Response({"shift": CashShiftSerializer(shift).data})


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def last_closed_shift(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    device_id = request.query_params.get("device_id")
    if not device_id:
        return Response({"error": "device_id query param required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        device = PosDevice.objects.get(id=device_id, merchant=merchant, is_active=True)
    except PosDevice.DoesNotExist:
        return Response({"error": "Device not found."},
                        status=status.HTTP_404_NOT_FOUND)

    shift = CashShift.objects.filter(
        merchant=merchant, device=device, status=CashShift.STATUS_CLOSED
    ).order_by("-closed_at").first()

    if not shift:
        return Response({"shift": None})

    return Response({"shift": CashShiftSerializer(shift).data})


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def open_shift(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = OpenShiftSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        device = PosDevice.objects.get(
            id=ser.validated_data["device_id"],
            merchant=merchant, is_active=True,
        )
    except PosDevice.DoesNotExist:
        return Response({"error": "Device not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"],
            merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)

    existing = CashShift.objects.filter(
        merchant=merchant, device=device, status=CashShift.STATUS_OPEN
    ).exists()
    if existing:
        return Response(
            {"error": "An open shift already exists for this device. Close it first."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    shift = CashShift.objects.create(
        merchant=merchant,
        device=device,
        opened_by=worker,
        opening_cash=ser.validated_data["opening_cash"],
        client_created_at=ser.validated_data.get("client_created_at"),
    )

    _audit(merchant, PosAuditLog.ACTION_SHIFT_OPEN,
           device=device, worker=worker, user=request.user,
           entity_type="cash_shift", entity_id=shift.id,
           metadata={"opening_cash": str(shift.opening_cash)})

    return Response(CashShiftSerializer(shift).data, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def close_shift(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = CloseShiftSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    shift_id = request.data.get("shift_id")
    if not shift_id:
        return Response({"error": "shift_id is required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        shift = CashShift.objects.select_for_update().get(
            id=shift_id, merchant=merchant, status=CashShift.STATUS_OPEN,
        )
    except CashShift.DoesNotExist:
        return Response({"error": "Open shift not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"],
            merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)
    denied = _perm_denied(worker, "shifts.close", request)
    if denied:
        return denied

    # Calculate totals from payments
    payments = PosPayment.objects.filter(
        shift=shift, status=PosPayment.STATUS_COMPLETED,
    )
    totals = payments.aggregate(
        total=Sum("amount"),
        total_cash=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CASH)),
        total_card=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CARD)),
        total_other=Sum("amount", filter=~Q(payment_method__in=[
            PosPayment.METHOD_CASH, PosPayment.METHOD_CARD,
        ])),
        order_count=Count("order", distinct=True),
    )

    shift.total_sales = totals["total"] or 0
    shift.total_cash_sales = totals["total_cash"] or 0
    shift.total_card_sales = totals["total_card"] or 0
    shift.total_other_sales = totals["total_other"] or 0
    shift.total_orders = totals["order_count"] or 0

    shift.closing_cash = ser.validated_data["closing_cash"]
    shift.expected_cash = shift.opening_cash + shift.total_cash_sales - shift.cash_payouts + shift.cash_payins
    shift.cash_difference = shift.closing_cash - shift.expected_cash

    shift.closed_by = worker
    shift.closed_at = timezone.now()
    shift.status = CashShift.STATUS_CLOSED
    shift.version += 1
    shift.save()

    _audit(merchant, PosAuditLog.ACTION_SHIFT_CLOSE,
           device=shift.device, worker=worker, user=request.user,
           entity_type="cash_shift", entity_id=shift.id,
           metadata={
               "closing_cash": str(shift.closing_cash),
               "expected_cash": str(shift.expected_cash),
               "difference": str(shift.cash_difference),
               "total_sales": str(shift.total_sales),
           })

    return Response(CashShiftSerializer(shift).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def shift_summary(request):
    """Return live payment totals for a shift (used by the close-screen)."""
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    shift_id = request.query_params.get("shift_id")
    if not shift_id:
        return Response({"error": "shift_id query param required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        shift = CashShift.objects.get(
            id=shift_id, merchant=merchant,
        )
    except CashShift.DoesNotExist:
        return Response({"error": "Shift not found."},
                        status=status.HTTP_404_NOT_FOUND)

    payments = PosPayment.objects.filter(
        shift=shift, status=PosPayment.STATUS_COMPLETED,
    )
    totals = payments.aggregate(
        total=Sum("amount"),
        total_cash=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CASH)),
        total_card=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CARD)),
        total_other=Sum("amount", filter=~Q(payment_method__in=[
            PosPayment.METHOD_CASH, PosPayment.METHOD_CARD,
        ])),
        order_count=Count("order", distinct=True),
    )
    by_method = (
        payments.order_by().values("payment_method")
        .annotate(count=Count("id"), amount=Sum("amount"))
        .order_by("-amount")
    )

    return Response({
        "total_sales": str(totals["total"] or 0),
        "total_cash_sales": str(totals["total_cash"] or 0),
        "total_card_sales": str(totals["total_card"] or 0),
        "total_other_sales": str(totals["total_other"] or 0),
        "payment_methods": [
            {"method": row["payment_method"], "count": row["count"], "amount": str(row["amount"] or 0)}
            for row in by_method
        ],
        "total_orders": totals["order_count"] or 0,
        "opening_cash": str(shift.opening_cash),
        "cash_payouts": str(shift.cash_payouts),
        "cash_payins": str(shift.cash_payins),
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_shifts(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )
    shifts = CashShift.objects.filter(merchant=merchant)[:50]
    return Response(CashShiftSerializer(shifts, many=True).data)


# ══════════════════════════════════════════════════════════════════════════════
# STAFF SHIFTS (KDS clock-in/out)
# ══════════════════════════════════════════════════════════════════════════════

def _worker_area_ids(worker, area_ids):
    """
    Return only the preparation areas this worker may be assigned to a shift.

    Managers/admins may cover any area; everyone else is limited to their
    StaffPreparationArea assignments (kitchen staff → kitchen only, etc.).
    """
    if worker.role in (ShiftWorker.ROLE_MANAGER, ShiftWorker.ROLE_ADMIN):
        return list(area_ids)
    allowed = set(
        StaffPreparationArea.objects
        .filter(worker=worker)
        .values_list("preparation_area_id", flat=True)
    )
    return [aid for aid in area_ids if aid in allowed]


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def open_staff_shift(request):
    """
    POST /api/pos/staff-shift/open/
    { worker_id, area_ids: [1, 2], device_id? }

    Starts (or resumes) the worker's KDS shift. Multiple staff may hold
    active shifts simultaneously; each worker has at most one active shift.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = OpenStaffShiftSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    worker = ShiftWorker.objects.filter(
        id=ser.validated_data["worker_id"],
        merchant=merchant, is_active=True,
    ).first()
    if worker is None:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)

    # Resume an existing active shift instead of opening a duplicate
    existing = (
        StaffShift.objects
        .filter(worker=worker, status=StaffShift.STATUS_ACTIVE)
        .select_related("worker")
        .prefetch_related("area_assignments__preparation_area")
        .first()
    )
    if existing:
        return Response(StaffShiftSerializer(existing).data)

    area_ids = ser.validated_data.get("area_ids") or []
    allowed_ids = _worker_area_ids(worker, area_ids)

    device = None
    device_id = ser.validated_data.get("device_id")
    if device_id:
        device = PosDevice.objects.filter(
            id=device_id, merchant=merchant, is_active=True,
        ).first()

    shift = StaffShift.objects.create(
        merchant=merchant,
        worker=worker,
        opened_from_device_id=str(device.id) if device else "",
    )
    for area_id in allowed_ids:
        StaffShiftArea.objects.create(shift=shift, preparation_area_id=area_id)

    _audit(merchant, PosAuditLog.ACTION_STAFF_SHIFT_OPEN,
           device=device, worker=worker, user=request.user,
           entity_type="staff_shift", entity_id=shift.id,
           metadata={"area_ids": allowed_ids})

    return Response(StaffShiftSerializer(shift).data,
                    status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def close_staff_shift(request):
    """
    POST /api/pos/staff-shift/close/
    { shift_id, worker_id }

    Only the shift owner, or a manager/admin, may close a shift.
    Closing one staff shift never closes anyone else's shift or a cash drawer.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = CloseStaffShiftSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    shift = StaffShift.objects.filter(
        id=ser.validated_data["shift_id"],
        merchant=merchant,
        status=StaffShift.STATUS_ACTIVE,
    ).first()
    if shift is None:
        return Response({"error": "Active staff shift not found."},
                        status=status.HTTP_404_NOT_FOUND)

    worker = ShiftWorker.objects.filter(
        id=ser.validated_data["worker_id"],
        merchant=merchant, is_active=True,
    ).first()
    if worker is None:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)

    is_owner = shift.worker_id == worker.id
    is_authorized = worker.role in (
        ShiftWorker.ROLE_MANAGER, ShiftWorker.ROLE_ADMIN,
    )
    if not (is_owner or is_authorized):
        return Response(
            {"error": "Only the shift owner or a manager can close this shift."},
            status=status.HTTP_403_FORBIDDEN,
        )

    shift.status = StaffShift.STATUS_CLOSED
    shift.closed_at = timezone.now()
    shift.closed_by = worker
    shift.save()

    _audit(merchant, PosAuditLog.ACTION_STAFF_SHIFT_CLOSE,
           worker=worker, user=request.user,
           entity_type="staff_shift", entity_id=shift.id,
           metadata={"closed_by": worker.display_name})

    return Response(StaffShiftSerializer(shift).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def active_staff_shift(request):
    """GET /api/pos/staff-shift/active/?worker_id= — worker's active shift."""
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    worker_id = request.query_params.get("worker_id")
    if not worker_id:
        return Response({"error": "worker_id query param required."},
                        status=status.HTTP_400_BAD_REQUEST)

    shift = (
        StaffShift.objects
        .filter(merchant=merchant, worker_id=worker_id,
                status=StaffShift.STATUS_ACTIVE)
        .select_related("worker")
        .prefetch_related("area_assignments__preparation_area")
        .first()
    )
    if not shift:
        return Response({"shift": None})

    return Response({"shift": StaffShiftSerializer(shift).data})


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_staff_shifts(request):
    """
    GET /api/pos/staff-shifts/?status=active
    All staff shifts for the merchant (who is working where right now).
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    status_param = request.query_params.get("status", "active")
    qs = StaffShift.objects.filter(merchant=merchant)
    if status_param == "active":
        qs = qs.filter(status=StaffShift.STATUS_ACTIVE)

    shifts = (
        qs.select_related("worker")
        .prefetch_related("area_assignments__preparation_area")[:50]
    )
    return Response(StaffShiftSerializer(shifts, many=True).data)


# ══════════════════════════════════════════════════════════════════════════════
# POS ORDERS
# ══════════════════════════════════════════════════════════════════════════════

@extend_schema(
    responses={201: OrderSerializer, 400: ErrorResponseSerializer},
    summary="Create a POS order",
    description="Prices are recomputed by the server. Send `client_mutation_id` to make offline retries idempotent.",
)
@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def create_pos_order(request, append_to_order=None):
    from . import rbac

    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    data = request.data
    items_data = data.get("items", [])
    if not items_data:
        return Response({"error": "Order must contain at least one item."},
                        status=status.HTTP_400_BAD_REQUEST)

    # Idempotency comes before every other check: a device resending an order
    # the server already has (the reply was lost, or it was queued offline)
    # must get that order back even if the shift has since closed or the menu
    # has changed — otherwise the resend fails and the device never learns the
    # order went through.
    client_mutation_id = data.get("client_mutation_id")
    if client_mutation_id and append_to_order is None:
        from orders.serializers import OrderSerializer
        existing = ProcessedClientMutation.objects.filter(
            merchant=merchant,
            client_mutation_id=client_mutation_id,
            entity_type="order",
        ).first()
        existing_order = None
        if existing and existing.server_object_id:
            existing_order = Order.objects.filter(
                id=existing.server_object_id, merchant=merchant,
            ).first()
        if existing_order is None:
            # The mutation log can be cleared from the Conflicts screen while a
            # device still has this order queued; the order row itself is the
            # lasting record.
            existing_order = Order.objects.filter(
                merchant=merchant, client_mutation_id=client_mutation_id,
            ).first()
        if existing_order is not None:
            return Response(OrderSerializer(existing_order, context={"request": request}).data)

    # Validate shift if shift management is enabled
    shift = None
    if merchant.shift_management_enabled:
        shift_id = data.get("shift_id")
        if not shift_id:
            return Response({"error": "shift_id is required when shift management is enabled."},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            shift = CashShift.objects.get(
                id=shift_id, merchant=merchant, status=CashShift.STATUS_OPEN,
            )
        except CashShift.DoesNotExist:
            return Response({"error": "Open shift not found."},
                            status=status.HTTP_404_NOT_FOUND)

    # Validate worker
    worker = None
    worker_id = data.get("worker_id")
    if worker_id:
        try:
            worker = ShiftWorker.objects.get(
                id=worker_id, merchant=merchant, is_active=True, is_deleted=False,
            )
        except ShiftWorker.DoesNotExist:
            return Response({"error": "Worker not found."},
                            status=status.HTTP_404_NOT_FOUND)
    if worker is None:
        worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)

    if append_to_order is not None:
        signed_in_worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)
        if signed_in_worker and signed_in_worker != worker:
            return Response({"error": "Use the signed-in worker when adding items."}, status=403)

    denied = _perm_denied(worker, "orders.create", request)
    if denied:
        return denied

    # Validate device
    device = None
    device_id = data.get("device_id")
    if device_id:
        try:
            device = PosDevice.objects.get(
                id=device_id, merchant=merchant, is_active=True,
            )
        except PosDevice.DoesNotExist:
            return Response({"error": "Device not found."},
                            status=status.HTTP_404_NOT_FOUND)

    # Resolve table if provided
    table_instance = None
    table_name_snap = ""
    table_number_snap = None
    table_id = data.get("table_id")
    if table_id:
        from merchants.models import MerchantTable
        try:
            table_instance = MerchantTable.objects.get(
                id=table_id, merchant=merchant, is_active=True,
            )
            table_name_snap = table_instance.name
            table_number_snap = table_instance.table_number
        except MerchantTable.DoesNotExist:
            return Response({"error": "Table not found."},
                            status=status.HTTP_404_NOT_FOUND)
        # AREA = where the employee works: no orders on tables outside it.
        if worker is not None and not rbac.worker_can_use_table(worker, table_instance):
            return Response(
                {"error": "This table is not in your area.", "code": "area_restricted"},
                status=status.HTTP_403_FORBIDDEN,
            )

    target_bill = None
    if append_to_order is not None:
        from .table_views import OPEN_ORDER_STATUSES
        from orders.serializers import OrderSerializer

        if not table_instance or not device or not client_mutation_id:
            return Response({"error": "Appending requires a table, device and request ID."}, status=400)
        try:
            client_mutation_id = uuid.UUID(str(client_mutation_id))
        except ValueError:
            return Response({"error": "Invalid request ID."}, status=400)

        # Lock the exact bill before checking retries or payment state. An
        # append must never fall back to creating a sale or finding a new bill.
        target_bill = Order.objects.select_for_update().filter(merchant=merchant, uuid=append_to_order).first()
        if target_bill is None:
            return Response({"error": "The selected bill could not be found."}, status=404)
        if target_bill.table_id and worker is not None and not rbac.worker_can_use_table(worker, target_bill.table):
            return Response({"error": "This bill is not in your area."}, status=403)

        previous_append = ProcessedClientMutation.objects.filter(
            merchant=merchant, device=device, client_mutation_id=client_mutation_id,
        ).first()
        if previous_append:
            if previous_append.entity_type != "order_append" or previous_append.server_object_id != target_bill.uuid:
                return Response({"error": "This request ID is already in use."}, status=409)
            return Response(OrderSerializer(target_bill, context={"request": request}).data)

        if (
            target_bill.table_id != table_instance.id
            or target_bill.fulfillment_type != Order.FULFILLMENT_DINE_IN
            or target_bill.status not in OPEN_ORDER_STATUSES
            or target_bill.payment_status != "unpaid"
            or target_bill.pricing_locked_at is not None
        ):
            return Response(
                {"error": "This bill moved, closed, or received a payment. Reopen the table to check it."},
                status=409,
            )

    # Determine order type early so staff_comp orders can zero prices
    order_type = data.get("order_type", Order.ORDER_TYPE_REGULAR)
    if order_type not in dict(Order.ORDER_TYPE_CHOICES):
        order_type = Order.ORDER_TYPE_REGULAR
    is_staff_comp = order_type == Order.ORDER_TYPE_STAFF_COMP

    # Giving anything away free (a whole staff order or single items) needs
    # the merchant setting on, the employee's permission and the PIN if set.
    wants_free_items = any(
        isinstance(row, dict) and row.get("is_free") for row in items_data
    )
    if is_staff_comp or wants_free_items:
        from .order_edit import authorize_free_items
        refused = authorize_free_items(request, merchant, worker, data.get("free_item_pin"))
        if refused is not None:
            return refused

    # Custom (ad-hoc) lines carry a manual price, so they need the dedicated
    # permission — the same kind of gate as free items and discounts.
    if any(isinstance(row, dict) and row.get("is_custom") for row in items_data):
        denied = _perm_denied(worker, "items.custom", request)
        if denied:
            return denied

    # ── Server-side authoritative pricing (orders.pricing; never trust
    # frontend totals). Staff comp orders are priced at zero. ───────────────
    from orders.pricing import PricingError, price_request_lines
    try:
        priced = price_request_lines(
            merchant, items_data, staff_comp=is_staff_comp,
            allow_free=wants_free_items, free_by=worker,
        )
    except PricingError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    # Item points + spend points (LoyaltyRules.points_per_npr) on paid lines.
    # The award at completion recalculates from the final lines, so rewards
    # applied later never earn either (loyalty.earning).
    from loyalty.earning import estimate_points
    spend_rate = _loyalty_spend_rate(merchant)
    points_earned = estimate_points(priced, spend_rate)

    # Determine order type and source
    customer = None
    fulfillment = data.get("fulfillment_type", Order.FULFILLMENT_PICKUP)
    fulfillment = _POS_FULFILLMENT_ALIASES.get(fulfillment, fulfillment)
    if fulfillment not in dict(Order.FULFILLMENT_CHOICES):
        fulfillment = Order.FULFILLMENT_PICKUP

    # Walk-in orders can have customer=null
    customer_id = data.get("customer_id")
    if customer_id:
        from accounts.models import CustomerProfile
        try:
            customer = CustomerProfile.objects.get(id=customer_id)
        except CustomerProfile.DoesNotExist:
            return Response({"error": "Customer not found."},
                            status=status.HTTP_404_NOT_FOUND)
        # Ensure customer has a wallet/membership for this merchant
        from loyalty.services import join_merchant
        join_merchant(customer, merchant)

    source = data.get("source", "pos_online")
    if source not in ("pos_online", "pos_offline"):
        source = "pos_online"

    # Check for active dining session if dine-in with table
    active_session = None
    if target_bill is not None:
        active_session = target_bill.dining_session
    elif fulfillment == Order.FULFILLMENT_DINE_IN and table_instance:
        active_session = get_active_dining_session(merchant, table=table_instance)

    bill_order = target_bill
    if bill_order is None and active_session and active_session.bill_order_id:
        bill_order = Order.objects.select_for_update(of=("self",)).get(pk=active_session.bill_order_id)
    if bill_order is not None:
        kot, created_items = consolidate_items_into_bill(
            bill_order=bill_order,
            dining_session=active_session,
            priced_lines=priced,
            customer=customer,
            notes=data.get("notes", ""),
            performed_by=request.user,
        )
        if is_staff_comp or wants_free_items:
            from .order_edit import audit_free_items
            audit_free_items(merchant, bill_order, created_items, worker=worker, user=request.user)

        if target_bill is not None:
            ProcessedClientMutation.objects.create(
                merchant=merchant,
                device=device,
                client_mutation_id=client_mutation_id,
                entity_type="order_append",
                operation="update",
                server_object_id=bill_order.uuid,
            )
        elif client_mutation_id:
            ProcessedClientMutation.objects.create(
                merchant=merchant,
                device=device or PosDevice.objects.filter(merchant=merchant).first(),
                client_mutation_id=client_mutation_id,
                entity_type="order",
                operation="create",
                server_object_id=bill_order.id,
            )

        from orders.serializers import OrderSerializer
        return Response(OrderSerializer(bill_order, context={"request": request}).data, status=status.HTTP_201_CREATED)

    # Generate sequential KOT number per merchant per day (resets at midnight).
    kot_number = generate_next_kot_number(merchant)

    try:
        with transaction.atomic():
            from orders.pricing import persist_new_order, price_new_order_lines
            from orders.pricing.service import order_fields as pricing_order_fields
            pricing_ctx, pricing = price_new_order_lines(
                merchant, priced, fulfillment_type=fulfillment, order_type=order_type,
            )

            order = Order.objects.create(
                customer=customer,
                merchant=merchant,
                processed_by_worker=worker,
                pos_device=device,
                **pricing_order_fields(pricing_ctx, pricing, merchant),
                points_earned=points_earned,
                loyalty_spend_rate=spend_rate,
                notes=data.get("notes", ""),
                status=Order.STATUS_CONFIRMED,  # POS orders go directly to confirmed
                order_type=order_type,
                source=source,
                fulfillment_type=fulfillment,
                table=table_instance,
                table_name_snapshot=table_name_snap,
                table_number_snapshot=table_number_snap,
                cash_shift=shift,
                kot_number=kot_number,
                is_bill=True,
                client_mutation_id=client_mutation_id if client_mutation_id else None,
            )

            dining_session = None
            if fulfillment == Order.FULFILLMENT_DINE_IN and table_instance:
                dining_session = create_dining_session(
                    merchant=merchant,
                    table=table_instance,
                    bill_order=order,
                    customer=customer,
                )
                order.dining_session = dining_session
                order.save(update_fields=["dining_session", "updated_at"])

            kot = create_kot_for_order(
                merchant=merchant,
                order=order,
                dining_session=dining_session,
                kot_number=kot_number,
                notes=order.notes,
                customer_name=customer.full_name if customer else (worker.display_name if worker else "POS Customer"),
                items_data=serialize_kot_items_data(priced_lines=priced),
            )

            # Apply preparation routing
            from orders.services.preparation import prepare_order_items_for_routing
            order_items_data = prepare_order_items_for_routing(
                order, [dict(p.item_fields) for p in priced],
            )
            for item_dict in order_items_data:
                item_dict["kot"] = kot

            created_items = OrderItem.objects.bulk_create(
                [OrderItem(order=order, **item) for item in order_items_data],
                batch_size=200,
            )
            snapshot_rows = []
            for index, line_options in enumerate(p.options for p in priced):
                created = created_items[index]
                for display_order, opt in enumerate(line_options):
                    snapshot_rows.append(OrderItemOption(
                        order_item=created,
                        group_name=opt.group_name,
                        option_name=opt.option_name,
                        kind=opt.kind,
                        price_effect=opt.price_effect,
                        option_id=opt.option_id,
                        display_order=display_order,
                    ))
            OrderItemOption.objects.bulk_create(snapshot_rows, batch_size=200)
            persist_new_order(order, pricing_ctx, pricing, created_items)

            # POS orders are created confirmed, so dine-in orders consume
            # linked stock now (at most once per line).
            safe_deduct_stock_for_order(order, lines=created_items, performed_by=request.user)

            # Record client mutation for idempotency
            if client_mutation_id:
                ProcessedClientMutation.objects.create(
                    merchant=merchant,
                    device=device or PosDevice.objects.filter(merchant=merchant).first(),
                    client_mutation_id=client_mutation_id,
                    entity_type="order",
                    operation="create",
                    server_object_id=order.id,
                )
    except IntegrityError:
        # Concurrent duplicate submission won the race and the unique
        # (merchant, device, client_mutation_id) constraint fired.
        # Roll back this request and return the order created by the winner.
        from orders.serializers import OrderSerializer
        existing_mutation = ProcessedClientMutation.objects.filter(
            merchant=merchant,
            client_mutation_id=client_mutation_id,
        ).first()
        if existing_mutation and existing_mutation.server_object_id:
            try:
                existing_order = Order.objects.get(id=existing_mutation.server_object_id)
                return Response(OrderSerializer(existing_order, context={"request": request}).data)
            except Order.DoesNotExist:
                pass
        raise

    _audit(merchant, PosAuditLog.ACTION_ORDER_CREATE,
           device=device, worker=worker, user=request.user,
           entity_type="order", entity_id=order.id,
           metadata={
               "source": source,
               "total": str(pricing.grand_total),
               "items_count": len(order_items_data),
           })
    if is_staff_comp or wants_free_items:
        from .order_edit import audit_free_items
        audit_free_items(
            merchant, order, created_items, worker=worker, user=request.user,
            whole_order=is_staff_comp,
        )

    # Notify merchant/reception when a new POS order is created (walk-in/till order)
    try:
        _notify_safe(
            user=merchant.user,
            title="New order placed",
            message=f"Order #{order.id} received ({pricing.grand_total} {merchant.currency_symbol})",
            notification_type="pos_new_order",
            merchant_name=merchant.business_name,
            order_id=order.id,
            merchant_id=merchant.id,
            context_url=f"/pos/orders/{order.id}",
        )
    except Exception:
        logger.exception("Failed to send POS order notification")

    from orders.serializers import OrderSerializer
    return Response(OrderSerializer(order, context={"request": request}).data, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def update_order_status_uuid(request):
    """Update order status by UUID — validates transitions server-side.

    The order row is locked (select_for_update) so two devices can never
    complete the same order twice, which would double-award loyalty points.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    order_id = request.data.get("order_id")
    new_status = request.data.get("status")
    worker_id = request.data.get("worker_id")

    if not order_id or not new_status:
        return Response({"error": "order_id and status are required."},
                        status=status.HTTP_400_BAD_REQUEST)

    if new_status not in dict(Order.STATUS_CHOICES):
        return Response({"error": f"Invalid status: {new_status}."},
                        status=status.HTTP_400_BAD_REQUEST)

    # An order taken offline is known to the device by its client mutation id
    # until it has synced, so accept either (same as create_payment).
    order = (
        Order.objects.select_for_update()
        .filter(merchant=merchant)
        .filter(Q(uuid=order_id) | Q(client_mutation_id=order_id))
        .first()
    )
    if not order:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    # Validate transition
    allowed = Order.VALID_TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        return Response(
            {"error": f"Cannot transition from '{order.status}' to '{new_status}'."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    worker = None
    if worker_id:
        try:
            worker = ShiftWorker.objects.get(
                id=worker_id, merchant=merchant, is_active=True, is_deleted=False)
        except ShiftWorker.DoesNotExist:
            pass
    if worker is None:
        from . import rbac
        worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)

    if new_status == Order.STATUS_CANCELLED:
        denied = _perm_denied(worker, "orders.cancel", request)
        if denied:
            return denied
    else:
        denied = _perm_denied(worker, "orders.edit", request)
        if denied:
            return denied

    device = None
    device_id = request.data.get("device_id")
    if device_id:
        try:
            device = PosDevice.objects.get(
                id=device_id, merchant=merchant, is_active=True)
        except PosDevice.DoesNotExist:
            pass

    if (
        new_status == Order.STATUS_COMPLETED
        and not order.loyalty_awarded
        and order.customer is not None
        and order.order_type != Order.ORDER_TYPE_REWARD_REDEMPTION
    ):
        _award_loyalty(order)
        order.loyalty_awarded = True

    previous_status = order.status
    order.status = new_status
    order.version += 1
    order.save(update_fields=["status", "loyalty_awarded", "version", "updated_at"])

    # Accepting a pending dine-in order (e.g. table QR) consumes its linked
    # stock; cancelling puts back whatever was consumed.
    if previous_status == Order.STATUS_PENDING and new_status == Order.STATUS_CONFIRMED:
        safe_deduct_stock_for_order(order, performed_by=request.user)
    elif new_status == Order.STATUS_CANCELLED:
        safe_restore_stock_for_order(order, performed_by=request.user)

    if new_status in (Order.STATUS_COMPLETED, Order.STATUS_CANCELLED):
        close_dining_session_for_order(
            order,
            DiningSession.STATUS_COMPLETED if new_status == Order.STATUS_COMPLETED else DiningSession.STATUS_CANCELLED,
        )

    _audit(merchant, PosAuditLog.ACTION_ORDER_UPDATE,
           device=device, worker=worker, user=request.user,
           entity_type="order", entity_id=order.id,
           metadata={"previous_status": list(allowed), "new_status": new_status})

    from orders.serializers import OrderSerializer
    return Response(OrderSerializer(order, context={"request": request}).data)


@extend_schema(
    responses={200: OrderSerializer(many=True)},
    summary="List POS orders",
)
@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def pos_orders(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    from . import rbac
    worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)
    denied = _perm_denied(worker, "orders.view", request)
    if denied:
        return denied

    qs = Order.objects.filter(merchant=merchant).order_by("-created_at", "-id")

    shift_id = request.query_params.get("shift_id")
    if shift_id:
        # Filter orders by shift — we'll need a shift FK on Order in later phases
        pass

    # Filter chips ("Unpaid", "Active", …) send comma-separated values; a plain
    # single value still works, so existing callers are unaffected.
    status_filter = request.query_params.get("status")
    if status_filter:
        statuses = [s for s in (v.strip() for v in status_filter.split(",")) if s]
        if statuses:
            qs = qs.filter(status__in=statuses)

    payment_status_filter = request.query_params.get("payment_status")
    if payment_status_filter:
        payment_statuses = [
            s for s in (v.strip() for v in payment_status_filter.split(",")) if s
        ]
        if payment_statuses:
            qs = qs.filter(payment_status__in=payment_statuses)

    order_uuid = request.query_params.get("order_uuid")
    if order_uuid is not None:
        try:
            qs = qs.filter(uuid=uuid.UUID(order_uuid))
        except ValueError:
            return Response({"error": "Invalid order ID."}, status=400)

    search = request.query_params.get("q")
    if search:
        from django.db.models import CharField
        from django.db.models.functions import Cast
        qs = qs.annotate(
            _id_text=Cast("id", output_field=CharField()),
            _uuid_text=Cast("uuid", output_field=CharField()),
            _table_number_text=Cast("table_number_snapshot", output_field=CharField()),
        ).filter(
            Q(_id_text__icontains=search)
            | Q(_uuid_text__icontains=search)
            | Q(table_name_snapshot__icontains=search)
            | Q(_table_number_text__icontains=search)
            | Q(customer__full_name__icontains=search)
            | Q(guest_name_snapshot__icontains=search)
            | Q(customer__user__phone__icontains=search)
        )

    page_param = request.query_params.get("page")
    if page_param is not None:
        # Explicit pagination (opt-in): 1-based page numbers with a small
        # envelope. Consumers that call without page/page_size keep the plain
        # bare-array response below, so nothing existing breaks.
        try:
            page = max(1, int(page_param))
            page_size = int(request.query_params.get("page_size") or 20)
        except (TypeError, ValueError):
            return Response({"error": "Invalid page or page_size."},
                            status=status.HTTP_400_BAD_REQUEST)
        page_size = min(max(page_size, 1), 50)
        count = qs.count()
        total_pages = (count + page_size - 1) // page_size

        page_qs = qs[(page - 1) * page_size:page * page_size]
        page_qs = page_qs.select_related(
            "customer__user",
            "merchant",
            "reward_redemption__reward",
            "punch_card_redemption__punch_card",
            "table",
            "dining_session",
            "parent_bill",
            "processed_by_worker",
            "pos_device",
            "cash_shift",
        ).prefetch_related(
            "items__menu_item",
            "items__options",
            "kots__dining_session",
            "kots__order_items__options",
        )

        from orders.serializers import OrderSerializer
        return Response({
            "results": OrderSerializer(page_qs, many=True, context={"request": request}).data,
            "count": count,
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages,
        })

    qs = qs.select_related(
        "customer__user",
        "merchant",
        "reward_redemption__reward",
        "punch_card_redemption__punch_card",
        "table",
        "dining_session",
        "parent_bill",
        "processed_by_worker",
        "pos_device",
        "cash_shift",
    ).prefetch_related(
        "items__menu_item",
        "items__options",
        "kots__dining_session",
        "kots__order_items__options",
    )[:50]

    from orders.serializers import OrderSerializer
    return Response(OrderSerializer(qs, many=True, context={"request": request}).data)


# ══════════════════════════════════════════════════════════════════════════════
# PAYMENTS
# ══════════════════════════════════════════════════════════════════════════════

def _table_payment_conflict(order, data, amount):
    expected_version = data.get("expected_order_version")
    if expected_version is None:
        return False
    from .table_views import OPEN_ORDER_STATUSES

    return (
        order.version != expected_version
        or order.payment_status != "unpaid"
        or order.status not in OPEN_ORDER_STATUSES
        or order.total_amount != amount
    )


@extend_schema(
    request=CreatePaymentSerializer,
    responses={201: PosPaymentSerializer, 400: ErrorResponseSerializer},
    summary="Record a payment against a POS order",
)
@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def create_payment(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = CreatePaymentSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    target_order_id = ser.validated_data["order_id"]
    order = (
        Order.objects.select_for_update()
        .filter(merchant=merchant)
        .filter(Q(uuid=target_order_id) | Q(client_mutation_id=target_order_id))
        .first()
    )
    if not order:
        mutation = ProcessedClientMutation.objects.filter(
            merchant=merchant,
            client_mutation_id=target_order_id,
            entity_type="order",
        ).first()
        if mutation and mutation.server_object_id:
            order = Order.objects.select_for_update().filter(id=mutation.server_object_id, merchant=merchant).first()

    if not order:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        shift = CashShift.objects.get(
            id=ser.validated_data["shift_id"], merchant=merchant,
        )
    except CashShift.DoesNotExist:
        return Response({"error": "Shift not found."},
                        status=status.HTTP_404_NOT_FOUND)

    worker = None
    worker_id = ser.validated_data.get("worker_id")
    if worker_id:
        try:
            worker = ShiftWorker.objects.get(
                id=worker_id, merchant=merchant, is_active=True, is_deleted=False,
            )
        except ShiftWorker.DoesNotExist:
            return Response({"error": "Worker not found."},
                            status=status.HTTP_404_NOT_FOUND)
    if worker is None:
        worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)
    denied = _perm_denied(worker, "payments.take", request)
    if denied:
        return denied

    try:
        device = PosDevice.objects.get(
            id=ser.validated_data["device_id"], merchant=merchant, is_active=True,
        )
    except PosDevice.DoesNotExist:
        return Response({"error": "Device not found."},
                        status=status.HTTP_404_NOT_FOUND)

    # Every method is a *recording* method: staff confirm how the customer
    # paid and Zentro stores it. There is no card terminal, no QR scanner
    # handshake and no provider callback, so no external reference is required.
    # The merchant's accepted-methods config is still enforced so a method the
    # merchant switched off cannot be recorded.
    method = ser.validated_data["payment_method"]
    method_error = _reject_disabled_payment_method(merchant, method)
    if method_error is not None:
        return Response({"error": method_error},
                        status=status.HTTP_400_BAD_REQUEST)

    # Idempotency check
    client_mutation_id = ser.validated_data["client_mutation_id"]
    existing = ProcessedClientMutation.objects.filter(
        merchant=merchant, client_mutation_id=client_mutation_id,
    ).first()
    if existing:
        try:
            existing_payment = PosPayment.objects.get(client_mutation_id=client_mutation_id)
            return Response(PosPaymentSerializer(existing_payment).data)
        except PosPayment.DoesNotExist:
            pass

    if _table_payment_conflict(order, ser.validated_data, ser.validated_data["amount"]):
        return Response({"error": "This bill changed. Reopen it before taking payment."}, status=409)

    # A settled order must not be charged again — a stale screen or a second
    # device would otherwise collect the same bill twice.
    if order.payment_status in ("paid", "refunded"):
        return Response(
            {"error": f"This order is already {order.payment_status}.",
             "payment_status": order.payment_status},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Validate debit account BEFORE creating the payment so a failed
    # debit check can never leave an orphan payment row behind.
    debit_account = None
    if method == PosPayment.METHOD_DEBIT:
        debit_account_id = ser.validated_data.get("debit_account_id")
        if not debit_account_id:
            return Response(
                {"error": "debit_account_id is required for debit payments."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            debit_account = DebitAccount.objects.select_for_update().get(
                id=debit_account_id, merchant=merchant, is_active=True,
            )
        except DebitAccount.DoesNotExist:
            return Response(
                {"error": "Debit account not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        pay_amount = ser.validated_data["amount"]
        if debit_account.balance < pay_amount:
            return Response(
                {"error": f"Insufficient balance. Available: Rs {debit_account.balance}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

    try:
        with transaction.atomic():
            payment = PosPayment.objects.create(
                merchant=merchant,
                order=order,
                shift=shift,
                worker=worker,
                device=device,
                payment_method=method,
                amount=ser.validated_data["amount"],
                status=PosPayment.STATUS_COMPLETED,
                external_reference=ser.validated_data.get("external_reference", ""),
                change_amount=ser.validated_data.get("change_amount", 0),
                client_mutation_id=client_mutation_id,
                client_created_at=ser.validated_data.get("client_created_at", timezone.now()),
            )

            # Deduct from debit account when paying with debit wallet
            if method == PosPayment.METHOD_DEBIT:
                balance_before = debit_account.balance
                debit_account.balance -= pay_amount
                debit_account.save(update_fields=["balance"])
                DebitTransaction.objects.create(
                    account=debit_account,
                    order=order,
                    worker=worker,
                    transaction_type=DebitTransaction.TYPE_PURCHASE,
                    amount=pay_amount,
                    balance_before=balance_before,
                    balance_after=debit_account.balance,
                    note=f"POS payment {payment.id}",
                    client_mutation_id=client_mutation_id,
                )

            # Mark order as paid when total payments >= total amount
            total_paid = PosPayment.objects.filter(
                order=order, status=PosPayment.STATUS_COMPLETED
            ).aggregate(total=Sum("amount"))["total"] or 0
            if total_paid >= order.total_amount:
                order.payment_status = "paid"
                order.payment_method = method
                # Auto-complete and award loyalty
                if order.status not in (Order.STATUS_COMPLETED, Order.STATUS_CANCELLED):
                    order.status = Order.STATUS_COMPLETED
                    if not order.loyalty_awarded and order.customer is not None:
                        _award_loyalty(order)
                        order.loyalty_awarded = True
                order.version += 1
                order.save(update_fields=["payment_status", "payment_method", "status", "loyalty_awarded", "version", "updated_at"])
                close_dining_session_for_order(order, DiningSession.STATUS_COMPLETED)
            elif total_paid > 0:
                order.payment_status = "partially_paid"
                order.version += 1
                order.save(update_fields=["payment_status", "version", "updated_at"])

            # Record idempotency
            ProcessedClientMutation.objects.create(
                merchant=merchant,
                device=device,
                client_mutation_id=client_mutation_id,
                entity_type="payment",
                operation="create",
                server_object_id=payment.id,
            )
    except IntegrityError:
        # A concurrent duplicate (double-tap / retried offline sync) already
        # created this payment. Roll back this attempt and return the winner's
        # payment instead of raising a 500.
        existing_payment = PosPayment.objects.filter(
            client_mutation_id=client_mutation_id,
        ).first()
        if existing_payment:
            return Response(PosPaymentSerializer(existing_payment).data)
        raise

    _audit(merchant, PosAuditLog.ACTION_PAYMENT,
           device=device, worker=worker, user=request.user,
           entity_type="pos_payment", entity_id=payment.id,
           metadata={"method": method, "amount": str(payment.amount)})

    return Response(PosPaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_payments(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    shift_id = request.query_params.get("shift_id")
    qs = PosPayment.objects.filter(merchant=merchant)
    if shift_id:
        qs = qs.filter(shift_id=shift_id)

    return Response(PosPaymentSerializer(qs[:50], many=True).data)


# ══════════════════════════════════════════════════════════════════════════════
# SPLIT PAYMENTS
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def create_split_payment(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = CreateSplitPaymentSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        order = Order.objects.select_for_update().get(
            uuid=ser.validated_data["order_id"], merchant=merchant,
        )
    except Order.DoesNotExist:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        shift = CashShift.objects.get(
            id=ser.validated_data["shift_id"], merchant=merchant,
        )
    except CashShift.DoesNotExist:
        return Response({"error": "Shift not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"], merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)
    denied = _perm_denied(worker, "payments.take")
    if denied:
        return denied

    try:
        device = PosDevice.objects.get(
            id=ser.validated_data["device_id"], merchant=merchant, is_active=True,
        )
    except PosDevice.DoesNotExist:
        return Response({"error": "Device not found."},
                        status=status.HTTP_404_NOT_FOUND)

    # A split retried after the connection dropped must not charge twice.
    # The request-level id is recorded with the response so a replay returns
    # the payments the first attempt created.
    client_mutation_id = ser.validated_data.get("client_mutation_id")
    mutation = None
    if client_mutation_id:
        mutation, created = ProcessedClientMutation.objects.get_or_create(
            merchant=merchant,
            device=device,
            client_mutation_id=client_mutation_id,
            defaults={"entity_type": "payment_split", "operation": "create"},
        )
        if not created:
            if mutation.response_data:
                return Response(mutation.response_data, status=status.HTTP_200_OK)
            return Response(
                {"error": "This split payment is already being processed."},
                status=status.HTTP_409_CONFLICT,
            )

    payments_data = ser.validated_data["payments"]
    if _table_payment_conflict(order, ser.validated_data, sum(p["amount"] for p in payments_data)):
        if mutation is not None:
            mutation.delete()
        return Response({"error": "This bill changed. Reopen it before taking payment."}, status=409)

    if order.payment_status in ("paid", "refunded"):
        return Response(
            {"error": f"This order is already {order.payment_status}.",
             "payment_status": order.payment_status},
            status=status.HTTP_400_BAD_REQUEST,
        )

    methods = [p["payment_method"] for p in payments_data]

    if len(set(methods)) != len(methods):
        return Response(
            {"error": "Each split leg must use a different payment method."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Debit and credit need wallet / credit-account side effects that a split
    # leg does not perform, so they cannot be recorded safely here. Split is a
    # marker on the order, never a leg of its own.
    unsupported = [
        m
        for m in methods
        if m in (
            PosPayment.METHOD_DEBIT,
            PosPayment.METHOD_CREDIT,
            PosPayment.METHOD_SPLIT,
        )
    ]
    if unsupported:
        return Response(
            {"error": "Debit, credit and split cannot be used as split legs."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    total_payments = sum(p["amount"] for p in payments_data)

    # Get total already paid for this order
    already_paid = PosPayment.objects.filter(
        order=order, status=PosPayment.STATUS_COMPLETED,
    ).aggregate(total=Sum("amount"))["total"] or 0

    order_payable = order.total_amount - already_paid
    change = ser.validated_data.get("change_amount", 0)

    # Each leg is the net amount kept by the merchant; change is recorded
    # separately on the cash leg, exactly like a single cash payment.
    if total_payments != order_payable:
        return Response(
            {
                "error": f"Split total {total_payments} does not match the order payable "
                         f"{order_payable}.",
                "order_payable": str(order_payable),
                "already_paid": str(already_paid),
                "total_payments": str(total_payments),
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    has_cash_leg = PosPayment.METHOD_CASH in methods
    if change > 0 and not has_cash_leg:
        return Response(
            {"error": "Change can only be recorded when a cash leg is part of the split."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Split tender: every leg is a manual recording, so no external reference is
    # required for any method. Each leg is checked against the merchant's
    # accepted-methods config, but a split across Cash + Card + QR stays legal.
    for p in payments_data:
        method_error = _reject_disabled_payment_method(merchant, p["payment_method"])
        if method_error is not None:
            return Response(
                {"error": method_error},
                status=status.HTTP_400_BAD_REQUEST,
            )

    created_payments = []
    for p in payments_data:
        is_cash = p["payment_method"] == PosPayment.METHOD_CASH
        payment = PosPayment.objects.create(
            merchant=merchant,
            order=order,
            shift=shift,
            worker=worker,
            device=device,
            payment_method=p["payment_method"],
            amount=p["amount"],
            status=PosPayment.STATUS_COMPLETED,
            external_reference=p.get("external_reference", ""),
            change_amount=change if is_cash else 0,
            client_mutation_id=p.get("client_mutation_id") or uuid.uuid4(),
            client_created_at=ser.validated_data.get("client_created_at", timezone.now()),
        )
        created_payments.append(payment)

        _audit(merchant, PosAuditLog.ACTION_PAYMENT,
               device=device, worker=worker, user=request.user,
               entity_type="pos_payment", entity_id=payment.id,
               metadata={"method": p["payment_method"], "amount": str(payment.amount), "split": True})

    # Update order payment status
    total_all_paid = already_paid + total_payments
    if total_all_paid >= order.total_amount:
        order.payment_status = "paid"
        order.payment_method = "split"
        # Auto-complete and award loyalty
        if order.status not in (Order.STATUS_COMPLETED, Order.STATUS_CANCELLED):
            order.status = Order.STATUS_COMPLETED
            if not order.loyalty_awarded and order.customer is not None:
                _award_loyalty(order)
                order.loyalty_awarded = True
        order.version += 1
        order.save(update_fields=["payment_status", "payment_method", "status", "loyalty_awarded", "version", "updated_at"])
        close_dining_session_for_order(order, DiningSession.STATUS_COMPLETED)

    response_data = json.loads(json.dumps({
        "payments": PosPaymentSerializer(created_payments, many=True).data,
        "total_paid": str(total_all_paid),
        "remaining": str(max(0, order.total_amount - total_all_paid)),
        "order_payment_status": order.payment_status,
    }, default=str))

    if mutation is not None:
        mutation.entity_type = "payment_split"
        mutation.operation = "create"
        mutation.server_object_id = order.uuid
        mutation.response_data = response_data
        mutation.save(
            update_fields=["entity_type", "operation", "server_object_id", "response_data"]
        )

    return Response(response_data, status=status.HTTP_201_CREATED)


# ══════════════════════════════════════════════════════════════════════════════
# DISCOUNTS
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def apply_discount(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if not merchant.discounts_enabled:
        return Response(
            {"error": "Discounts are not enabled for this merchant."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = ApplyDiscountSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        order = Order.objects.select_for_update().get(
            uuid=ser.validated_data["order_id"], merchant=merchant,
        )
    except Order.DoesNotExist:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"], merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)

    if worker is None:
        worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)
    denied = _perm_denied(worker, "discounts.apply", request)
    if denied:
        return denied

    # Block discounts on completed or cancelled orders
    if order.status in (Order.STATUS_COMPLETED, Order.STATUS_CANCELLED):
        return Response(
            {"error": "Cannot apply discount to a completed or cancelled order."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Block discounts on already-paid orders
    if order.payment_status == "paid":
        return Response(
            {"error": "Cannot apply discount to an already paid order."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Block offline discounts when merchant disallows it
    source = request.data.get("source", "")
    if source == "pos_offline" and not merchant.offline_discounts_allowed:
        return Response(
            {"error": "Offline discounts are not allowed for this merchant."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # The amount itself is computed by the pricing engine from the stored
    # definition, and re-computed whenever the order changes.
    discount_type = ser.validated_data["discount_type"]
    discount_value = ser.validated_data["discount_value"]
    reason = ser.validated_data.get("reason", "")

    # Optional item targeting: the cashier picked specific lines. The engine
    # already restricts a discount to eligible line keys, so no new pricing
    # model is needed - only a guard that every id is on this order and paid.
    target_item_ids = ser.validated_data.get("order_item_ids") or []
    target_items = []
    eligible_line_keys = None
    if target_item_ids:
        target_items = list(
            order.items.filter(pk__in=target_item_ids, is_complimentary=False)
        )
        found_ids = {item.pk for item in target_items}
        missing_ids = [pk for pk in target_item_ids if pk not in found_ids]
        if missing_ids:
            return Response(
                {"error": "Some selected items are no longer on this order."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        eligible_line_keys = frozenset(str(item.pk) for item in target_items)

    if discount_type == PosDiscount.TYPE_PERCENTAGE:
        if discount_value > 100:
            return Response({"error": "Percentage cannot exceed 100%."},
                            status=status.HTTP_400_BAD_REQUEST)
        if merchant.max_worker_discount_percent and discount_value > merchant.max_worker_discount_percent:
            authorized_by_id = ser.validated_data.get("authorized_by_worker_id")
            if not authorized_by_id:
                return Response(
                    {"error": f"Discount exceeds max ({merchant.max_worker_discount_percent}%). Manager approval required."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
    else:
        discountable_subtotal = (
            sum((item.subtotal for item in target_items), Decimal("0"))
            if eligible_line_keys is not None
            else order.subtotal
        )
        if discount_value > discountable_subtotal:
            return Response(
                {"error": f"Fixed discount ({discount_value}) cannot exceed the selected items' subtotal ({discountable_subtotal})."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    authorized_by = None
    authorized_by_id = ser.validated_data.get("authorized_by_worker_id")
    if authorized_by_id:
        try:
            authorized_by = ShiftWorker.objects.get(
                id=authorized_by_id, merchant=merchant, is_active=True,
            )
        except ShiftWorker.DoesNotExist:
            return Response({"error": "Authorizing worker not found."},
                            status=status.HTTP_404_NOT_FOUND)

    from orders.pricing import ADJ_MANUAL_DISCOUNT, AdjustmentSpec, PricingError, attach_adjustment
    try:
        adjustment, _pricing = attach_adjustment(
            order,
            AdjustmentSpec(
                kind=ADJ_MANUAL_DISCOUNT,
                calc_type=discount_type,
                value=discount_value,
                label=(reason or "Discount")[:120],
                eligible_line_keys=eligible_line_keys,
            ),
            # A cashier changing 10% to 15% replaces their own discount; a
            # loyalty reward or offer already on the order blocks it.
            replaces_kinds=(ADJ_MANUAL_DISCOUNT,),
            created_by=request.user,
        )
    except PricingError as exc:
        return Response(
            {"error": str(exc), "code": exc.code, **exc.details},
            status=status.HTTP_409_CONFLICT if exc.code == "discount_slot_taken" else status.HTTP_400_BAD_REQUEST,
        )

    discount = PosDiscount.objects.create(
        merchant=merchant,
        order=order,
        worker=worker,
        discount_type=discount_type,
        discount_value=discount_value,
        discount_amount=adjustment.amount,
        reason=reason,
        authorized_by=authorized_by,
    )
    adjustment.source_ref = f"pos_discount:{discount.id}"
    adjustment.save(update_fields=["source_ref", "updated_at"])

    order.version += 1
    order.save(update_fields=["version", "updated_at"])

    _audit(merchant, PosAuditLog.ACTION_DISCOUNT_APPLY,
           worker=worker, user=request.user,
           entity_type="pos_discount", entity_id=discount.id,
           metadata={
               "order_id": str(order.id),
               "type": discount_type,
               "value": str(discount_value),
               "amount": str(adjustment.amount),
               **({"item_ids": [item.pk for item in target_items]} if target_items else {}),
           })

    payload = dict(PosDiscountSerializer(discount).data)
    payload["pricing"] = _pricing.to_dict()
    return Response(payload, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def remove_discount(request):
    """POST /api/pos/discount/remove/ {order_id, worker_id} — clear the order's manual discount."""
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."}, status=status.HTTP_403_FORBIDDEN)

    try:
        order = Order.objects.select_for_update().get(
            uuid=request.data.get("order_id"), merchant=merchant,
        )
    except (Order.DoesNotExist, ValueError, DjangoValidationError):
        return Response({"error": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=request.data.get("worker_id"), merchant=merchant, is_active=True,
        )
    except (ShiftWorker.DoesNotExist, ValueError, DjangoValidationError):
        return Response({"error": "Worker not found."}, status=status.HTTP_404_NOT_FOUND)
    if worker is None:
        worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)
    denied = _perm_denied(worker, "discounts.apply", request)
    if denied:
        return denied

    from orders.pricing import ADJ_MANUAL_DISCOUNT, PricingError, remove_adjustments
    try:
        pricing = remove_adjustments(order, kinds=[ADJ_MANUAL_DISCOUNT])
    except PricingError as exc:
        return Response({"error": str(exc), "code": exc.code}, status=status.HTTP_400_BAD_REQUEST)

    order.version += 1
    order.save(update_fields=["version", "updated_at"])
    _audit(merchant, PosAuditLog.ACTION_DISCOUNT_REMOVE,
           worker=worker, user=request.user, entity_type="order", entity_id=order.id,
           metadata={"order_id": str(order.id), "new_total": str(pricing.grand_total)})

    return Response({"order_id": str(order.uuid), "pricing": pricing.to_dict()})


# ══════════════════════════════════════════════════════════════════════════════
# CASH MOVEMENTS (Pay-in / Pay-out / Cash Drop)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def create_cash_movement(request):
    """
    Record a cash movement (pay-in, pay-out, or cash drop) during an active shift.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    ser = CreateCashMovementSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        shift = CashShift.objects.get(
            id=ser.validated_data["shift_id"],
            merchant=merchant,
            status=CashShift.STATUS_OPEN,
        )
    except CashShift.DoesNotExist:
        return Response({"error": "Open shift not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"],
            merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)

    movement = PosCashMovement.objects.create(
        shift=shift,
        worker=worker,
        movement_type=ser.validated_data["movement_type"],
        amount=ser.validated_data["amount"],
        reason=ser.validated_data.get("reason", ""),
    )

    # Update shift totals
    mt = ser.validated_data["movement_type"]
    amt = ser.validated_data["amount"]
    if mt == PosCashMovement.TYPE_PAYOUT:
        shift.cash_payouts = shift.cash_payouts + amt
    elif mt in (PosCashMovement.TYPE_PAYIN, PosCashMovement.TYPE_CASHDROP):
        shift.cash_payins = shift.cash_payins + amt
    shift.save(update_fields=["cash_payouts", "cash_payins"])

    _audit(merchant, PosAuditLog.ACTION_PAYMENT,
           device=shift.device, worker=worker, user=request.user,
           entity_type="cash_movement", entity_id=movement.id,
           metadata={"type": mt, "amount": str(amt), "reason": movement.reason})

    return Response(PosCashMovementSerializer(movement).data,
                    status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_cash_movements(request):
    """
    List cash movements for a shift.
    ?shift_id=<uuid> — filter by shift
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    shift_id = request.query_params.get("shift_id")
    qs = PosCashMovement.objects.filter(shift__merchant=merchant)
    if shift_id:
        qs = qs.filter(shift_id=shift_id)

    return Response(PosCashMovementSerializer(qs[:50], many=True).data)


# ══════════════════════════════════════════════════════════════════════════════
# CREDIT ACCOUNTS
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_credit_accounts(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant) or not merchant.credit_accounts_enabled:
        return Response(
            {"error": "Credit accounts not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )
    if request.method == "POST":
        ser = CreditAccountSerializer(data=request.data)
        if not ser.is_valid():
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)
        account = ser.save(merchant=merchant)
        return Response(
            CreditAccountSerializer(account).data,
            status=status.HTTP_201_CREATED,
        )
    accounts = CreditAccount.objects.filter(merchant=merchant, is_active=True)
    return Response(CreditAccountSerializer(accounts, many=True).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def credit_sale(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant) or not merchant.credit_accounts_enabled:
        return Response(
            {"error": "Credit accounts not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = CreditSaleSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    device = _resolve_pos_device(merchant, ser.validated_data.get("device_id"))
    if device is None:
        return Response({"error": "POS device not found or inactive."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        account = CreditAccount.objects.select_for_update().get(
            id=ser.validated_data["account_id"], merchant=merchant, is_active=True,
        )
    except CreditAccount.DoesNotExist:
        return Response({"error": "Credit account not found."},
                        status=status.HTTP_404_NOT_FOUND)

    if account.available_credit < ser.validated_data["amount"]:
        return Response(
            {"error": f"Insufficient credit. Available: {account.available_credit}"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        order = Order.objects.get(
            uuid=ser.validated_data["order_id"], merchant=merchant,
        )
    except Order.DoesNotExist:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"], merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)
    denied = _perm_denied(worker, "payments.take")
    if denied:
        return denied

    amount = ser.validated_data["amount"]
    balance_before = account.current_balance
    account.current_balance += amount
    account.save(update_fields=["current_balance", "updated_at"])

    transaction_obj = CreditTransaction.objects.create(
        account=account,
        order=order,
        worker=worker,
        transaction_type=CreditTransaction.TYPE_SALE,
        amount=amount,
        balance_before=balance_before,
        balance_after=account.current_balance,
        note=ser.validated_data.get("note", ""),
        client_mutation_id=ser.validated_data.get("client_mutation_id"),
    )

    _audit(merchant, PosAuditLog.ACTION_CREDIT_SALE,
           worker=worker, user=request.user,
           entity_type="credit_transaction", entity_id=transaction_obj.id,
           metadata={"account_id": str(account.id), "amount": str(amount)})

    return Response(CreditTransactionSerializer(transaction_obj).data,
                    status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def credit_repayment(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant) or not merchant.credit_accounts_enabled:
        return Response(
            {"error": "Credit accounts not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = CreditRepaymentSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    device = _resolve_pos_device(merchant, ser.validated_data.get("device_id"))
    if device is None:
        return Response({"error": "POS device not found or inactive."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        account = CreditAccount.objects.select_for_update().get(
            id=ser.validated_data["account_id"], merchant=merchant, is_active=True,
        )
    except CreditAccount.DoesNotExist:
        return Response({"error": "Credit account not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"], merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)
    denied = _perm_denied(worker, "payments.take")
    if denied:
        return denied

    amount = ser.validated_data["amount"]
    balance_before = account.current_balance
    account.current_balance = max(0, account.current_balance - amount)
    account.save(update_fields=["current_balance", "updated_at"])

    transaction_obj = CreditTransaction.objects.create(
        account=account,
        worker=worker,
        transaction_type=CreditTransaction.TYPE_REPAYMENT,
        amount=amount,
        balance_before=balance_before,
        balance_after=account.current_balance,
        note=ser.validated_data.get("note", ""),
        client_mutation_id=ser.validated_data.get("client_mutation_id"),
    )

    _audit(merchant, PosAuditLog.ACTION_CREDIT_REPAY,
           worker=worker, user=request.user,
           entity_type="credit_transaction", entity_id=transaction_obj.id,
           metadata={"account_id": str(account.id), "amount": str(amount)})

    return Response(CreditTransactionSerializer(transaction_obj).data,
                    status=status.HTTP_201_CREATED)


# ══════════════════════════════════════════════════════════════════════════════
# DEBIT ACCOUNTS (Prepaid / Wallet)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_debit_accounts(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant) or not merchant.debit_accounts_enabled:
        return Response(
            {"error": "Debit accounts not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )
    if request.method == "POST":
        ser = DebitAccountSerializer(data=request.data)
        if not ser.is_valid():
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)
        initial_balance = ser.validated_data.pop("initial_balance", 0)
        account = ser.save(merchant=merchant, balance=initial_balance)
        return Response(
            DebitAccountSerializer(account).data,
            status=status.HTTP_201_CREATED,
        )
    accounts = DebitAccount.objects.filter(merchant=merchant, is_active=True)
    return Response(DebitAccountSerializer(accounts, many=True).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def debit_topup(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant) or not merchant.debit_accounts_enabled:
        return Response(
            {"error": "Debit accounts not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = DebitTopupSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    device = _resolve_pos_device(merchant, ser.validated_data.get("device_id"))
    if device is None:
        return Response({"error": "POS device not found or inactive."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        account = DebitAccount.objects.select_for_update().get(
            id=ser.validated_data["account_id"], merchant=merchant, is_active=True,
        )
    except DebitAccount.DoesNotExist:
        return Response({"error": "Debit account not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"], merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)
    denied = _perm_denied(worker, "payments.take")
    if denied:
        return denied

    amount = ser.validated_data["amount"]
    balance_before = account.balance
    account.balance += amount
    account.save(update_fields=["balance", "updated_at"])

    transaction_obj = DebitTransaction.objects.create(
        account=account,
        worker=worker,
        transaction_type=DebitTransaction.TYPE_TOPUP,
        amount=amount,
        balance_before=balance_before,
        balance_after=account.balance,
        note=ser.validated_data.get("note", ""),
        client_mutation_id=ser.validated_data.get("client_mutation_id"),
    )

    _audit(merchant, PosAuditLog.ACTION_DEBIT_TOPUP,
           worker=worker, user=request.user,
           entity_type="debit_transaction", entity_id=transaction_obj.id,
           metadata={"account_id": str(account.id), "amount": str(amount)})

    return Response(DebitTransactionSerializer(transaction_obj).data,
                    status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def debit_purchase(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant) or not merchant.debit_accounts_enabled:
        return Response(
            {"error": "Debit accounts not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = DebitPurchaseSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    device = _resolve_pos_device(merchant, ser.validated_data.get("device_id"))
    if device is None:
        return Response({"error": "POS device not found or inactive."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        account = DebitAccount.objects.select_for_update().get(
            id=ser.validated_data["account_id"], merchant=merchant, is_active=True,
        )
    except DebitAccount.DoesNotExist:
        return Response({"error": "Debit account not found."},
                        status=status.HTTP_404_NOT_FOUND)

    if account.balance < ser.validated_data["amount"]:
        return Response(
            {"error": f"Insufficient balance. Available: {account.balance}"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        order = Order.objects.get(
            uuid=ser.validated_data["order_id"], merchant=merchant,
        )
    except Order.DoesNotExist:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"], merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)
    denied = _perm_denied(worker, "payments.take")
    if denied:
        return denied

    amount = ser.validated_data["amount"]
    balance_before = account.balance
    account.balance -= amount
    account.save(update_fields=["balance", "updated_at"])

    transaction_obj = DebitTransaction.objects.create(
        account=account,
        order=order,
        worker=worker,
        transaction_type=DebitTransaction.TYPE_PURCHASE,
        amount=amount,
        balance_before=balance_before,
        balance_after=account.balance,
        note=ser.validated_data.get("note", ""),
        client_mutation_id=ser.validated_data.get("client_mutation_id"),
    )

    _audit(merchant, PosAuditLog.ACTION_DEBIT_PURCHASE,
           worker=worker, user=request.user,
           entity_type="debit_transaction", entity_id=transaction_obj.id,
           metadata={"account_id": str(account.id), "amount": str(amount)})

    return Response(DebitTransactionSerializer(transaction_obj).data,
                    status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def debit_adjustment(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant) or not merchant.debit_accounts_enabled:
        return Response(
            {"error": "Debit accounts not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    ser = DebitAdjustmentSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        account = DebitAccount.objects.select_for_update().get(
            id=ser.validated_data["account_id"], merchant=merchant, is_active=True,
        )
    except DebitAccount.DoesNotExist:
        return Response({"error": "Debit account not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        worker = ShiftWorker.objects.get(
            id=ser.validated_data["worker_id"], merchant=merchant, is_active=True,
        )
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)
    denied = _perm_denied(worker, "payments.take")
    if denied:
        return denied

    amount = ser.validated_data["amount"]
    balance_before = account.balance
    new_balance = account.balance + amount

    if new_balance < 0:
        return Response(
            {"error": f"Adjustment would result in negative balance ({new_balance})"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    account.balance = new_balance
    account.save(update_fields=["balance", "updated_at"])

    transaction_obj = DebitTransaction.objects.create(
        account=account,
        worker=worker,
        transaction_type=DebitTransaction.TYPE_ADJUSTMENT,
        amount=amount,
        balance_before=balance_before,
        balance_after=account.balance,
        note=ser.validated_data.get("note", ""),
        client_mutation_id=ser.validated_data.get("client_mutation_id"),
    )

    _audit(merchant, PosAuditLog.ACTION_DEBIT_ADJUSTMENT,
           worker=worker, user=request.user,
           entity_type="debit_transaction", entity_id=transaction_obj.id,
           metadata={"account_id": str(account.id), "amount": str(amount)})

    return Response(DebitTransactionSerializer(transaction_obj).data,
                    status=status.HTTP_201_CREATED)


# ══════════════════════════════════════════════════════════════════════════════
# POS SETTINGS
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def pos_settings(request):
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."},
                        status=status.HTTP_404_NOT_FOUND)

    return Response(_pos_settings_payload(merchant))


@api_view(["PATCH"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def update_pos_settings(request):
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."},
                        status=status.HTTP_404_NOT_FOUND)

    ser = PosSettingsSerializer(data=request.data, partial=True)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    data = ser.validated_data

    # Validate tax_components format
    tax_components = data.pop("tax_components", None)
    if tax_components is not None:
        validated_components = []
        for comp in tax_components:
            name = str(comp.get("name", "Tax")).strip()[:50]
            rate = comp.get("rate", 0)
            try:
                rate = float(rate)
            except (TypeError, ValueError):
                continue
            if rate < 0 or rate > 100:
                continue
            validated_components.append({"name": name, "rate": rate})
        merchant.tax_components = validated_components

    # Computed fields — never writable straight from the request body.
    data.pop("payment_methods", None)
    data.pop("payment_qr", None)
    data.pop("payment_qrs", None)

    # Legacy single-QR writes through the POS API keep the first QR entry in
    # sync until clients move fully to the merchant settings endpoint.
    if "payment_qr_url" in data:
        url = (data.get("payment_qr_url") or "").strip()
        if not url:
            merchant.payment_qrs = []
            merchant.payment_qr_name = ""
            merchant.payment_qr_instructions = ""
            merchant.payment_qr_account_name = ""
        else:
            entries = merchant.payment_qr_entries()
            first = entries[0] if entries else {}
            entry = {
                "id": first.get("id") or "legacy",
                "url": url,
                "name": first.get("name") or merchant.payment_qr_name or "",
                "account_name": first.get("account_name") or merchant.payment_qr_account_name or "",
                "instructions": first.get("instructions") or merchant.payment_qr_instructions or "",
            }
            merchant.payment_qrs = [entry, *entries[1:]]
            merchant.payment_qr_name = entry["name"]
            merchant.payment_qr_account_name = entry["account_name"]
            merchant.payment_qr_instructions = entry["instructions"]

    # Accepted payment methods: filtered to real, selectable keys so a stale or
    # hostile body cannot inject an unknown method into the tender.
    accepted = data.pop("accepted_payment_methods", None)
    if accepted is not None:
        selectable = {k for k, _ in PosPayment.METHOD_CHOICES
                      if k != PosPayment.METHOD_SPLIT}
        cleaned, seen = [], set()
        for key in accepted:
            key = str(key).strip().lower()
            if key in selectable and key not in seen:
                seen.add(key)
                cleaned.append(key)
        merchant.accepted_payment_methods = cleaned
        merchant.payment_methods_configured = True
        if PosPayment.METHOD_BANK_QR in seen and not merchant.payment_qr_entries():
            return Response({
                "error": "Add a payment QR image before enabling QR payment.",
                "accepted_payment_methods": [],
            }, status=status.HTTP_400_BAD_REQUEST)

    for attr, val in data.items():
        setattr(merchant, attr, val)
    merchant.save()

    return Response(_pos_settings_payload(merchant))


# ══════════════════════════════════════════════════════════════════════════════
# MENU SNAPSHOT (for offline bootstrap)
# ══════════════════════════════════════════════════════════════════════════════

def _pos_menu_categories(merchant):
    """
    Group the merchant's menu by category, with variant/modifier groups attached.

    The POS grid renders straight from this payload, so an item whose groups
    went missing here could only ever be added as a bare line: the cashier gets
    no picker and the order is rejected with "choose one option for Big cup".
    `prefetch_related` makes this 2 extra queries for the whole menu rather than
    two per item, which matters because bootstrap runs on every till sign-in.
    """
    from config.menu_pricing import apply_discount, resolve_discount

    items = (
        MenuItem.objects.filter(merchant=merchant)
        .prefetch_related("option_groups__options")
        .order_by("category", "name")
    )
    categories = {}
    for item in items:
        cat = item.category or "Uncategorized"
        discount_type, discount_value = resolve_discount(item)
        discount_price = None
        discount_amount = "0.00"
        if discount_type != "none":
            discounted, cut = apply_discount(item.price, discount_type, discount_value)
            discount_price = str(discounted)
            discount_amount = str(cut)
        entry = {
            "id": item.id,
            "name": item.name,
            "description": item.description,
            "price": str(item.price),
            "discount_type": discount_type,
            "discount_value": str(discount_value) if discount_value is not None else None,
            "discount_source": item.discount_source,
            "discount_price": discount_price,
            "discount_amount": discount_amount,
            "tax_class": item.tax_class,
            "image_url": item.image_url,
            "category": item.category,
            "is_available": item.is_available,
            "is_featured": item.is_featured,
            "loyalty_reward": item.loyalty_reward,
            "points_per_item": item.points_per_item,
            "emoji": item.emoji,
            "updated_at": item.updated_at.isoformat() if item.updated_at else None,
            "groups": [
                MenuOptionGroupSerializer(group, read_only=True).data
                for group in item.option_groups.all()
                if group.is_active
            ],
        }
        categories.setdefault(cat, []).append(entry)
    return categories


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def menu_snapshot(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    categories = _pos_menu_categories(merchant)

    return Response({
        "merchant_id": merchant.id,
        "merchant_name": merchant.business_name,
        "snapshot_at": timezone.now().isoformat(),
        "total_items": sum(len(v) for v in categories.values()),
        "categories": categories,
    })


# ══════════════════════════════════════════════════════════════════════════════
# AUDIT LOG
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def audit_logs(request):
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    qs = PosAuditLog.objects.filter(merchant=merchant)

    action_filter = request.query_params.get("action")
    if action_filter:
        qs = qs.filter(action=action_filter)

    return Response(PosAuditLogSerializer(qs[:100], many=True).data)


# ══════════════════════════════════════════════════════════════════════════════
# RECEIPTS & BILLS (Phase 12)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def receipt_data(request, order_id):
    """
    Returns all data needed to render a bill (pre-payment) or receipt (post-payment).
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        order = (
            Order.objects
            .select_related("customer__user", "merchant", "table",
                            "processed_by_worker", "pos_device", "cash_shift", "dining_session")
            .prefetch_related("items", "pos_payments", "pos_discounts", "charges", "kots")
            .get(uuid=order_id, merchant=merchant)
        )
    except Order.DoesNotExist:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    # Items (with kitchen details for KOT printing)
    order_items = list(order.items.prefetch_related("options").all())
    items = [
        {
            "name": item.name,
            "price": str(item.price),
            "list_unit_price": str(item.list_unit_price) if item.list_unit_price is not None else None,
            "quantity": item.quantity,
            "subtotal": str(item.subtotal),
            "discount_amount": str(item.discount_amount),
            "tax_amount": str(item.tax_amount),
            "line_total": str(item.total_amount),
            "tax_class": item.tax_class,
            "is_free": item.is_complimentary,
            "is_custom": item.is_custom,
            "free_value": str(item.complimentary_value),
            "special_instructions": item.special_instructions or "",
            "options": [
                {
                    "group_name": opt.group_name,
                    "option_name": opt.option_name,
                    "kind": opt.kind,
                }
                for opt in item.options.all()
            ],
        }
        for item in order_items
    ]

    # Menu-item discounts are already baked into each line's effective price.
    # Surface the saving separately so a bill can show the original subtotal and
    # the item discount that brought it down (free/complimentary lines are not a
    # discount and are excluded).
    item_discount_total = sum(
        (
            (Decimal(item["list_unit_price"]) - Decimal(item["price"])) * item["quantity"]
            for item in items
            if not item["is_free"]
            and item["list_unit_price"]
            and Decimal(item["list_unit_price"]) > Decimal(item["price"])
        ),
        Decimal("0"),
    ).quantize(MONEY)
    subtotal_value = Decimal(order.subtotal or order.total_amount or 0)
    list_subtotal = (subtotal_value + item_discount_total).quantize(MONEY)

    # Discounts: the adjustments currently on the bill, as the pricing engine
    # computed them. (Replaced manual discounts stay in pos_discounts for audit.)
    pos_discounts = {f"pos_discount:{d.id}": d for d in order.pos_discounts.all()}
    discounts = []
    for adj in order.adjustments.filter(status="active"):
        pos_discount = pos_discounts.get(adj.source_ref)
        discounts.append({
            "kind": adj.kind,
            "label": adj.label,
            "type": adj.calc_type,
            "value": str(adj.value),
            "amount": str(adj.amount),
            "eligible": adj.eligible,
            "reason": pos_discount.reason if pos_discount else adj.label,
            "authorized_by": (
                pos_discount.authorized_by.display_name
                if pos_discount and pos_discount.authorized_by else None
            ),
        })
    if not discounts and not order.pricing_version:
        # Pre-v1 order: the discount only exists as PosDiscount rows.
        discounts = [
            {
                "kind": "manual_discount",
                "label": d.reason or "Discount",
                "type": d.discount_type,
                "value": str(d.discount_value),
                "amount": str(d.discount_amount),
                "eligible": True,
                "reason": d.reason,
                "authorized_by": d.authorized_by.display_name if d.authorized_by else None,
            }
            for d in pos_discounts.values()
        ]
    charges = [
        {
            "kind": c.kind,
            "label": c.label,
            "amount": str(c.amount),
            "taxable": c.taxable,
            "tax_amount": str(c.tax_amount),
        }
        for c in order.charges.all()
        if c.amount > 0
    ]

    # Payments
    payments = [
        {
            "method": p.payment_method,
            "amount": str(p.amount),
            "status": p.status,
            "external_reference": p.external_reference,
            "change_amount": str(p.change_amount),
            "created_at": p.created_at.isoformat() if p.created_at else None,
        }
        for p in order.pos_payments.filter(status=PosPayment.STATUS_COMPLETED)
    ]

    total_paid = sum(p.amount for p in order.pos_payments.filter(status=PosPayment.STATUS_COMPLETED))
    change = sum(p.change_amount for p in order.pos_payments.filter(status=PosPayment.STATUS_COMPLETED))

    # Is this a pre-payment bill or post-payment receipt?
    is_paid = order.payment_status == "paid"

    receipt_type = "receipt" if is_paid else "bill"

    return Response({
        "type": receipt_type,
        "order_id": order.id,
        "order_uuid": str(order.uuid),
        "order_number": f"#{order.id}",
        "kot_number": order.kot_number,
        "kots": KitchenOrderTicketSerializer(order.kots.all(), many=True).data,
        "dining_session_id": str(order.dining_session.session_id) if order.dining_session else None,
        "status": order.status,
        "source": order.source,
        "created_at": order.created_at.isoformat() if order.created_at else None,
        "client_created_at": order.client_created_at.isoformat() if order.client_created_at else None,

        "merchant": {
            "id": merchant.id,
            "name": merchant.business_name,
            "address": merchant.address,
            "phone": merchant.phone,
            "logo_url": merchant.logo_url,
            "gst_number": getattr(merchant, "gst_number", "") or "",
            "tagline": merchant.description or "",
            "footer_text": merchant.receipt_footer_text or "",
        },

        "table": {
            "name": order.table_name_snapshot,
            "number": order.table_number_snapshot,
        } if order.table else None,

        "fulfillment_type": order.fulfillment_type,
        "customer_name": order.customer.full_name if order.customer else None,
        "worker_name": order.processed_by_worker.display_name if order.processed_by_worker else None,
        "notes": order.notes,

        "items": items,
        "subtotal": str(subtotal_value),
        "list_subtotal": str(list_subtotal),
        "item_discount_total": str(item_discount_total),
        "discounts": discounts,
        "discount_amount": str(order.discount_amount),
        "taxable_amount": str(order.taxable_amount),
        "tax_amount": str(order.tax_amount),
        "tax_breakdown": order.tax_breakdown or [],
        "prices_include_tax": order.prices_include_tax,
        "service_charge": str(order.service_charge),
        "charges": charges,
        "total_amount": str(order.total_amount),
        "currency_code": order.currency_code_snapshot or merchant.currency_code,
        "currency_symbol": order.currency_symbol_snapshot or merchant.currency_symbol,

        "payments": payments,
        "total_paid": str(total_paid),
        "change": str(change),
        "payment_status": order.payment_status,
        "payment_method": order.payment_method,

        "is_offline_receipt": order.source == "pos_offline",
        # Anything this endpoint can return is on the server, i.e. synced —
        # including orders that were first taken offline.
        "sync_status": "synced",
    })


# ══════════════════════════════════════════════════════════════════════════════
# Z-REPORT — End of Day / Shift Summary (Phase 29)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def z_report(request):
    """
    Returns comprehensive end-of-day Z-report for a shift or today's full day.
    ?shift_id=<uuid> — report for a specific shift
    ?date=YYYY-MM-DD  — report for a specific date (all shifts that day)
    No params — today's Z-report (all shifts today, current or last closed)

    Known limitation: cash *expenses* recorded in Accounts (finance app) are not
    deducted from ``expected_cash`` here, which only reconciles POS cash orders and
    cash movements against the drawer. Reconcile large cash payouts in Accounts.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    shift_id = request.query_params.get("shift_id")
    date_str = request.query_params.get("date")

    now = timezone.now()
    merchant_tz = ZoneInfo(merchant.timezone or "Asia/Kathmandu")
    now_local = timezone.localtime(now, merchant_tz)

    shifts = CashShift.objects.filter(merchant=merchant)

    if shift_id:
        try:
            shift_obj = shifts.get(id=shift_id)
        except CashShift.DoesNotExist:
            return Response({"error": "Shift not found."},
                            status=status.HTTP_404_NOT_FOUND)
        shift_start = shift_obj.opened_at
        shift_end = shift_obj.closed_at or now
        shifts = shifts.filter(id=shift_id)
        report_label = f"Shift {str(shift_id)[:8]}"
        payments = PosPayment.objects.filter(
            shift__in=shifts,
            status=PosPayment.STATUS_COMPLETED,
        )
    else:
        # A Z report lists the sales that happened on a business day. Shifts can
        # stay open for days or weeks, so the day window is applied to when a
        # payment was recorded (in the merchant's local time), not to when its
        # shift happened to be opened. Otherwise a day with sales but no freshly
        # opened shift comes back as all zeros.
        if date_str:
            try:
                target_date = timezone.datetime.strptime(date_str, "%Y-%m-%d").date()
            except ValueError:
                return Response({"error": "Invalid date format. Use YYYY-MM-DD."},
                                status=status.HTTP_400_BAD_REQUEST)
        else:
            target_date = now_local.date()
        day_start = timezone.datetime.combine(
            target_date, timezone.datetime.min.time()
        ).replace(tzinfo=merchant_tz)
        day_end = day_start + timezone.timedelta(days=1)
        shift_start = day_start
        shift_end = day_end
        report_label = target_date.strftime("%d %b %Y")
        # Shifts overlapping the day — used only for the Shift Details card,
        # refunds and cash movements, not for the sales totals themselves.
        shifts = shifts.filter(
            opened_at__lt=day_end,
        ).filter(
            Q(closed_at__isnull=True) | Q(closed_at__gte=day_start)
        )
        payments = PosPayment.objects.filter(
            merchant=merchant,
            status=PosPayment.STATUS_COMPLETED,
            created_at__gte=day_start,
            created_at__lt=day_end,
        )

    orders = Order.objects.filter(
        merchant=merchant,
        pos_payments__in=payments,
    ).distinct()

    # ── Aggregate totals ──
    payment_totals = payments.aggregate(
        total=Sum("amount"),
        total_cash=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CASH)),
        total_card=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CARD)),
        total_bank_qr=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_BANK_QR)),
        total_mobile_wallet=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_MOBILE_WALLET)),
        total_credit=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CREDIT)),
        total_split=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_SPLIT)),
        total_change=Sum("change_amount"),
        count=Count("id", distinct=True),
    )

    # ── Order stats ──
    order_stats = orders.aggregate(
        total_revenue=Sum("total_amount"),
        total_discount=Sum("discount_amount"),
        total_tax=Sum("tax_amount"),
        total_service_charge=Sum("service_charge"),
        order_count=Count("id", distinct=True),
    )

    # ── Payment method breakdown (per method: count + amount) ──
    method_breakdown = _payment_method_breakdown(merchant, payments)

    # ── Status breakdown ──
    order_status_breakdown = (
        orders
        .values("status")
        .annotate(count=Count("id", distinct=True))
        .order_by("-count")
    )

    # ── Fulfillment breakdown ──
    fulfillment_breakdown = (
        orders
        .values("fulfillment_type")
        .annotate(count=Count("id", distinct=True))
        .order_by("-count")
    )

    # ── Top selling items ──
    top_items = (
        OrderItem.objects
        .filter(order__in=orders)
        .values("name")
        .annotate(
            total_qty=Sum("quantity"),
            total_revenue=Sum("subtotal"),
        )
        .order_by("-total_qty")[:15]
    )

    # ── Cash movement ──
    shift_data = []
    for s in shifts:
        shift_data.append({
            "id": str(s.id),
            "opened_by": s.opened_by.display_name,
            "closed_by": s.closed_by.display_name if s.closed_by else None,
            "opening_cash": str(s.opening_cash),
            "closing_cash": str(s.closing_cash) if s.closing_cash is not None else None,
            "expected_cash": str(s.expected_cash),
            "cash_difference": str(s.cash_difference) if s.cash_difference is not None else None,
            "total_cash_sales": str(s.total_cash_sales),
            "total_card_sales": str(s.total_card_sales),
            "total_other_sales": str(s.total_other_sales),
            "total_sales": str(s.total_sales),
            "total_orders": s.total_orders,
            "status": s.status,
            "opened_at": s.opened_at.isoformat() if s.opened_at else None,
            "closed_at": s.closed_at.isoformat() if s.closed_at else None,
        })

    # ── Discounts ──
    discounts = PosDiscount.objects.filter(order__in=orders)
    discount_stats = discounts.aggregate(
        count=Count("id", distinct=True),
        total=Sum("discount_amount"),
    )

    # ── Credit transactions this period ──
    credit_accounts = CreditAccount.objects.filter(merchant=merchant)
    credit_sales = CreditTransaction.objects.filter(
        account__in=credit_accounts,
        order__in=orders,
        transaction_type=CreditTransaction.TYPE_SALE,
    )
    credit_repayments = CreditTransaction.objects.filter(
        account__in=credit_accounts,
        created_at__gte=shift_start,
        created_at__lt=shift_end,
        transaction_type=CreditTransaction.TYPE_REPAYMENT,
    )
    credit_sale_total = credit_sales.aggregate(t=Sum("amount"))["t"] or 0
    credit_repay_total = credit_repayments.aggregate(t=Sum("amount"))["t"] or 0

    # ── Debit transactions this period ──
    debit_accounts = DebitAccount.objects.filter(merchant=merchant)
    debit_purchases = DebitTransaction.objects.filter(
        account__in=debit_accounts,
        order__in=orders,
        transaction_type=DebitTransaction.TYPE_PURCHASE,
    )
    debit_topups = DebitTransaction.objects.filter(
        account__in=debit_accounts,
        created_at__gte=shift_start,
        created_at__lt=shift_end,
        transaction_type=DebitTransaction.TYPE_TOPUP,
    )
    debit_purchase_total = debit_purchases.aggregate(t=Sum("amount"))["t"] or 0
    debit_topup_total = debit_topups.aggregate(t=Sum("amount"))["t"] or 0

    # ── Refund stats ──
    refund_payments = PosPayment.objects.filter(
        merchant=merchant,
        status=PosPayment.STATUS_REFUNDED,
        created_at__gte=shift_start,
        created_at__lt=shift_end,
    )
    refund_total = refund_payments.aggregate(t=Sum("amount"))["t"] or 0

    _audit(merchant, PosAuditLog.ACTION_REPORT_GENERATE,
           metadata={"report_label": report_label, "shifts": [str(s.id) for s in shifts]})

    # ── Per-staff breakdown ──
    staff_breakdown_data = (
        payments
        .filter(worker__isnull=False)
        .values("worker__id", "worker__display_name")
        .annotate(
            total_payments=Count("id", distinct=True),
            total_revenue=Sum("amount"),
            total_change=Sum("change_amount"),
            cash_amount=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CASH)),
            card_amount=Sum("amount", filter=Q(payment_method=PosPayment.METHOD_CARD)),
            other_amount=Sum("amount", filter=~Q(payment_method__in=[PosPayment.METHOD_CASH, PosPayment.METHOD_CARD])),
        )
        .order_by("-total_revenue")
    )

    # Per-staff order counts
    staff_order_counts = {}
    for worker_id, count in (
        orders
        .filter(processed_by_worker__isnull=False)
        .values("processed_by_worker")
        .annotate(cnt=Count("id", distinct=True))
    ):
        staff_order_counts[worker_id] = count

    staff_breakdown = []
    for sb in staff_breakdown_data:
        wid = sb["worker__id"]
        staff_breakdown.append({
            "worker_id": wid,
            "worker_name": sb["worker__display_name"],
            "order_count": staff_order_counts.get(wid, 0),
            "payment_count": sb["total_payments"],
            "total_revenue": str(sb["total_revenue"] or 0),
            "total_change": str(sb["total_change"] or 0),
            "cash_amount": str(sb["cash_amount"] or 0),
            "card_amount": str(sb["card_amount"] or 0),
            "other_amount": str(sb["other_amount"] or 0),
        })

    # ── Cash movements summary ──
    cash_movements = PosCashMovement.objects.filter(
        shift__in=shifts,
        created_at__gte=shift_start,
        created_at__lt=shift_end,
    )
    payout_total = cash_movements.filter(
        movement_type=PosCashMovement.TYPE_PAYOUT
    ).aggregate(t=Sum("amount"))["t"] or 0
    payin_total = cash_movements.filter(
        movement_type__in=[PosCashMovement.TYPE_PAYIN, PosCashMovement.TYPE_CASHDROP]
    ).aggregate(t=Sum("amount"))["t"] or 0

    return Response({
        "report_label": report_label,
        "generated_at": now.isoformat(),
        "merchant": {
            "name": merchant.business_name,
            "address": merchant.address,
            "phone": merchant.phone,
            "logo_url": merchant.logo_url,
            "tagline": merchant.description or "",
            "footer_text": merchant.receipt_footer_text or "",
        },

        # Shift(s) summary
        "shifts": shift_data,

        # Order totals
        "total_orders": order_stats["order_count"] or 0,
        "total_revenue": str(order_stats["total_revenue"] or 0),
        "total_discount_amount": str(order_stats["total_discount"] or 0),
        "total_tax": str(order_stats["total_tax"] or 0),
        "total_service_charge": str(order_stats["total_service_charge"] or 0),

        # Payment breakdown
        "total_payments": _report_money(payment_totals["total"]),
        "total_change_given": _report_money(payment_totals["total_change"]),
        "payment_methods": [
            {
                "method": m["method"],
                "label": m["label"],
                "count": m["count"],
                "amount": m["amount"],
                "change": m["change"],
            }
            for m in method_breakdown
        ],

        # Status & fulfillment
        "order_status_breakdown": [
            {"status": s["status"], "count": s["count"]}
            for s in order_status_breakdown
        ],
        "fulfillment_breakdown": [
            {"type": f["fulfillment_type"], "count": f["count"]}
            for f in fulfillment_breakdown
        ],

        # Top items
        "top_selling_items": [
            {
                "name": i["name"],
                "quantity_sold": i["total_qty"],
                "revenue": str(i["total_revenue"] or 0),
            }
            for i in top_items
        ],

        # Discounts
        "discounts_applied": discount_stats["count"] or 0,
        "total_discounts_value": str(discount_stats["total"] or 0),

        # Cash movement
        "cash_summary": {
            "total_cash_in": str(sum(float(s["opening_cash"] or 0) + float(s["total_cash_sales"] or 0) for s in shift_data)),
            "total_cash_out_change": str(payment_totals["total_change"] or 0),
            "total_expected_cash": str(sum(float(s["expected_cash"] or 0) for s in shift_data)),
            "total_actual_cash": str(sum(float(s["closing_cash"] or 0) for s in shift_data if s["closing_cash"] is not None)),
            "total_difference": str(sum(float(s["cash_difference"] or 0) for s in shift_data if s["cash_difference"] is not None)),
            "total_payouts": str(payout_total),
            "total_payins": str(payin_total),
        },

        # Credit / Debit
        "credit_summary": {
            "sales": str(credit_sale_total),
            "repayments": str(credit_repay_total),
        },
        "debit_summary": {
            "purchases": str(debit_purchase_total),
            "topups": str(debit_topup_total),
        },

        # Refunds
        "refund_total": str(refund_total),
        "refund_count": refund_payments.count(),

        # Per-staff breakdown
        "staff_breakdown": staff_breakdown,
    })


# ══════════════════════════════════════════════════════════════════════════════
# CUSTOMER IDENTIFICATION (Phase 26)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def search_customers(request):
    """
    Search registered customers by name, email, phone, transfer_code, or membership_number.
    Used at POS to link a customer to an order for loyalty points.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    q = request.query_params.get("q", "").strip()
    if len(q) < 2:
        return Response([])

    profiles = list(
        CustomerProfile.objects
        .select_related("user")
        .filter(
            Q(full_name__icontains=q) |
            Q(user__email__icontains=q) |
            Q(user__phone__icontains=q) |
            Q(transfer_code__icontains=q) |
            Q(merchant_profiles__membership_number__icontains=q,
              merchant_profiles__merchant=merchant) |
            Q(merchant_profiles__qr_tokens__public_token__iexact=q,
              merchant_profiles__qr_tokens__is_active=True,
              merchant_profiles__merchant=merchant)
        )
        .distinct()[:20]
    )

    return Response(_pos_customer_payloads(profiles, merchant))


def _pos_customer_payloads(profiles, merchant):
    """Serialize customers for the POS with their loyalty data at this merchant.

    Points and tier come from the customer's wallet at this merchant — the
    global CustomerProfile.loyalty_points / total_orders counters are legacy
    and never updated. The order count is the customer's non-cancelled
    orders at this merchant, excluding free reward claims (punch card and
    points redemptions), which aren't purchases.
    """
    from loyalty.models import CustomerMerchantProfile, CustomerMerchantWallet

    ids = [p.id for p in profiles]
    wallets = {
        w.customer_id: w
        for w in CustomerMerchantWallet.objects.filter(merchant=merchant, customer_id__in=ids)
    }
    memberships = dict(
        CustomerMerchantProfile.objects
        .filter(merchant=merchant, customer_id__in=ids)
        .values_list("customer_id", "membership_number")
    )
    order_counts = dict(
        Order.objects
        .filter(merchant=merchant, customer_id__in=ids)
        .exclude(status=Order.STATUS_CANCELLED)
        .exclude(order_type__in=[
            Order.ORDER_TYPE_PUNCH_REDEMPTION, Order.ORDER_TYPE_REWARD_REDEMPTION,
        ])
        .order_by()
        .values("customer_id")
        .annotate(n=Count("id"))
        .values_list("customer_id", "n")
    )

    results = []
    for p in profiles:
        wallet = wallets.get(p.id)
        results.append({
            "id": p.id,
            "full_name": p.full_name,
            "email": p.user.email,
            "phone": p.user.phone,
            "transfer_code": p.transfer_code or "",
            "membership_number": memberships.get(p.id) or "",
            "loyalty_points": wallet.points_balance if wallet else 0,
            "tier": wallet.tier_level if wallet else CustomerMerchantWallet.TIER_BRONZE,
            "total_orders": order_counts.get(p.id, 0),
        })
    return results


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def create_customer(request):
    """
    Create (or match) a walk-in customer at the POS and link them to this merchant.

    Body: { full_name, phone?, email? }

    - If an existing customer account matches the email or phone, it is linked
      to the merchant instead of creating a duplicate.
    - Returns the same shape as search_customers for direct use at the POS.
    """
    import re
    from loyalty.services import join_merchant

    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    full_name = (request.data.get("full_name") or "").strip()
    phone = (request.data.get("phone") or "").strip()
    email = (request.data.get("email") or "").strip().lower()

    if not full_name:
        return Response({"error": "full_name is required."},
                        status=status.HTTP_400_BAD_REQUEST)
    if not phone and not email:
        return Response({"error": "Provide a phone number or email."},
                        status=status.HTTP_400_BAD_REQUEST)

    # Match an existing customer account by email, then by phone.
    user = None
    if email:
        user = User.objects.filter(email__iexact=email, role=User.ROLE_CUSTOMER).first()
    if user is None and phone:
        user = User.objects.filter(phone=phone, role=User.ROLE_CUSTOMER).first()
    if user is None and email:
        if User.objects.filter(email__iexact=email).exists():
            return Response(
                {"error": "This email belongs to an existing account. Search and link it instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    if user is None:
        # Create a new customer account with an unusable password. The account
        # can be claimed later via the password-reset flow.
        base_username = re.sub(r"[^a-z0-9_.@-]", "", (email or phone or full_name).lower())
        if not base_username:
            base_username = "customer"
        username = base_username
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1

        name_parts = full_name.split(" ", 1)
        user = User.objects.create_user(
            username=username,
            email=email or f"{username}@pos.local",
            password=None,
            first_name=name_parts[0],
            last_name=name_parts[1] if len(name_parts) > 1 else "",
            role=User.ROLE_CUSTOMER,
            phone=phone,
        )

    profile, _created = CustomerProfile.objects.get_or_create(
        user=user,
        defaults={"full_name": full_name or user.email},
    )
    if not profile.full_name and full_name:
        profile.full_name = full_name
        profile.save(update_fields=["full_name", "updated_at"])

    join_merchant(profile, merchant)

    _audit(merchant, "customer_created", user=request.user,
           entity_type="customer", entity_id=str(profile.id),
           metadata={"full_name": full_name, "phone": phone, "email": email})

    return Response(
        _pos_customer_payloads([profile], merchant)[0],
        status=status.HTTP_201_CREATED,
    )


# ══════════════════════════════════════════════════════════════════════════════
# REFUND PROCESSING (Phase 27)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def process_refund(request):
    """
    Process a full or partial refund for a completed order.
    - Creates a refund payment record (negative amount)
    - Updates order status to 'refunded'
    - Reverses credit/debit transactions if applicable
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    order_id = request.data.get("order_id")
    worker_id = request.data.get("worker_id")
    reason = request.data.get("reason", "")
    refund_amount = request.data.get("amount")  # None = full refund
    refund_method = request.data.get("refund_method", "cash")  # cash, card, credit, debit

    if not order_id or not worker_id:
        return Response({"error": "order_id and worker_id are required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        order = Order.objects.select_for_update().get(uuid=order_id, merchant=merchant)
    except Order.DoesNotExist:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    # Idempotency: an order that was already refunded cannot be refunded again
    if order.status == "refunded" or order.payment_status == "refunded":
        return Response({"error": "Order has already been refunded."},
                        status=status.HTTP_400_BAD_REQUEST)

    worker = None
    if worker_id:
        try:
            worker = ShiftWorker.objects.get(id=worker_id, merchant=merchant, is_active=True, is_deleted=False)
        except (ShiftWorker.DoesNotExist, ValueError, DjangoValidationError):
            pass
    if worker is None:
        worker = getattr(request, "worker", None) or rbac.request_worker(request, merchant)
    denied = _perm_denied(worker, "payments.refund", request)
    if denied:
        return denied

    if order.payment_status != "paid":
        return Response({"error": "Order is not paid. Only paid orders can be refunded."},
                        status=status.HTTP_400_BAD_REQUEST)

    # Line refunds are computed from what each line was actually charged
    # (its stored discount and tax), never from today's menu or tax settings.
    refund_lines = request.data.get("items") or []
    refunded_items = []
    if refund_lines:
        if refund_amount is not None:
            return Response({"error": "Send either an amount or items to refund, not both."},
                            status=status.HTTP_400_BAD_REQUEST)
        if not order.pricing_version:
            return Response(
                {"error": "This order predates line-level pricing. Refund an amount instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        from orders.pricing import currency_quantum, quantize
        quantum = currency_quantum(order.currency_code_snapshot)
        items_by_id = {item.id: item for item in order.items.select_for_update()}
        line_total = Decimal("0")
        for row in refund_lines:
            try:
                item = items_by_id[int(row.get("order_item_id"))]
                qty = int(row.get("quantity", 0))
            except (KeyError, TypeError, ValueError):
                return Response({"error": "Unknown order line in refund."},
                                status=status.HTTP_400_BAD_REQUEST)
            remaining = item.quantity - item.refunded_quantity
            if qty < 1 or qty > remaining:
                return Response(
                    {"error": f"{item.name}: can refund at most {remaining}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if qty == remaining:
                amount = item.total_amount - item.refunded_amount
            else:
                amount = quantize(item.total_amount * qty / item.quantity, quantum)
            item.refunded_quantity += qty
            item.refunded_amount += amount
            refunded_items.append(item)
            line_total += amount
        refund_amount = line_total

    # Calculate refund amount (money math in Decimal, never float)
    if refund_amount is None:
        refund_amount_dec = order.total_amount
    else:
        try:
            refund_amount_dec = Decimal(str(refund_amount))
        except Exception:
            refund_amount_dec = Decimal(refund_amount)

    if refund_amount_dec <= 0:
        return Response({"error": "Refund amount must be positive."},
                        status=status.HTTP_400_BAD_REQUEST)

    if refund_amount_dec > order.total_amount:
        return Response({"error": "Refund amount exceeds order total."},
                        status=status.HTTP_400_BAD_REQUEST)

    refund_amount = refund_amount_dec

    # Create refund payment record
    refund_payment = PosPayment.objects.create(
        merchant=merchant,
        order=order,
        shift=order.cash_shift,
        worker=worker,
        device=order.pos_device,
        payment_method=refund_method,
        amount=-refund_amount,
        status=PosPayment.STATUS_REFUNDED,
        external_reference=f"REFUND-{order.id}",
        client_mutation_id=uuid.uuid4(),
    )

    if not refund_lines and refund_amount == order.total_amount and order.pricing_version:
        # A full refund returns every line in full.
        for item in order.items.all():
            item.refunded_amount = item.total_amount
            item.refunded_quantity = item.quantity
            refunded_items.append(item)
    if refunded_items:
        OrderItem.objects.bulk_update(refunded_items, ["refunded_quantity", "refunded_amount"])

    # Update order status
    order.status = "refunded"
    order.payment_status = "refunded"
    order.version += 1
    order.save(update_fields=["status", "payment_status", "version", "updated_at"])

    # Reverse credit transaction if original payment was credit.
    # The credit account balance is actually credited back (was previously a
    # fabricated 0/0 row that never touched the customer's balance).
    if order.payment_method == "credit":
        try:
            credit_acct = CreditAccount.objects.select_for_update().get(
                merchant=merchant, customer=order.customer, is_active=True,
            )
        except CreditAccount.DoesNotExist:
            credit_acct = CreditAccount.objects.filter(
                merchant=merchant, customer=order.customer
            ).first()
        if credit_acct:
            cb_before = credit_acct.current_balance
            credit_acct.current_balance += refund_amount
            credit_acct.save(update_fields=["current_balance", "updated_at"])
            CreditTransaction.objects.create(
                account=credit_acct,
                order=order,
                worker=worker,
                transaction_type="adjustment",
                amount=refund_amount,
                balance_before=cb_before,
                balance_after=credit_acct.current_balance,
                note=f"Refund for order #{order.id}: {reason}",
            )

    # Reverse debit transaction if original payment was debit (locked row)
    if order.payment_method == "debit":
        debit_acct = None
        if order.customer is not None:
            debit_acct = DebitAccount.objects.select_for_update().filter(
                merchant=merchant, customer=order.customer, is_active=True,
            ).first()
        if debit_acct:
            db_before = debit_acct.balance
            debit_acct.balance += refund_amount
            debit_acct.save(update_fields=["balance", "updated_at"])
            DebitTransaction.objects.create(
                account=debit_acct,
                order=order,
                worker=worker,
                transaction_type="refund",
                amount=refund_amount,
                balance_before=db_before,
                balance_after=debit_acct.balance,
                note=f"Refund for order #{order.id}: {reason}",
            )

    # Update POS audit log
    _audit(merchant, PosAuditLog.ACTION_REFUND,
           device=order.pos_device, worker=worker, user=request.user,
           entity_type="order", entity_id=order.id,
           metadata={
               "order_id": order.id,
               "refund_amount": str(refund_amount),
               "refund_method": refund_method,
               "reason": reason,
               "lines": [
                   {"order_item_id": i.id, "refunded_quantity": i.refunded_quantity,
                    "refunded_amount": str(i.refunded_amount)}
                   for i in refunded_items
               ],
           })

    return Response({
        "message": "Refund processed successfully",
        "refund_payment_id": str(refund_payment.id),
        "refund_amount": str(refund_amount),
        "order_status": order.status,
    })


# ══════════════════════════════════════════════════════════════════════════════
# CONFLICT RESOLUTION (Phase 30)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_conflicts(request):
    """
    List all sync conflicts for this merchant.
    Returns orders/payments with version conflicts or sync failures.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    # Auto-clean processed mutations older than 1 hour (idempotency window passed)
    ProcessedClientMutation.objects.filter(
        merchant=merchant,
        processed_at__lt=timezone.now() - timezone.timedelta(hours=1),
    ).delete()

    # Orders with conflict status
    conflict_orders = (
        Order.objects
        .filter(merchant=merchant, source="pos_offline")
        .exclude(status__in=["completed", "cancelled"])
        .order_by("-created_at")[:50]
    )

    # Payments with conflict status
    conflict_payments = (
        PosPayment.objects
        .filter(merchant=merchant, sync_status="conflict")
        .order_by("-created_at")[:50]
    )

    # Recent processed mutations (informational only, not conflicts)
    recent_mutations = (
        ProcessedClientMutation.objects
        .filter(merchant=merchant)
        .order_by("-processed_at")[:20]
    )

    return Response({
        "orders": [
            {
                "id": o.id,
                "uuid": str(o.uuid),
                "status": o.status,
                "total_amount": str(o.total_amount),
                "version": o.version,
                "sync_status": o.source,
                "created_at": o.created_at.isoformat() if o.created_at else None,
            }
            for o in conflict_orders
        ],
        "payments": [
            {
                "id": str(p.id),
                "order": str(p.order_id),
                "payment_method": p.payment_method,
                "amount": str(p.amount),
                "status": p.status,
                "sync_status": p.sync_status,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in conflict_payments
        ],
        "mutations": [
            {
                "id": m.id,
                "client_mutation_id": str(m.client_mutation_id),
                "entity_type": m.entity_type,
                "operation": m.operation,
                "server_object_id": str(m.server_object_id) if m.server_object_id else None,
                "processed_at": m.processed_at.isoformat() if m.processed_at else None,
            }
            for m in recent_mutations
        ],
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def resolve_conflict(request):
    """
    Resolve a sync conflict by choosing server or client version.
    - entity_type: 'order' | 'payment'
    - entity_id: ID of the conflicting entity
    - resolution: 'keep_server' | 'keep_client' | 'merge'
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    entity_type = request.data.get("entity_type")
    entity_id = request.data.get("entity_id")
    resolution = request.data.get("resolution", "keep_server")
    client_data = request.data.get("client_data", {})

    if not entity_type or not entity_id:
        return Response({"error": "entity_type and entity_id are required."},
                        status=status.HTTP_400_BAD_REQUEST)

    if entity_type == "order":
        try:
            order = Order.objects.get(id=entity_id, merchant=merchant)
        except Order.DoesNotExist:
            return Response({"error": "Order not found."},
                            status=status.HTTP_404_NOT_FOUND)

        if resolution == "keep_client" and client_data:
            # NEVER write financial or state fields straight from the client.
            # Only a strict allow-list is applied, every value is validated
            # against model choices/transitions, and totals are recomputed
            # server-side from the stored line items.
            changed = False

            if "status" in client_data:
                new_status = client_data["status"]
                if new_status not in dict(Order.STATUS_CHOICES):
                    return Response({"error": f"Invalid status: {new_status}."},
                                    status=status.HTTP_400_BAD_REQUEST)
                if new_status != order.status and not order.can_transition_to(new_status):
                    return Response({
                        "error": f"Cannot transition from '{order.status}' to '{new_status}'.",
                    }, status=status.HTTP_400_BAD_REQUEST)
                order.status = new_status
                changed = True

            if "fulfillment_type" in client_data:
                fulfillment = client_data["fulfillment_type"]
                if fulfillment not in dict(Order.FULFILLMENT_CHOICES):
                    return Response({"error": f"Invalid fulfillment_type: {fulfillment}."},
                                    status=status.HTTP_400_BAD_REQUEST)
                order.fulfillment_type = fulfillment
                changed = True

            if "notes" in client_data:
                order.notes = str(client_data["notes"])[:2000]
                changed = True

            # A client-supplied total_amount is unconditionally IGNORED — the
            # bill is re-priced from the persisted lines by the same engine as
            # every other flow (a settled order's pricing is frozen).
            if not order.pricing_locked_at:
                from orders.pricing import reprice_order
                reprice_order(order)

            if changed:
                order.source = "pos_offline_resolved"
                order.version += 1
                order.save()

        elif resolution == "keep_server":
            # Mark as resolved, keep server version
            order.source = "pos_offline_resolved"
            order.save(update_fields=["source", "updated_at"])

        _audit(merchant, PosAuditLog.ACTION_SYNC_RESOLVE,
               entity_type="order", entity_id=order.id,
               metadata={"resolution": resolution})

        return Response({"message": "Conflict resolved", "order_id": order.id})

    elif entity_type == "payment":
        try:
            payment = PosPayment.objects.get(id=entity_id, merchant=merchant)
        except PosPayment.DoesNotExist:
            return Response({"error": "Payment not found."},
                            status=status.HTTP_404_NOT_FOUND)

        if resolution == "keep_client" and client_data:
            # Allow-list + money validation — never trust client amounts.
            if "payment_method" in client_data:
                method = client_data["payment_method"]
                if method not in dict(PosPayment.METHOD_CHOICES):
                    return Response({"error": f"Invalid payment method: {method}."},
                                    status=status.HTTP_400_BAD_REQUEST)
                payment.payment_method = method

            if "status" in client_data:
                new_status = client_data["status"]
                if new_status not in dict(PosPayment.STATUS_CHOICES):
                    return Response({"error": f"Invalid payment status: {new_status}."},
                                    status=status.HTTP_400_BAD_REQUEST)
                payment.status = new_status

            if "amount" in client_data:
                try:
                    new_amount = Decimal(str(client_data["amount"])).quantize(Decimal("0.01"))
                except (TypeError, ValueError, ArithmeticError):
                    return Response({"error": "Invalid payment amount."},
                                    status=status.HTTP_400_BAD_REQUEST)
                if new_amount <= 0:
                    return Response({"error": "Payment amount must be positive."},
                                    status=status.HTTP_400_BAD_REQUEST)
                # A POS payment can exceed the order total only by what is
                # returned as cash change (e.g. Rs 2000 tendered for a
                # Rs 1500 order, Rs 500 change).
                order_total = payment.order.total_amount if payment.order_id else None
                max_payable = (order_total + (payment.change_amount or 0)) if order_total else payment.amount
                if new_amount > max_payable:
                    return Response({"error": "Payment amount exceeds the order total."},
                                    status=status.HTTP_400_BAD_REQUEST)
                payment.amount = new_amount

            payment.sync_status = "resolved"
            payment.save()

        elif resolution == "keep_server":
            payment.sync_status = "resolved"
            payment.save(update_fields=["sync_status", "updated_at"])

        _audit(merchant, PosAuditLog.ACTION_SYNC_RESOLVE,
               entity_type="payment", entity_id=payment.id,
               metadata={"resolution": resolution})

        return Response({"message": "Conflict resolved", "payment_id": str(payment.id)})

    return Response({"error": "Invalid entity_type."},
                    status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def clear_processed_mutations(request):
    """
    Clear processed client mutations for this merchant.
    Optionally pass mutation_ids: [int] to clear specific ones.
    If omitted, clears ALL processed mutations for the merchant.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    mutation_ids = request.data.get("mutation_ids")
    qs = ProcessedClientMutation.objects.filter(merchant=merchant)

    if mutation_ids:
        qs = qs.filter(id__in=mutation_ids)

    count = qs.count()
    qs.delete()

    return Response({"message": f"Cleared {count} mutation(s)", "count": count})


# ══════════════════════════════════════════════════════════════════════════════
# TABLE QR ORDERING (Phase 28)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([AllowAny])
def table_menu(request, token):
    """
    Public endpoint: customer scans QR code at table, gets menu + table info.
    No auth required — the token in the URL is the table's public_token.
    """
    from merchants.models import MerchantTable
    try:
        table = MerchantTable.objects.select_related("merchant").get(
            public_token=token, is_active=True,
        )
    except MerchantTable.DoesNotExist:
        return Response({"error": "Invalid QR code."},
                        status=status.HTTP_404_NOT_FOUND)

    merchant = table.merchant
    menu_items = (
        MenuItem.objects
        .filter(merchant=merchant, is_available=True, status="active")
        .select_related("category_ref")
        .prefetch_related("option_groups__options")
        .order_by("category", "name")
    )

    def _serialize_groups(item):
        result = []
        for group in item.option_groups.filter(is_active=True).order_by("display_order", "id"):
            result.append({
                "id": group.id,
                "name": group.name,
                "kind": group.kind,
                "required": group.required,
                "min_select": group.min_select,
                "max_select": group.max_select,
                "options": [
                    {
                        "id": opt.id,
                        "name": opt.name,
                        "price": str(opt.price) if opt.price is not None else None,
                        "price_delta": str(opt.price_delta),
                        "is_default": opt.is_default,
                    }
                    for opt in group.options.filter(is_available=True).order_by("display_order", "id")
                ],
            })
        return result

    categories: dict = {}
    from config.menu_pricing import apply_discount, resolve_discount

    for item in menu_items:
        cat = item.category or "Menu"
        if cat not in categories:
            categories[cat] = []
        discount_type, discount_value = resolve_discount(item)
        discount_price = None
        discount_amount = "0.00"
        if discount_type != "none":
            discounted, cut = apply_discount(item.price, discount_type, discount_value)
            discount_price = str(discounted)
            discount_amount = str(cut)
        categories[cat].append({
            "id": item.id,
            "name": item.name,
            "description": item.description,
            "price": str(item.price),
            "image_url": item.image_url,
            "category": item.category,
            "emoji": item.emoji,
            "is_featured": item.is_featured,
            "discount_type": discount_type,
            "discount_value": str(discount_value) if discount_value is not None else None,
            "discount_price": discount_price,
            "discount_amount": discount_amount,
            "groups": _serialize_groups(item),
        })

    return Response({
        "table": {
            "id": table.id,
            "name": table.name,
            "table_number": table.table_number,
        },
        "merchant": {
            "id": merchant.id,
            "slug": merchant.slug,
            "name": merchant.business_name,
            "logo_url": merchant.logo_url,
        },
        "categories": categories,
    })


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ScopedRateThrottle])
@transaction.atomic
def table_order(request, token):
    """
    Public endpoint: customer places an order from their table via QR.
    Creates a pending order linked to the table. POS receives it as a new order.
    """
    from merchants.models import MerchantTable
    try:
        table = MerchantTable.objects.select_related("merchant").get(
            public_token=token, is_active=True,
        )
    except MerchantTable.DoesNotExist:
        return Response({"error": "Invalid QR code."},
                        status=status.HTTP_404_NOT_FOUND)

    merchant = table.merchant
    from subscriptions.entitlements import is_merchant_account_locked
    if is_merchant_account_locked(merchant):
        return Response(
            {"error": "This store is temporarily not accepting orders.", "code": "subscription_suspended"},
            status=status.HTTP_403_FORBIDDEN,
        )
    items_data = request.data.get("items", [])
    notes = request.data.get("notes", "")
    customer_name = request.data.get("customer_name", "")
    customer_id = request.data.get("customer_id")

    if not items_data:
        return Response({"error": "At least one item is required."},
                        status=status.HTTP_400_BAD_REQUEST)

    # Custom (manual-price) items are a staff-only capability; a customer can
    # never name their own price from the QR menu.
    if any(isinstance(row, dict) and row.get("is_custom") for row in items_data):
        return Response({"error": "Custom items can only be added by staff."},
                        status=status.HTTP_400_BAD_REQUEST)

    # Optionally link a customer if provided
    customer = None
    if customer_id:
        from accounts.models import CustomerProfile
        try:
            customer = CustomerProfile.objects.get(id=customer_id)
            from loyalty.services import join_merchant
            join_merchant(customer, merchant)
        except CustomerProfile.DoesNotExist:
            pass

    # Price every line before creating anything, so a rejected line can never
    # leave a half-built order behind.
    from orders.pricing import PricingError, persist_new_order, price_new_order_lines, price_request_lines
    from orders.pricing.service import order_fields as pricing_order_fields
    for item_data in items_data:
        try:
            parse_quantity(item_data.get("quantity"), default=1)
        except QuantityValidationError as exc:
            return Response(
                {"error": f"Invalid quantity for menu item {item_data.get('menu_item_id')}: {exc}"},
                status=status.HTTP_400_BAD_REQUEST,
            )
    try:
        priced = price_request_lines(merchant, items_data, loyalty_eligible=False)
    except PricingError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    pricing_ctx, pricing = price_new_order_lines(
        merchant, priced, fulfillment_type="dine_in", order_type="dine_in",
    )

    from loyalty.earning import estimate_points
    spend_rate = _loyalty_spend_rate(merchant)
    points_earned = estimate_points(priced, spend_rate)

    # Check for active dining session on this table
    active_session = get_active_dining_session(merchant, table=table)
    if active_session and active_session.bill_order:
        bill_order = Order.objects.select_for_update(of=("self",)).get(pk=active_session.bill_order_id)
        kot, created_items = consolidate_items_into_bill(
            bill_order=bill_order,
            dining_session=active_session,
            priced_lines=priced,
            customer=customer,
            guest_name=customer_name,
            notes=notes,
        )

        _notify_safe(
            user=merchant.user,
            title=f"Additional items — {table.name}",
            message=f"Table {table.table_number}: {len(items_data)} items (Bill #{bill_order.id}) — KOT #{kot.kot_number}",
            notification_type="pos_new_order",
            merchant_name=merchant.business_name,
        )

        return Response({
            "message": "Order placed successfully",
            "order_id": bill_order.id,
            "table": table.name,
            "subtotal": str(bill_order.subtotal or bill_order.total_amount),
            "total": str(bill_order.total_amount),
            "kot_number": kot.kot_number,
        }, status=status.HTTP_201_CREATED)

    # Otherwise, start new bill and dining session for this table
    kot_number = generate_next_kot_number(merchant)

    order = Order.objects.create(
        customer=customer,
        merchant=merchant,
        status="pending",
        order_type="dine_in",
        source="customer_qr",
        fulfillment_type="dine_in",
        table=table,
        table_name_snapshot=table.name,
        table_number_snapshot=table.table_number,
        notes=notes,
        points_earned=points_earned,
        loyalty_spend_rate=spend_rate,
        guest_name_snapshot=customer_name,
        kot_number=kot_number,
        is_bill=True,
        **pricing_order_fields(pricing_ctx, pricing, merchant),
    )

    dining_session = create_dining_session(
        merchant=merchant,
        table=table,
        bill_order=order,
        customer=customer,
        guest_name=customer_name,
    )
    order.dining_session = dining_session
    order.save(update_fields=["dining_session", "updated_at"])

    kot = create_kot_for_order(
        merchant=merchant,
        order=order,
        dining_session=dining_session,
        kot_number=kot_number,
        notes=order.notes,
        customer_name=customer_name or "Guest",
        items_data=serialize_kot_items_data(priced_lines=priced),
    )

    created_items = OrderItem.objects.bulk_create(
        [OrderItem(order=order, kot=kot, **p.item_fields) for p in priced], batch_size=200,
    )
    OrderItemOption.objects.bulk_create([
        OrderItemOption(
            order_item=item,
            group_name=opt.group_name,
            option_name=opt.option_name,
            kind=opt.kind,
            price_effect=opt.price_effect,
            option_id=opt.option_id,
            display_order=i,
        )
        for item, p in zip(created_items, priced)
        for i, opt in enumerate(p.options)
    ], batch_size=200)
    persist_new_order(order, pricing_ctx, pricing, created_items)

    _audit(merchant, PosAuditLog.ACTION_ORDER_CREATE,
           entity_type="order", entity_id=order.id,
           metadata={"source": "customer_qr", "table": table.name, "customer_name": customer_name})

    _notify_safe(
        user=merchant.user,
        title=f"New Table Order — {table.name}",
        message=f"Table {table.table_number}: {len(items_data)} items, {merchant.currency_symbol} {pricing.grand_total}",
        notification_type="pos_new_order",
        merchant_name=merchant.business_name,
    )

    return Response({
        "message": "Order placed successfully",
        "order_id": order.id,
        "table": table.name,
        "subtotal": str(pricing.subtotal),
        "total": str(pricing.grand_total),
        "kot_number": kot.kot_number,
    }, status=status.HTTP_201_CREATED)


table_order.throttle_scope = "guest"


# ══════════════════════════════════════════════════════════════════════════════
# ASSIGN CUSTOMER TO ORDER
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def assign_customer_to_order(request):
    """Link a customer to an existing order and recalculate points_earned."""
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    order_id = request.data.get("order_id")
    customer_id = request.data.get("customer_id")

    if not order_id or not customer_id:
        return Response({"error": "order_id and customer_id are required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        order = Order.objects.get(uuid=order_id, merchant=merchant)
    except Order.DoesNotExist:
        return Response({"error": "Order not found."},
                        status=status.HTTP_404_NOT_FOUND)

    from accounts.models import CustomerProfile
    try:
        customer = CustomerProfile.objects.get(id=customer_id)
    except CustomerProfile.DoesNotExist:
        return Response({"error": "Customer not found."},
                        status=status.HTTP_404_NOT_FOUND)

    from loyalty.services import join_merchant
    join_merchant(customer, merchant)

    # Recalculate points_earned from the order's eligible paid lines if not
    # yet awarded (reward/free lines never earn — loyalty.earning).
    recalc = not order.loyalty_awarded and order.customer is None
    order.customer = customer
    if recalc:
        from loyalty.earning import compute_loyalty_earning
        order.points_earned = compute_loyalty_earning(order).points
    order.save(update_fields=["customer", "points_earned", "updated_at"])

    # If the order is already completed and loyalty hasn't been awarded yet,
    # award loyalty (points, punch cards, mission progress) retroactively.
    if (
        order.status == Order.STATUS_COMPLETED
        and not order.loyalty_awarded
    ):
        if order.order_type == Order.ORDER_TYPE_REWARD_REDEMPTION and order.reward_redemption:
            _deduct_reward_redemption_points(order)
        else:
            _award_loyalty(order)
        order.loyalty_awarded = True
        order.save(update_fields=["loyalty_awarded", "updated_at"])

    return Response({
        "message": "Customer assigned to order.",
        "order_id": str(order.uuid),
        "customer_id": customer.id,
        "points_earned": order.points_earned,
    })


# ══════════════════════════════════════════════════════════════════════════════
# POS NOTIFICATIONS (Phase 31)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def pos_notifications(request):
    """
    Get recent POS-related notifications for this merchant.
    New orders, payment confirmations, low stock alerts, etc.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    notifications = (
        Notification.objects
        .filter(merchant_id=merchant.id)
        .order_by("-created_at")[:30]
    )

    return Response([
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "notification_type": n.notification_type,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat() if n.created_at else None,
        }
        for n in notifications
    ])


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def mark_notification_read(request, notification_id):
    """Mark a notification as read."""
    merchant = _get_merchant(request)
    try:
        n = Notification.objects.get(id=notification_id, merchant_id=merchant.id)
        n.is_read = True
        n.save(update_fields=["is_read"])
        return Response({"message": "Marked as read"})
    except Notification.DoesNotExist:
        return Response({"error": "Notification not found."},
                        status=status.HTTP_404_NOT_FOUND)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def mark_all_notifications_read(request):
    """Mark all POS notifications for this merchant as read."""
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    updated = Notification.objects.filter(
        merchant_id=merchant.id,
        is_read=False,
    ).update(is_read=True)
    return Response({"message": "Notifications cleared.", "updated": updated})


# ══════════════════════════════════════════════════════════════════════════════
# STAFF SCHEDULING (Phase 31+)
# ══════════════════════════════════════════════════════════════════════════════

from .models import StaffSchedule

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def list_schedules(request):
    """
    List staff schedules for this merchant.
    ?week=YYYY-MM-DD for a specific week (Monday date)
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    week_str = request.query_params.get("week")
    if week_str:
        try:
            week_start = timezone.datetime.strptime(week_str, "%Y-%m-%d").date()
        except ValueError:
            return Response({"error": "Invalid date format. Use YYYY-MM-DD."},
                            status=status.HTTP_400_BAD_REQUEST)
    else:
        today = timezone.now().date()
        week_start = today - timezone.timedelta(days=today.weekday())

    week_end = week_start + timezone.timedelta(days=7)

    schedules = (
        StaffSchedule.objects
        .filter(
            merchant=merchant,
            shift_date__gte=week_start,
            shift_date__lt=week_end,
        )
        .select_related("worker")
        .order_by("shift_date", "start_time")
    )

    return Response([
        {
            "id": s.id,
            "worker_id": str(s.worker_id),
            "worker_name": s.worker.display_name,
            "shift_date": s.shift_date.isoformat(),
            "start_time": s.start_time.strftime("%H:%M") if s.start_time else None,
            "end_time": s.end_time.strftime("%H:%M") if s.end_time else None,
            "role": s.role,
            "status": s.status,
            "notes": s.notes,
        }
        for s in schedules
    ])


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def create_schedule(request):
    """Create a staff schedule entry."""
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    worker_id = request.data.get("worker_id")
    shift_date = request.data.get("shift_date")
    start_time = request.data.get("start_time")
    end_time = request.data.get("end_time")
    role = request.data.get("role", "cashier")
    notes = request.data.get("notes", "")

    if not worker_id or not shift_date or not start_time or not end_time:
        return Response({"error": "worker_id, shift_date, start_time, end_time are required."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        shift_date = StaffSchedule._meta.get_field("shift_date").to_python(shift_date)
        start_time = StaffSchedule._meta.get_field("start_time").to_python(start_time)
        end_time = StaffSchedule._meta.get_field("end_time").to_python(end_time)
    except (ValueError, TypeError):
        return Response({"error": "Invalid shift_date, start_time or end_time format."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        worker = ShiftWorker.objects.get(id=worker_id, merchant=merchant, is_active=True)
    except ShiftWorker.DoesNotExist:
        return Response({"error": "Worker not found."},
                        status=status.HTTP_404_NOT_FOUND)

    try:
        schedule = StaffSchedule.objects.create(
            merchant=merchant,
            worker=worker,
            shift_date=shift_date,
            start_time=start_time,
            end_time=end_time,
            role=role,
            notes=notes,
        )
    except Exception as e:
        return Response({"error": f"Failed to create schedule: {str(e)}"},
                        status=status.HTTP_400_BAD_REQUEST)

    return Response({
        "id": schedule.id,
        "worker_name": worker.display_name,
        "shift_date": schedule.shift_date.isoformat(),
        "start_time": schedule.start_time.strftime("%H:%M") if schedule.start_time else None,
        "end_time": schedule.end_time.strftime("%H:%M") if schedule.end_time else None,
        "role": schedule.role,
        "status": schedule.status,
        "notes": schedule.notes,
    }, status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def delete_schedule(request, schedule_id):
    """Delete a staff schedule entry."""
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    try:
        schedule = StaffSchedule.objects.get(id=schedule_id, merchant=merchant)
        schedule.delete()
        return Response({"message": "Schedule deleted"})
    except StaffSchedule.DoesNotExist:
        return Response({"error": "Schedule not found."},
                        status=status.HTTP_404_NOT_FOUND)


# ══════════════════════════════════════════════════════════════════════════════
# STAFF DAILY REPORT (Phase 32)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def staff_daily_report(request):
    """
    Per-staff daily performance report.
    ?date=YYYY-MM-DD  — report for a specific date (defaults to today)
    ?worker_id=<uuid> — filter to a single worker
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response({"error": "POS is not enabled."},
                        status=status.HTTP_403_FORBIDDEN)

    date_str = request.query_params.get("date")
    worker_id = request.query_params.get("worker_id")

    now = timezone.now()
    merchant_tz = ZoneInfo(merchant.timezone or "Asia/Kathmandu")
    if date_str:
        try:
            target_date = timezone.datetime.strptime(date_str, "%Y-%m-%d").date()
        except ValueError:
            return Response({"error": "Invalid date format. Use YYYY-MM-DD."},
                            status=status.HTTP_400_BAD_REQUEST)
    else:
        target_date = timezone.localtime(now, merchant_tz).date()

    day_start = timezone.make_aware(
        timezone.datetime.combine(target_date, timezone.datetime.min.time()),
        merchant_tz,
    )
    day_end = day_start + timezone.timedelta(days=1)

    all_workers = ShiftWorker.objects.filter(merchant=merchant, is_active=True)
    if worker_id:
        all_workers = all_workers.filter(id=worker_id)

    # Payments made by workers on this day
    payments = PosPayment.objects.filter(
        worker__merchant=merchant,
        created_at__gte=day_start,
        created_at__lt=day_end,
        status=PosPayment.STATUS_COMPLETED,
    )
    if worker_id:
        payments = payments.filter(worker_id=worker_id)

    # Orders processed by workers on this day
    orders = Order.objects.filter(
        processed_by_worker__merchant=merchant,
        created_at__gte=day_start,
        created_at__lt=day_end,
    )
    if worker_id:
        orders = orders.filter(processed_by_worker_id=worker_id)

    # ── Per-staff breakdown (single grouped pass per table) ──
    # Aggregates are computed with GROUP BY worker, so the number of queries
    # stays constant regardless of how many workers the merchant has.
    cash = PosPayment.METHOD_CASH
    card = PosPayment.METHOD_CARD
    credit = PosPayment.METHOD_CREDIT
    qr = PosPayment.METHOD_BANK_QR
    digital = PosPayment.METHOD_MOBILE_WALLET

    payments_by_worker = {
        row["worker_id"]: row
        for row in payments.values("worker_id").annotate(
            total_revenue=Coalesce(Sum("amount"), Decimal("0")),
            cash_amount=Coalesce(Sum("amount", filter=Q(payment_method=cash)), Decimal("0")),
            card_amount=Coalesce(Sum("amount", filter=Q(payment_method=card)), Decimal("0")),
            qr_amount=Coalesce(Sum("amount", filter=Q(payment_method=qr)), Decimal("0")),
            digital_amount=Coalesce(Sum("amount", filter=Q(payment_method=digital)), Decimal("0")),
            credit_amount=Coalesce(Sum("amount", filter=Q(payment_method=credit)), Decimal("0")),
            other_amount=Coalesce(
                Sum("amount", filter=~Q(payment_method__in=[cash, card, credit])), Decimal("0")
            ),
            payment_count=Count("id"),
        )
    }

    orders_by_worker = {
        row["processed_by_worker_id"]: row
        for row in orders.values("processed_by_worker_id").annotate(
            order_count=Count("id"),
            total_discount=Coalesce(Sum("discount_amount"), Decimal("0")),
        )
    }

    from orders.models import OrderItem
    items_by_worker = {
        row["order__processed_by_worker_id"]: row
        for row in (
            OrderItem.objects.filter(order__in=orders)
            .values("order__processed_by_worker_id")
            .annotate(items_sold=Coalesce(Sum("quantity"), 0))
        )
    }

    staff_data = []
    for worker in all_workers:
        p = payments_by_worker.get(worker.id, {})
        o = orders_by_worker.get(worker.id, {})
        it = items_by_worker.get(worker.id, {})

        staff_data.append({
            "worker_id": str(worker.id),
            "worker_name": worker.display_name,
            "order_count": o.get("order_count", 0),
            "payment_count": p.get("payment_count", 0),
            "total_revenue": str(p.get("total_revenue", 0)),
            "cash_amount": str(p.get("cash_amount", 0)),
            "card_amount": str(p.get("card_amount", 0)),
            "qr_amount": str(p.get("qr_amount", 0)),
            "digital_amount": str(p.get("digital_amount", 0)),
            "credit_amount": str(p.get("credit_amount", 0)),
            "other_amount": str(p.get("other_amount", 0)),
            "total_discount": str(o.get("total_discount", 0)),
            "items_sold": it.get("items_sold", 0),
        })

    # Sort by revenue descending
    staff_data.sort(key=lambda x: float(x["total_revenue"]), reverse=True)

    return Response({
        "date": target_date.isoformat(),
        "staff": staff_data,
        "totals": {
            "total_revenue": str(
                sum((Decimal(s["total_revenue"]) for s in staff_data), Decimal("0"))
            ),
            "total_orders": sum(s["order_count"] for s in staff_data),
            "total_payments": sum(s["payment_count"] for s in staff_data),
            "total_items_sold": sum(s["items_sold"] for s in staff_data),
            "total_discount": str(
                sum((Decimal(s["total_discount"]) for s in staff_data), Decimal("0"))
            ),
        },
    })


# ══════════════════════════════════════════════════════════════════════════════
# POS INVENTORY MANAGEMENT (Dine-In Minus Stock)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def pos_inventory_products(request):
    """
    GET /api/pos/inventory/products/
    Returns products available for stock deduction in POS.
    Synchronizes menu items with inventory and returns live on-hand balances.
    """
    from decimal import Decimal
    from django.db.models import Sum
    from django.db.models.functions import Coalesce
    from inventory.models import (
        InventoryItem,
        InventoryCategory,
        InventoryBalance,
        InventoryLocation,
        MenuItemStockLink,
        UnitOfMeasure,
        AnItemType,
    )
    from inventory.services import seed_merchant_reference_data

    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant profile not found."}, status=status.HTTP_403_FORBIDDEN)

    seed_merchant_reference_data(merchant)

    # 1. Gather all active inventory items
    inv_items = list(
        InventoryItem.objects.filter(merchant=merchant, archived=False)
        .select_related("category", "base_unit", "default_location")
        .order_by("name")
    )

    # Map existing items by lowercase name for fast lookup
    inv_by_name = {item.name.strip().lower(): item for item in inv_items}

    # 2. Check for menu items and ensure they have linked inventory items
    menu_items = list(MenuItem.objects.filter(merchant=merchant, is_available=True))
    existing_links = list(MenuItemStockLink.objects.filter(merchant=merchant).select_related("inventory_item"))
    linked_menu_item_ids = {l.menu_item_id: l.inventory_item for l in existing_links}

    # Default unit, category, and location for auto-created links
    default_unit = UnitOfMeasure.objects.filter(kind="COUNT", merchant__isnull=True, code="piece").first()
    default_cat = (
        InventoryCategory.objects.filter(merchant=merchant)
        .order_by("display_order", "id")
        .first()
    )
    default_loc = (
        InventoryLocation.objects.filter(merchant=merchant, is_active=True)
        .order_by("-is_default", "display_order", "id")
        .first()
    )

    for mi in menu_items:
        if mi.id not in linked_menu_item_ids:
            mi_name_lower = mi.name.strip().lower()
            matching_inv = inv_by_name.get(mi_name_lower)
            if matching_inv:
                MenuItemStockLink.objects.get_or_create(
                    merchant=merchant,
                    menu_item=mi,
                    inventory_item=matching_inv,
                    defaults={"quantity_per_unit": Decimal("1")},
                )
                linked_menu_item_ids[mi.id] = matching_inv
            else:
                # Auto-create inventory item for menu item so it is stock-tracked
                new_inv = InventoryItem.objects.create(
                    merchant=merchant,
                    name=mi.name.strip(),
                    item_type=AnItemType.DIRECT_SALE,
                    category=default_cat,
                    base_unit=default_unit,
                    default_location=default_loc,
                    description=mi.description or "",
                    active=True,
                )
                MenuItemStockLink.objects.create(
                    merchant=merchant,
                    menu_item=mi,
                    inventory_item=new_inv,
                    quantity_per_unit=Decimal("1"),
                )
                # Create initial balance row
                if default_loc:
                    InventoryBalance.objects.get_or_create(
                        merchant=merchant,
                        inventory_item=new_inv,
                        location=default_loc,
                        defaults={"on_hand": Decimal("0")},
                    )
                inv_items.append(new_inv)
                inv_by_name[mi_name_lower] = new_inv
                linked_menu_item_ids[mi.id] = new_inv

    # 3. Compute live balances for all inventory items
    balances = (
        InventoryBalance.objects.filter(merchant=merchant)
        .values("inventory_item_id")
        .annotate(total_on_hand=Coalesce(Sum("on_hand"), Decimal("0")))
    )
    balance_by_item = {b["inventory_item_id"]: b["total_on_hand"] for b in balances}

    # Map inventory item to linked menu items
    menu_ids_by_inv = {}
    for mid, inv in linked_menu_item_ids.items():
        menu_ids_by_inv.setdefault(inv.id, []).append(mid)

    # 4. Build output
    result = []
    for item in inv_items:
        on_hand = balance_by_item.get(item.id, Decimal("0"))
        unit_code = item.base_unit.code if item.base_unit else "pcs"
        loc_name = item.default_location.name if item.default_location else (default_loc.name if default_loc else "Storage")
        loc_id = item.default_location_id or (default_loc.id if default_loc else None)

        result.append({
            "id": item.id,
            "inventory_item_id": item.id,
            "name": item.name,
            "sku": item.sku or "",
            "category": item.category.name if item.category else "Menu Products",
            "unit": unit_code,
            "available_stock": float(on_hand),
            "location_id": loc_id,
            "location_name": loc_name,
            "menu_item_ids": menu_ids_by_inv.get(item.id, []),
        })

    result.sort(key=lambda x: x["name"].lower())
    return Response(result)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
@transaction.atomic
def pos_minus_stock(request):
    """
    POST /api/pos/inventory/minus-stock/
    Manually decrease the stock quantity for a selected product in the Dine-In order flow.
    Enforces that deduction cannot exceed available stock.
    Guarantees idempotency and immediate balance update.
    """
    from decimal import Decimal, InvalidOperation
    from inventory.models import (
        InventoryItem,
        InventoryBalance,
        InventoryLocation,
        InventoryMovement,
        InventoryAdjustment,
        InventoryAuditLog,
        MenuItemStockLink,
        MovementType,
        MovementSource,
    )
    from inventory.services import InventoryMovementService
    from inventory.order_stock import _stock_location

    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant profile not found."}, status=status.HTTP_403_FORBIDDEN)

    # 1. Parse and validate quantity
    raw_qty = request.data.get("quantity")
    try:
        quantity = Decimal(str(raw_qty))
    except (InvalidOperation, TypeError, ValueError):
        return Response({"error": "Invalid quantity specified."}, status=status.HTTP_400_BAD_REQUEST)

    if quantity <= 0:
        return Response({"error": "Quantity to deduct must be greater than zero."}, status=status.HTTP_400_BAD_REQUEST)

    # 2. Resolve target inventory item
    inv_id = request.data.get("inventory_item_id")
    menu_id = request.data.get("menu_item_id")
    item = None

    if inv_id:
        item = InventoryItem.objects.filter(merchant=merchant, id=inv_id, archived=False).first()
    elif menu_id:
        link = (
            MenuItemStockLink.objects.filter(merchant=merchant, menu_item_id=menu_id)
            .select_related("inventory_item")
            .first()
        )
        if link:
            item = link.inventory_item
        else:
            mi = MenuItem.objects.filter(merchant=merchant, id=menu_id).first()
            if mi:
                item = InventoryItem.objects.filter(merchant=merchant, name__iexact=mi.name, archived=False).first()

    if not item:
        return Response({"error": "Selected product was not found in inventory."}, status=status.HTTP_404_NOT_FOUND)

    unit_code = item.base_unit.code if item.base_unit else "pcs"

    # 3. Idempotency guard: prevent duplicate deductions
    idempotency_key = (request.data.get("idempotency_key") or "").strip()
    if idempotency_key:
        existing_mov = (
            InventoryMovement.objects.filter(merchant=merchant, idempotency_key=idempotency_key)
            .select_related("location")
            .first()
        )
        if existing_mov:
            return Response({
                "success": True,
                "already_processed": True,
                "inventory_item_id": item.id,
                "item_name": item.name,
                "deducted_quantity": str(-existing_mov.quantity_change),
                "balance_before": str(existing_mov.balance_before),
                "balance_after": str(existing_mov.balance_after),
                "available_stock": float(existing_mov.balance_after),
                "unit": unit_code,
                "location_name": existing_mov.location.name if existing_mov.location else "",
                "movement_id": existing_mov.id,
            }, status=status.HTTP_200_OK)

    # 4. Resolve location
    location_id = request.data.get("location_id")
    location = None
    if location_id:
        location = InventoryLocation.objects.filter(merchant=merchant, id=location_id, is_active=True).first()
    if not location:
        location = _stock_location(merchant, item)
    if not location:
        location = (
            InventoryLocation.objects.filter(merchant=merchant, is_active=True)
            .order_by("-is_default", "display_order", "id")
            .first()
        )
    if not location:
        return Response({"error": "No active storage location found for this store."}, status=status.HTTP_400_BAD_REQUEST)

    # 5. Resolve associated order if provided
    order = None
    order_id = request.data.get("order_id")
    if order_id:
        from orders.models import Order
        order = Order.objects.filter(merchant=merchant, id=order_id).first()

    # 6. Row lock balance and verify stock constraint
    balance, _ = InventoryBalance.objects.select_for_update().get_or_create(
        merchant=merchant,
        inventory_item=item,
        location=location,
        defaults={"on_hand": Decimal("0")},
    )
    on_hand = balance.on_hand

    # Rule: It cannot deduct more than the available stock!
    if quantity > on_hand:
        return Response(
            {
                "error": f"Cannot deduct {quantity} {unit_code}. Available stock for '{item.name}' is only {on_hand} {unit_code}.",
                "available_stock": float(on_hand),
                "requested_quantity": float(quantity),
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    # 7. Apply deduction via authoritative InventoryMovementService
    reason_text = request.data.get("reason", "Dine-In Manual Deduction")
    user_note = (request.data.get("note") or "").strip()
    full_note = (
        f"Dine-In: {user_note}"
        if user_note
        else (f"Dine-In Order #{order.id}" if order else "POS Dine-In Manual Stock Deduction")
    )

    movement = InventoryMovementService.apply_change(
        merchant=merchant,
        location=location,
        inventory_item=item,
        quantity_change=-quantity,
        movement_type=MovementType.MANUAL_ADJUSTMENT,
        source_type=MovementSource.ORDER if order else MovementSource.ADJUSTMENT,
        source_id=str(order.id) if order else "",
        reason=reason_text,
        note=full_note,
        performed_by=request.user,
        idempotency_key=idempotency_key or None,
        prevent_negative=True,
    )

    # Record InventoryAdjustment for history
    adj = InventoryAdjustment.objects.create(
        merchant=merchant,
        location=location,
        inventory_item=item,
        quantity_delta=-quantity,
        reason=reason_text,
        note=full_note,
        performed_by=request.user,
        approved=True,
        approved_by=request.user,
    )

    # Record InventoryAuditLog
    InventoryAuditLog.objects.create(
        merchant=merchant,
        user=request.user,
        action=InventoryAuditLog.ACTION_ADJUSTMENT,
        entity_type="adjustment",
        entity_id=str(adj.id),
        metadata={
            "item_id": item.id,
            "item_name": item.name,
            "location_id": location.id,
            "location_name": location.name,
            "quantity_deducted": str(quantity),
            "balance_before": str(movement.balance_before),
            "balance_after": str(movement.balance_after),
            "order_id": order.id if order else None,
            "flow": "pos_dine_in",
        },
    )

    # If linked to order, audit on POS audit log as well
    if order:
        _audit(
            merchant,
            PosAuditLog.ACTION_DISCOUNT_APPLY,
            user=request.user,
            entity_type="order",
            entity_id=order.id,
            metadata={
                "action": "minus_stock",
                "item_id": item.id,
                "item_name": item.name,
                "quantity": str(quantity),
                "remaining_stock": str(movement.balance_after),
            },
        )

    return Response({
        "success": True,
        "inventory_item_id": item.id,
        "item_name": item.name,
        "deducted_quantity": str(quantity),
        "balance_before": str(movement.balance_before),
        "balance_after": str(movement.balance_after),
        "available_stock": float(movement.balance_after),
        "unit": unit_code,
        "location_name": location.name,
        "movement_id": movement.id,
    }, status=status.HTTP_200_OK)


# ── Loyalty redemption at the counter ─────────────────────────────────────────
#
# Staff working a POS terminal are not signed in to the merchant dashboard, so
# the dashboard redemption endpoints are not reachable for them by habit even
# though the staff token technically authenticates against them. These routes
# are the supported way to redeem from a terminal: same rules, but scoped by
# device + employee, audited on the POS log, and permission-checked with
# ``rewards.manage`` so a free item can never be handed out by a role that
# cannot already authorise a discount.


def _loyalty_worker(request, merchant):
    """The employee performing a POS loyalty action.

    A terminal always sends ``worker_id`` (in body or query params) so the
    audit trail names the person who actually pressed confirm/punch, not
    whoever opened the shift. Falls back to the authenticated staff token when
    the field is absent.
    """
    from . import rbac

    worker_id = None
    if hasattr(request, "data") and isinstance(request.data, dict):
        worker_id = request.data.get("worker_id")
    if not worker_id:
        worker_id = request.query_params.get("worker_id")
    if worker_id:
        try:
            return ShiftWorker.objects.get(
                id=worker_id, merchant=merchant, is_active=True,
            )
        except (ShiftWorker.DoesNotExist, ValueError):
            return None
    return getattr(request, "worker", None) or rbac.request_worker(request, merchant)


def _loyalty_guard(request, permission="rewards.manage", allow_owner_without_worker=False):
    """Merchant, POS-enabled and permission checks shared by loyalty routes.

    Returns ``(merchant, worker, error_response)``; ``error_response`` is None
    when the call may proceed.
    """
    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return None, None, Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    worker = _loyalty_worker(request, merchant)
    if worker is None:
        if allow_owner_without_worker and not getattr(request, "is_staff_mode", False):
            return merchant, None, None
        return merchant, None, Response(
            {"error": "Worker not found.", "code": "worker_not_found"},
            status=status.HTTP_404_NOT_FOUND,
        )

    denied = _perm_denied(worker, permission, request)
    if denied:
        return merchant, worker, denied

    return merchant, worker, None


def _redemption_response(exc):
    """Turn a shared-service redemption failure into an API response."""
    return Response(
        {"error": exc.message, "code": exc.code}, status=exc.status,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def redeem_punch_card(request):
    """POST /api/pos/loyalty/punch-cards/confirm/

    Body: {proof_code, worker_id}. Confirms a customer's completed punch card,
    creates the zero-value reward order and starts their next card. Same rules
    as the dashboard flow - both call loyalty.redemption.
    """
    from loyalty import redemption as redemption_service

    merchant, worker, error = _loyalty_guard(request)
    if error:
        return error

    code = (request.data.get("proof_code") or "").strip().upper()

    try:
        payload = redemption_service.confirm_punch_proof(merchant, code)
    except redemption_service.RedemptionError as exc:
        return _redemption_response(exc)

    _audit(
        merchant,
        PosAuditLog.ACTION_PUNCH_CARD_REDEEM,
        device=getattr(request, "pos_device", None),
        worker=worker,
        user=request.user,
        entity_type="order",
        entity_id=payload.get("order_id", ""),
        metadata={
            "proof_code": code,
            "customer_name": payload.get("customer_name", ""),
            "reward_text": payload.get("reward_text", ""),
        },
    )

    return Response(payload)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def redeem_reward(request):
    """POST /api/pos/loyalty/rewards/confirm/

    Body: {code, worker_id}. Confirms a points redemption the customer already
    paid for in the app. Mirrors loyalty.views.confirm_redemption.
    """
    from loyalty import redemption as redemption_service

    merchant, worker, error = _loyalty_guard(request)
    if error:
        return error

    code = (request.data.get("code") or "").strip().upper()

    try:
        payload = redemption_service.confirm_reward(merchant, code)
    except redemption_service.RedemptionError as exc:
        return _redemption_response(exc)

    _audit(
        merchant,
        PosAuditLog.ACTION_REWARD_REDEEM,
        device=getattr(request, "pos_device", None),
        worker=worker,
        user=request.user,
        entity_type="redemption",
        entity_id=payload.get("code", code),
        metadata={
            "customer_name": payload.get("customer_name", ""),
            "reward_name": payload.get("reward_name", ""),
            "points_spent": payload.get("points_spent", 0),
        },
    )

    return Response(payload)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def loyalty_transactions(request):
    """GET /api/pos/loyalty/transactions/

    Recent point activity for this merchant so staff can answer "what did that
    customer just spend?" without a dashboard login. Read-only, so any employee
    who can use the terminal may look.
    """
    from loyalty.models import PointTransaction
    from loyalty.serializers import PointTransactionSerializer

    merchant = _get_merchant(request)
    if not _require_pos(merchant):
        return Response(
            {"error": "POS is not enabled."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        limit = min(max(int(request.query_params.get("limit", 25)), 1), 100)
    except (TypeError, ValueError):
        limit = 25

    customer_id = request.query_params.get("customer_id", "").strip()
    qs = (
        PointTransaction.objects
        .filter(merchant=merchant)
        .select_related("customer")
        .order_by("-created_at")
    )
    if customer_id:
        qs = qs.filter(customer_id=customer_id)

    return Response(PointTransactionSerializer(qs[:limit], many=True).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def pos_customer_loyalty_cards(request, customer_id):
    """GET /api/pos/loyalty/customers/<customer_id>/cards/

    Returns a customer's full loyalty card profile at this merchant so POS staff
    with ``loyalty.access`` can check points, tier, active stamp cards,
    completed/ready-to-claim cards, available card templates, and recent history.
    """
    from loyalty.models import (
        CustomerMerchantProfile,
        CustomerMerchantWallet,
        CustomerPunchCard,
        MerchantPunchCard,
        PointTransaction,
        PunchCardEvent,
    )
    from loyalty.serializers import (
        MerchantPunchCardSerializer,
        PointTransactionSerializer,
        PunchCardEventSerializer,
    )

    merchant, _worker, error = _loyalty_guard(
        request, permission="loyalty.access", allow_owner_without_worker=True,
    )
    if error:
        return error

    try:
        customer = CustomerProfile.objects.select_related("user").get(id=customer_id)
    except CustomerProfile.DoesNotExist:
        return Response(
            {"error": "Customer not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    membership = CustomerMerchantProfile.objects.filter(
        customer=customer, merchant=merchant,
    ).first()
    wallet = CustomerMerchantWallet.objects.filter(
        customer=customer, merchant=merchant,
    ).first()

    templates = list(
        MerchantPunchCard.objects.filter(merchant=merchant, is_active=True).order_by("-created_at")
    )

    active_qs = (
        CustomerPunchCard.objects
        .filter(customer=customer, merchant=merchant, is_completed=False, is_redeemed=False)
        .select_related("punch_card")
        .order_by("-updated_at")
    )
    completed_qs = (
        CustomerPunchCard.objects
        .filter(customer=customer, merchant=merchant, is_completed=True, is_redeemed=False)
        .select_related("punch_card")
        .order_by("-completed_at")
    )

    def _serialize_card(card):
        tpl = card.punch_card
        return {
            "id": card.id,
            "punch_card_id": tpl.id,
            "punch_card_name": tpl.name,
            "mode": tpl.mode,
            "reward_text": tpl.reward_text,
            "stamp_icon": tpl.stamp_icon or "☕",
            "color_scheme": tpl.color_scheme or "#FFFFFF",
            "current_stamps": card.current_stamps,
            "stamps_required": tpl.stamps_required,
            "is_completed": card.is_completed,
            "is_redeemed": card.is_redeemed,
            "completed_at": card.completed_at,
            "proof_code": card.proof_code or "",
            "proof_code_expires_at": card.proof_code_expires_at,
            "proof_code_used": card.proof_code_used,
            "started_at": card.created_at,
            "updated_at": card.updated_at,
        }

    events = (
        PunchCardEvent.objects
        .filter(merchant=merchant, customer=customer)
        .select_related("customer__user", "punch_card", "card", "order")
        .order_by("-created_at")[:15]
    )
    txns = (
        PointTransaction.objects
        .filter(merchant=merchant, customer=customer)
        .select_related("customer", "merchant")
        .order_by("-created_at")[:10]
    )

    return Response({
        "customer": {
            "id": customer.id,
            "full_name": customer.full_name or customer.user.email,
            "email": customer.user.email,
            "phone": customer.user.phone,
            "membership_number": membership.membership_number if membership else "",
            "transfer_code": customer.transfer_code or "",
            "joined_at": membership.joined_at if membership else None,
        },
        "wallet": {
            "points_balance": wallet.points_balance if wallet else 0,
            "lifetime_points": wallet.lifetime_points if wallet else 0,
            "redeemed_points": wallet.redeemed_points if wallet else 0,
            "tier_level": wallet.tier_level if wallet else CustomerMerchantWallet.TIER_BRONZE,
            "order_count": wallet.order_count if wallet else 0,
            "streak_days": wallet.streak_days if wallet else 0,
        },
        "templates": MerchantPunchCardSerializer(templates, many=True).data,
        "active_cards": [_serialize_card(c) for c in active_qs],
        "completed_cards": [_serialize_card(c) for c in completed_qs],
        "recent_events": PunchCardEventSerializer(events, many=True).data,
        "recent_transactions": PointTransactionSerializer(txns, many=True).data,
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser, IsPosEnabled])
def give_loyalty_punch(request):
    """POST /api/pos/loyalty/punch-cards/punch/

    Body: {customer_id, punch_card_id, count?: 1, note?: "", worker_id?}.
    Awards one or more manual loyalty punches to a customer's active stamp card
    (starting a fresh card if they don't have one in progress yet). Guarded by
    ``loyalty.access`` and audited on PosAuditLog + PunchCardEvent.
    """
    from loyalty.models import CustomerPunchCard, MerchantPunchCard, PunchCardEvent
    from loyalty.services import join_merchant
    from notifications.models import Notification

    merchant, worker, error = _loyalty_guard(
        request, permission="loyalty.access", allow_owner_without_worker=True,
    )
    if error:
        return error

    customer_id = request.data.get("customer_id")
    punch_card_id = request.data.get("punch_card_id")
    note_raw = (request.data.get("note") or "").strip()[:180]

    try:
        count = int(request.data.get("count", 1))
    except (TypeError, ValueError):
        return Response({"error": "Invalid punch count."}, status=status.HTTP_400_BAD_REQUEST)

    if count < 1 or count > 10:
        return Response(
            {"error": "Punch count must be between 1 and 10."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not customer_id or not punch_card_id:
        return Response(
            {"error": "customer_id and punch_card_id are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        customer = CustomerProfile.objects.select_related("user").get(id=customer_id)
    except (CustomerProfile.DoesNotExist, ValueError):
        return Response({"error": "Customer not found."}, status=status.HTTP_404_NOT_FOUND)

    try:
        template = MerchantPunchCard.objects.get(
            id=punch_card_id, merchant=merchant, is_active=True,
        )
    except (MerchantPunchCard.DoesNotExist, ValueError):
        return Response(
            {"error": "Active punch card template not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    actor_label = worker.display_name if worker else "Owner"
    event_note = (
        f"Manual punch by {actor_label} (POS): {note_raw}"
        if note_raw
        else f"Manual punch by {actor_label} (POS)"
    )

    with transaction.atomic():
        join_merchant(customer, merchant)

        customer_card = (
            CustomerPunchCard.objects
            .select_for_update()
            .filter(
                customer=customer,
                punch_card=template,
                merchant=merchant,
                is_completed=False,
                is_redeemed=False,
            )
            .first()
        )
        if customer_card is None:
            customer_card = CustomerPunchCard.objects.create(
                customer=customer,
                punch_card=template,
                merchant=merchant,
                current_stamps=0,
            )
            customer_card.record_event(
                PunchCardEvent.EVENT_STARTED,
                note=f"Started '{template.name}' by {actor_label} (POS)",
            )

        punches_added = 0
        completed = False
        for _ in range(count):
            if customer_card.is_completed:
                break
            done = customer_card.add_punch(note=event_note)
            punches_added += 1
            if done:
                completed = True
                break

        _audit(
            merchant,
            PosAuditLog.ACTION_PUNCH_CARD_STAMP,
            device=getattr(request, "pos_device", None),
            worker=worker,
            user=request.user,
            entity_type="customer_punch_card",
            entity_id=str(customer_card.id),
            metadata={
                "customer_id": customer.id,
                "customer_name": customer.full_name or customer.user.email,
                "punch_card_id": template.id,
                "punch_card_name": template.name,
                "punches_added": punches_added,
                "current_stamps": customer_card.current_stamps,
                "stamps_required": template.stamps_required,
                "completed": completed,
                "note": note_raw,
            },
        )

        if completed:
            def _notify_complete():
                try:
                    Notification.objects.create(
                        user=customer.user,
                        title="Punch card complete! 🎉",
                        message=f"Show your card to claim: {template.reward_text}",
                        notification_type=Notification.TYPE_PUNCH_CARD,
                        merchant_name=merchant.business_name,
                        context_url=f"/customer/merchant/{merchant.slug}",
                        merchant_id=merchant.id,
                    )
                except Exception:
                    pass

            transaction.on_commit(_notify_complete)

    return Response({
        "success": True,
        "customer_id": customer.id,
        "customer_name": customer.full_name or customer.user.email,
        "punch_card_id": template.id,
        "punch_card_name": template.name,
        "customer_card_id": customer_card.id,
        "punches_added": punches_added,
        "current_stamps": customer_card.current_stamps,
        "stamps_required": template.stamps_required,
        "is_completed": customer_card.is_completed,
        "reward_text": template.reward_text,
        "awarded_by": actor_label,
    })

