from django.contrib import admin, messages
from django.db.models.deletion import ProtectedError, RestrictedError


class FastAdminMixin:
    list_per_page = 25
    list_max_show_all = 100
    show_full_result_count = False
    list_select_related = True
    actions_on_top = True
    actions_on_bottom = True

    def delete_view(self, request, object_id, extra_context=None):
        try:
            return super().delete_view(request, object_id, extra_context)
        except (ProtectedError, RestrictedError) as exc:
            self.message_user(
                request,
                f"Cannot delete: this item is used by other records ({len(exc.protected_objects)} related). "
                "Remove or reassign related records first, or disable it instead.",
                level=messages.ERROR,
            )
            return self._redirect_after_protected(request)

    def delete_queryset(self, request, queryset):
        try:
            return super().delete_queryset(request, queryset)
        except (ProtectedError, RestrictedError) as exc:
            self.message_user(
                request,
                f"Cannot delete selected items: {len(exc.protected_objects)} related record(s) block deletion. "
                "Remove/reassign related records or disable items instead.",
                level=messages.ERROR,
            )
            return None

    def _redirect_after_protected(self, request):
        from django.shortcuts import redirect

        opts = self.model._meta
        return redirect(f"admin:{opts.app_label}_{opts.model_name}_changelist")


def make_toggle_action(field, value, label):
    def action(modeladmin, request, queryset):
        updated = queryset.update(**{field: value})
        modeladmin.message_user(request, f"{updated} item(s) {label}.", level=messages.SUCCESS)

    action.__name__ = f"set_{field}_{str(value).lower()}"
    action.short_description = label.capitalize()
    return action


activate_selected = make_toggle_action("is_active", True, "enabled")
deactivate_selected = make_toggle_action("is_active", False, "disabled")
