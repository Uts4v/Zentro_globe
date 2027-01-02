"""
subscriptions/admin.py

Super Admin subscription management interface built on Django Unfold (/admin/).
"""

from datetime import timedelta

from django.contrib import admin, messages
from django.utils import timezone
from unfold.admin import ModelAdmin as UnfoldModelAdmin, TabularInline

from config.admin import FastAdminMixin

from .entitlements import get_active_staff_count, sync_merchant_flags
from .lifecycle import run_subscription_lifecycle
from .models import (
    MarketPricing,
    MerchantSubscription,
    PlanPrice,
    SubscriptionEvent,
    SubscriptionPayment,
    SubscriptionPlan,
)
from .services import (
    SubscriptionError,
    launch_slots_remaining,
    launch_slots_used,
    reject_payment,
    verify_and_activate_payment,
)


class PlanPriceInline(TabularInline):
    model = PlanPrice
    extra = 0
    fields = ["plan", "billing_cycle", "amount", "launch_year_one_amount", "is_recommended", "is_active"]


@admin.register(SubscriptionPlan)
class SubscriptionPlanAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "name",
        "code",
        "max_staff_logins",
        "allow_bill_generation_printing",
        "allow_pos_order_screen_discounts",
        "allow_cash_shifts_pos_reports",
        "allow_staff_schedule_sync_offline",
        "is_active",
        "display_order",
    ]
    list_editable = ["max_staff_logins", "is_active", "display_order"]
    ordering = ["display_order", "id"]
    fieldsets = (
        ("Plan Identity", {"fields": ("code", "name", "tagline", "description", "display_order", "is_active")}),
        ("Fair-Use Limits", {"fields": ("max_staff_logins", "unlimited_tables", "unlimited_menu_items")}),
        ("Core Features (Order & POS)", {"fields": (
            "allow_qr_app_storefront_orders",
            "allow_menu_pdf_specials",
            "allow_tables_preparation",
            "allow_inventory",
            "allow_analytics_reports_accounts",
            "allow_customers_loyalty_offers",
            "allow_brand_team_settings",
        )}),
        ("POS Features (Zentro POS Only)", {"fields": (
            "allow_bill_generation_printing",
            "allow_pos_order_screen_discounts",
            "allow_cash_shifts_pos_reports",
            "allow_staff_schedule_sync_offline",
        )}),
    )


@admin.register(MarketPricing)
class MarketPricingAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "market_name",
        "market_code",
        "currency_code",
        "tax_summary",
        "branch_discount_percent",
        "setup_fee_amount",
        "ai_addon_monthly_price",
        "ai_monthly_request_limit",
        "launch_slots_status",
        "pos_regulatory_approved",
        "is_active",
    ]
    list_editable = ["pos_regulatory_approved", "is_active"]
    inlines = [PlanPriceInline]
    fieldsets = (
        ("Market & Currency", {"fields": ("market_code", "market_name", "currency_code", "currency_symbol", "is_active")}),
        ("Tax & Fees", {"fields": (
            "tax_label", "tax_rate_percent", "tax_handled_externally",
            "branch_discount_percent", "setup_fee_amount", "setup_fee_waived_on_yearly",
        )}),
        ("Trial, Grace & AI Add-on", {"fields": (
            "trial_days", "grace_period_days",
            "ai_addon_monthly_price", "ai_monthly_request_limit",
        )}),
        ("Launch Offer (First 50 Outlets)", {"fields": (
            "launch_offer_enabled", "launch_offer_quota", "launch_offer_terms",
        )}),
        ("Regulatory / IRD Gate", {"fields": (
            "pos_requires_regulatory_approval", "pos_regulatory_approved", "pos_regulatory_notice",
        )}),
        ("Payment Providers & Yearly Push", {"fields": (
            "push_yearly_billing", "yearly_billing_note", "supported_payment_providers",
        )}),
    )

    @admin.display(description="Tax")
    def tax_summary(self, obj):
        if obj.tax_handled_externally:
            return f"{obj.tax_label} (MoR)"
        return f"{obj.tax_rate_percent}% {obj.tax_label}"

    @admin.display(description="Launch Slots")
    def launch_slots_status(self, obj):
        if not obj.launch_offer_enabled:
            return "—"
        used = launch_slots_used(obj)
        rem = launch_slots_remaining(obj)
        return f"{used}/{obj.launch_offer_quota} used ({rem} left)"


@admin.register(PlanPrice)
class PlanPriceAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "plan",
        "market",
        "billing_cycle",
        "amount",
        "launch_year_one_amount",
        "is_recommended",
        "is_active",
    ]
    list_editable = ["amount", "launch_year_one_amount", "is_recommended", "is_active"]
    list_filter = ["market", "plan", "billing_cycle", "is_active"]
    list_select_related = ["plan", "market"]


@admin.register(MerchantSubscription)
class MerchantSubscriptionAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "merchant",
        "plan",
        "market",
        "billing_cycle",
        "status",
        "staff_usage",
        "ai_addon_enabled",
        "ird_pos_override",
        "launch_offer_slot_number",
        "current_period_end",
        "grace_period_ends_at",
    ]
    list_filter = [
        "status",
        "plan",
        "market",
        "billing_cycle",
        "ai_addon_enabled",
        "ird_pos_override",
        "launch_offer_applied",
        "is_grandfathered",
    ]
    search_fields = ["merchant__business_name", "merchant__slug", "merchant__user__email"]
    list_select_related = ["merchant", "plan", "market", "scheduled_plan"]
    readonly_fields = ["created_at", "updated_at", "last_reminder_stage", "last_reminder_sent_at"]
    actions = [
        "extend_14_days",
        "activate_zentro_order_yearly",
        "activate_zentro_pos_yearly",
        "enable_ird_override",
        "disable_ird_override",
        "enable_ai_addon",
        "disable_ai_addon",
        "suspend_selected",
        "run_lifecycle_sweep",
    ]

    fieldsets = (
        ("Outlet & Plan", {"fields": ("merchant", "plan", "market", "billing_cycle", "status", "is_grandfathered")}),
        ("Dates & Grace", {"fields": (
            "trial_started_at", "trial_ends_at",
            "current_period_start", "current_period_end",
            "grace_period_ends_at", "cancel_at_period_end", "cancelled_at",
        )}),
        ("Discounts, Setup & Launch", {"fields": (
            "branch_discount_override", "setup_fee_paid",
            "launch_offer_applied", "launch_offer_slot_number", "launch_terms_accepted_at",
        )}),
        ("AI Assistant Add-on", {"fields": ("ai_addon_enabled", "ai_addon_expires_at", "ai_monthly_limit_override")}),
        ("Nepal IRD Override", {"fields": ("ird_pos_override", "ird_pos_override_reason")}),
        ("Scheduled Change", {"fields": ("scheduled_plan", "scheduled_billing_cycle")}),
        ("Reminders & Notes", {"fields": ("last_reminder_stage", "last_reminder_sent_at", "admin_notes", "created_at", "updated_at")}),
    )

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        sync_merchant_flags(obj)

    @admin.display(description="Staff")
    def staff_usage(self, obj):
        used = get_active_staff_count(obj.merchant)
        return f"{used} / {obj.plan.max_staff_logins}"

    @admin.action(description="Extend active period / trial by 14 days")
    def extend_14_days(self, request, queryset):
        now = timezone.now()
        for sub in queryset.select_related("merchant", "plan", "market"):
            base = sub.current_period_end if (sub.current_period_end and sub.current_period_end > now) else now
            sub.current_period_end = base + timedelta(days=14)
            if sub.status == MerchantSubscription.STATUS_TRIALING:
                sub.trial_ends_at = sub.current_period_end
            elif sub.status in (MerchantSubscription.STATUS_PAST_DUE, MerchantSubscription.STATUS_SUSPENDED):
                sub.status = MerchantSubscription.STATUS_ACTIVE
            sub.grace_period_ends_at = None
            sub.save()
            sync_merchant_flags(sub)
        self.message_user(request, f"Extended {queryset.count()} subscription(s) by 14 days.", messages.SUCCESS)

    @admin.action(description="Activate Zentro Order (1 year)")
    def activate_zentro_order_yearly(self, request, queryset):
        plan = SubscriptionPlan.objects.get(code=SubscriptionPlan.CODE_ORDER)
        now = timezone.now()
        for sub in queryset.select_related("merchant", "market"):
            sub.plan = plan
            sub.billing_cycle = PlanPrice.CYCLE_YEARLY
            sub.status = MerchantSubscription.STATUS_ACTIVE
            sub.current_period_start = now
            sub.current_period_end = now + timedelta(days=365)
            sub.grace_period_ends_at = None
            sub.setup_fee_paid = True
            sub.save()
            sync_merchant_flags(sub)
        self.message_user(request, f"Activated Zentro Order (Yearly) for {queryset.count()} outlet(s).", messages.SUCCESS)

    @admin.action(description="Activate Zentro POS (1 year + IRD override)")
    def activate_zentro_pos_yearly(self, request, queryset):
        plan = SubscriptionPlan.objects.get(code=SubscriptionPlan.CODE_POS)
        now = timezone.now()
        for sub in queryset.select_related("merchant", "market"):
            sub.plan = plan
            sub.billing_cycle = PlanPrice.CYCLE_YEARLY
            sub.status = MerchantSubscription.STATUS_ACTIVE
            sub.current_period_start = now
            sub.current_period_end = now + timedelta(days=365)
            sub.grace_period_ends_at = None
            sub.setup_fee_paid = True
            sub.ird_pos_override = True
            sub.save()
            sync_merchant_flags(sub)
        self.message_user(request, f"Activated Zentro POS (Yearly) for {queryset.count()} outlet(s).", messages.SUCCESS)

    @admin.action(description="Enable Nepal IRD POS override")
    def enable_ird_override(self, request, queryset):
        for sub in queryset.select_related("merchant", "plan", "market"):
            sub.ird_pos_override = True
            sub.save(update_fields=["ird_pos_override", "updated_at"])
            sync_merchant_flags(sub)
        self.message_user(request, f"IRD POS override enabled for {queryset.count()} outlet(s).", messages.SUCCESS)

    @admin.action(description="Disable Nepal IRD POS override")
    def disable_ird_override(self, request, queryset):
        for sub in queryset.select_related("merchant", "plan", "market"):
            sub.ird_pos_override = False
            sub.save(update_fields=["ird_pos_override", "updated_at"])
            sync_merchant_flags(sub)
        self.message_user(request, f"IRD POS override disabled for {queryset.count()} outlet(s).", messages.WARNING)

    @admin.action(description="Enable AI Assistant add-on")
    def enable_ai_addon(self, request, queryset):
        for sub in queryset.select_related("merchant", "plan", "market"):
            sub.ai_addon_enabled = True
            sub.ai_addon_expires_at = sub.current_period_end
            sub.save(update_fields=["ai_addon_enabled", "ai_addon_expires_at", "updated_at"])
            sync_merchant_flags(sub)
        self.message_user(request, f"AI Assistant enabled for {queryset.count()} outlet(s).", messages.SUCCESS)

    @admin.action(description="Disable AI Assistant add-on")
    def disable_ai_addon(self, request, queryset):
        for sub in queryset.select_related("merchant", "plan", "market"):
            sub.ai_addon_enabled = False
            sub.save(update_fields=["ai_addon_enabled", "updated_at"])
            sync_merchant_flags(sub)
        self.message_user(request, f"AI Assistant disabled for {queryset.count()} outlet(s).", messages.WARNING)

    @admin.action(description="Suspend selected (soft-lock)")
    def suspend_selected(self, request, queryset):
        for sub in queryset.select_related("merchant", "plan", "market"):
            sub.status = MerchantSubscription.STATUS_SUSPENDED
            sub.save(update_fields=["status", "updated_at"])
            sync_merchant_flags(sub)
        self.message_user(request, f"Suspended {queryset.count()} outlet(s).", messages.WARNING)

    @admin.action(description="Run renewal reminders & expiry lifecycle sweep")
    def run_lifecycle_sweep(self, request, queryset):
        stats = run_subscription_lifecycle()
        self.message_user(
            request,
            f"Lifecycle sweep complete: checked={stats['checked']}, reminders={stats['reminders_sent']}, "
            f"entered_grace={stats['entered_grace']}, suspended={stats['suspended']}.",
            messages.INFO,
        )


@admin.register(SubscriptionPayment)
class SubscriptionPaymentAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "invoice_number",
        "merchant",
        "target_plan",
        "target_billing_cycle",
        "provider",
        "currency_code",
        "total_amount",
        "status",
        "external_reference",
        "verified_at",
        "created_at",
    ]
    list_filter = ["status", "provider", "market", "target_plan", "payment_type", "created_at"]
    search_fields = ["invoice_number", "merchant__business_name", "external_reference"]
    list_select_related = ["merchant", "target_plan", "market", "verified_by"]
    readonly_fields = [
        "id", "invoice_number", "created_at", "updated_at", "verified_by", "verified_at",
        "base_plan_amount", "branch_discount_amount", "launch_discount_amount",
        "setup_fee_amount", "ai_addon_amount", "proration_credit_amount",
        "subtotal_amount", "tax_amount", "total_amount",
    ]
    actions = ["verify_selected_payments", "reject_selected_payments"]

    @admin.action(description="Verify & Activate selected payments")
    def verify_selected_payments(self, request, queryset):
        ok = 0
        for payment in queryset:
            try:
                verify_and_activate_payment(payment, verified_by=request.user)
                ok += 1
            except SubscriptionError as exc:
                self.message_user(request, f"{payment.invoice_number}: {exc.message}", messages.ERROR)
        if ok:
            self.message_user(request, f"Verified and activated {ok} payment(s).", messages.SUCCESS)

    @admin.action(description="Reject selected payments")
    def reject_selected_payments(self, request, queryset):
        ok = 0
        for payment in queryset:
            try:
                reject_payment(payment, reason="Rejected during admin verification.", rejected_by=request.user)
                ok += 1
            except SubscriptionError as exc:
                self.message_user(request, f"{payment.invoice_number}: {exc.message}", messages.ERROR)
        if ok:
            self.message_user(request, f"Rejected {ok} payment(s).", messages.WARNING)


@admin.register(SubscriptionEvent)
class SubscriptionEventAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["created_at", "merchant", "event_type", "summary", "actor"]
    list_filter = ["event_type", "created_at"]
    search_fields = ["merchant__business_name", "summary"]
    list_select_related = ["merchant", "actor"]
    readonly_fields = ["subscription", "merchant", "actor", "event_type", "summary", "metadata", "created_at"]
