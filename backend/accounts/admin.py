"""
accounts/admin.py — register models with Django admin.
"""

from django.contrib import admin, messages
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from unfold.admin import ModelAdmin as UnfoldModelAdmin

from .models import User, CustomerProfile, PasswordResetToken, OtpCode
from config.admin import FastAdminMixin


@admin.register(User)
class UserAdmin(FastAdminMixin, BaseUserAdmin, UnfoldModelAdmin):
    list_display = ["email", "username", "role", "phone", "phone_verified", "is_active", "is_staff", "date_joined"]
    list_display_links = ["email"]
    list_filter = ["role", "is_active", "is_staff", "phone_verified"]
    search_fields = ["email", "username", "phone", "first_name", "last_name", "google_sub"]
    ordering = ["-date_joined"]
    actions = ["activate_users", "deactivate_users", "mark_phone_verified"]
    fieldsets = BaseUserAdmin.fieldsets + (
        (
            "Zentro",
            {"fields": ("role", "phone", "phone_verified", "avatar_url", "google_sub", "supabase_id")},
        ),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ("Zentro", {"fields": ("role", "phone", "email")}),
    )

    @admin.action(description="Activate selected users")
    def activate_users(self, request, queryset):
        n = queryset.update(is_active=True)
        self.message_user(request, f"{n} user(s) activated.", messages.SUCCESS)

    @admin.action(description="Deactivate selected users (disable login)")
    def deactivate_users(self, request, queryset):
        n = queryset.exclude(is_superuser=True).update(is_active=False)
        self.message_user(request, f"{n} user(s) deactivated (superusers skipped).", messages.WARNING)

    @admin.action(description="Mark phone as verified")
    def mark_phone_verified(self, request, queryset):
        n = queryset.update(phone_verified=True)
        self.message_user(request, f"{n} user(s) marked phone-verified.", messages.SUCCESS)


@admin.register(CustomerProfile)
class CustomerProfileAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["user", "full_name", "loyalty_points", "tier", "streak_days", "total_orders", "created_at"]
    list_display_links = ["user"]
    list_filter = ["tier"]
    search_fields = ["user__email", "full_name", "transfer_code"]
    readonly_fields = ["created_at", "updated_at"]
    list_select_related = ["user"]


@admin.register(OtpCode)
class OtpCodeAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["identifier", "purpose", "is_used", "attempts", "created_at", "expires_at"]
    list_filter = ["purpose", "is_used"]
    search_fields = ["identifier"]
    readonly_fields = ["identifier", "purpose", "code_hash", "attempts", "is_used", "created_at", "expires_at"]

    def has_add_permission(self, request):
        return False


@admin.register(PasswordResetToken)
class PasswordResetTokenAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["user", "created_at", "used"]
    list_filter = ["used"]
    readonly_fields = ["token", "created_at"]
    list_select_related = ["user"]

    def has_add_permission(self, request):
        return False
