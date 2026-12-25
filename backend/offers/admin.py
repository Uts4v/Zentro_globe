from django.contrib import admin, messages
from unfold.admin import ModelAdmin, StackedInline, TabularInline

from .models import (
    PromotionBenefit,
    PromotionCampaign,
    PromotionCondition,
    PromotionDailyStats,
    PromotionTarget,
    VoucherClaim,
    VoucherRedemption,
)
from config.admin import FastAdminMixin, activate_selected, deactivate_selected


class BenefitInline(StackedInline):
    model = PromotionBenefit
    extra = 0


class ConditionInline(TabularInline):
    model = PromotionCondition
    extra = 0


class TargetInline(TabularInline):
    model = PromotionTarget
    extra = 0
    raw_id_fields = ("menu_item", "category", "option")


@admin.register(PromotionCampaign)
class PromotionCampaignAdmin(FastAdminMixin, ModelAdmin):
    list_display = ("title", "merchant", "status", "visibility", "claims_count", "redemptions_count",
                    "is_hidden_by_admin", "ends_at")
    list_display_links = ("title",)
    list_filter = ("status", "visibility", "is_hidden_by_admin", "created_at")
    search_fields = ("title", "merchant__business_name")
    list_editable = ("is_hidden_by_admin",)
    readonly_fields = ("claims_count", "reserved_count", "redemptions_count", "link_token", "version",
                       "published_at", "created_at", "updated_at")
    list_select_related = ("merchant",)
    inlines = [BenefitInline, ConditionInline, TargetInline]
    actions = ["hide_campaigns", "unhide_campaigns"]

    @admin.action(description="Hide selected campaigns (admin)")
    def hide_campaigns(self, request, queryset):
        n = queryset.update(is_hidden_by_admin=True)
        self.message_user(request, f"{n} campaign(s) hidden.", messages.WARNING)

    @admin.action(description="Unhide selected campaigns")
    def unhide_campaigns(self, request, queryset):
        n = queryset.update(is_hidden_by_admin=False)
        self.message_user(request, f"{n} campaign(s) unhidden.", messages.SUCCESS)


@admin.register(VoucherClaim)
class VoucherClaimAdmin(FastAdminMixin, ModelAdmin):
    list_display = ("display_code", "campaign", "customer", "status", "uses_count", "uses_allowed",
                    "expires_at", "claimed_at")
    list_display_links = ("display_code",)
    list_filter = ("status", "source")
    search_fields = ("code", "campaign__title", "customer__full_name", "customer__user__email")
    readonly_fields = ("code", "qr_token", "claimed_at", "updated_at")
    raw_id_fields = ("campaign", "customer", "merchant", "reserved_order")
    list_select_related = ("campaign", "customer", "merchant")


@admin.register(VoucherRedemption)
class VoucherRedemptionAdmin(FastAdminMixin, ModelAdmin):
    list_display = ("id", "campaign", "merchant", "customer", "channel", "status", "discount_amount", "created_at")
    list_filter = ("status", "channel")
    search_fields = ("campaign__title", "merchant__business_name", "customer__full_name")
    raw_id_fields = ("claim", "campaign", "merchant", "customer", "order", "redeemed_by_worker", "redeemed_by_user")
    readonly_fields = [f.name for f in VoucherRedemption._meta.fields]
    list_select_related = ("campaign", "merchant", "customer")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(PromotionDailyStats)
class PromotionDailyStatsAdmin(FastAdminMixin, ModelAdmin):
    list_display = ("campaign", "date", "views", "claims", "redemptions", "voids", "discount_total", "sales_total")
    list_filter = ("date",)
    search_fields = ("campaign__title",)
    list_select_related = ("campaign",)

    def has_add_permission(self, request):
        return False
