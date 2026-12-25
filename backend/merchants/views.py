# merchants/views.py
"""
Endpoints:
  GET    /api/merchants/                              — list all merchants (public)
  GET    /api/merchants/nearby/                       — nearby merchants (public)
  GET    /api/merchants/<id>/                         — merchant detail (public)
  GET    /api/merchants/slug/<slug>/                  — merchant by slug (public)
  GET    /api/merchants/me/                           — authenticated merchant's own profile
  PATCH  /api/merchants/me/update/                    — update own profile
  GET    /api/merchants/<id>/menu/                    — public menu for a merchant
  GET    /api/merchants/menu-items/                   — merchant's own items
  GET    /api/merchants/menu-items/my-items/          — merchant's own items (all)
  POST   /api/merchants/menu-items/                   — merchant creates item
  GET    /api/merchants/menu-items/<id>/              — item detail
  PATCH  /api/merchants/menu-items/<id>/              — merchant updates item
  DELETE /api/merchants/menu-items/<id>/              — merchant deletes item
  PATCH  /api/merchants/menu-items/<id>/toggle-availability/
  GET    /api/merchants/analytics/                    — merchant analytics summary
"""

import io
import base64
import math
import os
import uuid as uuid_module
from datetime import date, datetime, timedelta, time as dt_time
from zoneinfo import ZoneInfo

import qrcode
from django.conf import settings
from django.core.cache import cache
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import IntegrityError, transaction as db_transaction
from django.db.models import Avg, Count, Min, Sum, Q
from django.db.models.functions import ExtractHour, TruncDate
from django.http import FileResponse, HttpResponse, JsonResponse
from django.urls import reverse
from django.utils import timezone
from django.utils.text import slugify
from django.views.decorators.clickjacking import xframe_options_exempt

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
from drf_spectacular.utils import extend_schema

from config.api_docs import ErrorResponseSerializer
from config.media_utils import UploadValidationError, validate_pdf_upload

from .ai.gemini_scanner import MenuScanError, extract_menu, parse_menu, sniff_menu_upload

from .models import (
    Brand,
    MerchantProfile,
    MerchantPhoto,
    MenuItem,
    MerchantTable,
    MenuCategory,
    MenuOptionGroup,
    MenuOption,
)
from .hours import merchant_is_open_now
from .serializers import (
    MenuItemSerializer,
    MenuItemEditorSerializer,
    MerchantProfileSerializer,
    MerchantPublicSerializer,
    MerchantDiscoverySerializer,
    MerchantPhotoSerializer,
    MenuCategorySerializer,
    MenuOptionSerializer,
    MenuOptionGroupSerializer,
    PublicMenuItemSerializer,
)
from offers.views import live_public_offers
from offers.serializers import describe_badge, describe_benefit


# ── Helpers ───────────────────────────────────────────────────────────────────

def _get_merchant(user) -> MerchantProfile:
    try:
        return user.merchant_profile
    except MerchantProfile.DoesNotExist:
        raise PermissionError("No merchant profile found for this user.")


MAX_MERCHANT_PHOTOS = 8


def _invalidate_merchant_cache(merchant: MerchantProfile) -> None:
    """Public merchant payloads are cached; keep edits visible immediately."""
    keys = [
        "zentro:merchants_list",
        f"zentro:pk:{merchant.pk}",
        f"zentro:slug:{merchant.slug}",
    ]
    if merchant.brand_id:
        brand_slug = Brand.objects.filter(pk=merchant.brand_id).values_list("slug", flat=True).first()
        if brand_slug:
            keys.append(f"zentro:brand:slug:{brand_slug}")
    cache.delete_many(keys)


def _generate_qr(slug: str, request) -> str:
    """Generate a base64 QR code PNG pointing to the public merchant page."""
    frontend_url = getattr(settings, "FRONTEND_URL", f"{request.scheme}://{request.get_host()}")
    customer_url = f"{frontend_url.rstrip('/')}/m/{slug}"
    qr_img = qrcode.make(customer_url)
    buf = io.BytesIO()
    qr_img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode()
    return f"data:image/png;base64,{b64}"


def _haversine_km(lat1, lon1, lat2, lon2):
    """Great-circle distance between two lat/lng points, in kilometers."""
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    )
    return 2 * R * math.asin(math.sqrt(a))


# ── Merchant profile ──────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([AllowAny])
def merchant_list(request):
    """GET /api/merchants/ — all approved merchants (public), capped."""
    data = cache.get_or_set(
        "zentro:merchants_list",
        lambda: MerchantPublicSerializer(
            MerchantProfile.objects.filter(is_approved=True)
            .select_related("primary_category", "brand")
            .prefetch_related("photos")
            .order_by("business_name")[:200],
            many=True,
        ).data,
        120,
    )
    return Response(data)


DISCOVERY_DEFAULT_RADIUS_KM = 25.0
DISCOVERY_MAX_RADIUS_KM = 100.0
DISCOVERY_MAX_RESULTS = 100
_KM_PER_DEGREE_LAT = 111.32


def _parse_float(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


@api_view(["GET"])
@permission_classes([AllowAny])
def merchant_discovery_nearby(request):
    """
    GET /api/merchants/nearby/?lat=&lng=[&radius_km=][&q=][&category=][&brand=][&open=1][&has_offers=1][&has_brand=1][&sort=]

    Public discovery feed for the map + nearby list. With coordinates, returns
    approved merchants within `radius_km` (default 25, max 100), ranked by
    distance by default. Without coordinates, an area/search/category/brand
    query is required so customers can still browse when location is unavailable.
    """
    params = request.query_params
    user_lat = _parse_float(params.get("lat"))
    user_lng = _parse_float(params.get("lng"))
    has_lat = "lat" in params
    has_lng = "lng" in params
    if has_lat != has_lng or (has_lat and (user_lat is None or user_lng is None)):
        return Response(
            {"error": "lat and lng query parameters must both be numbers."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if user_lat is not None:
        if not (-90 <= user_lat <= 90 and -180 <= user_lng <= 180):
            return Response(
                {"error": "lat must be between -90 and 90, lng between -180 and 180."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    radius_param = params.get("radius_km")
    radius_km = DISCOVERY_DEFAULT_RADIUS_KM
    if radius_param is not None:
        radius_km = _parse_float(radius_param)
        if radius_km is None or radius_km <= 0:
            return Response(
                {"error": "radius_km must be a positive number."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        radius_km = min(radius_km, DISCOVERY_MAX_RADIUS_KM)

    q = (params.get("q") or "").strip()[:80]
    city = (params.get("city") or "").strip()
    area = (params.get("area") or "").strip()
    category = (params.get("category") or "").strip()
    brand = (params.get("brand") or "").strip()[:140]
    open_only = str(params.get("open") or "").lower() in ("1", "true", "yes")
    has_offers_only = str(params.get("has_offers") or "").lower() in ("1", "true", "yes")
    has_brand_only = str(params.get("has_brand") or "").lower() in ("1", "true", "yes")
    sort = (params.get("sort") or "").strip().lower()
    if sort not in ("", "distance", "featured", "offers", "name", "recommended"):
        sort = ""

    try:
        limit = min(max(int(params.get("limit", DISCOVERY_MAX_RESULTS)), 1), DISCOVERY_MAX_RESULTS)
    except (TypeError, ValueError):
        return Response({"error": "limit must be a number."}, status=status.HTTP_400_BAD_REQUEST)

    if user_lat is None and not any(
        (q, city, area, category, brand, open_only, has_offers_only, has_brand_only)
    ):
        return Response(
            {"error": "lat and lng query parameters are required and must be numbers."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    merchants = (
        MerchantProfile.objects.filter(is_approved=True)
        .select_related("primary_category", "brand")
        .prefetch_related("photos")
    )
    if user_lat is not None:
        merchants = merchants.filter(latitude__isnull=False, longitude__isnull=False)
        lat_delta = radius_km / _KM_PER_DEGREE_LAT
        merchants = merchants.filter(
            latitude__gte=user_lat - lat_delta, latitude__lte=user_lat + lat_delta
        )
        cos_lat = math.cos(math.radians(user_lat))
        if cos_lat > 0.01:
            lng_delta = radius_km / (_KM_PER_DEGREE_LAT * cos_lat)
            if -180 <= user_lng - lng_delta and user_lng + lng_delta <= 180:
                merchants = merchants.filter(
                    longitude__gte=user_lng - lng_delta, longitude__lte=user_lng + lng_delta
                )
    if city:
        merchants = merchants.filter(city__iexact=city)
    if area:
        merchants = merchants.filter(area__iexact=area)
    if category:
        merchants = merchants.filter(
            Q(primary_category__slug=category) | Q(primary_category__parent__slug=category)
        )
    if brand:
        merchants = merchants.filter(brand__slug__iexact=brand)
    if has_brand_only:
        merchants = merchants.filter(brand__isnull=False)
    if q:
        merchants = merchants.filter(
            Q(business_name__icontains=q)
            | Q(brand__name__icontains=q)
            | Q(address__icontains=q)
            | Q(business_type__icontains=q)
            | Q(primary_category__name__icontains=q)
            | Q(city__icontains=q)
            | Q(area__icontains=q)
        )

    ranked_pairs = []
    if user_lat is not None:
        for merchant in merchants:
            d = _haversine_km(user_lat, user_lng, float(merchant.latitude), float(merchant.longitude))
            if d <= radius_km:
                ranked_pairs.append((d, merchant))
    else:
        ranked_pairs = [(None, merchant) for merchant in merchants]

    if not ranked_pairs:
        return Response([])

    if open_only:
        ranked_pairs = [(d, m) for d, m in ranked_pairs if merchant_is_open_now(m)]

    merchant_ids = [m.id for _, m in ranked_pairs]
    offer_counts = {}
    top_offers = {}
    if merchant_ids:
        now = timezone.now()
        offers = (
            live_public_offers(now)
            .filter(merchant_id__in=merchant_ids)
            .select_related("merchant", "benefit")
            .order_by("-published_at", "-id")
        )
        for offer in offers:
            offer_counts[offer.merchant_id] = offer_counts.get(offer.merchant_id, 0) + 1
            bucket = top_offers.setdefault(offer.merchant_id, [])
            if len(bucket) < 2:
                bucket.append({
                    "id": offer.id,
                    "title": offer.title,
                    "badge": describe_badge(offer),
                    "summary": describe_benefit(offer),
                    "benefit_kind": getattr(getattr(offer, "benefit", None), "kind", None),
                    "ends_at": offer.ends_at.isoformat() if offer.ends_at else None,
                    "image_url": offer.image_url or None,
                })

    if has_offers_only:
        ranked_pairs = [(d, m) for d, m in ranked_pairs if offer_counts.get(m.id, 0) > 0]

    def distance_key(d):
        return d if d is not None else 10**9

    effective_sort = sort or ("distance" if user_lat is not None else "featured")
    if effective_sort == "distance" and user_lat is not None:
        key = lambda pair: (distance_key(pair[0]), pair[1].business_name.lower())
    elif effective_sort == "name":
        key = lambda pair: pair[1].business_name.lower()
    elif effective_sort == "offers":
        key = lambda pair: (
            -offer_counts.get(pair[1].id, 0),
            distance_key(pair[0]),
            pair[1].business_name.lower(),
        )
    elif effective_sort == "featured":
        key = lambda pair: (
            not pair[1].is_featured,
            -offer_counts.get(pair[1].id, 0),
            distance_key(pair[0]),
            pair[1].business_name.lower(),
        )
    else:
        key = lambda pair: (
            not pair[1].is_featured,
            -offer_counts.get(pair[1].id, 0),
            distance_key(pair[0]),
            pair[1].business_name.lower(),
        )

    ranked_pairs.sort(key=key)
    ranked_pairs = ranked_pairs[:limit]
    ranked_merchants = [m for _, m in ranked_pairs]
    distances = {m.id: d for d, m in ranked_pairs if d is not None}
    serializer = MerchantDiscoverySerializer(
        ranked_merchants,
        many=True,
        context={
            "distances": distances,
            "offer_counts": offer_counts,
            "top_offers": top_offers,
        },
    )
    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([AllowAny])
def merchant_detail(request, pk):
    """GET /api/merchants/<id>/ — single merchant detail (public)."""
    try:
        merchant = (
            MerchantProfile.objects.select_related("primary_category", "brand")
            .prefetch_related("photos")
            .get(pk=pk)
        )
    except MerchantProfile.DoesNotExist:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)
    return Response(
        cache.get_or_set(
            f"zentro:pk:{pk}",
            lambda: MerchantPublicSerializer(merchant).data,
            120,
        )
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def merchant_by_slug(request, slug):
    """GET /api/merchants/slug/<slug>/ — public merchant page by slug."""
    try:
        merchant = (
            MerchantProfile.objects.select_related("primary_category", "brand")
            .prefetch_related("photos")
            .get(slug=slug, is_approved=True)
        )
    except MerchantProfile.DoesNotExist:
        pending = MerchantProfile.objects.filter(slug=slug, is_approved=False).first()
        if pending:
            return Response(
                {
                    "error": "This store is pending admin approval.",
                    "code": "pending_approval",
                    "business_name": pending.business_name,
                },
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)
    return Response(
        cache.get_or_set(
            f"zentro:slug:{slug}",
            lambda: MerchantPublicSerializer(merchant).data,
            120,
        )
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def merchant_me(request):
    """GET /api/merchants/me/ — authenticated merchant's full profile."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)
    return Response(MerchantProfileSerializer(merchant).data)


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def merchant_update(request):
    """PATCH /api/merchants/me/update/ — update authenticated merchant's profile."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    serializer = MerchantProfileSerializer(merchant, data=request.data, partial=True)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    instance = serializer.save()

    # Auto-generate slug from business_name if slug still empty after save
    if not instance.slug and instance.business_name:
        base_slug = slugify(instance.business_name)
        slug = base_slug
        counter = 1
        while MerchantProfile.objects.filter(slug=slug).exclude(pk=instance.pk).exists():
            slug = f"{base_slug}-{counter}"
            counter += 1
        instance.slug = slug
        instance.save(update_fields=["slug"])

    # Generate QR code once slug is set and no QR exists yet
    if instance.slug and not instance.qr_code:
        instance.qr_code = _generate_qr(instance.slug, request)
        instance.save(update_fields=["qr_code"])

    _invalidate_merchant_cache(instance)
    return Response(MerchantProfileSerializer(instance).data)


# ── Merchant store photos ─────────────────────────────────────────────────────

@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def merchant_photos(request):
    """GET/POST /api/merchants/me/photos/ — list or add a store gallery photo."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    if request.method == "GET":
        return Response(MerchantPhotoSerializer(merchant.photos.all(), many=True).data)

    if merchant.photos.count() >= MAX_MERCHANT_PHOTOS:
        return Response(
            {"error": f"You can upload up to {MAX_MERCHANT_PHOTOS} store photos."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    serializer = MerchantPhotoSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    last = merchant.photos.order_by("-display_order").values_list("display_order", flat=True).first()
    photo = serializer.save(merchant=merchant, display_order=(last or 0) + 1)
    _invalidate_merchant_cache(merchant)
    return Response(MerchantPhotoSerializer(photo).data, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def merchant_photo_detail(request, pk):
    """PATCH/DELETE /api/merchants/me/photos/<id>/ — update or remove a photo."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    photo = merchant.photos.filter(pk=pk).first()
    if photo is None:
        return Response({"error": "Photo not found."}, status=status.HTTP_404_NOT_FOUND)
    if request.method == "DELETE":
        photo.delete()
        _invalidate_merchant_cache(merchant)
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = MerchantPhotoSerializer(photo, data=request.data, partial=True)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    serializer.save()
    _invalidate_merchant_cache(merchant)
    return Response(MerchantPhotoSerializer(photo).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def merchant_photos_reorder(request):
    """POST /api/merchants/me/photos/reorder/ {ids: [...]} — set cover/order."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    raw_ids = request.data.get("ids")
    if not isinstance(raw_ids, list):
        return Response({"error": "ids must be a list of photo ids."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        ids = [int(value) for value in raw_ids]
    except (TypeError, ValueError):
        return Response({"error": "ids must be a list of photo ids."}, status=status.HTTP_400_BAD_REQUEST)
    existing = list(merchant.photos.values_list("id", flat=True))
    if sorted(ids) != sorted(existing):
        return Response(
            {"error": "ids must include every photo exactly once."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    with db_transaction.atomic():
        for index, photo_id in enumerate(ids):
            MerchantPhoto.objects.filter(pk=photo_id, merchant=merchant).update(display_order=index)
    _invalidate_merchant_cache(merchant)
    return Response(MerchantPhotoSerializer(merchant.photos.all(), many=True).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def merchant_regenerate_qr(request):
    """POST /api/merchants/me/regenerate-qr/ — force-regenerate the merchant QR code."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    if not merchant.slug:
        return Response({"error": "Merchant slug not set."}, status=status.HTTP_400_BAD_REQUEST)

    merchant.qr_code = _generate_qr(merchant.slug, request)
    merchant.save(update_fields=["qr_code"])
    return Response({"qr_code": merchant.qr_code})


@api_view(["GET"])
@permission_classes([AllowAny])
def public_merchant_catalog(request, pk):
    """
    GET /api/merchants/<id>/menu/catalog/ — rich customer menu payload.

    Returns merchant theme/branding, active categories, items (with
    variant/modifier groups), and currency display info. The server computes
    pricing at order time via config.menu_pricing; this payload is display data.
    """
    try:
        merchant = MerchantProfile.objects.select_related("primary_category", "brand").get(pk=pk)
    except MerchantProfile.DoesNotExist:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)

    q = (request.query_params.get("q") or "").strip().lower()
    category_id = request.query_params.get("category_id")
    available_only = request.query_params.get("available_only", "true").lower() != "false"

    items_qs = (
        merchant.menu_items
        .filter(status=MenuItem.STATUS_ACTIVE)
        .select_related("category_ref")
        .prefetch_related(
            "option_groups__options",
        )
        .order_by("display_order", "name")
    )
    if available_only:
        items_qs = items_qs.filter(is_available=True)
    if category_id:
        items_qs = items_qs.filter(category_ref_id=category_id)
    if q:
        items_qs = items_qs.filter(
            Q(name__icontains=q) | Q(description__icontains=q) | Q(short_description__icontains=q)
        )

    categories = (
        merchant.menu_categories
        .filter(is_active=True)
        .annotate(item_count=Count("menu_items", filter=Q(menu_items__status="active", menu_items__is_available=True)))
        .order_by("display_order", "name")
    )

    items = list(items_qs)

    # Avoid the N+1 on on-sale/from price; serializer computes from preloaded options.
    return Response({
        "merchant": MerchantPublicSerializer(merchant).data,
        "currency": {
            "code": merchant.currency_code,
            "symbol": merchant.currency_symbol,
        },
        "categories": MenuCategorySerializer(categories, many=True).data,
        "items": PublicMenuItemSerializer(items, many=True).data,
        "filters": {
            "q": q or None,
            "category_id": int(category_id) if category_id else None,
        },
    })


@api_view(["GET"])
@permission_classes([AllowAny])
def merchant_menu(request, pk):
    """GET /api/merchants/<id>/menu/ — public menu for a specific merchant."""
    try:
        merchant = MerchantProfile.objects.get(pk=pk)
    except MerchantProfile.DoesNotExist:
        return Response({"error": "Merchant not found."}, status=status.HTTP_404_NOT_FOUND)
    items = merchant.menu_items.filter(is_available=True).order_by("category", "name")
    return Response(
        cache.get_or_set(
            f"zentro:menu:{pk}",
            lambda: MenuItemSerializer(items, many=True).data,
            120,
        )
    )


# ── Categories ────────────────────────────────────────────────────────────────

def _categories_qs(merchant):
    return MenuCategory.objects.filter(merchant=merchant).annotate(
        item_count=Count("menu_items", filter=Q(menu_items__status="active"))
    )


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def merchant_categories(request):
    """GET/POST /api/merchants/categories/ — manage the merchant's menu categories."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    if request.method == "GET":
        return Response(MenuCategorySerializer(_categories_qs(merchant), many=True).data)

    serializer = MenuCategorySerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    serializer.save(merchant=merchant)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def merchant_category_detail(request, pk):
    """PATCH/DELETE /api/merchants/categories/<id>/ — update or delete a category."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    try:
        category = MenuCategory.objects.get(pk=pk, merchant=merchant)
    except MenuCategory.DoesNotExist:
        return Response({"error": "Category not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "DELETE":
        category.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = MenuCategorySerializer(category, data=request.data, partial=True)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    serializer.save()
    return Response(serializer.data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def merchant_categories_reorder(request):
    """
    POST /api/merchants/categories/reorder/ — bulk reorder.
    Body: {"ids": [12, 3, 7]} — order in which categories should appear.
    """
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    ids = request.data.get("ids")
    if not isinstance(ids, list) or not ids:
        return Response({"error": "ids must be a non-empty list."}, status=status.HTTP_400_BAD_REQUEST)

    categories = {
        c.id: c
        for c in MenuCategory.objects.filter(merchant=merchant, pk__in=ids)
    }
    for order, category_id in enumerate(ids):
        category = categories.get(category_id)
        if category is not None and category.display_order != order:
            category.display_order = order
            category.save(update_fields=["display_order", "updated_at"])

    return Response(MenuCategorySerializer(_categories_qs(merchant), many=True).data)


# ── Option groups & options (variants / modifiers / extras) ──────────────────

def _get_owned_menu_item(merchant, pk):
    try:
        return MenuItem.objects.get(pk=pk, merchant=merchant)
    except MenuItem.DoesNotExist:
        return None


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def menu_item_option_groups(request, pk):
    """
    GET/POST /api/merchants/menu-items/<pk>/option-groups/
    Create a group (with optional nested options) for a menu item.
    """
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    menu_item = _get_owned_menu_item(merchant, pk)
    if menu_item is None:
        return Response({"error": "Menu item not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        groups = menu_item.option_groups.all().order_by("display_order", "id")
        return Response(MenuOptionGroupSerializer(groups, many=True).data)

    serializer = MenuOptionGroupSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # A reused group must arrive with all of its choices, or not at all.
    nested_options = serializer.validated_data.pop("options", [])
    with db_transaction.atomic():
        group = serializer.save(merchant=merchant, menu_item=menu_item)
        for index, choice in enumerate(nested_options):
            choice.setdefault("display_order", index)
            MenuOption.objects.create(merchant=merchant, group=group, **choice)

    return Response(
        MenuOptionGroupSerializer(group).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def menu_item_option_group_detail(request, pk, gpk):
    """GET/PATCH/DELETE /api/merchants/menu-items/<pk>/option-groups/<gpk>/"""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    menu_item = _get_owned_menu_item(merchant, pk)
    if menu_item is None:
        return Response({"error": "Menu item not found."}, status=status.HTTP_404_NOT_FOUND)

    try:
        group = MenuOptionGroup.objects.get(pk=gpk, menu_item=menu_item, merchant=merchant)
    except MenuOptionGroup.DoesNotExist:
        return Response({"error": "Option group not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        return Response(MenuOptionGroupSerializer(group).data)

    if request.method == "DELETE":
        group.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = MenuOptionGroupSerializer(group, data=request.data, partial=True)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    serializer.save()
    return Response(MenuOptionGroupSerializer(group).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def menu_item_option_create(request, pk, gpk):
    """POST /api/merchants/menu-items/<pk>/option-groups/<gpk>/options/"""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    menu_item = _get_owned_menu_item(merchant, pk)
    if menu_item is None:
        return Response({"error": "Menu item not found."}, status=status.HTTP_404_NOT_FOUND)

    try:
        group = MenuOptionGroup.objects.get(pk=gpk, menu_item=menu_item, merchant=merchant)
    except MenuOptionGroup.DoesNotExist:
        return Response({"error": "Option group not found."}, status=status.HTTP_404_NOT_FOUND)

    serializer = MenuOptionSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    serializer.save(merchant=merchant, group=group)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def menu_item_option_detail(request, pk, gpk, opk):
    """PATCH/DELETE /api/merchants/menu-items/<pk>/option-groups/<gpk>/options/<opk>/"""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    menu_item = _get_owned_menu_item(merchant, pk)
    if menu_item is None:
        return Response({"error": "Menu item not found."}, status=status.HTTP_404_NOT_FOUND)

    try:
        option = MenuOption.objects.get(
            pk=opk, group_id=gpk, group__menu_item=menu_item, merchant=merchant
        )
    except MenuOption.DoesNotExist:
        return Response({"error": "Option not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "DELETE":
        option.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = MenuOptionSerializer(option, data=request.data, partial=True)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    serializer.save()
    return Response(serializer.data)


# ── Menu items ────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_menu_items(request):
    """GET /api/merchants/menu-items/my-items/ — merchant's full menu (all items)."""
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    items = (
        MenuItem.objects.filter(merchant=merchant)
        .select_related("category_ref")
        .prefetch_related("option_groups__options")
        .order_by("category", "name")
    )
    return Response(MenuItemEditorSerializer(items, many=True).data)


class MenuScanThrottle(ScopedRateThrottle):
    """Caps Gemini spend per merchant (scope: "menu_scan").

    `api_view` does not propagate a `throttle_scope` set on the function, so
    the scope is pinned here.
    """

    def allow_request(self, request, view):
        self.scope = "menu_scan"
        self.rate = self.get_rate()
        self.num_requests, self.duration = self.parse_rate(self.rate)
        return SimpleRateThrottle.allow_request(self, request, view)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@throttle_classes([MenuScanThrottle])
def scan_menu(request):
    """
    POST /api/merchants/menu-items/scan-menu/ — multipart, field="file".

    Gemini reads a menu photo/PDF; every item becomes an active MenuItem with
    its dietary tags, allergens, calories, variants (e.g. sizes) and add-ons,
    creating categories as needed. Items that already exist in the same
    category (case-insensitive name) are skipped so a re-scan does not
    duplicate the menu.
    """
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    try:
        data, mime_type = sniff_menu_upload(request.FILES.get("file"))
        json_text, truncated, model_used = extract_menu(data, mime_type)
    except MenuScanError as e:
        return Response({"error": str(e)}, status=e.status_code)

    scanned, skipped_rows = parse_menu(json_text)
    if not scanned:
        return Response(
            {"error": "No menu items could be read from this file. Try a clearer photo."},
            status=status.HTTP_422_UNPROCESSABLE_ENTITY,
        )

    counts = {"items": 0, "categories": 0, "duplicates": 0, "variants": 0, "add_ons": 0}
    used_categories = set()
    try:
        with db_transaction.atomic():
            categories = {c.name.lower(): c for c in MenuCategory.objects.filter(merchant=merchant)}
            next_order = max((c.display_order for c in categories.values()), default=-1) + 1
            existing = {
                (cat.lower(), name.lower())
                for cat, name in MenuItem.objects.filter(merchant=merchant)
                .exclude(status=MenuItem.STATUS_ARCHIVED)
                .values_list("category", "name")
            }

            for row in scanned:
                key = row.category.lower()
                category_obj = categories.get(key)
                if category_obj is None:
                    category_obj = MenuCategory.objects.create(
                        merchant=merchant, name=row.category, display_order=next_order,
                    )
                    categories[key] = category_obj
                    next_order += 1
                    counts["categories"] += 1

                dedupe_key = (category_obj.name.lower(), row.name.lower())
                if dedupe_key in existing:
                    counts["duplicates"] += 1
                    continue
                existing.add(dedupe_key)
                used_categories.add(category_obj.pk)

                item = MenuItem.objects.create(
                    merchant=merchant,
                    category_ref=category_obj,
                    category=category_obj.name,
                    name=row.name,
                    price=row.price,
                    emoji=row.emoji,
                    description=row.description,
                    dietary_tags=row.dietary_tags,
                    allergens=row.allergens,
                    calories=row.calories,
                    is_featured=row.is_featured,
                    is_available=True,
                    status=MenuItem.STATUS_ACTIVE,
                )
                counts["items"] += 1
                _create_scanned_options(merchant, item, row)
                counts["variants"] += len(row.variants)
                counts["add_ons"] += len(row.add_ons)

            # Signals clear the public menu cache per save, but a customer
            # request between a save and the commit could re-cache the old menu.
            db_transaction.on_commit(lambda: cache.delete(f"zentro:menu:{merchant.pk}"))
    except IntegrityError:
        return Response(
            {"error": "Your menu changed while scanning. Please try again."},
            status=status.HTTP_409_CONFLICT,
        )

    return Response({
        "success": True,
        "items_count": counts["items"],
        "categories_count": counts["categories"],
        "categories_used": len(used_categories),
        "variants_count": counts["variants"],
        "add_ons_count": counts["add_ons"],
        "duplicates_skipped": counts["duplicates"],
        "rows_skipped": skipped_rows,
        "truncated": truncated,
        "model": model_used,
    }, status=status.HTTP_201_CREATED)


def _create_scanned_options(merchant, item, row) -> None:
    """Attach a scanned item's variants and add-ons as option groups."""
    order = 0
    if row.variants:
        group = MenuOptionGroup.objects.create(
            merchant=merchant, menu_item=item, name=row.variant_group,
            kind=MenuOptionGroup.KIND_VARIANT, required=True, min_select=1, max_select=1,
            display_order=order,
        )
        default_idx = min(range(len(row.variants)), key=lambda i: row.variants[i].price)
        MenuOption.objects.bulk_create([
            MenuOption(
                merchant=merchant, group=group, name=v.name, price=v.price,
                is_default=(i == default_idx), display_order=i,
            )
            for i, v in enumerate(row.variants)
        ])
        order += 1
    if row.add_ons:
        group = MenuOptionGroup.objects.create(
            merchant=merchant, menu_item=item, name="Add-ons",
            kind=MenuOptionGroup.KIND_MODIFIER, required=False, min_select=0,
            max_select=len(row.add_ons), display_order=order,
        )
        MenuOption.objects.bulk_create([
            MenuOption(merchant=merchant, group=group, name=a.name, price_delta=a.price, display_order=i)
            for i, a in enumerate(row.add_ons)
        ])


@extend_schema(
    request=MenuItemEditorSerializer,
    responses={
        200: MenuItemSerializer(many=True),
        201: MenuItemEditorSerializer,
        400: ErrorResponseSerializer,
    },
    summary="List or create merchant menu items",
)
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def menu_item_list_create(request):
    """
    GET  /api/merchants/menu-items/ — merchant's items
    POST /api/merchants/menu-items/ — create new item
    """
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    if request.method == "GET":
        items = MenuItem.objects.filter(merchant=merchant).order_by("category", "name")
        return Response(MenuItemSerializer(items, many=True).data)

    serializer = MenuItemEditorSerializer(data=request.data, context={"merchant": merchant})
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    serializer.save(merchant=merchant)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def menu_item_detail(request, pk):
    """
    GET    /api/merchants/menu-items/<id>/
    PATCH  /api/merchants/menu-items/<id>/
    DELETE /api/merchants/menu-items/<id>/
    """
    try:
        item = MenuItem.objects.get(pk=pk)
    except MenuItem.DoesNotExist:
        return Response({"error": "Menu item not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        item = (
            MenuItem.objects
            .select_related("category_ref")
            .prefetch_related("option_groups__options")
            .get(pk=pk)
        )
        return Response(MenuItemEditorSerializer(item).data)

    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    if item.merchant != merchant:
        return Response(
            {"error": "You can only edit your own menu items."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == "DELETE":
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = MenuItemEditorSerializer(item, data=request.data, partial=True, context={"merchant": merchant})
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    serializer.save()
    return Response(serializer.data)


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def toggle_availability(request, pk):
    """PATCH /api/merchants/menu-items/<id>/toggle-availability/"""
    try:
        item = MenuItem.objects.get(pk=pk)
    except MenuItem.DoesNotExist:
        return Response({"error": "Menu item not found."}, status=status.HTTP_404_NOT_FOUND)

    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    if item.merchant != merchant:
        return Response({"error": "Not your item."}, status=status.HTTP_403_FORBIDDEN)

    item.is_available = not item.is_available
    item.save(update_fields=["is_available", "updated_at"])
    return Response(MenuItemEditorSerializer(item).data)


# ── Analytics ─────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def merchant_analytics(request):
    """GET /api/merchants/analytics/?days=30
    or  /api/merchants/analytics/?date_from=2025-01-01&date_to=2025-01-31

    Returns a rich analytics summary computed in the merchant's local timezone:
    KPIs, filled daily series, today/yesterday, hourly velocity, status /
    fulfillment / type / source / payment breakdowns, top items & customers,
    new vs returning customers and loyalty stats.
    """
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    raw_date_from = request.query_params.get("date_from")
    raw_date_to = request.query_params.get("date_to")

    try:
        days = max(1, min(int(request.query_params.get("days", 30)), 90))
    except (TypeError, ValueError):
        days = 30

    from orders.models import Order, OrderItem

    tz = ZoneInfo(merchant.timezone or "Asia/Kathmandu")
    now_local = timezone.localtime(timezone.now(), tz)
    local_today = now_local.date()

    day_start = lambda d: datetime.combine(d, dt_time.min).replace(tzinfo=tz)

    today_start = day_start(local_today)
    yesterday_start = today_start - timedelta(days=1)

    # Support explicit date_from / date_to or fall back to days parameter.
    d_from = d_to = None
    if raw_date_from and raw_date_to:
        try:
            d_from = date.fromisoformat(str(raw_date_from))
            d_to = date.fromisoformat(str(raw_date_to))
        except (TypeError, ValueError) as exc:
            import logging
            logging.warning("merchant_analytics: failed to parse date_from=%r date_to=%r: %s", raw_date_from, raw_date_to, exc)
            d_from = d_to = None

    if d_from is not None and d_to is not None:
        if d_from > d_to:
            d_from, d_to = d_to, d_from
        period_start = day_start(d_from)
        period_end = day_start(d_to) + timedelta(days=1)
        days = max(1, (d_to - d_from).days + 1)
    else:
        period_start = today_start - timedelta(days=days - 1)
        period_end = today_start + timedelta(days=1)

    # Heavy aggregation below — serve a version-checked cache when possible.
    analytics_ver = cache.get(f"zentro:analytics_ver:{merchant.id}", 1)
    analytics_key = f"zentro:analytics:{merchant.id}:{analytics_ver}:{days}:{d_from or ''}:{d_to or ''}"
    cached = cache.get(analytics_key)
    if cached is not None:
        return Response(cached)

    # All merchant non-cancelled orders (for global today/weekly velocity and stats)
    all_orders_qs = Order.objects.filter(
        merchant=merchant
    ).exclude(status=Order.STATUS_CANCELLED)

    # Period-specific orders define revenue/orders for the requested date range
    orders_qs = all_orders_qs.filter(
        created_at__gte=period_start,
        created_at__lt=period_end,
    )

    agg = orders_qs.aggregate(
        total_revenue=Sum("total_amount"),
        total_orders=Count("id"),
        avg_order_value=Avg("total_amount"),
    )

    # ── Daily series (every calendar day in the period, zeros filled) ─────────
    daily_rows = (
        orders_qs
        .annotate(date=TruncDate("created_at", tzinfo=tz))
        .values("date")
        .annotate(revenue=Sum("total_amount"), orders=Count("id"))
    )
    daily_map = {r["date"]: r for r in daily_rows}
    daily_map_str = {str(r["date"]): r for r in daily_rows}
    daily_revenue = []
    for i in range(days):
        d = period_start.date() + timedelta(days=i)
        d_str = str(d)
        row = daily_map.get(d) or daily_map_str.get(d_str) or {}
        daily_revenue.append({
            "date": d_str,
            "revenue": float(row.get("revenue") or 0),
            "orders": int(row.get("orders") or 0),
        })

    def _day_summary(start):
        sub = all_orders_qs.filter(created_at__gte=start, created_at__lt=start + timedelta(days=1))
        s = sub.aggregate(revenue=Sum("total_amount"), orders=Count("id"))
        return {"revenue": float(s["revenue"] or 0), "orders": int(s["orders"] or 0)}

    today = _day_summary(today_start)
    yesterday = _day_summary(yesterday_start)

    # ── Hourly velocity (today) + busiest hours (whole period) ────────────────
    def _hourly_series(qs):
        rows = (
            qs
            .annotate(hour=ExtractHour("created_at", tzinfo=tz))
            .values("hour")
            .annotate(count=Count("id"))
        )
        counts = {r["hour"]: int(r["count"]) for r in rows}
        return [{"hour": h, "count": counts.get(h, 0)} for h in range(24)]

    hourly_velocity = _hourly_series(
        all_orders_qs.filter(created_at__gte=today_start, created_at__lt=today_start + timedelta(days=1))
    )
    busiest_hours = _hourly_series(orders_qs)


    # ── Top items ─────────────────────────────────────────────────────────────
    top_items = (
        OrderItem.objects
        .filter(order__merchant=merchant, order__created_at__gte=period_start, order__created_at__lt=period_end)
        .exclude(order__status=Order.STATUS_CANCELLED)
        .values("name")
        .annotate(total_qty=Sum("quantity"), total_revenue=Sum("subtotal"))
        .order_by("-total_qty")[:10]
    )

    # ── Top customers ─────────────────────────────────────────────────────────
    top_customers = (
        orders_qs
        .exclude(customer=None)
        .values("customer__full_name", "customer__user__email")
        .annotate(order_count=Count("id"), total_spent=Sum("total_amount"))
        .order_by("-order_count", "-total_spent")[:10]
    )

    # ── Status breakdown (all statuses, including cancelled) ──────────────────
    status_rows = (
        Order.objects
        .filter(merchant=merchant, created_at__gte=period_start, created_at__lt=period_end)
        .values("status")
        .annotate(count=Count("id"))
    )
    status_map = {r["status"]: int(r["count"]) for r in status_rows}
    orders_by_status = {code: status_map.get(code, 0) for code, _ in Order.STATUS_CHOICES}

    def _breakdown(field, choices):
        rows = (
            orders_qs
            .values(field)
            .annotate(count=Count("id"))
        )
        counts = {r[field]: int(r["count"]) for r in rows}
        return {code: counts.get(code, 0) for code, _ in choices}

    orders_by_fulfillment = _breakdown("fulfillment_type", Order.FULFILLMENT_CHOICES)
    orders_by_type = _breakdown("order_type", Order.ORDER_TYPE_CHOICES)
    orders_by_source = _breakdown("source", Order.SOURCE_CHOICES)

    payment_rows = (
        orders_qs
        .exclude(payment_method="")
        .values("payment_method")
        .annotate(count=Count("id"), amount=Sum("total_amount"))
        .order_by("-amount")
    )
    orders_by_payment = [
        {
            "method": r["payment_method"],
            "count": int(r["count"]),
            "revenue": float(r["amount"] or 0),
        }
        for r in payment_rows
    ]

    # ── Customer health ───────────────────────────────────────────────────────
    customer_orders = orders_qs.exclude(customer=None)
    total_customers = customer_orders.values("customer").distinct().count()
    new_customers = (
        customer_orders
        .values("customer")
        .annotate(first=Min("created_at"))
        .filter(first__gte=period_start)
        .count()
    )
    returning_customers = max(total_customers - new_customers, 0)
    guest_orders = orders_qs.filter(customer=None).count()

    # ── Weekly comparison ─────────────────────────────────────────────────────
    week_start = local_today - timedelta(days=local_today.weekday())
    prev_week_start = week_start - timedelta(days=7)

    def _week_summary(start):
        s = all_orders_qs.filter(created_at__gte=day_start(start), created_at__lt=day_start(start) + timedelta(days=7)).aggregate(
            revenue=Sum("total_amount"), orders=Count("id")
        )
        return {"revenue": float(s["revenue"] or 0), "orders": int(s["orders"] or 0)}

    weekly = {
        "this_week": _week_summary(week_start),
        "last_week": _week_summary(prev_week_start),
    }

    # ── Loyalty ───────────────────────────────────────────────────────────────
    from loyalty.models import CustomerMerchantWallet, PointTransaction, Redemption

    active_members = CustomerMerchantWallet.objects.filter(merchant=merchant).count()
    points_issued = (
        PointTransaction.objects
        .filter(
            merchant=merchant,
            created_at__gte=period_start,
            created_at__lt=period_end,
            transaction_type__in=["EARNED", "MISSION_BONUS"],
        )
        .aggregate(total=Sum("points"))["total"] or 0
    )
    rewards_redeemed = Redemption.objects.filter(
        reward__merchant=merchant,
        created_at__gte=period_start,
        created_at__lt=period_end,
    ).count()
    punch_cards_redeemed = Order.objects.filter(
        merchant=merchant,
        created_at__gte=period_start,
        created_at__lt=period_end,
        order_type=Order.ORDER_TYPE_PUNCH_REDEMPTION,
    ).count()

    data = {
        "period_days": days,
        "total_revenue": float(agg["total_revenue"] or 0),
        "total_orders": agg["total_orders"] or 0,
        "avg_order_value": round(float(agg["avg_order_value"] or 0), 2),
        "today": today,
        "yesterday": yesterday,
        "daily_revenue": daily_revenue,
        "hourly_velocity": hourly_velocity,
        "busiest_hours": busiest_hours,
        "top_items": list(top_items),
        "top_customers": [
            {
                "name": c["customer__full_name"] or c["customer__user__email"],
                "order_count": c["order_count"],
                "total_spent": c["total_spent"],
            }
            for c in top_customers
        ],
        "orders_by_status": orders_by_status,
        "orders_by_fulfillment": orders_by_fulfillment,
        "orders_by_type": orders_by_type,
        "orders_by_source": orders_by_source,
        "orders_by_payment": orders_by_payment,
        "customers": {
            "total_customers": total_customers,
            "new_customers": new_customers,
            "returning_customers": returning_customers,
            "guest_orders": guest_orders,
        },
        "weekly": weekly,
        "loyalty": {
            "active_members": active_members,
            "points_issued": float(points_issued),
            "rewards_redeemed": rewards_redeemed,
            "punch_cards_redeemed": punch_cards_redeemed,
        },
    }
    cache.set(analytics_key, data, 120)
    return Response(data)


# ── Table management ──────────────────────────────────────────────────────────

from django.db import transaction as db_transaction
from rest_framework import serializers as _serializers


# Table and area management lives in merchants/table_views.py.


# ── Public table resolution ───────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([AllowAny])
def public_resolve_table(request, slug, public_token):
    """
    GET /api/merchants/public/{slug}/tables/{public_token}/
    Resolves a public table QR token to merchant + table info.
    """
    try:
        merchant = MerchantProfile.objects.get(slug=slug)
    except MerchantProfile.DoesNotExist:
        return Response(
            {"error": "Merchant not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    try:
        table = MerchantTable.objects.get(
            public_token=public_token,
            merchant=merchant,
            is_active=True,
        )
    except MerchantTable.DoesNotExist:
        return Response(
            {"error": "Invalid or inactive table QR code."},
            status=status.HTTP_404_NOT_FOUND,
        )

    from orders.services.dining import get_active_dining_session
    session = get_active_dining_session(merchant, table=table)
    active_session_data = None
    if session and session.bill_order:
        active_session_data = {
            "session_id": str(session.session_id),
            "bill_order_id": session.bill_order.id,
            "bill_order_number": f"#{session.bill_order.id}",
            "total_amount": str(session.bill_order.total_amount),
            "items_count": session.bill_order.items.count(),
        }

    return Response({
        "merchant": {
            "id": merchant.id,
            "name": merchant.business_name,
            "slug": merchant.slug,
            "logo": merchant.logo_url,
            "table_ordering_enabled": merchant.table_ordering_enabled,
        },
        "table": {
            "id": table.id,
            "name": table.name,
            "table_number": table.table_number,
            "public_token": table.public_token,
        },
        "active_session": active_session_data,
    })


@api_view(["GET"])
@permission_classes([AllowAny])
def public_resolve_table_by_token(request, public_token):
    """
    GET /api/merchants/public/tables/{public_token}/
    Resolves a public table QR token to merchant + table info without requiring the slug.
    """
    try:
        table = MerchantTable.objects.select_related("merchant").get(
            public_token=public_token,
            is_active=True,
        )
    except MerchantTable.DoesNotExist:
        return Response(
            {"error": "Invalid or inactive table QR code."},
            status=status.HTTP_404_NOT_FOUND,
        )

    merchant = table.merchant
    from orders.services.dining import get_active_dining_session
    session = get_active_dining_session(merchant, table=table)
    active_session_data = None
    if session and session.bill_order:
        active_session_data = {
            "session_id": str(session.session_id),
            "bill_order_id": session.bill_order.id,
            "bill_order_number": f"#{session.bill_order.id}",
            "total_amount": str(session.bill_order.total_amount),
            "items_count": session.bill_order.items.count(),
        }

    return Response({
        "merchant": {
            "id": merchant.id,
            "name": merchant.business_name,
            "slug": merchant.slug,
            "logo": merchant.logo_url,
            "table_ordering_enabled": merchant.table_ordering_enabled,
        },
        "table": {
            "id": table.id,
            "name": table.name,
            "table_number": table.table_number,
            "public_token": table.public_token,
        },
        "active_session": active_session_data,
    })

# ── PDF Menu ─────────────────────────────────────────────────────────────────

@api_view(["GET", "POST", "DELETE"])
@permission_classes([IsAuthenticated])
def merchant_pdf_menu(request):
    """
    GET    /api/merchants/pdf-menu/             — fetch current PDF menu + QR info
    POST   /api/merchants/pdf-menu/             — upload/replace PDF menu (multipart, field="file")
    DELETE /api/merchants/pdf-menu/             — remove the PDF menu
    """
    try:
        merchant = _get_merchant(request.user)
    except PermissionError as e:
        return Response({"error": str(e)}, status=status.HTTP_403_FORBIDDEN)

    if not merchant.slug:
        return Response({"error": "Merchant slug not set."}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == "GET":
        return Response(_pdf_menu_payload(merchant, request))

    if request.method == "DELETE":
        if merchant.pdf_menu_url:
            _delete_pdf_menu_file(merchant.pdf_menu_url, merchant.pdf_menu_page_count)
        merchant.pdf_menu_url = ""
        merchant.pdf_menu_page_count = 0
        merchant.save(update_fields=["pdf_menu_url", "pdf_menu_page_count", "updated_at"])
        return Response(_pdf_menu_payload(merchant, request), status=status.HTTP_200_OK)

    # POST — upload/replace
    file = request.FILES.get("file")
    if not file:
        return Response({"error": "No file provided. Use multipart field 'file'."},
                        status=status.HTTP_400_BAD_REQUEST)

    content_type = (file.content_type or "").lower()
    if content_type != "application/pdf":
        return Response({"error": "Only PDF files are allowed."},
                        status=status.HTTP_400_BAD_REQUEST)

    try:
        pdf_data = validate_pdf_upload(file)
    except UploadValidationError as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    # Remove any previous PDF to avoid orphaned files
    if merchant.pdf_menu_url:
        _delete_pdf_menu_file(merchant.pdf_menu_url, merchant.pdf_menu_page_count)

    filename = f"menus/{uuid_module.uuid4().hex}.pdf"
    saved_path = default_storage.save(filename, ContentFile(pdf_data))
    file_url = request.build_absolute_uri(settings.MEDIA_URL + saved_path)

    merchant.pdf_menu_url = file_url
    merchant.pdf_menu_page_count = _render_pdf_menu_pages(saved_path, request, merchant)
    merchant.save(update_fields=["pdf_menu_url", "pdf_menu_page_count", "updated_at"])

    return Response(_pdf_menu_payload(merchant, request), status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([AllowAny])
def public_pdf_menu(request, slug, public_token):
    """
    GET /api/merchants/public/{slug}/pdf-menu/{public_token}/
    Public resolution for a PDF-menu QR code. Returns the merchant + PDF URL,
    or a friendly error when no PDF has been uploaded yet.
    """
    try:
        merchant = MerchantProfile.objects.get(slug=slug, is_approved=True)
    except MerchantProfile.DoesNotExist:
        return Response({"error": "Merchant not found."},
                        status=status.HTTP_404_NOT_FOUND)

    if merchant.pdf_menu_token != public_token:
        return Response({"error": "Invalid or expired PDF menu QR code."},
                        status=status.HTTP_404_NOT_FOUND)

    if not merchant.pdf_menu_url:
        return Response({
            "merchant": {
                "id": merchant.id,
                "name": merchant.business_name,
                "slug": merchant.slug,
                "logo": merchant.logo_url,
            },
            "has_pdf": False,
            "pdf_url": None,
            "pages": [],
        }, status=status.HTTP_200_OK)

    return Response({
        "merchant": {
            "id": merchant.id,
            "name": merchant.business_name,
            "slug": merchant.slug,
            "logo": merchant.logo_url,
            "address": merchant.address,
            "phone": merchant.phone,
        },
        "has_pdf": True,
        "pdf_url": _pdf_menu_file_url(request, merchant),
        "pages": [
            {"index": i, "url": url}
            for i, url in enumerate(_pdf_menu_page_urls(request, merchant))
        ],
    })


@xframe_options_exempt
def public_pdf_menu_file(request, slug, public_token):
    """
    GET /api/merchants/public/{slug}/pdf-menu/{public_token}/file/
    Streams the merchant's PDF menu so the browser can embed it in a frame
    (X-Frame-Options is stripped via xframe_options_exempt). Requires the
    QR token so files aren't publicly enumerable.
    """
    try:
        merchant = MerchantProfile.objects.get(slug=slug, is_approved=True)
    except MerchantProfile.DoesNotExist:
        return JsonResponse({"error": "Merchant not found."}, status=404)

    if merchant.pdf_menu_token != public_token:
        return JsonResponse({"error": "Invalid or expired PDF menu QR code."}, status=404)

    if not merchant.pdf_menu_url:
        return JsonResponse({"error": "No PDF menu uploaded yet."}, status=404)

    rel = merchant.pdf_menu_url.split(settings.MEDIA_URL, 1)[1] if settings.MEDIA_URL in merchant.pdf_menu_url else None
    if not rel:
        return JsonResponse({"error": "PDF file missing."}, status=404)

    try:
        pdf_file = default_storage.open(rel)
    except FileNotFoundError:
        return JsonResponse({"error": "PDF file missing."}, status=404)

    if request.GET.get("download"):
        response = FileResponse(pdf_file, content_type="application/pdf")
        response["Content-Disposition"] = "attachment; filename=menu.pdf"
    else:
        response = FileResponse(pdf_file, content_type="application/pdf")
        response["Content-Disposition"] = "inline; filename=menu.pdf"
    response["Cache-Control"] = "public, max-age=86400"
    return response


def _pdf_menu_file_url(request, merchant) -> str:
    """Absolute URL of the embeddable PDF streaming endpoint."""
    if not merchant.pdf_menu_url:
        return None
    return request.build_absolute_uri(
        reverse("public-pdf-menu-file", kwargs={
            "slug": merchant.slug,
            "public_token": merchant.pdf_menu_token,
        })
    )


def _render_pdf_menu_pages(pdf_rel_path, request, merchant):
    """
    Render the merchant's PDF menu into per-page JPEG images (scaled ~2x / ~144dpi)
    so phones can view the menu inline like a photo gallery — avoiding the browser's
    PDF 'Open' prompt on iOS. Returns the number of pages rendered (0 on failure).
    """
    try:
        opened = default_storage.open(pdf_rel_path, "rb")
    except FileNotFoundError:
        return 0

    base_name = pdf_rel_path[:-4] if pdf_rel_path.endswith(".pdf") else pdf_rel_path
    count = 0
    try:
        try:
            import pymupdf as fitz
        except ImportError:  # older pymupdf versions expose the classic `fitz` alias
            import fitz
        with fitz.open(stream=opened.read(), filetype="pdf") as doc:
            count = doc.page_count
            matrix = fitz.Matrix(2.0, 2.0)  # ~144dpi for crisp text on phones
            for i in range(count):
                pix = doc.load_page(i).get_pixmap(matrix=matrix)
                default_storage.save(f"{base_name}_p{i}.jpg", ContentFile(pix.tobytes("jpeg")))
    except Exception:
        # Never break the upload if rendering fails — the PDF embed remains as a fallback.
        return 0
    finally:
        opened.close()
    return count


def _pdf_menu_page_urls(request, merchant):
    """Absolute URLs of the image-rendered pages of the merchant's PDF menu."""
    if not merchant.pdf_menu_url or merchant.pdf_menu_page_count <= 0:
        return []
    rel = merchant.pdf_menu_url.split(settings.MEDIA_URL, 1)[1] if settings.MEDIA_URL in merchant.pdf_menu_url else None
    if not rel or not rel.endswith(".pdf"):
        return []
    base = rel[:-4]
    return [
        request.build_absolute_uri(f"{settings.MEDIA_URL}{base}_p{i}.jpg")
        for i in range(merchant.pdf_menu_page_count)
    ]


def _pdf_menu_payload(merchant, request):
    frontend_url = getattr(settings, "FRONTEND_URL", f"{request.scheme}://{request.get_host()}")
    pdf_menu_page_url = f"{frontend_url.rstrip('/')}/m/{merchant.slug}/pdf-menu/{merchant.pdf_menu_token}"
    return {
        "has_pdf": bool(merchant.pdf_menu_url),
        "pdf_url": _pdf_menu_file_url(request, merchant) or None,
        "pdf_menu_token": merchant.pdf_menu_token,
        "pdf_menu_page_url": pdf_menu_page_url,
    }


def _delete_pdf_menu_file(file_url, page_count=0):
    """Best-effort removal of a previously stored PDF menu file and its rendered pages."""
    try:
        if file_url and settings.MEDIA_URL in file_url:
            rel = file_url.split(settings.MEDIA_URL, 1)[1]
            default_storage.delete(rel)
            if rel.endswith(".pdf") and page_count > 0:
                base = rel[:-4]
                default_storage.delete([f"{base}_p{i}.jpg" for i in range(page_count)])
    except Exception:
        pass