"""
Seed exact Zentro subscription plans & market pricing from the 2 Jan 2027 PDF,
and safely migrate all existing merchants onto a 30-day active transition plan
without disrupting any live store or customer data.
"""

from datetime import timedelta
from decimal import Decimal

from django.db import migrations
from django.utils import timezone


def forwards(apps, schema_editor):
    SubscriptionPlan = apps.get_model("subscriptions", "SubscriptionPlan")
    MarketPricing = apps.get_model("subscriptions", "MarketPricing")
    PlanPrice = apps.get_model("subscriptions", "PlanPrice")
    MerchantSubscription = apps.get_model("subscriptions", "MerchantSubscription")
    SubscriptionEvent = apps.get_model("subscriptions", "SubscriptionEvent")
    MerchantProfile = apps.get_model("merchants", "MerchantProfile")

    # 1. Seed Zentro Order & Zentro POS plans (exact PDF feature matrix & staff limits)
    order_plan, _ = SubscriptionPlan.objects.update_or_create(
        code="zentro_order",
        defaults={
            "name": "Zentro Order",
            "tagline": "Everything to run QR/app orders, menu, kitchen prep, inventory, loyalty & reports — without POS billing.",
            "description": (
                "Includes QR, app & storefront orders, digital & PDF menus, Today's Special, "
                "tables & preparation screens, inventory, analytics, reports, accounts, "
                "customers, loyalty, offers, brand & team settings. Up to 5 active staff logins; "
                "unlimited tables and menu items."
            ),
            "display_order": 1,
            "is_active": True,
            "max_staff_logins": 5,
            "unlimited_tables": True,
            "unlimited_menu_items": True,
            "allow_qr_app_storefront_orders": True,
            "allow_menu_pdf_specials": True,
            "allow_tables_preparation": True,
            "allow_inventory": True,
            "allow_analytics_reports_accounts": True,
            "allow_customers_loyalty_offers": True,
            "allow_brand_team_settings": True,
            "allow_bill_generation_printing": False,
            "allow_pos_order_screen_discounts": False,
            "allow_cash_shifts_pos_reports": False,
            "allow_staff_schedule_sync_offline": False,
        },
    )

    pos_plan, _ = SubscriptionPlan.objects.update_or_create(
        code="zentro_pos",
        defaults={
            "name": "Zentro POS",
            "tagline": "Complete restaurant operating system with counter POS billing, receipt printing, shifts & offline sync.",
            "description": (
                "Everything in Zentro Order plus bill generation & receipt printing, POS order screen, "
                "unpaid bills, discounts, cash in/out, POS accounts & Z-reports, staff schedules, "
                "sync conflict resolution, and offline billing. Up to 15 active staff logins; "
                "unlimited tables and menu items."
            ),
            "display_order": 2,
            "is_active": True,
            "max_staff_logins": 15,
            "unlimited_tables": True,
            "unlimited_menu_items": True,
            "allow_qr_app_storefront_orders": True,
            "allow_menu_pdf_specials": True,
            "allow_tables_preparation": True,
            "allow_inventory": True,
            "allow_analytics_reports_accounts": True,
            "allow_customers_loyalty_offers": True,
            "allow_brand_team_settings": True,
            "allow_bill_generation_printing": True,
            "allow_pos_order_screen_discounts": True,
            "allow_cash_shifts_pos_reports": True,
            "allow_staff_schedule_sync_offline": True,
        },
    )

    # 2. Seed Market Pricing (Nepal, India, International)
    nepal, _ = MarketPricing.objects.update_or_create(
        market_code="NP",
        defaults={
            "market_name": "Nepal",
            "currency_code": "NPR",
            "currency_symbol": "NPR",
            "tax_label": "VAT",
            "tax_rate_percent": Decimal("13.00"),
            "tax_handled_externally": False,
            "branch_discount_percent": Decimal("40.00"),
            "setup_fee_amount": Decimal("2000.00"),
            "setup_fee_waived_on_yearly": True,
            "trial_days": 14,
            "grace_period_days": 7,
            "ai_addon_monthly_price": Decimal("300.00"),
            "ai_monthly_request_limit": 200,
            "launch_offer_enabled": True,
            "launch_offer_quota": 50,
            "launch_offer_terms": (
                "First 50 Nepal restaurants receive Year 1 launch pricing "
                "(NPR 5,999 for Zentro Order or NPR 11,999 for Zentro POS, before 13% VAT). "
                "From Year 2 onwards, renewal is at the standard annual rate "
                "(NPR 7,999 for Zentro Order or NPR 15,999 for Zentro POS)."
            ),
            "pos_requires_regulatory_approval": True,
            "pos_regulatory_approved": False,
            "pos_regulatory_notice": (
                "Zentro POS computerized billing in Nepal is awaiting IRD software enlistment "
                "and local server compliance confirmation. You can start with Zentro Order "
                "immediately (no tax bills generated), or contact Zentro support for pilot/non-VAT access."
            ),
            "push_yearly_billing": False,
            "yearly_billing_note": "Save up to 17% and waive the NPR 2,000 setup fee on yearly billing.",
            "supported_payment_providers": ["fonepay", "esewa", "bank_transfer"],
            "is_active": True,
        },
    )

    india, _ = MarketPricing.objects.update_or_create(
        market_code="IN",
        defaults={
            "market_name": "India",
            "currency_code": "INR",
            "currency_symbol": "₹",
            "tax_label": "GST",
            "tax_rate_percent": Decimal("18.00"),
            "tax_handled_externally": False,
            "branch_discount_percent": Decimal("40.00"),
            "setup_fee_amount": Decimal("0.00"),
            "setup_fee_waived_on_yearly": True,
            "trial_days": 14,
            "grace_period_days": 7,
            "ai_addon_monthly_price": Decimal("200.00"),
            "ai_monthly_request_limit": 200,
            "launch_offer_enabled": False,
            "launch_offer_quota": 0,
            "pos_requires_regulatory_approval": False,
            "pos_regulatory_approved": True,
            "pos_regulatory_notice": "",
            "push_yearly_billing": True,
            "yearly_billing_note": "Get 2 months free when billed yearly (GST extra).",
            "supported_payment_providers": ["bank_transfer", "dodo_payments", "paddle"],
            "is_active": True,
        },
    )

    intl, _ = MarketPricing.objects.update_or_create(
        market_code="INTL",
        defaults={
            "market_name": "International (Other Countries)",
            "currency_code": "USD",
            "currency_symbol": "US$",
            "tax_label": "Local tax",
            "tax_rate_percent": Decimal("0.00"),
            "tax_handled_externally": True,
            "branch_discount_percent": Decimal("40.00"),
            "setup_fee_amount": Decimal("0.00"),
            "setup_fee_waived_on_yearly": True,
            "trial_days": 14,
            "grace_period_days": 7,
            "ai_addon_monthly_price": Decimal("5.00"),
            "ai_monthly_request_limit": 200,
            "launch_offer_enabled": False,
            "launch_offer_quota": 0,
            "pos_requires_regulatory_approval": False,
            "pos_regulatory_approved": True,
            "pos_regulatory_notice": "",
            "push_yearly_billing": True,
            "yearly_billing_note": (
                "Yearly billing saves 2 months and avoids high per-transaction international "
                "card fees (local tax handled at checkout by Paddle / Dodo Payments)."
            ),
            "supported_payment_providers": ["paddle", "dodo_payments"],
            "is_active": True,
        },
    )

    # 3. Seed PlanPrice rows (exact PDF numbers, pre-tax)
    price_rows = [
        # Nepal — Zentro Order
        (order_plan, nepal, "monthly", Decimal("799.00"), None, False),
        (order_plan, nepal, "quarterly", Decimal("2199.00"), None, False),
        (order_plan, nepal, "yearly", Decimal("7999.00"), Decimal("5999.00"), True),
        # Nepal — Zentro POS
        (pos_plan, nepal, "monthly", Decimal("1599.00"), None, False),
        (pos_plan, nepal, "quarterly", Decimal("4299.00"), None, False),
        (pos_plan, nepal, "yearly", Decimal("15999.00"), Decimal("11999.00"), True),
        # India — Zentro Order
        (order_plan, india, "monthly", Decimal("499.00"), None, False),
        (order_plan, india, "yearly", Decimal("4999.00"), None, True),
        # India — Zentro POS
        (pos_plan, india, "monthly", Decimal("999.00"), None, False),
        (pos_plan, india, "yearly", Decimal("9999.00"), None, True),
        # International — Zentro Order
        (order_plan, intl, "monthly", Decimal("9.00"), None, False),
        (order_plan, intl, "yearly", Decimal("90.00"), None, True),
        # International — Zentro POS
        (pos_plan, intl, "monthly", Decimal("19.00"), None, False),
        (pos_plan, intl, "yearly", Decimal("190.00"), None, True),
    ]
    for plan, market, cycle, amount, launch_amount, recommended in price_rows:
        PlanPrice.objects.update_or_create(
            plan=plan,
            market=market,
            billing_cycle=cycle,
            defaults={
                "amount": amount,
                "launch_year_one_amount": launch_amount,
                "is_recommended": recommended,
                "is_active": True,
            },
        )

    # 4. Safely migrate all existing merchants (preserve live stores on a 30-day active transition)
    now = timezone.now()
    transition_end = now + timedelta(days=30)

    for merchant in MerchantProfile.objects.all():
        if MerchantSubscription.objects.filter(merchant=merchant).exists():
            continue

        cur = (merchant.currency_code or "NPR").upper()
        if cur == "INR":
            mkt = india
        elif cur == "NPR":
            mkt = nepal
        else:
            mkt = intl

        chosen_plan = pos_plan if merchant.pos_enabled else order_plan
        sub = MerchantSubscription.objects.create(
            merchant=merchant,
            plan=chosen_plan,
            market=mkt,
            billing_cycle="yearly",
            status="active",
            current_period_start=now,
            current_period_end=transition_end,
            setup_fee_paid=True,
            ai_addon_enabled=bool(merchant.ai_enabled),
            ai_addon_expires_at=transition_end if merchant.ai_enabled else None,
            ird_pos_override=bool(merchant.pos_enabled and mkt.market_code == "NP"),
            ird_pos_override_reason=(
                "Migrated existing live POS merchant (30-day transition)."
                if (merchant.pos_enabled and mkt.market_code == "NP")
                else ""
            ),
            is_grandfathered=True,
            admin_notes="Migrated safely from pre-subscription account with 30-day transition window.",
        )
        SubscriptionEvent.objects.create(
            subscription=sub,
            merchant=merchant,
            event_type="migrated_existing_merchant",
            summary=(
                f"Migrated existing merchant onto {chosen_plan.name} "
                f"(30-day transition until {transition_end:%Y-%m-%d})."
            ),
            metadata={"pos_enabled_before": bool(merchant.pos_enabled), "ai_enabled_before": bool(merchant.ai_enabled)},
        )


class Migration(migrations.Migration):

    dependencies = [
        ("subscriptions", "0001_initial"),
        ("merchants", "0037_merchantprofile_payment_qrs"),
    ]

    operations = [
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
