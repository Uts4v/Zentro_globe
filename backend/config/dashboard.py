from django.db.models import Sum
from django.utils import timezone


def dashboard_callback(request, context):
    from accounts.models import User
    from merchants.models import MerchantProfile
    from orders.models import Order
    from notifications.models import Notification
    from subscriptions.models import MarketPricing, MerchantSubscription, SubscriptionPayment

    today = timezone.localdate()
    now = timezone.now()
    week_ago = now - timezone.timedelta(days=7)

    total_merchants = MerchantProfile.objects.count()
    active_merchants = MerchantProfile.objects.filter(is_approved=True).count()
    pending_merchants = MerchantProfile.objects.filter(is_approved=False).count()
    open_merchants = MerchantProfile.objects.filter(is_open=True, is_approved=True).count()

    total_users = User.objects.count()
    customers = User.objects.filter(role="customer").count()
    new_users_week = User.objects.filter(date_joined__gte=week_ago).count()

    orders_today = Order.objects.filter(created_at__date=today).count()
    orders_week = Order.objects.filter(created_at__gte=week_ago).count()
    revenue_today = (
        Order.objects.filter(created_at__date=today, status__in=["paid", "completed", "ready", "served"])
        .aggregate(total=Sum("total_amount"))["total"]
        or 0
    )
    revenue_week = (
        Order.objects.filter(created_at__gte=week_ago, status__in=["paid", "completed", "ready", "served"])
        .aggregate(total=Sum("total_amount"))["total"]
        or 0
    )

    pending_list = list(
        MerchantProfile.objects.filter(is_approved=False)
        .select_related("user")
        .order_by("-created_at")[:8]
        .values("id", "business_name", "phone", "created_at", "user__email")
    )
    for m in pending_list:
        m["created_at"] = m["created_at"].strftime("%Y-%m-%d %H:%M") if m["created_at"] else ""
        m["owner_email"] = m.pop("user__email", "")

    recent_orders = list(
        Order.objects.select_related("merchant", "customer")
        .order_by("-created_at")[:8]
        .values(
            "id",
            "merchant__business_name",
            "customer__full_name",
            "status",
            "total_amount",
            "created_at",
        )
    )
    for o in recent_orders:
        o["created_at"] = o["created_at"].strftime("%Y-%m-%d %H:%M") if o["created_at"] else ""
        o["total_amount"] = str(o["total_amount"])
        o["merchant_name"] = o.pop("merchant__business_name", "") or "-"
        o["customer_name"] = o.pop("customer__full_name", "") or "-"

    sub_active = MerchantSubscription.objects.filter(status=MerchantSubscription.STATUS_ACTIVE).count()
    sub_trial = MerchantSubscription.objects.filter(status=MerchantSubscription.STATUS_TRIALING).count()
    sub_grace = MerchantSubscription.objects.filter(status=MerchantSubscription.STATUS_PAST_DUE).count()
    sub_suspended = MerchantSubscription.objects.filter(status=MerchantSubscription.STATUS_SUSPENDED).count()
    pending_payments = SubscriptionPayment.objects.filter(
        status__in=[SubscriptionPayment.STATUS_SUBMITTED, SubscriptionPayment.STATUS_PENDING]
    ).count()
    nepal_mkt = MarketPricing.objects.filter(market_code=MarketPricing.MARKET_NEPAL).first()
    launch_used = (
        MerchantSubscription.objects.filter(market=nepal_mkt, launch_offer_applied=True).count()
        if nepal_mkt
        else 0
    )
    launch_quota = nepal_mkt.launch_offer_quota if nepal_mkt else 50

    context.update(
        {
            "kpis": [
                {"title": "Total Merchants", "metric": total_merchants, "footer": f"{active_merchants} approved / {pending_merchants} pending", "color": "primary"},
                {"title": "Subscriptions", "metric": f"{sub_active} Active", "footer": f"{sub_trial} trial · {sub_grace} grace · {sub_suspended} limited", "color": "success"},
                {"title": "Pending Billing Verification", "metric": pending_payments, "footer": f"Launch slots: {launch_used}/{launch_quota} used", "color": "warning" if pending_payments else "info"},
                {"title": "Open Stores Now", "metric": open_merchants, "footer": "Approved & open", "color": "success"},
                {"title": "Total Users", "metric": total_users, "footer": f"{customers} customers, +{new_users_week} this week", "color": "info"},
                {"title": "Orders Today", "metric": orders_today, "footer": f"{orders_week} in last 7 days", "color": "warning"},
                {"title": "Revenue Today", "metric": f"Rs. {revenue_today}", "footer": f"Rs. {revenue_week} last 7 days", "color": "success"},
                {"title": "Pending Approvals", "metric": pending_merchants, "footer": "Merchants awaiting approval", "color": "danger" if pending_merchants else "success"},
            ],
            "pending_merchants": pending_list,
            "recent_orders": recent_orders,
        }
    )
    return context
