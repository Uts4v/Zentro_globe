"""
subscriptions/models.py

Database-driven subscription plans, market pricing, merchant subscriptions,
payment verification / gateway records, and immutable audit events.

Source of truth: "Zentro subscription plans: Nepal and international" (2 Jan 2027).
All prices, taxes, discounts, fees, launch quotas, and AI usage limits live in
these tables so Super Admin can adjust them without code changes.
"""

from __future__ import annotations

import secrets
import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone


def _generate_invoice_number() -> str:
    now = timezone.now()
    suffix = secrets.token_hex(3).upper()
    return f"ZNT-{now.strftime('%Y%m')}-{suffix}"


class SubscriptionPlan(models.Model):
    """Commercial plan definition (Zentro Order vs Zentro POS)."""

    CODE_ORDER = "zentro_order"
    CODE_POS = "zentro_pos"

    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=100)
    tagline = models.CharField(max_length=200, blank=True, default="")
    description = models.TextField(blank=True, default="")
    display_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    # Fair-use limits (0 = unlimited)
    max_staff_logins = models.PositiveIntegerField(
        default=5,
        help_text="Maximum active staff logins per outlet (Order=5, POS=15, 0=unlimited).",
    )
    unlimited_tables = models.BooleanField(default=True)
    unlimited_menu_items = models.BooleanField(default=True)

    # Exact feature matrix from the Zentro Subscription Plans PDF
    allow_qr_app_storefront_orders = models.BooleanField(
        default=True,
        help_text="QR, app and storefront orders, accept or reject.",
    )
    allow_menu_pdf_specials = models.BooleanField(
        default=True,
        help_text="Menu, PDF menu, Today's Special.",
    )
    allow_tables_preparation = models.BooleanField(
        default=True,
        help_text="Tables and areas, Preparation (KDS).",
    )
    allow_inventory = models.BooleanField(
        default=True,
        help_text="Inventory management.",
    )
    allow_analytics_reports_accounts = models.BooleanField(
        default=True,
        help_text="Analytics, Reports, Accounts.",
    )
    allow_customers_loyalty_offers = models.BooleanField(
        default=True,
        help_text="Customers, Loyalty, Offers, Redeem.",
    )
    allow_brand_team_settings = models.BooleanField(
        default=True,
        help_text="Brand and branches, Team, Settings.",
    )

    # POS-tier capabilities
    allow_bill_generation_printing = models.BooleanField(
        default=False,
        help_text="Bill generation and receipt printing.",
    )
    allow_pos_order_screen_discounts = models.BooleanField(
        default=False,
        help_text="POS order screen, unpaid bills, discounts.",
    )
    allow_cash_shifts_pos_reports = models.BooleanField(
        default=False,
        help_text="Cash in and out, POS accounts and reports.",
    )
    allow_staff_schedule_sync_offline = models.BooleanField(
        default=False,
        help_text="Staff schedule, sync conflicts, offline billing.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "subscription_plans"
        ordering = ["display_order", "id"]

    def __str__(self):
        return f"{self.name} ({self.code})"

    @property
    def includes_pos(self) -> bool:
        return bool(
            self.allow_bill_generation_printing
            or self.allow_pos_order_screen_discounts
            or self.allow_cash_shifts_pos_reports
            or self.allow_staff_schedule_sync_offline
        )

    def feature_dict(self) -> dict[str, bool]:
        return {
            "qr_app_storefront_orders": self.allow_qr_app_storefront_orders,
            "menu_pdf_specials": self.allow_menu_pdf_specials,
            "tables_preparation": self.allow_tables_preparation,
            "inventory": self.allow_inventory,
            "analytics_reports_accounts": self.allow_analytics_reports_accounts,
            "customers_loyalty_offers": self.allow_customers_loyalty_offers,
            "brand_team_settings": self.allow_brand_team_settings,
            "bill_generation_printing": self.allow_bill_generation_printing,
            "pos_order_screen_discounts": self.allow_pos_order_screen_discounts,
            "cash_shifts_pos_reports": self.allow_cash_shifts_pos_reports,
            "staff_schedule_sync_offline": self.allow_staff_schedule_sync_offline,
            "pos_billing": self.includes_pos,
        }


class MarketPricing(models.Model):
    """Country / regional pricing rules, tax, setup fees, branch discounts, launch quota and IRD gate."""

    MARKET_NEPAL = "NP"
    MARKET_INDIA = "IN"
    MARKET_INTERNATIONAL = "INTL"

    market_code = models.CharField(max_length=12, unique=True)
    market_name = models.CharField(max_length=80)
    currency_code = models.CharField(max_length=3, default="NPR")
    currency_symbol = models.CharField(max_length=8, default="NPR")

    # Tax configuration (prices are always stored before tax)
    tax_label = models.CharField(max_length=40, default="VAT")
    tax_rate_percent = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("13.00"),
        help_text="Tax added on top of pre-tax price (Nepal 13% VAT, India 18% GST, INTL 0% MoR).",
    )
    tax_handled_externally = models.BooleanField(
        default=False,
        help_text="True when local tax is calculated & collected by a Merchant of Record (Paddle/Dodo).",
    )

    # Second+ branch discount (40% off => branch pays 60%)
    branch_discount_percent = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("40.00"),
        help_text="Discount percent for 2nd and subsequent branches (40% => pays 60%).",
    )

    # Setup fee (NPR 2,000 for monthly/3-month; free on yearly)
    setup_fee_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00"),
        help_text="One-time onboarding/printer setup fee for non-yearly plans.",
    )
    setup_fee_waived_on_yearly = models.BooleanField(default=True)

    # Trial & Grace
    trial_days = models.PositiveSmallIntegerField(default=14)
    grace_period_days = models.PositiveSmallIntegerField(default=7)

    # Optional AI Assistant add-on
    ai_addon_monthly_price = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("300.00"),
        help_text="Extra monthly charge for the AI assistant add-on (pre-tax).",
    )
    ai_monthly_request_limit = models.PositiveIntegerField(
        default=200,
        help_text="Monthly AI request cap per outlet to protect inference margin.",
    )

    # Launch offer (e.g., first 50 Nepal restaurants get Year 1 discount)
    launch_offer_enabled = models.BooleanField(default=False)
    launch_offer_quota = models.PositiveIntegerField(
        default=50,
        help_text="Maximum number of outlets eligible for Year 1 launch pricing in this market.",
    )
    launch_offer_terms = models.TextField(
        blank=True,
        default=(
            "Launch discount applies to Year 1 only for the first 50 outlets. "
            "From Year 2 onwards, your subscription renews at the standard annual rate."
        ),
    )

    # Regulatory / IRD gate for POS billing
    pos_requires_regulatory_approval = models.BooleanField(
        default=False,
        help_text="When True, Zentro POS self-serve checkout requires regulatory approval (e.g. Nepal IRD).",
    )
    pos_regulatory_approved = models.BooleanField(
        default=True,
        help_text="Flip to True once IRD/local billing approval is complete for this market.",
    )
    pos_regulatory_notice = models.TextField(
        blank=True,
        default="",
        help_text="Shown to merchants when POS billing is gated by pending regulatory approval.",
    )

    # Checkout UX & Payment Providers
    push_yearly_billing = models.BooleanField(
        default=False,
        help_text="Highlight yearly billing to minimize card fee overhead (e.g. international 5% + 50c).",
    )
    yearly_billing_note = models.CharField(
        max_length=255,
        blank=True,
        default="",
    )
    supported_payment_providers = models.JSONField(
        default=list,
        blank=True,
        help_text='Ordered list of provider keys, e.g. ["fonepay", "esewa", "bank_transfer"].',
    )

    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "subscription_market_pricing"
        ordering = ["id"]
        verbose_name = "Market Pricing & Rules"
        verbose_name_plural = "Market Pricing & Rules"

    def __str__(self):
        return f"{self.market_name} ({self.market_code} · {self.currency_code})"

    @property
    def pos_self_serve_allowed(self) -> bool:
        if not self.pos_requires_regulatory_approval:
            return True
        return bool(self.pos_regulatory_approved)


class PlanPrice(models.Model):
    """Per-plan, per-market, per-billing-cycle price entry (pre-tax)."""

    CYCLE_MONTHLY = "monthly"
    CYCLE_QUARTERLY = "quarterly"
    CYCLE_YEARLY = "yearly"
    CYCLE_CHOICES = [
        (CYCLE_MONTHLY, "Monthly"),
        (CYCLE_QUARTERLY, "3 Months"),
        (CYCLE_YEARLY, "Yearly"),
    ]
    CYCLE_MONTHS = {
        CYCLE_MONTHLY: 1,
        CYCLE_QUARTERLY: 3,
        CYCLE_YEARLY: 12,
    }
    CYCLE_DAYS = {
        CYCLE_MONTHLY: 30,
        CYCLE_QUARTERLY: 90,
        CYCLE_YEARLY: 365,
    }

    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.CASCADE,
        related_name="prices",
    )
    market = models.ForeignKey(
        MarketPricing,
        on_delete=models.CASCADE,
        related_name="plan_prices",
    )
    billing_cycle = models.CharField(max_length=16, choices=CYCLE_CHOICES)
    amount = models.DecimalField(
        max_digits=10, decimal_places=2,
        help_text="Standard pre-tax price for this billing cycle.",
    )
    launch_year_one_amount = models.DecimalField(
        max_digits=10, decimal_places=2,
        null=True, blank=True,
        help_text="Optional Year-1 launch discount price (pre-tax) for eligible early outlets.",
    )
    is_recommended = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "subscription_plan_prices"
        unique_together = [("plan", "market", "billing_cycle")]
        ordering = ["market_id", "plan__display_order", "billing_cycle"]

    def __str__(self):
        return f"{self.plan.name} · {self.market.market_code} · {self.billing_cycle} = {self.market.currency_code} {self.amount}"

    @property
    def cycle_months(self) -> int:
        return self.CYCLE_MONTHS.get(self.billing_cycle, 1)

    @property
    def cycle_days(self) -> int:
        return self.CYCLE_DAYS.get(self.billing_cycle, 30)


class MerchantSubscription(models.Model):
    """Per-outlet subscription state for a MerchantProfile."""

    STATUS_TRIALING = "trialing"
    STATUS_ACTIVE = "active"
    STATUS_PAST_DUE = "past_due"
    STATUS_SUSPENDED = "suspended"
    STATUS_CANCELLED = "cancelled"
    STATUS_CHOICES = [
        (STATUS_TRIALING, "Free Trial (14 Days)"),
        (STATUS_ACTIVE, "Active"),
        (STATUS_PAST_DUE, "Past Due (7-Day Grace)"),
        (STATUS_SUSPENDED, "Suspended (Limited)"),
        (STATUS_CANCELLED, "Cancelled"),
    ]

    merchant = models.OneToOneField(
        "merchants.MerchantProfile",
        on_delete=models.CASCADE,
        related_name="subscription",
    )
    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.PROTECT,
        related_name="subscriptions",
    )
    market = models.ForeignKey(
        MarketPricing,
        on_delete=models.PROTECT,
        related_name="subscriptions",
    )
    billing_cycle = models.CharField(
        max_length=16,
        choices=PlanPrice.CYCLE_CHOICES,
        default=PlanPrice.CYCLE_YEARLY,
    )
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_TRIALING,
        db_index=True,
    )

    # Period & trial timestamps
    trial_started_at = models.DateTimeField(null=True, blank=True)
    trial_ends_at = models.DateTimeField(null=True, blank=True, db_index=True)
    current_period_start = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True, db_index=True)
    grace_period_ends_at = models.DateTimeField(null=True, blank=True, db_index=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_at_period_end = models.BooleanField(default=False)

    # Commercial flags
    branch_discount_override = models.BooleanField(
        null=True, blank=True,
        help_text="Leave blank to auto-detect 2nd+ branches via Brand; True/False forces override.",
    )
    setup_fee_paid = models.BooleanField(
        default=False,
        help_text="True once onboarding setup fee was paid or waived on a yearly plan.",
    )
    launch_offer_applied = models.BooleanField(
        default=False,
        help_text="True if this outlet claimed one of the Year-1 launch discount slots.",
    )
    launch_offer_slot_number = models.PositiveIntegerField(null=True, blank=True)
    launch_terms_accepted_at = models.DateTimeField(null=True, blank=True)

    # Optional AI Assistant add-on
    ai_addon_enabled = models.BooleanField(default=False)
    ai_addon_expires_at = models.DateTimeField(null=True, blank=True)
    ai_monthly_limit_override = models.PositiveIntegerField(
        null=True, blank=True,
        help_text="Optional custom monthly AI request cap for this outlet.",
    )

    # IRD / regulatory per-outlet override (Super Admin only)
    ird_pos_override = models.BooleanField(
        default=False,
        help_text="Super Admin override: allow Zentro POS for this outlet even while Nepal IRD gate is active.",
    )
    ird_pos_override_reason = models.CharField(max_length=255, blank=True, default="")

    # Scheduled downgrade / next-cycle change
    scheduled_plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="scheduled_subscriptions",
    )
    scheduled_billing_cycle = models.CharField(
        max_length=16,
        choices=PlanPrice.CYCLE_CHOICES,
        blank=True,
        default="",
    )

    # Migration & reminder tracking
    is_grandfathered = models.BooleanField(
        default=False,
        help_text="Marks existing merchants migrated safely into the subscription system.",
    )
    last_reminder_stage = models.CharField(max_length=32, blank=True, default="")
    last_reminder_sent_at = models.DateTimeField(null=True, blank=True)
    admin_notes = models.TextField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "merchant_subscriptions"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "current_period_end"]),
            models.Index(fields=["status", "trial_ends_at"]),
            models.Index(fields=["status", "grace_period_ends_at"]),
        ]

    def __str__(self):
        return f"{self.merchant.business_name} — {self.plan.name} [{self.status}]"

    @property
    def active_end_date(self):
        if self.status == self.STATUS_TRIALING:
            return self.trial_ends_at
        return self.current_period_end


class SubscriptionPayment(models.Model):
    """Invoice & payment verification record for Nepal manual methods and international MoR gateways."""

    TYPE_INITIAL = "initial"
    TYPE_RENEWAL = "renewal"
    TYPE_UPGRADE = "upgrade"
    TYPE_AI_ADDON = "ai_addon"
    TYPE_ADMIN_GRANT = "admin_grant"
    TYPE_CHOICES = [
        (TYPE_INITIAL, "Initial Subscription"),
        (TYPE_RENEWAL, "Renewal"),
        (TYPE_UPGRADE, "Plan Upgrade"),
        (TYPE_AI_ADDON, "AI Assistant Add-on"),
        (TYPE_ADMIN_GRANT, "Admin Grant / Adjustment"),
    ]

    PROVIDER_FONEPAY = "fonepay"
    PROVIDER_ESEWA = "esewa"
    PROVIDER_BANK = "bank_transfer"
    PROVIDER_PADDLE = "paddle"
    PROVIDER_DODO = "dodo_payments"
    PROVIDER_ADMIN = "admin_manual"
    PROVIDER_CHOICES = [
        (PROVIDER_FONEPAY, "Fonepay"),
        (PROVIDER_ESEWA, "eSewa"),
        (PROVIDER_BANK, "Bank Transfer"),
        (PROVIDER_PADDLE, "Paddle (MoR)"),
        (PROVIDER_DODO, "Dodo Payments (MoR)"),
        (PROVIDER_ADMIN, "Admin Manual"),
    ]

    STATUS_PENDING = "pending"
    STATUS_SUBMITTED = "submitted"
    STATUS_VERIFIED = "verified"
    STATUS_REJECTED = "rejected"
    STATUS_REFUNDED = "refunded"
    STATUS_EXPIRED = "expired"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending Payment"),
        (STATUS_SUBMITTED, "Submitted (Awaiting Verification)"),
        (STATUS_VERIFIED, "Verified & Paid"),
        (STATUS_REJECTED, "Rejected"),
        (STATUS_REFUNDED, "Refunded"),
        (STATUS_EXPIRED, "Expired"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    invoice_number = models.CharField(
        max_length=40, unique=True, default=_generate_invoice_number, db_index=True,
    )
    subscription = models.ForeignKey(
        MerchantSubscription,
        on_delete=models.CASCADE,
        related_name="payments",
    )
    merchant = models.ForeignKey(
        "merchants.MerchantProfile",
        on_delete=models.CASCADE,
        related_name="subscription_payments",
    )
    target_plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    market = models.ForeignKey(
        MarketPricing,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    target_billing_cycle = models.CharField(max_length=16, choices=PlanPrice.CYCLE_CHOICES)
    include_ai_addon = models.BooleanField(default=False)
    payment_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default=TYPE_RENEWAL)
    provider = models.CharField(max_length=24, choices=PROVIDER_CHOICES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True)

    # Immutable pricing snapshot at invoice creation
    currency_code = models.CharField(max_length=3, default="NPR")
    base_plan_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    branch_discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    launch_discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    setup_fee_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    ai_addon_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    proration_credit_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    subtotal_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    tax_label = models.CharField(max_length=40, default="VAT")
    tax_rate_percent = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("0.00"))
    tax_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))

    apply_launch_offer = models.BooleanField(default=False)
    launch_terms_acknowledged = models.BooleanField(default=False)

    # Payment reference & verification
    external_reference = models.CharField(max_length=160, blank=True, default="", db_index=True)
    proof_url = models.URLField(blank=True, default="")
    payer_note = models.TextField(blank=True, default="")
    provider_checkout_url = models.URLField(blank=True, default="")
    provider_payload = models.JSONField(default=dict, blank=True)

    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="verified_subscription_payments",
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "subscription_payments"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["merchant", "-created_at"]),
            models.Index(fields=["status", "-created_at"]),
        ]

    def __str__(self):
        return f"{self.invoice_number} · {self.merchant.business_name} · {self.currency_code} {self.total_amount} [{self.status}]"


class SubscriptionEvent(models.Model):
    """Immutable audit log for every subscription lifecycle action."""

    subscription = models.ForeignKey(
        MerchantSubscription,
        on_delete=models.CASCADE,
        related_name="events",
    )
    merchant = models.ForeignKey(
        "merchants.MerchantProfile",
        on_delete=models.CASCADE,
        related_name="subscription_events",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
    )
    event_type = models.CharField(max_length=40, db_index=True)
    summary = models.CharField(max_length=255)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "subscription_events"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["merchant", "-created_at"]),
            models.Index(fields=["event_type", "-created_at"]),
        ]

    def __str__(self):
        return f"{self.event_type} · {self.merchant.business_name} @ {self.created_at:%Y-%m-%d %H:%M}"
