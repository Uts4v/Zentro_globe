from django.contrib import admin
from unfold.admin import ModelAdmin as UnfoldModelAdmin

from config.admin import FastAdminMixin
from .models import FinanceSettings, StaffSalary, MoneyEntry


@admin.register(FinanceSettings)
class FinanceSettingsAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["merchant", "opening_cash", "opening_bank", "opening_date", "updated_at"]
    search_fields = ["merchant__business_name"]
    list_select_related = ["merchant"]


@admin.register(StaffSalary)
class StaffSalaryAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["merchant", "worker_name", "period", "amount", "created_at"]
    list_filter = ["period"]
    search_fields = ["worker_name", "merchant__business_name"]
    list_select_related = ["merchant", "worker"]
    readonly_fields = ["created_at", "updated_at"]


@admin.register(MoneyEntry)
class MoneyEntryAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["id", "merchant", "kind", "amount", "payment_method", "date", "note", "is_void", "created_at"]
    list_display_links = ["id"]
    list_filter = ["kind", "payment_method", "is_void", "date"]
    search_fields = ["note", "merchant__business_name", "reference"]
    readonly_fields = ["created_at", "voided_at", "voided_by_name", "void_reason"]
    list_select_related = ["merchant"]
    ordering = ["-date", "-id"]

    def has_delete_permission(self, request, obj=None):
        # Money records are history; prefer voiding.
        return request.user.is_superuser
