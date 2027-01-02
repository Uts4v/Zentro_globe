"""
pos/reporting_views.py — Centralized reporting, analytics, fiscal reports, and export endpoints.

Mounted at /api/pos/reports/...
"""

import io
import csv
from collections import defaultdict
from datetime import datetime, date, timedelta, time as dt_time
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.db.models import Sum, Count, Q, Avg, F, DecimalField, Max, Value
from django.db.models.functions import TruncDate, Coalesce
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.utils.html import escape

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from merchants.models import MerchantProfile, MenuItem
from orders.models import Order, OrderItem
from .models import PosPayment, PosDiscount, PosCashMovement, ReportHistory
from .permissions import IsMerchantUser, IsPosEnabled
from .reporting_metrics import (
    compute_payment_collections,
    compute_sales_metrics,
    to_num,
)


from rest_framework.exceptions import PermissionDenied

def _get_merchant(request):
    try:
        merchant = request.user.merchant_profile
    except (AttributeError, MerchantProfile.DoesNotExist):
        return None
    worker = getattr(request, "worker", None)
    if worker is None:
        from . import rbac
        worker = rbac.request_worker(request, merchant)
    if worker:
        from . import rbac
        if not rbac.worker_can(worker, "reports.view"):
            raise PermissionDenied("Permission denied: reports.view is required.")
    return merchant


def _parse_date_param(value, default=None):
    """Parse a YYYY-MM-DD date string."""
    if not value:
        return default
    try:
        return date.fromisoformat(value)
    except (ValueError, TypeError):
        return default


def _merchant_tz(merchant):
    return ZoneInfo(merchant.timezone or "Asia/Kathmandu")


def _date_range(request, merchant):
    """Extract date_from / date_to from query params, defaulting to last 30 days."""
    tz = _merchant_tz(merchant)
    now_local = timezone.localtime(timezone.now(), tz)
    default_from = (now_local - timedelta(days=29)).date()
    default_to = now_local.date()

    date_from = _parse_date_param(request.query_params.get("date_from"), default_from)
    date_to = _parse_date_param(request.query_params.get("date_to"), default_to)
    if date_from and date_to and date_from > date_to:
        date_from, date_to = date_to, date_from
    return date_from, date_to


def _zero_fill_daily_trend(daily_rows, date_from, date_to, extra_fields=None):
    """Zero-fill a daily trend series between date_from and date_to (inclusive)."""
    if extra_fields is None:
        extra_fields = []

    daily_map = {r["date"]: r for r in daily_rows}
    daily_map_str = {str(r["date"]): r for r in daily_rows}

    days_count = (date_to - date_from).days + 1
    if 0 < days_count <= 366:
        result = []
        for i in range(days_count):
            d = date_from + timedelta(days=i)
            d_str = str(d)
            row = daily_map.get(d) or daily_map_str.get(d_str) or {}
            entry = {
                "date": d_str,
                "revenue": float(row.get("revenue") or 0),
                "orders": int(row.get("orders") or 0),
            }
            for field in extra_fields:
                val = row.get(field)
                entry[field] = float(val or 0)
            result.append(entry)
        return result
    else:
        result = []
        for r in daily_rows:
            entry = {
                "date": str(r["date"]),
                "revenue": float(r.get("revenue") or 0),
                "orders": int(r.get("orders") or 0),
            }
            for field in extra_fields:
                val = r.get(field)
                entry[field] = float(val or 0)
            result.append(entry)
        return result



def _dt_bounds(merchant, date_from, date_to):
    """Aware datetimes for [date_from 00:00, date_to+1 00:00) in merchant timezone."""
    tz = _merchant_tz(merchant)
    start_dt = datetime.combine(date_from, dt_time.min).replace(tzinfo=tz)
    end_dt = datetime.combine(date_to + timedelta(days=1), dt_time.min).replace(tzinfo=tz)
    return start_dt, end_dt


def _build_base_qs(merchant, date_from, date_to, extra_filters=None):
    """Build the base Order queryset for a date range."""
    start_dt, end_dt = _dt_bounds(merchant, date_from, date_to)

    qs = Order.objects.filter(
        merchant=merchant,
        created_at__gte=start_dt,
        created_at__lt=end_dt,
    )

    if extra_filters:
        qs = qs.filter(**extra_filters)

    return qs


def _is_online_method(method):
    """Check if a payment method counts as 'online'."""
    return method in ("card", "bank_qr", "mobile_wallet", "other")


_METHOD_LABELS = dict(PosPayment.METHOD_CHOICES)


def _method_label(method):
    """Human label for a stored payment method, e.g. bank_qr -> "QR Payment"."""
    return _METHOD_LABELS.get(method, method.replace("_", " ").title())


def _get_tax_label(merchant):
    """Return the display label for the merchant's tax configuration."""
    if not merchant.tax_components:
        return ""
    names = [c.get("name", "Tax") for c in merchant.tax_components if c.get("rate", 0) > 0]
    return " + ".join(names) if names else ""


def _get_total_tax_rate(merchant):
    """Return the combined tax rate as a percentage."""
    if not merchant.tax_components:
        return 0
    return sum(float(c.get("rate", 0)) for c in merchant.tax_components if c.get("rate", 0) > 0)


# ══════════════════════════════════════════════════════════════════════════════
# SALES REPORT
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def sales_report(request):
    """
    GET /api/pos/reports/sales/?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD&payment_method=...

    Returns a comprehensive sales report.
    """
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    date_from, date_to = _date_range(request, merchant)
    payment_filter = request.query_params.get("payment_method", "")
    category_filter = request.query_params.get("category", "")
    product_filter = request.query_params.get("product", "")

    # Non-cancelled orders for revenue
    qs = _build_base_qs(merchant, date_from, date_to)

    # Apply payment method filter
    if payment_filter:
        if payment_filter == "cash":
            qs = qs.filter(payment_method="cash")
        elif payment_filter == "online":
            qs = qs.exclude(payment_method__in=["cash", ""]).exclude(payment_method="")
        elif payment_filter in ("card", "bank_qr", "mobile_wallet", "credit", "debit"):
            qs = qs.filter(payment_method=payment_filter)

    active_qs = qs.exclude(status=Order.STATUS_CANCELLED)
    start_dt, end_dt = _dt_bounds(merchant, date_from, date_to)

    # ── Overview metrics (Decimal, tax-policy-aware, actual PosPayment refunds) ─
    metrics = compute_sales_metrics(
        active_qs, merchant, start_dt, end_dt, payment_filter=payment_filter
    )
    collections = compute_payment_collections(
        merchant, start_dt, end_dt, active_qs, payment_filter=payment_filter
    )

    # ── Unique customers ──────────────────────────────────────────────────────
    total_customers = active_qs.exclude(customer=None).values("customer").distinct().count()
    guest_orders = active_qs.filter(customer=None).count()

    # ── Daily trend ───────────────────────────────────────────────────────────
    daily_rows = (
        active_qs
        .annotate(date=TruncDate("created_at", tzinfo=_merchant_tz(merchant)))
        .values("date")
        .annotate(
            revenue=Sum("total_amount"),
            orders=Count("id"),
            tax=Sum("tax_amount"),
            discount=Sum("discount_amount"),
        )
        .order_by("date")
    )
    daily_trend = _zero_fill_daily_trend(daily_rows, date_from, date_to, ["tax", "discount"])

    # ── Tax summary ───────────────────────────────────────────────────────────
    tax_label = _get_tax_label(merchant)
    total_tax_rate = _get_total_tax_rate(merchant)
    tax_enabled = merchant.tax_enabled

    # ── Top items ─────────────────────────────────────────────────────────────
    item_filter = Q(order__in=active_qs)
    if category_filter:
        item_filter &= Q(order__items__name__isnull=False)
    if product_filter:
        item_filter &= Q(name__icontains=product_filter)

    top_items = (
        OrderItem.objects
        .filter(item_filter)
        .values("name")
        .annotate(
            quantity_sold=Sum("quantity"),
            revenue=Sum("subtotal"),
            order_count=Count("order", distinct=True),
        )
        .order_by("-revenue")[:20]
    )

    # ── Category breakdown ────────────────────────────────────────────────────
    # Get categories from menu items
    category_rows = (
        OrderItem.objects
        .filter(order__in=active_qs)
        .values("name")
        .annotate(
            quantity_sold=Sum("quantity"),
            revenue=Sum("subtotal"),
            category=Coalesce(Max("menu_item__category"), Value("")),
        )
        .order_by("-revenue")
    )

    category_map = {}
    for row in category_rows:
        cat = row["category"] or "Uncategorized"
        if cat not in category_map:
            category_map[cat] = {"name": cat, "quantity_sold": 0, "revenue": 0}
        category_map[cat]["quantity_sold"] += int(row["quantity_sold"] or 0)
        category_map[cat]["revenue"] += float(row["revenue"] or 0)

    categories = sorted(category_map.values(), key=lambda x: x["revenue"], reverse=True)

    return Response({
        "date_from": str(date_from),
        "date_to": str(date_to),
        "currency_code": merchant.currency_code,
        "currency_symbol": merchant.currency_symbol,
        "tax_enabled": tax_enabled,
        "tax_label": tax_label,
        "tax_rate": total_tax_rate,
        "tax_policy": metrics["tax_policy"],
        "tax_policy_label": metrics["tax_policy_label"],
        "prices_include_tax": metrics["prices_include_tax"],
        "overview": {
            "gross_sales": to_num(metrics["gross_sales"]),
            "total_sales": to_num(metrics["grand_total"]),
            "grand_total": to_num(metrics["grand_total"]),
            "net_grand_total": to_num(metrics["net_grand_total"]),
            "net_sales_before_refunds": to_num(metrics["net_sales"]),
            "sales_returns": to_num(metrics["sales_returns"]),
            "net_sales": to_num(metrics["net_sales_after_refunds"]),
            "net_sales_after_refunds": to_num(metrics["net_sales_after_refunds"]),
            "service_charge": to_num(metrics["service_charge"]),
            "total_orders": metrics["total_orders"],
            "total_customers": total_customers,
            "guest_orders": guest_orders,
            "avg_order_value": to_num(metrics["avg_order_value"]),
            "total_tax": to_num(metrics["tax_collected"]),
            "refunded_tax": to_num(metrics["refunded_tax"]),
            "net_tax": to_num(metrics["net_tax"]),
            "total_discount": to_num(metrics["total_discount"]),
            "total_subtotal": to_num(metrics["gross_sales"]),
        },
        "refunds": {
            "count": metrics["refund_count"],
            "amount": to_num(metrics["total_refunds"]),
            "sales_returns": to_num(metrics["sales_returns"]),
            "refunded_tax": to_num(metrics["refunded_tax"]),
            "details": metrics["refund_details"],
        },
        "cash_online": {
            "cash": {
                "count": collections["cash"]["count"],
                "amount": collections["cash"]["net"],
                "collected": collections["cash"]["amount"],
                "refunds": collections["cash"]["refunds"],
                "net": collections["cash"]["net"],
                "percentage": collections["cash"]["percentage"],
            },
            "online": {
                "count": collections["online"]["count"],
                "amount": collections["online"]["net"],
                "collected": collections["online"]["amount"],
                "refunds": collections["online"]["refunds"],
                "net": collections["online"]["net"],
                "percentage": collections["online"]["percentage"],
            },
            "on_account": collections["on_account"],
        },
        "payment_methods": collections["methods"],
        "tax_summary": {
            "tax_enabled": tax_enabled,
            "tax_label": tax_label,
            "tax_rate": total_tax_rate,
            "tax_policy": metrics["tax_policy"],
            "tax_policy_label": metrics["tax_policy_label"],
            "prices_include_tax": metrics["prices_include_tax"],
            "taxable_sales": to_num(metrics["taxable_sales"]),
            "nontaxable_sales": to_num(metrics["nontaxable_sales"]),
            "sales_with_tax": to_num(metrics["sales_including_tax"]),
            "sales_excluding_tax": to_num(metrics["sales_excluding_tax"]),
            "tax_collected": to_num(metrics["tax_collected"]),
            "refund_tax": to_num(metrics["refunded_tax"]),
            "net_tax": to_num(metrics["net_tax"]),
        },
        "daily_trend": daily_trend,
        "top_items": [
            {
                "name": item["name"],
                "quantity_sold": int(item["quantity_sold"] or 0),
                "revenue": float(item["revenue"] or 0),
                "order_count": int(item["order_count"] or 0),
            }
            for item in top_items
        ],
        "categories": categories,
    })


# ══════════════════════════════════════════════════════════════════════════════
# FISCAL REPORT
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def fiscal_report(request):
    """
    GET /api/pos/reports/fiscal/?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD

    Returns a comprehensive fiscal report for the selected date range.
    """
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    date_from, date_to = _date_range(request, merchant)
    start_dt, end_dt = _dt_bounds(merchant, date_from, date_to)
    qs = _build_base_qs(merchant, date_from, date_to)
    active_qs = qs.exclude(status=Order.STATUS_CANCELLED)
    cancelled_qs = qs.filter(status=Order.STATUS_CANCELLED)

    # ── Core metrics & PosPayment collections ─────────────────────────────────
    metrics = compute_sales_metrics(active_qs, merchant, start_dt, end_dt)
    collections = compute_payment_collections(merchant, start_dt, end_dt, active_qs)

    # ── Cancelled/Voided ──────────────────────────────────────────────────────
    cancelled_count = cancelled_qs.count()
    cancelled_amount = float(cancelled_qs.aggregate(t=Sum("total_amount"))["t"] or 0)

    # ── Tax component breakdown ───────────────────────────────────────────────
    tax_label = _get_tax_label(merchant)
    total_tax_rate = _get_total_tax_rate(merchant)
    tax_components = merchant.tax_components or []

    # ── Cash summary ──────────────────────────────────────────────────────────
    cash_movements = PosCashMovement.objects.filter(
        shift__device__merchant=merchant,
        created_at__gte=start_dt,
        created_at__lt=end_dt,
    )
    total_payins = float(cash_movements.filter(movement_type="payin").aggregate(t=Sum("amount"))["t"] or 0)
    total_payouts = float(cash_movements.filter(movement_type="payout").aggregate(t=Sum("amount"))["t"] or 0)
    total_cash_drops = float(cash_movements.filter(movement_type="cashdrop").aggregate(t=Sum("amount"))["t"] or 0)

    # ── Discount breakdown ────────────────────────────────────────────────────
    discount_rows = (
        active_qs
        .exclude(discount_amount=0)
        .values("discount_type")
        .annotate(count=Count("id"), total=Sum("discount_amount"))
    )
    discount_breakdown = [
        {"type": r["discount_type"] or "other", "count": int(r["count"]), "amount": float(r["total"] or 0)}
        for r in discount_rows
    ]

    # ── Daily trend ───────────────────────────────────────────────────────────
    daily_rows = (
        active_qs
        .annotate(date=TruncDate("created_at", tzinfo=_merchant_tz(merchant)))
        .values("date")
        .annotate(
            revenue=Sum("total_amount"),
            orders=Count("id"),
            tax=Sum("tax_amount"),
            discount=Sum("discount_amount"),
            subtotal=Sum("subtotal"),
        )
        .order_by("date")
    )
    daily_trend = _zero_fill_daily_trend(daily_rows, date_from, date_to, ["tax", "discount", "subtotal"])

    by_m = collections["by_method"]

    return Response({
        "date_from": str(date_from),
        "date_to": str(date_to),
        "generated_at": timezone.now().isoformat(),
        "merchant": {
            "name": merchant.business_name,
            "currency_code": merchant.currency_code,
            "currency_symbol": merchant.currency_symbol,
        },
        "fiscal_summary": {
            "gross_sales": to_num(metrics["gross_sales"]),
            "discounts": to_num(metrics["total_discount"]),
            "discount_breakdown": discount_breakdown,
            "net_sales": to_num(metrics["net_sales"]),
            "sales_returns": to_num(metrics["sales_returns"]),
            "net_sales_after_refunds": to_num(metrics["net_sales_after_refunds"]),
            "service_charge": to_num(metrics["service_charge"]),
            "sales_before_tax": to_num(metrics["sales_excluding_tax"]),
            "taxable_sales": to_num(metrics["taxable_sales"]),
            "nontaxable_sales": to_num(metrics["nontaxable_sales"]),
            "sales_including_tax": to_num(metrics["sales_including_tax"]),
            "sales_excluding_tax": to_num(metrics["sales_excluding_tax"]),
            "tax_collected": to_num(metrics["tax_collected"]),
            "refund_tax": to_num(metrics["refunded_tax"]),
            "net_tax": to_num(metrics["net_tax"]),
            "grand_total": to_num(metrics["grand_total"]),
            "net_grand_total": to_num(metrics["net_grand_total"]),
            "tax_label": tax_label,
            "tax_rate": total_tax_rate,
            "tax_components": tax_components,
            "tax_enabled": merchant.tax_enabled,
            "tax_policy": metrics["tax_policy"],
            "tax_policy_label": metrics["tax_policy_label"],
            "prices_include_tax": metrics["prices_include_tax"],
            "refunds": to_num(metrics["total_refunds"]),
            "refund_count": metrics["refund_count"],
            "cancelled_orders": cancelled_count,
            "cancelled_amount": cancelled_amount,
            "total_transactions": metrics["total_orders"],
            "total_orders": metrics["total_orders"],
            "avg_order_value": to_num(metrics["avg_order_value"]),
        },
        "payment_breakdown": {
            "cash": by_m["cash"],
            "card": by_m["card"],
            "bank_qr": by_m["bank_qr"],
            "mobile_wallet": by_m["mobile_wallet"],
            "credit": by_m["credit"],
            "debit": by_m["debit"],
            "other": by_m["other"],
            "online_total": collections["online"]["amount"],
            "on_account_total": collections["on_account"]["amount"],
            "total_recorded": collections["total_recorded"],
            "methods": collections["methods"],
        },
        "cash_summary": {
            "cash_sales": collections["cash"]["amount"],
            "cash_refunds": collections["cash"]["refunds"],
            "net_cash": collections["cash"]["net"],
            "payins": total_payins,
            "payouts": total_payouts,
            "cash_drops": total_cash_drops,
        },
        "online_summary": {
            "online_sales": collections["online"]["amount"],
            "online_refunds": collections["online"]["refunds"],
            "net_online": collections["online"]["net"],
            "card": by_m["card"],
            "bank_qr": by_m["bank_qr"],
            "mobile_wallet": by_m["mobile_wallet"],
            "other": by_m["other"],
        },
        "on_account_summary": collections["on_account"],
        "daily_trend": daily_trend,
    })


# ══════════════════════════════════════════════════════════════════════════════
# ITEM / PRODUCT ANALYTICS
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def item_analytics(request):
    """
    GET /api/pos/reports/items/?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD&payment_method=...
    """
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    date_from, date_to = _date_range(request, merchant)
    payment_filter = request.query_params.get("payment_method", "")
    category_filter = request.query_params.get("category", "")

    active_qs = _build_base_qs(merchant, date_from, date_to).exclude(status=Order.STATUS_CANCELLED)

    # Build order set with payment filter
    if payment_filter:
        if payment_filter == "cash":
            active_qs = active_qs.filter(payment_method="cash")
        elif payment_filter == "online":
            active_qs = active_qs.exclude(payment_method__in=["cash", ""])
        elif payment_filter in ("card", "bank_qr", "mobile_wallet", "credit", "debit"):
            active_qs = active_qs.filter(payment_method=payment_filter)

    # Menu item categories come from the menu_item FK (not matched by name),
    # so renamed menu items keep their category attribution.
    items = (
        OrderItem.objects
        .filter(order__in=active_qs)
        .values("name")
        .annotate(
            quantity_sold=Sum("quantity"),
            revenue=Sum("subtotal"),
            order_count=Count("order", distinct=True),
            category=Coalesce(Max("menu_item__category"), Value("")),
        )
        .order_by("-revenue")
    )

    # Apply category filter
    if category_filter:
        items = [
            i for i in items
            if (i["category"] or "Uncategorized") == category_filter
        ]

    # Payment method breakdown per item — single grouped pass, no per-item queries.
    order_info = {
        o["id"]: o
        for o in active_qs.values("id", "payment_method", "total_amount")
    }
    buckets = defaultdict(
        lambda: defaultdict(lambda: {"count": 0, "total": 0, "seen": set()})
    )
    for name, order_id in (
        OrderItem.objects.filter(order__in=active_qs)
        .values_list("name", "order_id")
        .iterator()
    ):
        info = order_info.get(order_id)
        if info is None or not info["payment_method"]:
            continue
        bucket = buckets[name][info["payment_method"]]
        if order_id in bucket["seen"]:
            continue
        bucket["seen"].add(order_id)
        bucket["count"] += 1
        bucket["total"] += float(info["total_amount"] or 0)

    result_items = []
    for item in items:
        item_name = item["name"]
        breakdown = buckets.get(item_name, {})
        payment_breakdown = [
            {
                "method": method,
                "label": merchant.payment_method_label(method),
                "count": row["count"],
                "amount": row["total"],
            }
            for method, row in sorted(
                breakdown.items(), key=lambda kv: kv[1]["total"], reverse=True
            )
        ]

        result_items.append({
            "name": item_name,
            "category": item["category"] or "Uncategorized",
            "quantity_sold": int(item["quantity_sold"] or 0),
            "revenue": float(item["revenue"] or 0),
            "order_count": int(item["order_count"] or 0),
            "payment_breakdown": payment_breakdown,
        })

    # Category aggregates
    category_map = {}
    for ri in result_items:
        cat = ri["category"]
        if cat not in category_map:
            category_map[cat] = {"name": cat, "quantity_sold": 0, "revenue": 0, "item_count": 0}
        category_map[cat]["quantity_sold"] += ri["quantity_sold"]
        category_map[cat]["revenue"] += ri["revenue"]
        category_map[cat]["item_count"] += 1

    categories = sorted(category_map.values(), key=lambda x: x["revenue"], reverse=True)

    total_items_sold = sum(ri["quantity_sold"] for ri in result_items)
    total_revenue = sum(ri["revenue"] for ri in result_items)

    # Get available categories for filter
    available_categories = sorted(
        set(
            MenuItem.objects.filter(merchant=merchant)
            .exclude(category="")
            .values_list("category", flat=True)
        )
        | {"Uncategorized"}
    )

    return Response({
        "date_from": str(date_from),
        "date_to": str(date_to),
        "currency_code": merchant.currency_code,
        "currency_symbol": merchant.currency_symbol,
        "total_items_sold": total_items_sold,
        "total_revenue": total_revenue,
        "items": result_items[:50],
        "categories": categories,
        "available_categories": available_categories,
    })


# ══════════════════════════════════════════════════════════════════════════════
# PAYMENT ANALYTICS
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def payment_analytics(request):
    """
    GET /api/pos/reports/payments/?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD
    """
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    date_from, date_to = _date_range(request, merchant)
    start_dt, end_dt = _dt_bounds(merchant, date_from, date_to)
    active_qs = _build_base_qs(merchant, date_from, date_to).exclude(status=Order.STATUS_CANCELLED)

    metrics = compute_sales_metrics(active_qs, merchant, start_dt, end_dt)
    collections = compute_payment_collections(merchant, start_dt, end_dt, active_qs)

    return Response({
        "date_from": str(date_from),
        "date_to": str(date_to),
        "currency_code": merchant.currency_code,
        "currency_symbol": merchant.currency_symbol,
        "overview": {
            "total_sales": to_num(metrics["grand_total"]),
            "grand_total": to_num(metrics["grand_total"]),
            "total_collected": collections["total_collected"],
            "net_collected": collections["net_collected"],
            "total_orders": metrics["total_orders"],
        },
        "cash": collections["cash"],
        "online": collections["online"],
        "on_account": collections["on_account"],
        "methods": collections["methods"],
    })


# ══════════════════════════════════════════════════════════════════════════════
# ENHANCED ANALYTICS (merchant-level with date range)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def enhanced_analytics(request):
    """
    GET /api/pos/reports/analytics/?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD

    Enhanced analytics with all metrics from the spec.
    """
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    date_from, date_to = _date_range(request, merchant)
    start_dt, end_dt = _dt_bounds(merchant, date_from, date_to)
    qs = _build_base_qs(merchant, date_from, date_to)
    active_qs = qs.exclude(status=Order.STATUS_CANCELLED)

    metrics = compute_sales_metrics(active_qs, merchant, start_dt, end_dt)
    collections = compute_payment_collections(merchant, start_dt, end_dt, active_qs)

    # ── Total items sold ──────────────────────────────────────────────────────
    total_items_sold = OrderItem.objects.filter(order__in=active_qs).aggregate(t=Sum("quantity"))["t"] or 0

    # ── Daily trend ───────────────────────────────────────────────────────────
    daily_rows = (
        active_qs
        .annotate(date=TruncDate("created_at", tzinfo=_merchant_tz(merchant)))
        .values("date")
        .annotate(revenue=Sum("total_amount"), orders=Count("id"))
        .order_by("date")
    )
    daily_trend = _zero_fill_daily_trend(daily_rows, date_from, date_to)

    # ── Top items ─────────────────────────────────────────────────────────────
    top_items = list(
        OrderItem.objects
        .filter(order__in=active_qs)
        .values("name")
        .annotate(quantity_sold=Sum("quantity"), revenue=Sum("subtotal"))
        .order_by("-revenue")[:15]
    )

    # ── Cancelled ─────────────────────────────────────────────────────────────
    cancelled_count = qs.filter(status=Order.STATUS_CANCELLED).count()

    return Response({
        "date_from": str(date_from),
        "date_to": str(date_to),
        "currency_code": merchant.currency_code,
        "currency_symbol": merchant.currency_symbol,
        "tax_enabled": merchant.tax_enabled,
        "tax_label": _get_tax_label(merchant),
        "tax_rate": _get_total_tax_rate(merchant),
        "tax_policy": metrics["tax_policy"],
        "tax_policy_label": metrics["tax_policy_label"],
        "overview": {
            "gross_sales": to_num(metrics["gross_sales"]),
            "total_sales": to_num(metrics["grand_total"]),
            "grand_total": to_num(metrics["grand_total"]),
            "net_grand_total": to_num(metrics["net_grand_total"]),
            "net_sales_before_refunds": to_num(metrics["net_sales"]),
            "sales_returns": to_num(metrics["sales_returns"]),
            "net_sales": to_num(metrics["net_sales_after_refunds"]),
            "service_charge": to_num(metrics["service_charge"]),
            "total_orders": metrics["total_orders"],
            "total_customers": active_qs.exclude(customer=None).values("customer").distinct().count(),
            "avg_order_value": to_num(metrics["avg_order_value"]),
            "total_tax": to_num(metrics["tax_collected"]),
            "refunded_tax": to_num(metrics["refunded_tax"]),
            "net_tax": to_num(metrics["net_tax"]),
            "total_discount": to_num(metrics["total_discount"]),
            "cash_collected": collections["cash"]["net"],
            "online_collected": collections["online"]["net"],
            "on_account": collections["on_account"]["net"],
            "refunds": to_num(metrics["total_refunds"]),
            "total_items_sold": int(total_items_sold),
            "cancelled_orders": cancelled_count,
        },
        "daily_trend": daily_trend,
        "top_items": [
            {"name": i["name"], "quantity_sold": int(i["quantity_sold"] or 0), "revenue": float(i["revenue"] or 0)}
            for i in top_items
        ],
        "payment_methods": [
            {"method": m["method"], "count": m["count"], "revenue": m["amount"]}
            for m in collections["methods"]
        ],
    })


# ══════════════════════════════════════════════════════════════════════════════
# REPORT HISTORY
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def report_history(request):
    """GET /api/pos/reports/history/"""
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    reports = ReportHistory.objects.filter(merchant=merchant)[:50]
    return Response([
        {
            "id": r.id,
            "report_name": r.report_name,
            "report_type": r.report_type,
            "date_from": str(r.date_from) if r.date_from else None,
            "date_to": str(r.date_to) if r.date_to else None,
            "format": r.format,
            "generated_by": r.generated_by.get_full_name() if r.generated_by else None,
            "created_at": r.created_at.isoformat(),
        }
        for r in reports
    ])


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def record_report_export(request):
    """POST /api/pos/reports/record-export/ — Record a report generation in history."""
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    report_name = request.data.get("report_name", "Report")
    report_type = request.data.get("report_type", "sales")
    date_from = _parse_date_param(request.data.get("date_from"))
    date_to = _parse_date_param(request.data.get("date_to"))
    fmt = request.data.get("format", "pdf")
    filters = request.data.get("filters", {})

    report = ReportHistory.objects.create(
        merchant=merchant,
        report_name=report_name,
        report_type=report_type,
        date_from=date_from,
        date_to=date_to,
        format=fmt,
        generated_by=request.user,
        filters=filters,
    )

    return Response({"id": report.id, "message": "Report recorded."}, status=status.HTTP_201_CREATED)


# ══════════════════════════════════════════════════════════════════════════════
# EXPORT — CSV/Spreadsheet (lightweight, no external deps)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def export_csv(request):
    """
    GET /api/pos/reports/export/csv/?date_from=...&date_to=...&type=sales|fiscal|items|payments

    Returns a CSV file download.
    """
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    date_from, date_to = _date_range(request, merchant)
    start_dt, end_dt = _dt_bounds(merchant, date_from, date_to)
    report_type = request.query_params.get("type", "sales")
    active_qs = _build_base_qs(merchant, date_from, date_to).exclude(status=Order.STATUS_CANCELLED)
    metrics = compute_sales_metrics(active_qs, merchant, start_dt, end_dt)
    collections = compute_payment_collections(merchant, start_dt, end_dt, active_qs)

    def _sanitize_csv_cell(val):
        if val is None:
            return ""
        s = str(val)
        if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
            return f"'{s}"
        return s

    class _SafeCsvWriter:
        def __init__(self, target):
            self._writer = csv.writer(target)

        def writerow(self, row):
            self._writer.writerow([_sanitize_csv_cell(c) for c in row])

    buf = io.StringIO()
    writer = _SafeCsvWriter(buf)

    if report_type == "fiscal":
        writer.writerow(["Fiscal Report", f"{merchant.business_name}"])
        writer.writerow(["Period", f"{date_from} to {date_to}"])
        writer.writerow(["Currency", f"{merchant.currency_code} ({merchant.currency_symbol})"])
        writer.writerow(["Tax Policy", metrics["tax_policy_label"]])
        writer.writerow([])

        writer.writerow(["Metric", "Value"])
        writer.writerow(["Gross Sales", f"{metrics['gross_sales']:.2f}"])
        writer.writerow(["Discounts", f"{metrics['total_discount']:.2f}"])
        writer.writerow(["Net Sales", f"{metrics['net_sales']:.2f}"])
        writer.writerow(["Sales Returns (excl. tax)", f"{metrics['sales_returns']:.2f}"])
        writer.writerow(["Net Sales After Refunds", f"{metrics['net_sales_after_refunds']:.2f}"])
        writer.writerow(["Service Charge", f"{metrics['service_charge']:.2f}"])
        writer.writerow(["Taxable Sales", f"{metrics['taxable_sales']:.2f}"])
        writer.writerow(["Tax Collected", f"{metrics['tax_collected']:.2f}"])
        writer.writerow(["Refunded Tax", f"{metrics['refunded_tax']:.2f}"])
        writer.writerow(["Net Tax", f"{metrics['net_tax']:.2f}"])
        writer.writerow(["Grand Total", f"{metrics['grand_total']:.2f}"])
        writer.writerow(["Total Refunds", f"{metrics['total_refunds']:.2f}"])
        writer.writerow(["Net Grand Total", f"{metrics['net_grand_total']:.2f}"])
        writer.writerow(["Total Orders", metrics["total_orders"]])
        writer.writerow([])

        writer.writerow(["Payment Method", "Category", "Transactions", "Collected", "Refunds", "Net"])
        for pm in collections["methods"]:
            writer.writerow([
                pm["label"], pm["category"], pm["count"],
                f"{pm['amount']:.2f}", f"{pm['refunds']:.2f}", f"{pm['net']:.2f}",
            ])

    elif report_type == "items":
        writer.writerow(["Item Sales Report", f"{merchant.business_name}"])
        writer.writerow(["Period", f"{date_from} to {date_to}"])
        writer.writerow([])

        writer.writerow(["Item Name", "Quantity Sold", "Revenue", "Order Count"])
        for item in (
            OrderItem.objects.filter(order__in=active_qs)
            .values("name")
            .annotate(qty=Sum("quantity"), rev=Sum("subtotal"), oc=Count("order", distinct=True))
            .order_by("-rev")
        ):
            writer.writerow([item["name"], item["qty"], f"{float(item['rev'] or 0):.2f}", item["oc"]])

    elif report_type == "payments":
        writer.writerow(["Payment Report", f"{merchant.business_name}"])
        writer.writerow(["Period", f"{date_from} to {date_to}"])
        writer.writerow([])

        writer.writerow(["Payment Method", "Category", "Transactions", "Amount", "Refunds", "Net", "% of Total"])
        for pm in collections["methods"]:
            writer.writerow([
                pm["label"], pm["category"], pm["count"],
                f"{pm['amount']:.2f}", f"{pm['refunds']:.2f}", f"{pm['net']:.2f}", f"{pm['percentage']:.1f}%",
            ])

    else:  # sales
        writer.writerow(["Sales Report", f"{merchant.business_name}"])
        writer.writerow(["Period", f"{date_from} to {date_to}"])
        writer.writerow(["Currency", f"{merchant.currency_code} ({merchant.currency_symbol})"])
        writer.writerow(["Tax Policy", metrics["tax_policy_label"]])
        writer.writerow([])

        writer.writerow(["Metric", "Value"])
        writer.writerow(["Gross Sales", f"{metrics['gross_sales']:.2f}"])
        writer.writerow(["Discounts", f"{metrics['total_discount']:.2f}"])
        writer.writerow(["Net Sales", f"{metrics['net_sales']:.2f}"])
        writer.writerow(["Sales Returns (excl. tax)", f"{metrics['sales_returns']:.2f}"])
        writer.writerow(["Net Sales After Refunds", f"{metrics['net_sales_after_refunds']:.2f}"])
        writer.writerow(["Service Charge", f"{metrics['service_charge']:.2f}"])
        writer.writerow(["Tax Collected", f"{metrics['tax_collected']:.2f}"])
        writer.writerow(["Refunded Tax", f"{metrics['refunded_tax']:.2f}"])
        writer.writerow(["Net Tax", f"{metrics['net_tax']:.2f}"])
        writer.writerow(["Grand Total", f"{metrics['grand_total']:.2f}"])
        writer.writerow(["Net Grand Total", f"{metrics['net_grand_total']:.2f}"])
        writer.writerow(["Total Orders", metrics["total_orders"]])
        writer.writerow([])

        writer.writerow(["Date", "Revenue", "Orders", "Tax", "Discount"])
        for d in (
            active_qs
            .annotate(date=TruncDate("created_at", tzinfo=_merchant_tz(merchant)))
            .values("date")
            .annotate(rev=Sum("total_amount"), c=Count("id"), tax=Sum("tax_amount"), disc=Sum("discount_amount"))
            .order_by("date")
        ):
            writer.writerow([str(d["date"]), f"{float(d['rev'] or 0):.2f}", d["c"], f"{float(d['tax'] or 0):.2f}", f"{float(d['disc'] or 0):.2f}"])

    # Build response
    output = buf.getvalue()
    response = HttpResponse(output, content_type="text/csv")
    filename = f"{report_type}_report_{date_from}_to_{date_to}.csv"
    response["Content-Disposition"] = f'attachment; filename="{filename}"'

    # Record in history
    ReportHistory.objects.create(
        merchant=merchant,
        report_name=f"{report_type.title()} Report ({date_from} to {date_to})",
        report_type=report_type if report_type in dict(ReportHistory.REPORT_TYPE_CHOICES) else "sales",
        date_from=date_from,
        date_to=date_to,
        format="xlsx",
        generated_by=request.user,
        filters={"type": report_type, "date_from": str(date_from), "date_to": str(date_to)},
    )

    return response


# ══════════════════════════════════════════════════════════════════════════════
# EXPORT — PDF (HTML-based, no external deps)
# ══════════════════════════════════════════════════════════════════════════════

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsMerchantUser])
def export_pdf(request):
    """
    GET /api/pos/reports/export/pdf/?date_from=...&date_to=...&type=sales|fiscal|items|payments

    Returns an HTML file that can be printed/saved as PDF from the browser.
    """
    merchant = _get_merchant(request)
    if not merchant:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    date_from, date_to = _date_range(request, merchant)
    start_dt, end_dt = _dt_bounds(merchant, date_from, date_to)
    report_type = request.query_params.get("type", "sales")
    active_qs = _build_base_qs(merchant, date_from, date_to).exclude(status=Order.STATUS_CANCELLED)
    sym = merchant.currency_symbol or "Rs"

    metrics = compute_sales_metrics(active_qs, merchant, start_dt, end_dt)
    collections = compute_payment_collections(merchant, start_dt, end_dt, active_qs)

    tax_label = _get_tax_label(merchant) or "Tax"
    total_tax_rate = _get_total_tax_rate(merchant)

    esc_bname = escape(merchant.business_name or "")
    esc_rtype = escape(report_type.title())
    esc_tax_label = escape(tax_label)
    esc_policy = escape(metrics["tax_policy_label"])
    esc_cur_code = escape(merchant.currency_code or "")
    esc_sym = escape(sym)

    # Build HTML
    html_parts = []
    html_parts.append(f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>{esc_rtype} Report — {esc_bname}</title>
<style>
body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 40px; color: #1a1a1a; font-size: 13px; }}
h1 {{ font-size: 22px; margin-bottom: 4px; }}
h2 {{ font-size: 16px; color: #555; margin-top: 28px; border-bottom: 1px solid #ddd; padding-bottom: 6px; }}
.meta {{ color: #777; font-size: 12px; margin-bottom: 20px; }}
table {{ width: 100%; border-collapse: collapse; margin-top: 10px; }}
th, td {{ padding: 8px 12px; text-align: left; border-bottom: 1px solid #eee; }}
th {{ background: #f7f7f7; font-weight: 600; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px; }}
.total {{ font-weight: 700; background: #f0f0f0; }}
.metric {{ display: inline-block; margin-right: 30px; margin-bottom: 12px; }}
.metric .label {{ font-size: 11px; color: #777; text-transform: uppercase; }}
.metric .value {{ font-size: 20px; font-weight: 700; }}
</style></head><body>
<h1>{esc_bname}</h1>
<p class="meta">{esc_rtype} Report &middot; {date_from} to {date_to} &middot; Currency: {esc_cur_code} ({esc_sym})</p>
<p class="meta">Tax: {esc_tax_label} {total_tax_rate}% ({esc_policy}) &middot; Generated: {timezone.now().strftime('%Y-%m-%d %H:%M')}</p>
""")

    # Summary metrics (reconciled)
    html_parts.append("<div>")
    html_parts.append(f'<div class="metric"><div class="label">Gross Sales</div><div class="value">{esc_sym} {metrics["gross_sales"]:,.2f}</div></div>')
    html_parts.append(f'<div class="metric"><div class="label">Discounts</div><div class="value">{esc_sym} {metrics["total_discount"]:,.2f}</div></div>')
    html_parts.append(f'<div class="metric"><div class="label">Net Sales</div><div class="value">{esc_sym} {metrics["net_sales"]:,.2f}</div></div>')
    html_parts.append(f'<div class="metric"><div class="label">Net Sales (After Refunds)</div><div class="value">{esc_sym} {metrics["net_sales_after_refunds"]:,.2f}</div></div>')
    html_parts.append(f'<div class="metric"><div class="label">{esc_tax_label} (Net)</div><div class="value">{esc_sym} {metrics["net_tax"]:,.2f}</div></div>')
    html_parts.append(f'<div class="metric"><div class="label">Grand Total</div><div class="value">{esc_sym} {metrics["grand_total"]:,.2f}</div></div>')
    html_parts.append(f'<div class="metric"><div class="label">Net Grand Total</div><div class="value">{esc_sym} {metrics["net_grand_total"]:,.2f}</div></div>')
    html_parts.append(f'<div class="metric"><div class="label">Orders</div><div class="value">{metrics["total_orders"]}</div></div>')
    html_parts.append("</div>")

    # Payment breakdown table (from PosPayment collections)
    html_parts.append("<h2>Payment Collections</h2>")
    html_parts.append("<table><tr><th>Method</th><th>Transactions</th><th>Collected</th><th>Refunds</th><th>Net</th><th>%</th></tr>")
    for pm in collections["methods"]:
        esc_pm = escape(pm["label"])
        html_parts.append(
            f"<tr><td>{esc_pm}</td><td>{pm['count']}</td>"
            f"<td>{esc_sym} {pm['amount']:,.2f}</td>"
            f"<td>{esc_sym} {pm['refunds']:,.2f}</td>"
            f"<td>{esc_sym} {pm['net']:,.2f}</td>"
            f"<td>{pm['percentage']:.1f}%</td></tr>"
        )
    html_parts.append("</table>")

    # Tax summary
    html_parts.append(f"<h2>{esc_tax_label} Summary</h2>")
    html_parts.append("<table><tr><th>Metric</th><th>Value</th></tr>")
    html_parts.append(f"<tr><td>Tax Enabled</td><td>{'Yes' if merchant.tax_enabled else 'No'}</td></tr>")
    html_parts.append(f"<tr><td>Tax Policy</td><td>{esc_policy}</td></tr>")
    html_parts.append(f"<tr><td>Tax Type & Rate</td><td>{esc_tax_label} {total_tax_rate}%</td></tr>")
    html_parts.append(f"<tr><td>Taxable Sales</td><td>{esc_sym} {metrics['taxable_sales']:,.2f}</td></tr>")
    html_parts.append(f"<tr><td>Non-Taxable Sales</td><td>{esc_sym} {metrics['nontaxable_sales']:,.2f}</td></tr>")
    html_parts.append(f"<tr><td>Sales Excluding Tax</td><td>{esc_sym} {metrics['sales_excluding_tax']:,.2f}</td></tr>")
    html_parts.append(f"<tr><td>Tax Collected</td><td>{esc_sym} {metrics['tax_collected']:,.2f}</td></tr>")
    html_parts.append(f"<tr><td>Refunded Tax</td><td>{esc_sym} {metrics['refunded_tax']:,.2f}</td></tr>")
    html_parts.append(f"<tr class='total'><td>Net Tax</td><td>{esc_sym} {metrics['net_tax']:,.2f}</td></tr>")
    html_parts.append(f"<tr><td>Sales Including Tax (Grand Total)</td><td>{esc_sym} {metrics['sales_including_tax']:,.2f}</td></tr>")
    html_parts.append("</table>")

    # Top items
    if report_type in ("sales", "fiscal", "items"):
        html_parts.append("<h2>Top Items</h2>")
        html_parts.append("<table><tr><th>Item</th><th>Qty Sold</th><th>Revenue</th></tr>")
        for item in (
            OrderItem.objects.filter(order__in=active_qs)
            .values("name")
            .annotate(qty=Sum("quantity"), rev=Sum("subtotal"))
            .order_by("-rev")[:15]
        ):
            esc_iname = escape(item['name'])
            html_parts.append(f"<tr><td>{esc_iname}</td><td>{item['qty']}</td><td>{esc_sym} {float(item['rev'] or 0):,.2f}</td></tr>")
        html_parts.append("</table>")

    # Daily trend
    html_parts.append("<h2>Daily Trend</h2>")
    html_parts.append("<table><tr><th>Date</th><th>Revenue</th><th>Orders</th><th>Tax</th></tr>")
    for d in (
        active_qs
        .annotate(date=TruncDate("created_at", tzinfo=_merchant_tz(merchant)))
        .values("date")
        .annotate(rev=Sum("total_amount"), c=Count("id"), tax=Sum("tax_amount"))
        .order_by("date")
    ):
        html_parts.append(f"<tr><td>{d['date']}</td><td>{esc_sym} {float(d['rev'] or 0):,.2f}</td><td>{d['c']}</td><td>{esc_sym} {float(d['tax'] or 0):,.2f}</td></tr>")
    html_parts.append("</table>")

    html_parts.append("</body></html>")
    html = "\n".join(html_parts)

    response = HttpResponse(html, content_type="text/html; charset=utf-8")
    filename = f"{report_type}_report_{date_from}_to_{date_to}.html"
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox"
    response["X-Content-Type-Options"] = "nosniff"
    response["X-Frame-Options"] = "DENY"

    # Record in history
    ReportHistory.objects.create(
        merchant=merchant,
        report_name=f"{report_type.title()} Report ({date_from} to {date_to})",
        report_type=report_type if report_type in dict(ReportHistory.REPORT_TYPE_CHOICES) else "sales",
        date_from=date_from,
        date_to=date_to,
        format="pdf",
        generated_by=request.user,
        filters={"type": report_type, "date_from": str(date_from), "date_to": str(date_to)},
    )

    return response
