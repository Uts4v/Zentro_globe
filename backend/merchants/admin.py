# merchants/admin.py
from django.contrib import admin, messages
from unfold.admin import ModelAdmin as UnfoldModelAdmin
from unfold.decorators import action
from django.utils.html import format_html

from .models import (
    Brand,
    BrandInvitation,
    MerchantCategory,
    MerchantProfile,
    MenuItem,
    MerchantTable,
    MenuCategory,
    TableArea,
)
from config.admin import FastAdminMixin, activate_selected, deactivate_selected


@admin.register(MerchantProfile)
class MerchantProfileAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "business_name",
        "slug",
        "phone",
        "owner_email",
        "approval_status",
        "tax_policy",
        "is_open",
        "pos_enabled",
        "offline_pos_enabled",
        "onboarding_complete",
        "table_ordering_enabled",
        "created_at",
    ]
    list_display_links = ["business_name"]
    list_editable = [
        "is_open",
        "pos_enabled",
        "offline_pos_enabled",
    ]
    list_filter = ["is_approved", "tax_policy", "is_open", "pos_enabled", "onboarding_complete", "table_ordering_enabled", "created_at"]
    search_fields = ["business_name", "slug", "phone", "address", "user__email"]
    prepopulated_fields = {"slug": ("business_name",)}
    readonly_fields = ["qr_code", "created_at", "updated_at"]
    actions = [
        "approve_merchants", "unapprove_merchants", "enable_subscription", "disable_subscription",
        "enable_pos", "disable_pos", "open_stores", "close_stores",
        "set_tax_policy_exclusive", "set_tax_policy_inclusive",
    ]
    list_select_related = ["user", "primary_category", "brand"]

    fieldsets = (
        ("Business", {"fields": ("user", "business_name", "slug", "brand", "business_type", "primary_category", "description", "phone", "address", "city", "area")}),
        ("Tax & Pricing", {"fields": (
            "tax_policy", "tax_enabled", "tax_components", "gst_number",
            "service_charge_percent", "service_charge_dine_in_only",
            "currency_code", "currency_symbol",
        )}),
        ("Branding", {"fields": ("logo_url", "banner_url", "store_theme_color", "card_text_color", "card_background_image", "qr_code")}),
        ("Status / Subscription", {"fields": ("is_approved", "onboarding_complete", "is_open")}),
        ("POS Features", {"fields": (
            "pos_enabled", "offline_pos_enabled", "credit_accounts_enabled", "discounts_enabled",
            "shift_management_enabled", "receipt_printing_enabled", "notification_sound_enabled",
            "free_items_enabled", "table_ordering_enabled",
        )}),
        ("Ordering options", {"fields": ("allow_pickup", "allow_delivery", "allow_dine_in", "allow_point_transfer")}),
        ("Location", {"fields": ("latitude", "longitude")}),
        ("Meta", {"fields": ("created_at", "updated_at")}),
    )

    @admin.display(description="Owner", ordering="user__email")
    def owner_email(self, obj):
        return obj.user.email if obj.user_id else "-"

    @admin.display(description="Approved", ordering="is_approved", boolean=True)
    def approval_status(self, obj):
        return obj.is_approved

    @admin.action(description="Approve selected merchants")
    def approve_merchants(self, request, queryset):
        n = queryset.update(is_approved=True)
        self.message_user(request, f"{n} merchant(s) approved.", messages.SUCCESS)

    @admin.action(description="Unapprove selected merchants")
    def unapprove_merchants(self, request, queryset):
        n = queryset.update(is_approved=False)
        self.message_user(request, f"{n} merchant(s) unapproved.", messages.WARNING)

    @admin.action(description="Enable POS for selected")
    def enable_pos(self, request, queryset):
        n = queryset.update(pos_enabled=True)
        self.message_user(request, f"POS enabled for {n} merchant(s).", messages.SUCCESS)

    @admin.action(description="Disable POS for selected")
    def disable_pos(self, request, queryset):
        n = queryset.update(pos_enabled=False)
        self.message_user(request, f"POS disabled for {n} merchant(s).", messages.WARNING)

    @admin.action(description="Mark stores OPEN")
    def open_stores(self, request, queryset):
        n = queryset.update(is_open=True)
        self.message_user(request, f"{n} store(s) marked open.", messages.SUCCESS)

    @admin.action(description="Mark stores CLOSED")
    def close_stores(self, request, queryset):
        n = queryset.update(is_open=False)
        self.message_user(request, f"{n} store(s) marked closed.", messages.WARNING)

    @admin.action(description="Enable subscription / activate merchant")
    def enable_subscription(self, request, queryset):
        n = queryset.update(is_approved=True, is_open=True)
        self.message_user(request, f"{n} merchant(s) enabled (approved + open).", messages.SUCCESS)

    @admin.action(description="Disable subscription / deactivate merchant")
    def disable_subscription(self, request, queryset):
        n = queryset.update(is_approved=False, is_open=False, pos_enabled=False)
        self.message_user(request, f"{n} merchant(s) disabled (unapproved, closed, POS off).", messages.WARNING)

    @admin.action(description="Set tax policy to Exclusive (tax after discount)")
    def set_tax_policy_exclusive(self, request, queryset):
        n = queryset.update(tax_policy="exclusive")
        self.message_user(request, f"{n} merchant(s) switched to Exclusive tax policy.", messages.SUCCESS)

    @admin.action(description="Set tax policy to Inclusive (prices include tax)")
    def set_tax_policy_inclusive(self, request, queryset):
        n = queryset.update(tax_policy="inclusive")
        self.message_user(request, f"{n} merchant(s) switched to Inclusive tax policy.", messages.SUCCESS)


@admin.register(Brand)
class BrandAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["name", "slug", "owner_email", "created_at"]
    search_fields = ["name", "slug", "owner__email"]
    prepopulated_fields = {"slug": ("name",)}
    readonly_fields = ["created_at", "updated_at"]
    list_select_related = ["owner"]

    fieldsets = (
        ("Brand", {"fields": ("owner", "name", "slug", "description")}),
        ("Branding", {"fields": ("logo_url", "banner_url", "theme_color")}),
        ("Meta", {"fields": ("created_at", "updated_at")}),
    )

    @admin.display(description="Owner", ordering="owner__email")
    def owner_email(self, obj):
        return obj.owner.email if obj.owner_id else "-"


@admin.register(BrandInvitation)
class BrandInvitationAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["brand", "merchant", "status", "invited_by", "created_at", "responded_at"]
    list_filter = ["status", "created_at"]
    search_fields = ["brand__name", "merchant__business_name", "invited_by__email"]
    readonly_fields = ["created_at", "updated_at", "responded_at"]
    list_select_related = ["brand", "merchant", "invited_by"]


@admin.register(MenuItem)
class MenuItemAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "name",
        "merchant",
        "category",
        "price",
        "is_available",
        "is_featured",
        "points_per_item",
    ]
    list_editable = ["price", "is_available", "is_featured"]
    list_filter = ["is_available", "is_featured", "category"]
    search_fields = ["name", "merchant__business_name"]
    list_select_related = ["merchant", "category"]
    actions = [activate_selected, deactivate_selected]

    def get_actions(self, request):
        actions = super().get_actions(request)
        # MenuItem has no is_active field; remove toggle actions if present
        actions.pop("set_is_active_true", None)
        actions.pop("set_is_active_false", None)
        return actions

    @admin.action(description="Mark available")
    def mark_available(self, request, queryset):
        n = queryset.update(is_available=True)
        self.message_user(request, f"{n} item(s) marked available.", messages.SUCCESS)

    @admin.action(description="Mark unavailable")
    def mark_unavailable(self, request, queryset):
        n = queryset.update(is_available=False)
        self.message_user(request, f"{n} item(s) marked unavailable.", messages.WARNING)

    actions = ["mark_available", "mark_unavailable"]


@admin.register(MenuCategory)
class MenuCategoryAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["name", "merchant", "display_order", "is_active"]
    list_editable = ["display_order", "is_active"]
    list_filter = ["is_active"]
    search_fields = ["name", "merchant__business_name"]
    list_select_related = ["merchant"]
    actions = [activate_selected, deactivate_selected]


@admin.register(MerchantTable)
class MerchantTableAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "name", "merchant", "table_number", "public_token",
        "is_active", "created_at",
    ]
    list_display_links = ["name"]
    list_editable = ["is_active"]
    list_filter = ["is_active", "merchant"]
    search_fields = ["name", "merchant__business_name", "public_token"]
    readonly_fields = ["public_token", "created_at", "updated_at"]
    list_select_related = ["merchant"]
    actions = [activate_selected, deactivate_selected]


@admin.register(TableArea)
class TableAreaAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["name", "merchant", "display_order", "is_active"]
    list_editable = ["display_order", "is_active"]
    list_filter = ["is_active"]
    search_fields = ["name", "merchant__business_name"]
    list_select_related = ["merchant"]
    actions = [activate_selected, deactivate_selected]


@admin.register(MerchantCategory)
class MerchantCategoryAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ("name", "slug", "parent", "display_order", "is_active")
    list_editable = ("display_order", "is_active")
    list_filter = ("is_active", "parent")
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}
    list_select_related = ["parent"]
    actions = [activate_selected, deactivate_selected]
