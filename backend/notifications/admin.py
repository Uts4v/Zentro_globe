from django.contrib import admin, messages
from unfold.admin import ModelAdmin as UnfoldModelAdmin

from .models import Notification, PushSubscription
from config.admin import FastAdminMixin


@admin.register(Notification)
class NotificationAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["id", "user", "title", "notification_type", "is_read", "created_at"]
    list_display_links = ["id", "title"]
    list_filter = ["notification_type", "is_read", "created_at"]
    search_fields = ["user__email", "title", "message"]
    list_select_related = ["user"]
    ordering = ["-created_at"]
    actions = ["mark_read", "mark_unread"]

    @admin.action(description="Mark selected as read")
    def mark_read(self, request, queryset):
        n = queryset.update(is_read=True)
        self.message_user(request, f"{n} notification(s) marked read.", messages.SUCCESS)

    @admin.action(description="Mark selected as unread")
    def mark_unread(self, request, queryset):
        n = queryset.update(is_read=False)
        self.message_user(request, f"{n} notification(s) marked unread.", messages.SUCCESS)


@admin.register(PushSubscription)
class PushSubscriptionAdmin(FastAdminMixin, UnfoldModelAdmin):
    list_display = ["id", "user", "endpoint_short", "created_at"]
    list_filter = ["created_at"]
    search_fields = ["user__email", "endpoint"]
    list_select_related = ["user"]
    readonly_fields = ["endpoint", "p256dh", "auth", "user_agent", "created_at"]

    @admin.display(description="Endpoint")
    def endpoint_short(self, obj):
        return (obj.endpoint[:70] + "...") if len(obj.endpoint) > 70 else obj.endpoint
