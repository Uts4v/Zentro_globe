"""
Root URL configuration for Zentro backend.
All API routes are prefixed with /api/.
"""

from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, re_path, include
from django.conf import settings
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from accounts.views import upload_image, upload_payment_qr
from config.contact import contact_submit
from config.views import healthz, serve_media
from config.db_browser import db_browser

urlpatterns = [
    path("healthz/", healthz),
    path("admin/", admin.site.urls),
    path("api/contact/", contact_submit, name="contact-submit"),
    path("api/auth/", include("accounts.urls")),
    path("api/media/upload/", upload_image, name="media-upload"),
    path(
        "api/media/upload/payment-qr/",
        upload_payment_qr,
        name="media-upload-payment-qr",
    ),
    path("api/merchants/", include("merchants.urls")),
    path("api/brands/", include("merchants.brand_urls")),
    path("api/loyalty/", include("loyalty.urls")),
    path("api/customer/memberships/", include("loyalty.customer_urls")),
    path("api/orders/", include("orders.urls")),
    path("api/notifications/", include("notifications.urls")),
    path("api/pos/", include("pos.urls")),
    path("api/inventory/", include("inventory.urls")),
    path("api/offers/", include("offers.urls")),
    path("api/finance/", include("finance.urls")),
    path("api/subscriptions/", include("subscriptions.urls")),
    path("api/ai/", include("ai_core.api.urls")),
    # Serve media (uploads) in all modes with safety headers — required when
    # DEBUG=False since Django stops auto-serving them.
    re_path(
        r"^media/(?P<path>.*)$",
        serve_media,
        name="media-serve",
    ),
]

# Superuser-only DB explorer (read-only). Available in all environments.
urlpatterns.insert(2, path("__db__/", db_browser, name="db_browser"))

if settings.ENABLE_API_DOCS:
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
        path(
            "api/docs/",
            SpectacularSwaggerView.as_view(url_name="api-schema"),
            name="api-docs",
        ),
    ]
