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
