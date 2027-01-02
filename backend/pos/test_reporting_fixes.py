"""
Reporting correctness fixes.

Run with: python manage.py test pos.test_reporting_fixes

Covers:
- enhanced_analytics net_sales nets out refunds (matches sales_report)
- the report "online" payment filter is non-cash (includes credit/debit)
- item analytics category attribution uses the menu_item FK, not item name
- item analytics payment breakdown uses a constant number of queries
"""

from datetime import timedelta
from decimal import Decimal
import uuid
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from rest_framework.test import APIClient

from merchants.models import MerchantProfile, MenuItem
from orders.models import Order, OrderItem
from orders.pricing.service import calculate, context_for_merchant, order_fields
from orders.pricing.types import AdjustmentSpec, LineInput
from pos.models import PosPayment
from finance import services as finance_services


class ReportingFixesTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        User = get_user_model()
        self.user = User.objects.create_user(
            username="rep-m", email="rep-m@test.com", password="Pass123!", role="merchant"
        )
        self.merchant = MerchantProfile.objects.create(
            user=self.user, business_name="Rep Cafe", slug="rep-cafe",
            is_open=True, onboarding_complete=True, pos_enabled=True,
            timezone="Asia/Kathmandu",
        )
        self.client.force_authenticate(user=self.user)
        tz = ZoneInfo(self.merchant.timezone or "Asia/Kathmandu")
        self.today = timezone.localtime(timezone.now(), tz).date()

    def _params(self, **extra):
        base = {"date_from": str(self.today), "date_to": str(self.today)}
        base.update(extra)
        return base

    def _order(self, total, *, discount=0, method="cash", payment_status="paid"):
        return Order.objects.create(
            merchant=self.merchant,
            status=Order.STATUS_COMPLETED,
            payment_status=payment_status,
            payment_method=method,
            total_amount=Decimal(str(total)),
            subtotal=Decimal(str(total)),
            discount_amount=Decimal(str(discount)),
            tax_amount=Decimal("0"),
        )

    def _order_with_item(self, name, total, *, method="cash", menu_item=None):
        order = self._order(total, method=method)
        OrderItem.objects.create(
            order=order, menu_item=menu_item, name=name,
            price=Decimal(str(total)), quantity=1, subtotal=Decimal(str(total)),
        )
        return order

    def test_enhanced_analytics_net_sales_nets_refunds(self):
        self._order(100, discount=10)
        self._order(50, payment_status="refunded")

        resp = self.client.get("/api/pos/reports/analytics/", self._params())
        self.assertEqual(resp.status_code, 200, resp.data)
        ov = resp.data["overview"]
        self.assertEqual(Decimal(str(ov["total_sales"])), Decimal("150"))
        self.assertEqual(Decimal(str(ov["refunds"])), Decimal("50"))
        # 150 gross - 10 discount - 50 refunds
        self.assertEqual(Decimal(str(ov["net_sales"])), Decimal("90"))

    def test_sales_report_and_analytics_net_sales_agree(self):
        self._order(100, discount=10)
        self._order(50, payment_status="refunded")

        sales = self.client.get("/api/pos/reports/sales/", self._params())
        analytics = self.client.get("/api/pos/reports/analytics/", self._params())
        self.assertEqual(sales.status_code, 200, sales.data)
        self.assertEqual(analytics.status_code, 200, analytics.data)
        self.assertEqual(
            Decimal(str(sales.data["overview"]["net_sales"])),
            Decimal(str(analytics.data["overview"]["net_sales"])),
        )

    def test_sales_report_online_filter_includes_credit(self):
        self._order(30, method="credit")
        self._order(70, method="cash")

        resp = self.client.get("/api/pos/reports/sales/", self._params(payment_method="online"))
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(Decimal(str(resp.data["overview"]["total_sales"])), Decimal("30"))

    def test_item_analytics_online_filter_includes_credit(self):
        self._order_with_item("Credit Line", 30, method="credit")
        self._order_with_item("Cash Line", 70, method="cash")

        resp = self.client.get("/api/pos/reports/items/", self._params(payment_method="online"))
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(Decimal(str(resp.data["total_revenue"])), Decimal("30"))
        self.assertEqual([i["name"] for i in resp.data["items"]], ["Credit Line"])

    def test_item_category_uses_menu_item_fk_not_name(self):
        item = MenuItem.objects.create(
            merchant=self.merchant, name="Latte", price=Decimal("80"),
            category="Drinks", status=MenuItem.STATUS_ACTIVE, is_available=True,
        )
        # Line name intentionally differs from the menu item name.
        self._order_with_item("Latte (Large)", 80, menu_item=item)

        resp = self.client.get("/api/pos/reports/items/", self._params())
        self.assertEqual(resp.status_code, 200, resp.data)
        cats = {i["name"]: i["category"] for i in resp.data["items"]}
        self.assertEqual(cats.get("Latte (Large)"), "Drinks")
        self.assertIn("Drinks", resp.data["available_categories"])

    def test_item_analytics_query_count_does_not_grow_with_items(self):
        item = MenuItem.objects.create(
            merchant=self.merchant, name="Base", price=Decimal("10"),
            category="Snacks", status=MenuItem.STATUS_ACTIVE, is_available=True,
        )
        for n in range(3):
            self._order_with_item(f"Item {n}", 10, menu_item=item)

        with CaptureQueriesContext(connection) as first:
            self.client.get("/api/pos/reports/items/", self._params())
        queries_for_three = len(first)

        for n in range(6):
            self._order_with_item(f"Extra {n}", 10, menu_item=item)

        with CaptureQueriesContext(connection) as second:
            self.client.get("/api/pos/reports/items/", self._params())

        self.assertEqual(len(second), queries_for_three)

    def test_empty_range_returns_zeroed_metrics(self):
        past_from = (self.today - timedelta(days=90)).isoformat()
        past_to = (self.today - timedelta(days=80)).isoformat()

        analytics = self.client.get("/api/pos/reports/analytics/", {
            "date_from": past_from, "date_to": past_to,
        })
        self.assertEqual(analytics.status_code, 200, analytics.data)
        ov = analytics.data["overview"]
        self.assertEqual(Decimal(str(ov["total_sales"])), Decimal("0"))
        self.assertEqual(Decimal(str(ov["net_sales"])), Decimal("0"))
        self.assertEqual(ov["total_orders"], 0)

        items = self.client.get("/api/pos/reports/items/", {
            "date_from": past_from, "date_to": past_to,
        })
        self.assertEqual(items.status_code, 200, items.data)
        self.assertEqual(items.data["items"], [])
        self.assertEqual(Decimal(str(items.data["total_revenue"])), Decimal("0"))

    def test_sales_report_refunded_only_returns_zero_net(self):
        self._order(50, payment_status="refunded", method="card")

        resp = self.client.get("/api/pos/reports/sales/", self._params())
        self.assertEqual(resp.status_code, 200, resp.data)
        ov = resp.data["overview"]
        self.assertEqual(Decimal(str(ov["total_sales"])), Decimal("50"))
        self.assertEqual(Decimal(str(ov["net_sales"])), Decimal("0"))
        self.assertEqual(Decimal(str(resp.data["refunds"]["amount"])), Decimal("50"))

    def test_exclusive_tax_discount_and_partial_refund_reconciliation(self):
        """
        Subtotal 1,000 - Discount 100 = Net Sales 900; 13% exclusive VAT = 117;
        Grand Total = 1,017. Partial refund of Rs. 200 via PosPayment splits into
        Sales Return 176.99 + Refunded Tax 23.01 -> Net Sales After Refunds 723.01,
        Net Tax 93.99, Net Grand Total 817.00.
        """
        self.merchant.tax_policy = "exclusive"
        self.merchant.tax_enabled = True
        self.merchant.tax_components = [{"name": "VAT", "rate": 13}]
        self.merchant.save()

        order = Order.objects.create(
            merchant=self.merchant,
            status="refunded",
            payment_status="refunded",
            payment_method="cash",
            subtotal=Decimal("1000.00"),
            discount_amount=Decimal("100.00"),
            taxable_amount=Decimal("900.00"),
            tax_amount=Decimal("117.00"),
            service_charge=Decimal("0.00"),
            total_amount=Decimal("1017.00"),
            prices_include_tax=False,
            tax_policy_snapshot="exclusive",
        )
        PosPayment.objects.create(
            merchant=self.merchant,
            order=order,
            payment_method=PosPayment.METHOD_CASH,
            amount=Decimal("1017.00"),
            change_amount=Decimal("0.00"),
            status=PosPayment.STATUS_COMPLETED,
            client_mutation_id=uuid.uuid4(),
        )
        PosPayment.objects.create(
            merchant=self.merchant,
            order=order,
            payment_method=PosPayment.METHOD_CASH,
            amount=Decimal("-200.00"),
            status=PosPayment.STATUS_REFUNDED,
            client_mutation_id=uuid.uuid4(),
        )

        sales = self.client.get("/api/pos/reports/sales/", self._params())
        fiscal = self.client.get("/api/pos/reports/fiscal/", self._params())
        self.assertEqual(sales.status_code, 200, sales.data)
        self.assertEqual(fiscal.status_code, 200, fiscal.data)

        ov = sales.data["overview"]
        self.assertEqual(Decimal(str(ov["gross_sales"])), Decimal("1000.0"))
        self.assertEqual(Decimal(str(ov["total_discount"])), Decimal("100.0"))
        self.assertEqual(Decimal(str(ov["net_sales_before_refunds"])), Decimal("900.0"))
        self.assertEqual(Decimal(str(ov["sales_returns"])), Decimal("176.99"))
        self.assertEqual(Decimal(str(ov["net_sales"])), Decimal("723.01"))
        self.assertEqual(Decimal(str(ov["total_tax"])), Decimal("117.0"))
        self.assertEqual(Decimal(str(ov["refunded_tax"])), Decimal("23.01"))
        self.assertEqual(Decimal(str(ov["net_tax"])), Decimal("93.99"))
        self.assertEqual(Decimal(str(ov["grand_total"])), Decimal("1017.0"))
        self.assertEqual(Decimal(str(ov["net_grand_total"])), Decimal("817.0"))
        self.assertEqual(Decimal(str(sales.data["refunds"]["amount"])), Decimal("200.0"))

        fs = fiscal.data["fiscal_summary"]
        self.assertEqual(Decimal(str(fs["gross_sales"])), Decimal("1000.0"))
        self.assertEqual(Decimal(str(fs["net_sales"])), Decimal("900.0"))
        self.assertEqual(Decimal(str(fs["net_sales_after_refunds"])), Decimal("723.01"))
        self.assertEqual(Decimal(str(fs["taxable_sales"])), Decimal("900.0"))
        self.assertEqual(Decimal(str(fs["tax_collected"])), Decimal("117.0"))
        self.assertEqual(Decimal(str(fs["refund_tax"])), Decimal("23.01"))
        self.assertEqual(Decimal(str(fs["net_tax"])), Decimal("93.99"))
        self.assertEqual(Decimal(str(fs["refunds"])), Decimal("200.0"))
        self.assertEqual(Decimal(str(fs["grand_total"])), Decimal("1017.0"))
        self.assertEqual(Decimal(str(fs["net_grand_total"])), Decimal("817.0"))

    def test_legacy_tax_does_not_double_deduct_discount(self):
        """Legacy example from PDF: Subtotal 1000, Discount 100, Tax 130, Grand Total 1030 -> Net Sales 900 (not 930)."""
        self.merchant.tax_policy = "legacy"
        self.merchant.tax_enabled = True
        self.merchant.tax_components = [{"name": "VAT", "rate": 13}]
        self.merchant.save()

        Order.objects.create(
            merchant=self.merchant,
            status=Order.STATUS_COMPLETED,
            payment_status="paid",
            payment_method="cash",
            subtotal=Decimal("1000.00"),
            discount_amount=Decimal("100.00"),
            taxable_amount=Decimal("1000.00"),
            tax_amount=Decimal("130.00"),
            total_amount=Decimal("1030.00"),
            prices_include_tax=False,
            tax_policy_snapshot="legacy",
        )

        sales = self.client.get("/api/pos/reports/sales/", self._params())
        self.assertEqual(sales.status_code, 200, sales.data)
        ov = sales.data["overview"]
        self.assertEqual(Decimal(str(ov["gross_sales"])), Decimal("1000.0"))
        self.assertEqual(Decimal(str(ov["net_sales"])), Decimal("900.0"))
        self.assertEqual(Decimal(str(ov["grand_total"])), Decimal("1030.0"))

    def test_inclusive_tax_extracts_tax_without_double_adding(self):
        """Inclusive 13% VAT: Subtotal 1000, Discount 100, Grand Total 900, Tax 103.54 -> Net Sales 796.46, sales_with_tax 900."""
        self.merchant.tax_policy = "inclusive"
        self.merchant.tax_enabled = True
        self.merchant.tax_components = [{"name": "VAT", "rate": 13}]
        self.merchant.save()

        Order.objects.create(
            merchant=self.merchant,
            status=Order.STATUS_COMPLETED,
            payment_status="paid",
            payment_method="card",
            subtotal=Decimal("1000.00"),
            discount_amount=Decimal("100.00"),
            taxable_amount=Decimal("796.46"),
            tax_amount=Decimal("103.54"),
            total_amount=Decimal("900.00"),
            prices_include_tax=True,
            tax_policy_snapshot="inclusive",
        )

        sales = self.client.get("/api/pos/reports/sales/", self._params())
        self.assertEqual(sales.status_code, 200, sales.data)
        ov = sales.data["overview"]
        ts = sales.data["tax_summary"]
        self.assertEqual(Decimal(str(ov["net_sales"])), Decimal("796.46"))
        self.assertEqual(Decimal(str(ts["taxable_sales"])), Decimal("796.46"))
        self.assertEqual(Decimal(str(ts["sales_excluding_tax"])), Decimal("796.46"))
        self.assertEqual(Decimal(str(ts["sales_with_tax"])), Decimal("900.0"))
        self.assertEqual(ts["tax_policy"], "inclusive")
        self.assertTrue(ts["prices_include_tax"])

    def test_split_payments_and_other_match_finance_accounts(self):
        """Split cash (with change) + other + credit payments must reconcile identically with finance.services.totals()."""
        order1 = Order.objects.create(
            merchant=self.merchant,
            status=Order.STATUS_COMPLETED,
            payment_status="paid",
            payment_method="split",
            subtotal=Decimal("600.00"),
            total_amount=Decimal("600.00"),
        )
        # Cash tender 500 with 100 change = 400 net cash; Other = 200 online
        PosPayment.objects.create(
            merchant=self.merchant,
            order=order1,
            payment_method=PosPayment.METHOD_CASH,
            amount=Decimal("500.00"),
            change_amount=Decimal("100.00"),
            status=PosPayment.STATUS_COMPLETED,
            client_mutation_id=uuid.uuid4(),
        )
        PosPayment.objects.create(
            merchant=self.merchant,
            order=order1,
            payment_method=PosPayment.METHOD_OTHER,
            amount=Decimal("200.00"),
            status=PosPayment.STATUS_COMPLETED,
            client_mutation_id=uuid.uuid4(),
        )
        order2 = Order.objects.create(
            merchant=self.merchant,
            status=Order.STATUS_COMPLETED,
            payment_status="paid",
            payment_method="credit",
            subtotal=Decimal("150.00"),
            total_amount=Decimal("150.00"),
        )
        PosPayment.objects.create(
            merchant=self.merchant,
            order=order2,
            payment_method=PosPayment.METHOD_CREDIT,
            amount=Decimal("150.00"),
            status=PosPayment.STATUS_COMPLETED,
            client_mutation_id=uuid.uuid4(),
        )

        pay_resp = self.client.get("/api/pos/reports/payments/", self._params())
        self.assertEqual(pay_resp.status_code, 200, pay_resp.data)

        fin = finance_services.totals(self.merchant, self.today, self.today)
        self.assertEqual(Decimal(str(pay_resp.data["cash"]["net"])), fin["cash_sales"])
        self.assertEqual(Decimal(str(pay_resp.data["online"]["net"])), fin["online_sales"])
        self.assertEqual(Decimal(str(pay_resp.data["cash"]["amount"])), Decimal("400.0"))
        self.assertEqual(Decimal(str(pay_resp.data["online"]["amount"])), Decimal("200.0"))
        self.assertEqual(Decimal(str(pay_resp.data["on_account"]["credit"])), Decimal("150.0"))

    def test_new_merchant_defaults_to_exclusive_tax_policy(self):
        self.assertEqual(self.merchant.tax_policy, "exclusive")

    def test_silver_fir_gst_discount_matrix_exclusive_and_inclusive(self):
        """
        Silver Fir Restaurant basket: 3 x Rs/INR 180 = 540.00 with CGST 2.5% + SGST 2.5%.
        Verify 0%, 10%, 25%, 50%, and 100% discounts for both exclusive and inclusive policies,
        plus end-to-end stored Order + Sales/Fiscal report reconciliation for the 50% case.
        """
        self.merchant.currency_code = "INR"
        self.merchant.currency_symbol = "INR"
        self.merchant.tax_enabled = True
        self.merchant.tax_components = [
            {"name": "CGST", "rate": 2.5},
            {"name": "SGST", "rate": 2.5},
        ]
        self.merchant.save()

        lines = (
            LineInput(key="1", name="Cappuccino", quantity=1, unit_price=Decimal("180.00"), list_unit_price=Decimal("180.00")),
            LineInput(key="2", name="French Fries", quantity=1, unit_price=Decimal("180.00"), list_unit_price=Decimal("180.00")),
            LineInput(key="3", name="Blue Lagoon", quantity=1, unit_price=Decimal("180.00"), list_unit_price=Decimal("180.00")),
        )

        # Exclusive: (pct, discount, taxable, cgst, sgst, grand_total)
        exclusive_cases = [
            (0,   Decimal("0.00"),   Decimal("540.00"), Decimal("13.50"), Decimal("13.50"), Decimal("567.00")),
            (10,  Decimal("54.00"),  Decimal("486.00"), Decimal("12.15"), Decimal("12.15"), Decimal("510.30")),
            (25,  Decimal("135.00"), Decimal("405.00"), Decimal("10.13"), Decimal("10.13"), Decimal("425.26")),
            (50,  Decimal("270.00"), Decimal("270.00"), Decimal("6.75"),  Decimal("6.75"),  Decimal("283.50")),
            (100, Decimal("540.00"), Decimal("0.00"),   Decimal("0.00"),  Decimal("0.00"),  Decimal("0.00")),
        ]
        self.merchant.tax_policy = "exclusive"
        self.merchant.save(update_fields=["tax_policy"])
        for pct_val, exp_disc, exp_taxable, exp_cgst, exp_sgst, exp_total in exclusive_cases:
            adjs = (
                (AdjustmentSpec(kind="manual_discount", calc_type="percentage", value=Decimal(str(pct_val)), label="SIFAN"),)
                if pct_val > 0
                else ()
            )
            ctx = context_for_merchant(self.merchant, lines, adjustments=adjs)
            res = calculate(ctx)
            self.assertEqual(res.subtotal, Decimal("540.00"), f"excl {pct_val}% subtotal")
            self.assertEqual(res.discount_total, exp_disc, f"excl {pct_val}% discount")
            self.assertEqual(res.taxable_total, exp_taxable, f"excl {pct_val}% taxable")
            taxes_by_name = {t.name: t.amount for t in res.taxes}
            self.assertEqual(taxes_by_name.get("CGST", Decimal("0.00")), exp_cgst, f"excl {pct_val}% cgst")
            self.assertEqual(taxes_by_name.get("SGST", Decimal("0.00")), exp_sgst, f"excl {pct_val}% sgst")
            self.assertEqual(res.tax_total, exp_cgst + exp_sgst, f"excl {pct_val}% tax_total")
            self.assertEqual(res.grand_total, exp_total, f"excl {pct_val}% total")

        # Inclusive: (pct, discount, taxable_ex_tax, cgst, sgst, total_tax, grand_total)
        # Note: when total_tax is an odd number of paise (e.g. 25.71), largest-remainder
        # allocation splits equal-rate CGST/SGST as 12.86 + 12.85 = 25.71 so components sum to total_tax.
        inclusive_cases = [
            (0,   Decimal("0.00"),   Decimal("514.29"), Decimal("12.86"), Decimal("12.85"), Decimal("25.71"), Decimal("540.00")),
            (10,  Decimal("54.00"),  Decimal("462.86"), Decimal("11.57"), Decimal("11.57"), Decimal("23.14"), Decimal("486.00")),
            (25,  Decimal("135.00"), Decimal("385.71"), Decimal("9.65"),  Decimal("9.64"),  Decimal("19.29"), Decimal("405.00")),
            (50,  Decimal("270.00"), Decimal("257.14"), Decimal("6.43"),  Decimal("6.43"),  Decimal("12.86"), Decimal("270.00")),
            (100, Decimal("540.00"), Decimal("0.00"),   Decimal("0.00"),  Decimal("0.00"),  Decimal("0.00"),  Decimal("0.00")),
        ]
        self.merchant.tax_policy = "inclusive"
        self.merchant.save(update_fields=["tax_policy"])
        for pct_val, exp_disc, exp_taxable, exp_cgst, exp_sgst, exp_tax, exp_total in inclusive_cases:
            adjs = (
                (AdjustmentSpec(kind="manual_discount", calc_type="percentage", value=Decimal(str(pct_val)), label="SIFAN"),)
                if pct_val > 0
                else ()
            )
            ctx = context_for_merchant(self.merchant, lines, adjustments=adjs)
            res = calculate(ctx)
            self.assertEqual(res.subtotal, Decimal("540.00"), f"incl {pct_val}% subtotal")
            self.assertEqual(res.discount_total, exp_disc, f"incl {pct_val}% discount")
            self.assertEqual(res.taxable_total, exp_taxable, f"incl {pct_val}% taxable")
            taxes_by_name = {t.name: t.amount for t in res.taxes}
            self.assertEqual(taxes_by_name.get("CGST", Decimal("0.00")), exp_cgst, f"incl {pct_val}% cgst")
            self.assertEqual(taxes_by_name.get("SGST", Decimal("0.00")), exp_sgst, f"incl {pct_val}% sgst")
            self.assertEqual(res.tax_total, exp_tax, f"incl {pct_val}% tax")
            self.assertEqual(res.grand_total, exp_total, f"incl {pct_val}% total")

        # End-to-end persistence + Sales & Fiscal report check on the exact Silver Fir 50% exclusive bill
        self.merchant.tax_policy = "exclusive"
        self.merchant.save(update_fields=["tax_policy"])
        ctx50 = context_for_merchant(
            self.merchant,
            lines,
            adjustments=(AdjustmentSpec(kind="manual_discount", calc_type="percentage", value=Decimal("50"), label="SIFAN"),),
        )
        res50 = calculate(ctx50)
        fields = order_fields(ctx50, res50, self.merchant)
        Order.objects.create(
            merchant=self.merchant,
            status=Order.STATUS_COMPLETED,
            payment_status="paid",
            payment_method="cash",
            **fields,
        )

        sales = self.client.get("/api/pos/reports/sales/", self._params())
        fiscal = self.client.get("/api/pos/reports/fiscal/", self._params())
        self.assertEqual(sales.status_code, 200, sales.data)
        self.assertEqual(fiscal.status_code, 200, fiscal.data)

        ov = sales.data["overview"]
        self.assertEqual(Decimal(str(ov["gross_sales"])), Decimal("540.0"))
        self.assertEqual(Decimal(str(ov["total_discount"])), Decimal("270.0"))
        self.assertEqual(Decimal(str(ov["net_sales"])), Decimal("270.0"))
        self.assertEqual(Decimal(str(ov["total_tax"])), Decimal("13.5"))
        self.assertEqual(Decimal(str(ov["grand_total"])), Decimal("283.5"))
        self.assertEqual(Decimal(str(sales.data["tax_summary"]["taxable_sales"])), Decimal("270.0"))

        fs = fiscal.data["fiscal_summary"]
        self.assertEqual(Decimal(str(fs["gross_sales"])), Decimal("540.0"))
        self.assertEqual(Decimal(str(fs["discounts"])), Decimal("270.0"))
        self.assertEqual(Decimal(str(fs["net_sales"])), Decimal("270.0"))
        self.assertEqual(Decimal(str(fs["taxable_sales"])), Decimal("270.0"))
        self.assertEqual(Decimal(str(fs["tax_collected"])), Decimal("13.5"))
        self.assertEqual(Decimal(str(fs["grand_total"])), Decimal("283.5"))
