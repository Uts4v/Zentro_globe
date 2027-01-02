"""
subscriptions/urls.py — mounted at /api/subscriptions/
"""

from django.urls import path
from . import views

urlpatterns = [
    # Public pricing catalog
    path("catalog/", views.subscription_catalog, name="subscriptions-catalog"),

    # Merchant owner subscription workspace
    path("me/", views.my_subscription, name="subscriptions-me"),
    path("quote/", views.subscription_quote, name="subscriptions-quote"),
    path("checkout/", views.subscription_checkout, name="subscriptions-checkout"),
    path("payments/<uuid:payment_id>/submit-proof/", views.submit_payment_proof, name="subscriptions-submit-proof"),
    path("downgrade/", views.downgrade_subscription, name="subscriptions-downgrade"),
    path("cancel/", views.toggle_cancel_at_period_end, name="subscriptions-cancel"),

    # International MoR webhooks
    path("webhooks/paddle/", views.paddle_webhook, name="subscriptions-webhook-paddle"),
    path("webhooks/dodo/", views.dodo_webhook, name="subscriptions-webhook-dodo"),

    # Super Admin API
    path("admin/overview/", views.admin_overview, name="subscriptions-admin-overview"),
    path("admin/payments/<uuid:payment_id>/verify/", views.admin_verify_payment, name="subscriptions-admin-verify"),
    path("admin/payments/<uuid:payment_id>/reject/", views.admin_reject_payment, name="subscriptions-admin-reject"),
    path("admin/merchants/<int:merchant_id>/", views.admin_override_merchant_subscription, name="subscriptions-admin-override"),
    path("admin/lifecycle/run/", views.admin_run_lifecycle, name="subscriptions-admin-lifecycle"),
]
