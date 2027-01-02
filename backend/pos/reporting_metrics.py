"""
pos/reporting_metrics.py — Single source of truth for POS sales, tax, refund,
and collection calculations across all reporting & export endpoints.

All monetary math is performed in Decimal (quantized to 0.01, ROUND_HALF_UP)
and aligned with:
  - orders/pricing/tax.py   (legacy, exclusive, and inclusive tax policies)
  - finance/services.py     (PosPayment-based cash / online / on-account ledger)
"""

from __future__ import annotations

from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP

from django.db.models import Sum

from orders.models import Order, OrderCharge
from orders.pricing.tax import POLICIES, POLICY_EXCLUSIVE
from .models import PosPayment

ZERO = Decimal("0.00")
CENT = Decimal("0.01")

CASH_METHOD = PosPayment.METHOD_CASH
ONLINE_METHODS = (
    PosPayment.METHOD_CARD,
    PosPayment.METHOD_BANK_QR,
    PosPayment.METHOD_MOBILE_WALLET,
    PosPayment.METHOD_OTHER,
)
ON_ACCOUNT_METHODS = (
    PosPayment.METHOD_CREDIT,
    PosPayment.METHOD_DEBIT,
)
ALL_KNOWN_METHODS = (CASH_METHOD, *ONLINE_METHODS, *ON_ACCOUNT_METHODS)

_POLICY_SHORT_LABELS = {
    "legacy": "Legacy (Tax before discount)",
    "exclusive": "Exclusive (Tax added at checkout)",
    "inclusive": "Inclusive (Tax included in price)",
}


def q2(value) -> Decimal:
    """Quantize any numeric value to 2 decimal places (ROUND_HALF_UP)."""
    if value is None:
        return ZERO
    dec = value if isinstance(value, Decimal) else Decimal(str(value))
    return dec.quantize(CENT, rounding=ROUND_HALF_UP)


def to_num(value: Decimal) -> float:
    """Convert a quantized Decimal to a clean 2-decimal JSON float."""
    return float(q2(value))


def pct(part: Decimal, whole: Decimal) -> float:
    if whole <= ZERO:
        return 0.0
    return float((part * Decimal("100") / whole).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def tax_policy_info(merchant) -> dict:
    code = (getattr(merchant, "tax_policy", None) or POLICY_EXCLUSIVE).strip() or POLICY_EXCLUSIVE
    policy = POLICIES.get(code, POLICIES[POLICY_EXCLUSIVE])
    return {
        "tax_policy": policy.code,
        "tax_policy_label": _POLICY_SHORT_LABELS.get(policy.code, policy.label),
        "prices_include_tax": policy.prices_include_tax,
    }


def compute_sales_metrics(
    active_qs,
    merchant,
    start_dt,
    end_dt,
    *,
    payment_filter: str = "",
) -> dict:
    """
    Compute sales, tax, and refund figures from non-cancelled orders in
    `active_qs`, using actual PosPayment refund records for partial/full refunds.
    """
    orders = list(
        active_qs.values(
            "id",
            "subtotal",
            "discount_amount",
            "taxable_amount",
            "tax_amount",
            "service_charge",
            "total_amount",
            "prices_include_tax",
            "tax_policy_snapshot",
            "payment_status",
            "payment_method",
        )
    )
    order_ids = [o["id"] for o in orders]
    orders_by_id = {o["id"]: o for o in orders}

    # Per-order charge tax (only non-zero on taxed charges under inclusive/exclusive).
    charge_tax_by_order: dict[int, Decimal] = defaultdict(lambda: ZERO)
    if order_ids:
        for row in (
            OrderCharge.objects.filter(order_id__in=order_ids)
            .values("order_id")
            .annotate(t=Sum("tax_amount"))
        ):
            charge_tax_by_order[row["order_id"]] = q2(row["t"])

    gross_sales = ZERO
    total_discount = ZERO
    total_service_charge = ZERO
    service_charge_ex_tax = ZERO
    tax_collected = ZERO
    grand_total = ZERO
    net_sales = ZERO
    taxable_sales = ZERO
    nontaxable_sales = ZERO

    for o in orders:
        sub = q2(o["subtotal"])
        disc = q2(o["discount_amount"])
        tax = q2(o["tax_amount"])
        sc = q2(o["service_charge"])
        tot = q2(o["total_amount"])
        taxable = q2(o["taxable_amount"])
        is_inclusive = bool(o["prices_include_tax"]) or o["tax_policy_snapshot"] == "inclusive"

        gross_sales += sub
        total_discount += disc
        total_service_charge += sc
        tax_collected += tax
        grand_total += tot

        if is_inclusive:
            c_tax = min(charge_tax_by_order[o["id"]], tax, sc)
            item_tax = max(ZERO, tax - c_tax)
            o_sc_ex_tax = max(ZERO, sc - c_tax)
            # Tax is already inside subtotal; extract item tax so Net Sales is ex-tax.
            o_net_sales = max(ZERO, (sub - disc) - item_tax)
        else:
            o_sc_ex_tax = sc
            o_net_sales = max(ZERO, sub - disc)

        service_charge_ex_tax += o_sc_ex_tax
        net_sales += o_net_sales

        o_ex_tax_total = o_net_sales + o_sc_ex_tax
        if taxable > ZERO:
            o_taxable = taxable
        elif tax > ZERO:
            # Pre-pricing-v1 order without a stored taxable_amount snapshot.
            o_taxable = o_ex_tax_total
        else:
            o_taxable = ZERO

        taxable_sales += o_taxable
        nontaxable_sales += max(ZERO, o_ex_tax_total - o_taxable)

    # ── Refunds ───────────────────────────────────────────────────────────────
    # Prefer actual PosPayment(status="refunded") rows so partial refunds never
    # overstate as full order totals. Fall back to Order.total_amount ONLY for
    # legacy/non-POS orders marked payment_status="refunded" with no refund rows.
    refund_payments_qs = PosPayment.objects.filter(
        merchant=merchant,
        status=PosPayment.STATUS_REFUNDED,
        created_at__gte=start_dt,
        created_at__lt=end_dt,
    ).select_related("order")

    if payment_filter:
        if payment_filter == "cash":
            refund_payments_qs = refund_payments_qs.filter(payment_method=CASH_METHOD)
        elif payment_filter == "online":
            refund_payments_qs = refund_payments_qs.exclude(payment_method__in=[CASH_METHOD, ""])
        elif payment_filter in ALL_KNOWN_METHODS:
            refund_payments_qs = refund_payments_qs.filter(payment_method=payment_filter)

    refund_payments = list(refund_payments_qs)
    orders_with_refund_rows = {p.order_id for p in refund_payments if p.order_id}

    # Also find any orders in active_qs that have PosPayment refund rows outside
    # the payment created_at window so they aren't miscounted as legacy fallbacks.
    if order_ids:
        orders_with_any_refund_rows = set(
            PosPayment.objects.filter(
                order_id__in=order_ids,
                status=PosPayment.STATUS_REFUNDED,
            ).values_list("order_id", flat=True)
        )
    else:
        orders_with_any_refund_rows = set()

    total_refunds = ZERO
    refunded_tax = ZERO
    sales_returns = ZERO
    refund_count = 0
    refund_by_method: dict[str, dict] = defaultdict(lambda: {"count": 0, "amount": ZERO})

    def _split_refund(refund_gross: Decimal, order_total: Decimal, order_tax: Decimal) -> tuple[Decimal, Decimal]:
        if refund_gross <= ZERO:
            return ZERO, ZERO
        if order_tax <= ZERO or order_total <= ZERO:
            return refund_gross, ZERO
        if refund_gross >= order_total:
            r_tax = min(order_tax, refund_gross)
        else:
            r_tax = q2(refund_gross * order_tax / order_total)
        r_tax = min(r_tax, refund_gross)
        r_sales = max(ZERO, refund_gross - r_tax)
        return r_sales, r_tax

    for p in refund_payments:
        if p.order and p.order.status == Order.STATUS_CANCELLED:
            continue
        r_gross = q2(abs(p.amount or ZERO))
        if r_gross <= ZERO:
            continue
        o_tot = q2(p.order.total_amount) if p.order else ZERO
        o_tax = q2(p.order.tax_amount) if p.order else ZERO
        r_sales, r_tax = _split_refund(r_gross, o_tot, o_tax)

        total_refunds += r_gross
        refunded_tax += r_tax
        sales_returns += r_sales
        refund_count += 1

        method = p.payment_method or "other"
        refund_by_method[method]["count"] += 1
        refund_by_method[method]["amount"] += r_gross

    # Legacy fallback: orders marked payment_status="refunded" with zero PosPayment refund rows.
    for o in orders:
        if o["payment_status"] != "refunded":
            continue
        if o["id"] in orders_with_refund_rows or o["id"] in orders_with_any_refund_rows:
            continue
        r_gross = q2(o["total_amount"])
        o_tax = q2(o["tax_amount"])
        r_sales, r_tax = _split_refund(r_gross, r_gross, o_tax)

        total_refunds += r_gross
        refunded_tax += r_tax
        sales_returns += r_sales
        refund_count += 1

        method = o["payment_method"] or "other"
        refund_by_method[method]["count"] += 1
        refund_by_method[method]["amount"] += r_gross

    net_sales_after_refunds = net_sales - sales_returns
    net_tax = tax_collected - refunded_tax
    net_grand_total = grand_total - total_refunds
    sales_excluding_tax = net_sales + service_charge_ex_tax
    sales_including_tax = grand_total
    total_orders = len(orders)
    avg_order = q2(grand_total / total_orders) if total_orders > 0 else ZERO

    refund_details = [
        {
            "method": method,
            "count": info["count"],
            "amount": to_num(info["amount"]),
        }
        for method, info in sorted(
            refund_by_method.items(), key=lambda kv: kv[1]["amount"], reverse=True
        )
    ]

    policy_meta = tax_policy_info(merchant)

    return {
        **policy_meta,
        "total_orders": total_orders,
        "gross_sales": q2(gross_sales),
        "total_discount": q2(total_discount),
        "net_sales": q2(net_sales),
        "service_charge": q2(total_service_charge),
        "service_charge_ex_tax": q2(service_charge_ex_tax),
        "tax_collected": q2(tax_collected),
        "grand_total": q2(grand_total),
        "sales_returns": q2(sales_returns),
        "refunded_tax": q2(refunded_tax),
        "total_refunds": q2(total_refunds),
        "refund_count": refund_count,
        "refund_details": refund_details,
        "net_sales_after_refunds": q2(net_sales_after_refunds),
        "net_tax": q2(net_tax),
        "net_grand_total": q2(net_grand_total),
        "taxable_sales": q2(taxable_sales),
        "nontaxable_sales": q2(nontaxable_sales),
        "sales_excluding_tax": q2(sales_excluding_tax),
        "sales_including_tax": q2(sales_including_tax),
        "avg_order_value": avg_order,
    }


def compute_payment_collections(
    merchant,
    start_dt,
    end_dt,
    active_qs,
    *,
    payment_filter: str = "",
) -> dict:
    """
    Compute actual money collected per payment method from PosPayment records
    (matching finance/services.py: completed amount - change, refunds = abs(amount),
    'other' included in online, 'credit'/'debit' reported separately as on-account).

    Orders in `active_qs` that have NO PosPayment records (e.g. non-POS or legacy
    orders) fall back to their Order.payment_method so nothing is silently dropped.
    """
    collected: dict[str, Decimal] = {m: ZERO for m in ALL_KNOWN_METHODS}
    refunds: dict[str, Decimal] = {m: ZERO for m in ALL_KNOWN_METHODS}
    counts: dict[str, int] = {m: 0 for m in ALL_KNOWN_METHODS}

    payments_qs = PosPayment.objects.filter(
        merchant=merchant,
        created_at__gte=start_dt,
        created_at__lt=end_dt,
    ).exclude(order__status=Order.STATUS_CANCELLED)

    if payment_filter:
        if payment_filter == CASH_METHOD:
            payments_qs = payments_qs.filter(payment_method=CASH_METHOD)
        elif payment_filter == "online":
            payments_qs = payments_qs.exclude(payment_method__in=[CASH_METHOD, ""])
        elif payment_filter in ALL_KNOWN_METHODS:
            payments_qs = payments_qs.filter(payment_method=payment_filter)

    for p in payments_qs.values("payment_method", "status", "amount", "change_amount"):
        method = p["payment_method"] or PosPayment.METHOD_OTHER
        if method not in collected:
            method = PosPayment.METHOD_OTHER
        if p["status"] == PosPayment.STATUS_COMPLETED:
            amt = max(ZERO, q2(p["amount"]) - q2(p["change_amount"]))
            collected[method] += amt
            counts[method] += 1
        elif p["status"] == PosPayment.STATUS_REFUNDED:
            refunds[method] += q2(abs(p["amount"] or ZERO))

    # Legacy / non-POS fallback: active orders that have zero PosPayment records at all.
    legacy_orders = (
        active_qs.filter(pos_payments__isnull=True)
        .exclude(payment_method="")
        .values("payment_method", "payment_status", "total_amount")
    )
    for o in legacy_orders:
        method = o["payment_method"] or PosPayment.METHOD_OTHER
        if method not in collected:
            method = PosPayment.METHOD_OTHER
        amt = q2(o["total_amount"])
        collected[method] += amt
        counts[method] += 1
        if o["payment_status"] == "refunded":
            refunds[method] += amt

    cash_amt = q2(collected[CASH_METHOD])
    cash_ref = q2(refunds[CASH_METHOD])
    cash_cnt = counts[CASH_METHOD]

    online_amt = q2(sum((collected[m] for m in ONLINE_METHODS), ZERO))
    online_ref = q2(sum((refunds[m] for m in ONLINE_METHODS), ZERO))
    online_cnt = sum(counts[m] for m in ONLINE_METHODS)

    on_acct_amt = q2(sum((collected[m] for m in ON_ACCOUNT_METHODS), ZERO))
    on_acct_ref = q2(sum((refunds[m] for m in ON_ACCOUNT_METHODS), ZERO))
    on_acct_cnt = sum(counts[m] for m in ON_ACCOUNT_METHODS)

    total_all = q2(cash_amt + online_amt + on_acct_amt)
    total_money_collected = q2(cash_amt + online_amt)
    net_money_collected = q2((cash_amt - cash_ref) + (online_amt - online_ref))

    methods = []
    for m in ALL_KNOWN_METHODS:
        amt = q2(collected[m])
        ref = q2(refunds[m])
        cnt = counts[m]
        if cnt == 0 and amt == ZERO and ref == ZERO:
            continue
        methods.append(
            {
                "method": m,
                "label": merchant.payment_method_label(m),
                "count": cnt,
                "amount": to_num(amt),
                "average": to_num(amt / cnt) if cnt > 0 else 0.0,
                "percentage": pct(amt, total_all),
                "refunds": to_num(ref),
                "net": to_num(amt - ref),
                "category": (
                    "cash"
                    if m == CASH_METHOD
                    else ("on_account" if m in ON_ACCOUNT_METHODS else "online")
                ),
            }
        )
    methods.sort(key=lambda row: row["amount"], reverse=True)

    return {
        "cash": {
            "count": cash_cnt,
            "amount": to_num(cash_amt),
            "average": to_num(cash_amt / cash_cnt) if cash_cnt > 0 else 0.0,
            "percentage": pct(cash_amt, total_all),
            "refunds": to_num(cash_ref),
            "net": to_num(cash_amt - cash_ref),
        },
        "online": {
            "count": online_cnt,
            "amount": to_num(online_amt),
            "average": to_num(online_amt / online_cnt) if online_cnt > 0 else 0.0,
            "percentage": pct(online_amt, total_all),
            "refunds": to_num(online_ref),
            "net": to_num(online_amt - online_ref),
        },
        "on_account": {
            "count": on_acct_cnt,
            "amount": to_num(on_acct_amt),
            "average": to_num(on_acct_amt / on_acct_cnt) if on_acct_cnt > 0 else 0.0,
            "percentage": pct(on_acct_amt, total_all),
            "refunds": to_num(on_acct_ref),
            "net": to_num(on_acct_amt - on_acct_ref),
            "credit": to_num(collected[PosPayment.METHOD_CREDIT]),
            "debit": to_num(collected[PosPayment.METHOD_DEBIT]),
        },
        "by_method": {m: to_num(collected[m]) for m in ALL_KNOWN_METHODS},
        "refunds_by_method": {m: to_num(refunds[m]) for m in ALL_KNOWN_METHODS},
        "methods": methods,
        "total_recorded": to_num(total_all),
        "total_collected": to_num(total_money_collected),
        "net_collected": to_num(net_money_collected),
    }
