from rest_framework import permissions


class IsAiEnabled(permissions.BasePermission):
    message = "AI Assistant is not enabled for this merchant."

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        try:
            merchant = request.user.merchant_profile
        except Exception:
            return False
        from subscriptions.entitlements import can_use_ai

        allowed, msg, _ = can_use_ai(merchant, check_quota=False)
        if not allowed and msg:
            self.message = msg
        return allowed


class IsMerchantUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and hasattr(request.user, "merchant_profile")
        )
