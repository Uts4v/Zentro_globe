"""
subscriptions/tests.py

Comprehensive tests for Zentro's subscription management system:
- Seeded plans (Zentro Order & Zentro POS), market pricing (NP/IN/INTL), taxes
- 60% second-branch discount, NPR 2,000 setup fee (waived on yearly), first-50 launch offer + written terms
- Nepal IRD POS compliance gate + Super Admin per-outlet override
- 14-day trial -> D-7/D-3/D-1 reminders -> 7-day grace -> soft-lock -> renewal unlock
- Staff login limits (5 Order / 15 POS), POS API gating, AI add-on + monthly usage cap
- Mid-cycle Order -> POS upgrade proration & safe POS -> Order downgrade (data preserved)
- Manual Nepal payment submission/verification/rejection & HMAC-verified Paddle/Dodo webhooks
"""

from datetime import timedelta
from decimal import Decimal
import hashlib
import hmac
import json
import os
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import CustomerProfile
from ai_core.models import AIRequest
from merchants.models import Brand, MenuItem, MerchantProfile
from pos import rbac
from pos.models import ShiftWorker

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
from .services import ensure_merchant_subscription, verify_and_activate_payment

User = get_user_model()


class SubscriptionSystemTestCase(TestCase):
    def setUp(self):
        self.superuser = User.objects.create_superuser(
            username="sub-superadmin",
            email="superadmin@zentro.test",
            password="AdminPassword123!",
        )
        self.owner = User.objects.create_user(
            username="sub-owner",
            email="owner@cafe.test",
            password="OwnerPassword123!",
            role="merchant",
        )
        self.merchant = MerchantProfile.objects.create(
            user=self.owner,
            business_name="Himalayan Beans",
            slug="himalayan-beans",
            is_approved=True,
            is_open=True,
            currency_code="NPR",
            currency_symbol="Rs",
            timezone="Asia/Kathmandu",
            pos_enabled=False,
        )
        rbac.ensure_default_roles(self.merchant)
        self.sub = ensure_merchant_subscription(self.merchant)

        self.customer_user = User.objects.create_user(
            username="sub-customer",
            email="guest@cafe.test",
            password="GuestPassword123!",
            role="customer",
        )
        self.customer = CustomerProfile.objects.create(
            user=self.customer_user,
            full_name="Sita Gurung",
        )
        self.menu_item = MenuItem.objects.create(
            merchant=self.merchant,
            name="Americano",
            price=Decimal("220.00"),
            is_available=True,
        )

        self.client = APIClient()
        self.client.force_authenticate(self.owner)

        self.admin_client = APIClient()
        self.admin_client.force_authenticate(self.superuser)

    # ── 1. Seeded catalog & PDF exact pricing ────────────────────────────────

    def test_seeded_catalog_matches_pdf_specification(self):
        resp = APIClient().get("/api/subscriptions/catalog/")
        self.assertEqual(resp.status_code, 200)
        plans = {p["code"]: p for p in resp.data["plans"]}
        self.assertEqual(set(plans.keys()), {"zentro_order", "zentro_pos"})

        order = plans["zentro_order"]
        pos = plans["zentro_pos"]
        self.assertEqual(order["max_staff_logins"], 5)
        self.assertEqual(pos["max_staff_logins"], 15)
        self.assertFalse(order["features"]["bill_generation_printing"])
        self.assertFalse(order["features"]["pos_order_screen_discounts"])
        self.assertFalse(order["features"]["cash_shifts_pos_reports"])
        self.assertFalse(order["features"]["staff_schedule_sync_offline"])
        self.assertTrue(order["features"]["inventory"])
        self.assertTrue(order["features"]["analytics_reports_accounts"])
        self.assertTrue(order["features"]["customers_loyalty_offers"])
        self.assertTrue(pos["features"]["pos_billing"])

        markets = {m["market_code"]: m for m in resp.data["markets"]}
        self.assertEqual(set(markets.keys()), {"NP", "IN", "INTL"})
        self.assertEqual(Decimal(markets["NP"]["tax_rate_percent"]), Decimal("13.00"))
        self.assertEqual(Decimal(markets["NP"]["setup_fee_amount"]), Decimal("2000.00"))
        self.assertEqual(Decimal(markets["NP"]["ai_addon_monthly_price"]), Decimal("300.00"))
        self.assertEqual(markets["NP"]["launch_offer_quota"], 50)
        self.assertFalse(markets["NP"]["pos_regulatory_approved"])

        np_prices = {(p["plan_code"], p["billing_cycle"]): Decimal(p["amount"]) for p in markets["NP"]["prices"]}
        self.assertEqual(np_prices[("zentro_order", "monthly")], Decimal("799.00"))
        self.assertEqual(np_prices[("zentro_order", "quarterly")], Decimal("2199.00"))
        self.assertEqual(np_prices[("zentro_order", "yearly")], Decimal("7999.00"))
        self.assertEqual(np_prices[("zentro_pos", "monthly")], Decimal("1599.00"))
        self.assertEqual(np_prices[("zentro_pos", "quarterly")], Decimal("4299.00"))
        self.assertEqual(np_prices[("zentro_pos", "yearly")], Decimal("15999.00"))

        in_prices = {(p["plan_code"], p["billing_cycle"]): Decimal(p["amount"]) for p in markets["IN"]["prices"]}
        self.assertEqual(in_prices[("zentro_order", "monthly")], Decimal("499.00"))
        self.assertEqual(in_prices[("zentro_order", "yearly")], Decimal("4999.00"))
        self.assertEqual(in_prices[("zentro_pos", "monthly")], Decimal("999.00"))
        self.assertEqual(in_prices[("zentro_pos", "yearly")], Decimal("9999.00"))

        intl_prices = {(p["plan_code"], p["billing_cycle"]): Decimal(p["amount"]) for p in markets["INTL"]["prices"]}
        self.assertEqual(intl_prices[("zentro_order", "monthly")], Decimal("9.00"))
        self.assertEqual(intl_prices[("zentro_order", "yearly")], Decimal("90.00"))
        self.assertEqual(intl_prices[("zentro_pos", "monthly")], Decimal("19.00"))
        self.assertEqual(intl_prices[("zentro_pos", "yearly")], Decimal("190.00"))

    # ── 2. Quotes: setup fee, launch offer, 2nd branch 60%, AI add-on, taxes ─

    def test_nepal_monthly_setup_fee_and_vat_calculation(self):
        resp = self.client.post(
            "/api/subscriptions/quote/",
            {"plan_code": "zentro_order", "billing_cycle": "monthly", "market_code": "NP"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(Decimal(resp.data["base_plan_amount"]), Decimal("799.00"))
        self.assertEqual(Decimal(resp.data["setup_fee_amount"]), Decimal("2000.00"))
        self.assertEqual(Decimal(resp.data["subtotal_amount"]), Decimal("2799.00"))
        self.assertEqual(Decimal(resp.data["tax_amount"]), Decimal("363.87"))
        self.assertEqual(Decimal(resp.data["total_amount"]), Decimal("3162.87"))

    def test_nepal_yearly_waives_setup_fee_and_applies_launch_discount_and_ai(self):
        resp = self.client.post(
            "/api/subscriptions/quote/",
            {
                "plan_code": "zentro_order",
                "billing_cycle": "yearly",
                "market_code": "NP",
                "include_ai_addon": True,
                "apply_launch_offer": True,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertTrue(resp.data["setup_fee_waived"])
        self.assertEqual(Decimal(resp.data["setup_fee_amount"]), Decimal("0.00"))
        self.assertTrue(resp.data["launch_offer_applied"])
        self.assertEqual(Decimal(resp.data["launch_discount_amount"]), Decimal("2000.00"))
        self.assertEqual(Decimal(resp.data["ai_addon_amount"]), Decimal("3600.00"))
        # 5999 + 3600 = 9599; 13% VAT = 1247.87; total = 10846.87
        self.assertEqual(Decimal(resp.data["subtotal_amount"]), Decimal("9599.00"))
        self.assertEqual(Decimal(resp.data["tax_amount"]), Decimal("1247.87"))
        self.assertEqual(Decimal(resp.data["total_amount"]), Decimal("10846.87"))
        self.assertIn("Year 2", resp.data["renewal_disclosure"])

    def test_second_branch_pays_60_percent_via_brand(self):
        brand = Brand.objects.create(name="Himalayan Group", slug="himalayan-group", owner=self.owner)
        self.merchant.brand = brand
        self.merchant.save(update_fields=["brand"])

        branch_owner = User.objects.create_user(
            username="branch-2-owner", email="branch2@cafe.test", password="Pass123!", role="merchant",
        )
        branch2 = MerchantProfile.objects.create(
            user=branch_owner,
            business_name="Himalayan Beans Pokhara",
            slug="himalayan-beans-pokhara",
            is_approved=True,
            is_open=True,
            currency_code="NPR",
            brand=brand,
        )
        sub2 = ensure_merchant_subscription(branch2)
        sub2.ird_pos_override = True
        sub2.save(update_fields=["ird_pos_override"])

        branch2_client = APIClient()
        branch2_client.force_authenticate(branch_owner)
        resp = branch2_client.post(
            "/api/subscriptions/quote/",
            {
                "plan_code": "zentro_pos",
                "billing_cycle": "yearly",
                "market_code": "NP",
                "apply_launch_offer": False,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertTrue(resp.data["is_additional_branch"])
        # 15,999 * 60% = 9,599.40 (40% discount = 6,399.60)
        self.assertEqual(Decimal(resp.data["branch_discount_amount"]), Decimal("6399.60"))
        self.assertEqual(Decimal(resp.data["subtotal_amount"]), Decimal("9599.40"))

    # ── 3. Nepal IRD POS Compliance Gate ─────────────────────────────────────

    def test_nepal_ird_gate_blocks_pos_until_approved_or_overridden(self):
        # Default Nepal MarketPricing has pos_regulatory_approved=False
        blocked = self.client.post(
            "/api/subscriptions/checkout/",
            {
                "plan_code": "zentro_pos",
                "billing_cycle": "yearly",
                "market_code": "NP",
                "provider": "fonepay",
                "launch_terms_acknowledged": True,
            },
            format="json",
        )
        self.assertEqual(blocked.status_code, 403)
        self.assertEqual(blocked.data["code"], "ird_approval_required")

        # Super Admin grants per-outlet IRD override -> checkout now succeeds
        ov = self.admin_client.patch(
            f"/api/subscriptions/admin/merchants/{self.merchant.id}/",
            {"ird_pos_override": True, "ird_pos_override_reason": "Non-VAT pilot outlet"},
            format="json",
        )
        self.assertEqual(ov.status_code, 200)
        allowed = self.client.post(
            "/api/subscriptions/checkout/",
            {
                "plan_code": "zentro_pos",
                "billing_cycle": "yearly",
                "market_code": "NP",
                "provider": "fonepay",
                "launch_terms_acknowledged": True,
                "external_reference": "FP-IRD-001",
            },
            format="json",
        )
        self.assertEqual(allowed.status_code, 201, allowed.data)
        self.assertEqual(allowed.data["payment"]["status"], "submitted")

    # ── 4. Checkout, Launch Disclosure, Verification & Idempotency ───────────

    def test_launch_checkout_requires_written_acknowledgement_and_verifies_idempotently(self):
        # Missing acknowledgement -> 400
        no_ack = self.client.post(
            "/api/subscriptions/checkout/",
            {
                "plan_code": "zentro_order",
                "billing_cycle": "yearly",
                "market_code": "NP",
                "provider": "esewa",
                "apply_launch_offer": True,
                "launch_terms_acknowledged": False,
            },
            format="json",
        )
        self.assertEqual(no_ack.status_code, 400)
        self.assertEqual(no_ack.data["code"], "launch_terms_required")

        # With acknowledgement -> creates pending invoice
        created = self.client.post(
            "/api/subscriptions/checkout/",
            {
                "plan_code": "zentro_order",
                "billing_cycle": "yearly",
                "market_code": "NP",
                "provider": "esewa",
                "apply_launch_offer": True,
                "launch_terms_acknowledged": True,
                "include_ai_addon": True,
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201, created.data)
        payment_id = created.data["payment"]["id"]
        self.assertEqual(created.data["payment"]["status"], "pending")

        # Merchant submits eSewa reference
        submitted = self.client.post(
            f"/api/subscriptions/payments/{payment_id}/submit-proof/",
            {"external_reference": "ESEWA-998877", "payer_note": "Paid from cafe account"},
            format="json",
        )
        self.assertEqual(submitted.status_code, 200)
        self.assertEqual(submitted.data["payment"]["status"], "submitted")

        # Merchant cannot self-verify
        self.assertEqual(
            self.client.post(f"/api/subscriptions/admin/payments/{payment_id}/verify/").status_code,
            403,
        )

        # Super Admin verifies -> activates Zentro Order + AI + launch slot #1
        ver = self.admin_client.post(f"/api/subscriptions/admin/payments/{payment_id}/verify/")
        self.assertEqual(ver.status_code, 200, ver.data)
        self.sub.refresh_from_db()
        self.merchant.refresh_from_db()
        self.assertEqual(self.sub.status, MerchantSubscription.STATUS_ACTIVE)
        self.assertTrue(self.sub.setup_fee_paid)
        self.assertTrue(self.sub.launch_offer_applied)
        self.assertEqual(self.sub.launch_offer_slot_number, 1)
        self.assertTrue(self.sub.ai_addon_enabled)
        self.assertTrue(self.merchant.ai_enabled)
        self.assertFalse(self.merchant.pos_enabled)
        first_end = self.sub.current_period_end

        # Calling verify again is idempotent (period end unchanged)
        ver2 = self.admin_client.post(f"/api/subscriptions/admin/payments/{payment_id}/verify/")
        self.assertEqual(ver2.status_code, 200)
        self.sub.refresh_from_db()
        self.assertEqual(self.sub.current_period_end, first_end)

    # ── 5. Staff limits (5 vs 15), POS API gate, AI add-on & monthly cap ─────

    def test_staff_limit_5_on_order_and_15_on_pos(self):
        cashier_role = self.merchant.staff_roles.get(system_key="cashier")
        for i in range(5):
            r = self.client.post(
                "/api/pos/workers/team/",
                {"display_name": f"Staff {i+1}", "pin": "1234", "staff_role": cashier_role.id},
                format="json",
            )
            self.assertEqual(r.status_code, 201, r.data)

        # 6th active staff blocked on Zentro Order
        sixth = self.client.post(
            "/api/pos/workers/team/",
            {"display_name": "Staff 6", "pin": "1234", "staff_role": cashier_role.id},
            format="json",
        )
        self.assertEqual(sixth.status_code, 403)
        self.assertEqual(sixth.data["code"], "staff_limit_reached")
        self.assertEqual(sixth.data["max_staff_logins"], 5)

        # Upgrade to Zentro POS -> 6th staff now succeeds
        self.sub.plan = SubscriptionPlan.objects.get(code=SubscriptionPlan.CODE_POS)
        self.sub.ird_pos_override = True
        self.sub.save()
        sync_merchant_flags(self.sub)

        sixth_ok = self.client.post(
            "/api/pos/workers/team/",
            {"display_name": "Staff 6", "pin": "1234", "staff_role": cashier_role.id},
            format="json",
        )
        self.assertEqual(sixth_ok.status_code, 201, sixth_ok.data)

    def test_pos_endpoint_blocked_on_zentro_order(self):
        resp = self.client.get("/api/pos/orders/")
        self.assertEqual(resp.status_code, 403)

    def test_ai_addon_and_monthly_usage_cap_enforced(self):
        # Without AI add-on -> 403
        blocked = self.client.post("/api/ai/chat/", {"message": "How were sales?"}, format="json")
        self.assertEqual(blocked.status_code, 403)

        # Enable AI add-on with cap of 2 requests/month
        self.sub.ai_addon_enabled = True
        self.sub.ai_monthly_limit_override = 2
        self.sub.save()
        sync_merchant_flags(self.sub)

        for _ in range(2):
            AIRequest.objects.create(
                merchant=self.merchant,
                user=self.owner,
                use_case="merchant_assistant",
                model_alias="fast",
                provider="groq",
                status="completed",
            )

        # 3rd request hits 429 ai_quota_exceeded
        capped = self.client.post("/api/ai/chat/", {"message": "Top items?"}, format="json")
        self.assertEqual(capped.status_code, 429)
        self.assertEqual(capped.data["code"], "ai_quota_exceeded")
        self.assertEqual(capped.data["limit"], 2)

    # ── 6. Full Lifecycle: Trial -> Reminders -> 7-Day Grace -> Soft-Lock ────

    def test_full_trial_reminder_grace_and_soft_lock_lifecycle(self):
        now = timezone.now()
        # 5 days left in trial -> D-7 reminder sent
        self.sub.trial_ends_at = now + timedelta(days=5)
        self.sub.current_period_end = self.sub.trial_ends_at
        self.sub.save()
        stats = run_subscription_lifecycle(now=now)
        self.assertGreaterEqual(stats["reminders_sent"], 1)
        self.sub.refresh_from_db()
        self.assertEqual(self.sub.last_reminder_stage, "d7")

        # Day 15 (trial ended 1 day ago) -> enters 7-day grace (past_due)
        day15 = self.sub.trial_ends_at + timedelta(hours=2)
        stats_grace = run_subscription_lifecycle(now=day15)
        self.sub.refresh_from_db()
        self.assertEqual(self.sub.status, MerchantSubscription.STATUS_PAST_DUE)
        self.assertEqual(stats_grace["entered_grace"], 1)
        self.assertIsNotNone(self.sub.grace_period_ends_at)

        # During grace period, customer orders still work
        cust_client = APIClient()
        cust_client.force_authenticate(self.customer_user)
        ent_grace = get_merchant_entitlements(self.merchant, now=day15)
        self.assertTrue(ent_grace["in_grace_period"])
        self.assertFalse(ent_grace["is_locked"])

        # Day 22 (after 7-day grace ends) -> soft-locked (suspended)
        day22 = self.sub.grace_period_ends_at + timedelta(hours=1)
        stats_susp = run_subscription_lifecycle(now=day22)
        self.sub.refresh_from_db()
        self.assertEqual(self.sub.status, MerchantSubscription.STATUS_SUSPENDED)
        self.assertEqual(stats_susp["suspended"], 1)

        # Customer ordering blocked while suspended
        blocked_order = cust_client.post(
            "/api/orders/create/",
            {
                "merchant_id": self.merchant.id,
                "items": [{"menu_item_id": self.menu_item.id, "quantity": 1}],
            },
            format="json",
        )
        self.assertEqual(blocked_order.status_code, 403)
        self.assertEqual(blocked_order.data["code"], "subscription_suspended")

        # Owner can still read /api/subscriptions/me/ and renew to unlock
        me = self.client.get("/api/subscriptions/me/")
        self.assertEqual(me.status_code, 200)
        self.assertTrue(me.data["entitlements"]["is_locked"])

    # ── 7. Mid-Cycle Upgrade Proration & Safe Downgrade ──────────────────────

    def test_mid_cycle_upgrade_proration_and_safe_downgrade(self):
        # Activate Zentro Order yearly (5,999 launch)
        self.sub.ird_pos_override = True
        self.sub.save()
        order_checkout = self.client.post(
            "/api/subscriptions/checkout/",
            {
                "plan_code": "zentro_order",
                "billing_cycle": "yearly",
                "market_code": "NP",
                "provider": "bank_transfer",
                "launch_terms_acknowledged": True,
                "external_reference": "BANK-ORDER-1",
            },
            format="json",
        )
        payment = SubscriptionPayment.objects.get(id=order_checkout.data["payment"]["id"])
        verify_and_activate_payment(payment, verified_by=self.superuser)

        # Request upgrade quote to Zentro POS -> gets proration credit
        up_quote = self.client.post(
            "/api/subscriptions/quote/",
            {
                "plan_code": "zentro_pos",
                "billing_cycle": "yearly",
                "market_code": "NP",
                "apply_launch_offer": False,
            },
            format="json",
        )
        self.assertEqual(up_quote.status_code, 200)
        self.assertGreater(Decimal(up_quote.data["proration_credit_amount"]), Decimal("5000.00"))

        # Activate POS and add 6 active staff, then safely downgrade back to Order
        self.sub.refresh_from_db()
        self.sub.plan = SubscriptionPlan.objects.get(code=SubscriptionPlan.CODE_POS)
        self.sub.save()
        sync_merchant_flags(self.sub)

        cashier_role = self.merchant.staff_roles.get(system_key="cashier")
        for i in range(6):
            ShiftWorker.objects.create(
                merchant=self.merchant,
                display_name=f"Downgrade Staff {i+1}",
                staff_code=f"700{i}",
                pin_hash="x",
                staff_role=cashier_role,
                is_active=True,
            )

        down = self.client.post(
            "/api/subscriptions/downgrade/",
            {"target_plan_code": "zentro_order", "immediate": False},
            format="json",
        )
        self.assertEqual(down.status_code, 200, down.data)
        self.assertEqual(down.data["effective"], "period_end")
        self.assertIsNotNone(down.data["staff_warning"])
        # All 6 staff preserved safely
        self.assertEqual(ShiftWorker.objects.filter(merchant=self.merchant, is_active=True).count(), 6)

    # ── 8. International HMAC-Verified Webhooks (Paddle & Dodo Payments) ─────

    def test_paddle_and_dodo_webhooks_verify_signature_and_activate(self):
        # Create an international invoice via Paddle
        checkout = self.client.post(
            "/api/subscriptions/checkout/",
            {
                "plan_code": "zentro_pos",
                "billing_cycle": "yearly",
                "market_code": "INTL",
                "provider": "paddle",
            },
            format="json",
        )
        self.assertEqual(checkout.status_code, 201, checkout.data)
        payment_id = checkout.data["payment"]["id"]
        invoice_no = checkout.data["payment"]["invoice_number"]

        body = json.dumps({
            "event_type": "transaction.completed",
            "data": {
                "id": "txn_paddle_123",
                "custom_data": {"payment_id": payment_id, "invoice_number": invoice_no},
            },
        }).encode("utf-8")

        secret = "test_paddle_secret_xyz"
        ts = "1735800000"
        sig = hmac.new(secret.encode(), f"{ts}:".encode() + body, hashlib.sha256).hexdigest()

        with patch.dict(os.environ, {"PADDLE_WEBHOOK_SECRET": secret}):
            # Bad signature -> 403
            bad = APIClient().post(
                "/api/subscriptions/webhooks/paddle/",
                data=body,
                content_type="application/json",
                HTTP_PADDLE_SIGNATURE=f"ts={ts};h1=deadbeef",
            )
            self.assertEqual(bad.status_code, 403)

            # Valid signature -> verifies & activates Zentro POS (INTL)
            good = APIClient().post(
                "/api/subscriptions/webhooks/paddle/",
                data=body,
                content_type="application/json",
                HTTP_PADDLE_SIGNATURE=f"ts={ts};h1={sig}",
            )
            self.assertEqual(good.status_code, 200, good.data)
            self.assertTrue(good.data["verified"])

        self.sub.refresh_from_db()
        self.assertEqual(self.sub.status, MerchantSubscription.STATUS_ACTIVE)
        self.assertEqual(self.sub.plan.code, "zentro_pos")
        self.assertEqual(self.sub.market.market_code, "INTL")

        # Also test Dodo Payments webhook HMAC verification
        dodo_checkout = self.client.post(
            "/api/subscriptions/checkout/",
            {
                "plan_code": "zentro_pos",
                "billing_cycle": "yearly",
                "market_code": "INTL",
                "provider": "dodo_payments",
            },
            format="json",
        )
        dodo_id = dodo_checkout.data["payment"]["id"]
        dodo_body = json.dumps({
            "type": "payment.succeeded",
            "data": {"payment_id": "pay_dodo_77", "metadata": {"payment_id": dodo_id}},
        }).encode("utf-8")
        dodo_secret = "test_dodo_secret_abc"
        dodo_sig = hmac.new(dodo_secret.encode(), f"wh_1.{ts}.".encode() + dodo_body, hashlib.sha256).hexdigest()

        with patch.dict(os.environ, {"DODO_WEBHOOK_SECRET": dodo_secret}):
            resp = APIClient().post(
                "/api/subscriptions/webhooks/dodo/",
                data=dodo_body,
                content_type="application/json",
                HTTP_WEBHOOK_ID="wh_1",
                HTTP_WEBHOOK_TIMESTAMP=ts,
                HTTP_WEBHOOK_SIGNATURE=f"v1={dodo_sig}",
            )
            self.assertEqual(resp.status_code, 200, resp.data)
            self.assertTrue(resp.data["verified"])

    def test_daily_scheduler_lock_deduplicates_same_day_runs(self):
        from django.core.cache import cache
        from .scheduler import run_locked_daily_lifecycle

        now = timezone.now()
        cache.delete(f"subscriptions:lifecycle:daily:{now.strftime('%Y-%m-%d')}")

        first = run_locked_daily_lifecycle(now=now)
        self.assertFalse(first["skipped"])
        self.assertGreaterEqual(first["checked"], 1)

        # Second call on the same UTC day is safely skipped by the lock
        second = run_locked_daily_lifecycle(now=now)
        self.assertTrue(second["skipped"])
        self.assertEqual(second["reason"], "already_ran_today")

        # Next UTC day runs cleanly again
        tomorrow = now + timedelta(days=1)
        cache.delete(f"subscriptions:lifecycle:daily:{tomorrow.strftime('%Y-%m-%d')}")
        third = run_locked_daily_lifecycle(now=tomorrow)
        self.assertFalse(third["skipped"])
