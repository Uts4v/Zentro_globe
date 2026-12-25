"""
loyalty/admin.py
"""

from django.contrib import admin
from unfold.admin import ModelAdmin as UnfoldModelAdmin

from .models import (
    LoyaltyRules,
    Mission,
    CustomerMission,
    Reward,
    Redemption,
    CustomerMerchantProfile,
    CustomerMerchantWallet,
    MerchantPunchCard,
    CustomerPunchCard,
    PunchCardEvent,
    PointTransaction,
    MembershipQrToken,
    MerchantMembershipCardDesign,
)
from config.admin import FastAdminMixin, activate_selected, deactivate_selected


@admin.register(CustomerMerchantProfile)
class CustomerMerchantProfileAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["customer", "merchant", "status", "joined_at"]
    list_filter = ["status"]
    search_fields = ["customer__full_name", "merchant__business_name", "customer__user__email"]
    list_select_related = ["customer", "merchant"]


@admin.register(CustomerMerchantWallet)
class CustomerMerchantWalletAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "customer",
        "merchant",
        "points_balance",
        "lifetime_points",
        "tier_level",
        "order_count",
        "streak_days",
    ]
    list_filter = ["tier_level"]
    search_fields = ["customer__full_name", "merchant__business_name"]
    list_select_related = ["customer", "merchant"]


@admin.register(LoyaltyRules)
class LoyaltyRulesAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["merchant", "points_per_npr", "streak_multiplier", "welcome_bonus", "updated_at"]
    search_fields = ["merchant__business_name"]
    readonly_fields = ["updated_at"]
    list_select_related = ["merchant"]


@admin.register(MerchantPunchCard)
class MerchantPunchCardAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["name", "merchant", "mode", "stamps_required", "is_active", "created_at"]
    list_display_links = ["name"]
    list_editable = ["is_active"]
    list_filter = ["mode", "is_active"]
    search_fields = ["name", "merchant__business_name"]
    list_select_related = ["merchant"]
    actions = [activate_selected, deactivate_selected]


@admin.register(CustomerPunchCard)
class CustomerPunchCardAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["customer", "punch_card", "current_stamps", "is_completed", "is_redeemed"]
    list_filter = ["is_completed", "is_redeemed"]
    search_fields = ["customer__full_name", "punch_card__name"]
    list_select_related = ["customer", "punch_card"]


@admin.register(PunchCardEvent)
class PunchCardEventAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["event_type", "customer", "punch_card", "stamp_number", "order", "created_at"]
    list_filter = ["event_type"]
    search_fields = ["customer__full_name", "punch_card__name", "note"]
    list_select_related = ["customer", "punch_card", "order"]

    def has_add_permission(self, request):
        return False


@admin.register(PointTransaction)
class PointTransactionAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["id", "transaction_type", "customer", "merchant", "points", "status", "created_at"]
    list_display_links = ["id"]
    list_filter = ["transaction_type", "status", "created_at"]
    search_fields = ["customer__full_name", "merchant__business_name"]
    list_select_related = ["customer", "merchant"]
    ordering = ["-created_at"]

    def has_add_permission(self, request):
        return False


@admin.register(Mission)
class MissionAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["title", "required_merchant", "mission_type", "target_count", "reward_points", "is_active"]
    list_display_links = ["title"]
    list_filter = ["is_active", "mission_type"]
    search_fields = ["title", "required_merchant__business_name"]
    list_editable = ["is_active", "reward_points"]
    list_select_related = ["required_merchant"]
    actions = [activate_selected, deactivate_selected]


@admin.register(CustomerMission)
class CustomerMissionAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["customer", "mission", "current_count", "is_completed", "completed_at"]
    list_filter = ["is_completed"]
    readonly_fields = ["created_at", "updated_at"]
    list_select_related = ["customer", "mission"]


@admin.register(Reward)
class RewardAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["name", "merchant", "points_cost", "stock", "is_active"]
    list_display_links = ["name"]
    list_filter = ["is_active"]
    search_fields = ["name", "merchant__business_name"]
    list_editable = ["is_active", "points_cost", "stock"]
    list_select_related = ["merchant"]
    actions = [activate_selected, deactivate_selected]


@admin.register(Redemption)
class RedemptionAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["code", "customer", "reward", "points_spent", "status", "created_at"]
    list_display_links = ["code"]
    list_filter = ["status"]
    search_fields = ["code", "customer__full_name", "reward__name"]
    readonly_fields = ["created_at"]
    list_select_related = ["customer", "reward"]


@admin.register(MembershipQrToken)
class MembershipQrTokenAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["public_token", "membership", "token_version", "is_active", "created_at"]
    list_filter = ["is_active"]
    search_fields = ["public_token", "membership__membership_number"]
    readonly_fields = ["public_token", "created_at", "rotated_at"]
    list_select_related = ["membership"]
    actions = [activate_selected, deactivate_selected]


@admin.register(MerchantMembershipCardDesign)
class MerchantMembershipCardDesignAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["merchant", "accent_color", "secondary_color", "card_title", "updated_at"]
    search_fields = ["merchant__business_name"]
    list_select_related = ["merchant"]
