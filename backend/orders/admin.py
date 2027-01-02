"""
orders/admin.py
"""

from django.contrib import admin
from unfold.admin import ModelAdmin as UnfoldModelAdmin, TabularInline as UnfoldTabularInline

from .models import Order, OrderItem
from config.admin import FastAdminMixin


class OrderItemInline(UnfoldTabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ["subtotal", "name", "quantity", "price"]
    can_delete = True


@admin.register(Order)
class OrderAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = [
        "id", "merchant", "customer_name", "status", "order_type",
        "fulfillment_type", "table_name_snapshot", "total_amount", "points_earned", "created_at",
    ]
    list_display_links = ["id"]
    list_filter = ["status", "order_type", "fulfillment_type", "created_at"]
    search_fields = ["id", "customer__full_name", "merchant__business_name", "table_name_snapshot", "external_order_id"]
    readonly_fields = ["created_at", "updated_at"]
    inlines = [OrderItemInline]
    date_hierarchy = "created_at"
    list_select_related = ["merchant", "customer"]
    ordering = ["-created_at"]

    @admin.display(description="Customer", ordering="customer__full_name")
    def customer_name(self, obj):
        return getattr(obj.customer, "full_name", None) or (obj.customer_id and str(obj.customer_id)) or "Walk-in"

    def has_add_permission(self, request):
        return False


@admin.register(OrderItem)
class OrderItemAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["id", "order", "name", "quantity", "price", "subtotal"]
    search_fields = ["name", "order__id"]
    list_select_related = ["order"]
