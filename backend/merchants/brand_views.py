# merchants/brand_views.py
"""
Brand + branches endpoints.

Mounted at /api/brands/:
  GET    /api/brands/<slug>/                         — public brand page
  GET    /api/brands/me/                             — owner dashboard payload
  PATCH  /api/brands/me/                             — update owned brand
  DELETE /api/brands/me/                             — delete owned brand
  POST   /api/brands/                                — create brand for owner
  POST   /api/brands/me/invites/                     — invite branch by storefront slug
  DELETE /api/brands/me/invites/<id>/                — cancel pending invite
  DELETE /api/brands/me/branches/<id>/               — remove branch from brand
  POST   /api/brands/me/leave/                       — branch owner leaves brand
  POST   /api/brands/invites/<id>/accept/            — accept invitation
  POST   /api/brands/invites/<id>/decline/           — decline invitation
"""

from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.db.models import Prefetch
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from notifications.models import Notification
from notifications.services import send_notification

from .models import Brand, BrandInvitation, MerchantProfile
from .serializers import (
    BrandIncomingInvitationSerializer,
    BrandInviteCreateSerializer,
    BrandOwnerSerializer,
    BrandPublicSerializer,
    BrandSummarySerializer,
    BrandWriteSerializer,
)
from .views import _get_merchant, _invalidate_merchant_cache


BRAND_CACHE_TTL = 120


def _brand_cache_key(slug: str) -> str:
    return f"zentro:brand:slug:{slug}"


def _invalidate_brand_cache(slug: str) -> None:
    cache.delete(_brand_cache_key(slug))


def _invalidate_brand_and_branches(brand: Brand, *, old_slug: str | None = None) -> None:
    if old_slug and old_slug != brand.slug:
        _invalidate_brand_cache(old_slug)
    _invalidate_brand_cache(brand.slug)
    for branch in brand.branches.all():
        _invalidate_merchant_cache(branch)


def _owner_error(request):
    if getattr(request, "is_staff_mode", False) or getattr(request, "_staff_worker", None) is not None:
        return Response(
            {"error": "Only the merchant owner can manage a brand."},
            status=status.HTTP_403_FORBIDDEN,
        )
    return None


def _require_owner(request):
    error = _owner_error(request)
    if error is not None:
        return None, error
    try:
        return _get_merchant(request.user), None
    except PermissionError as exc:
        return None, Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)


def _owned_brand(user):
    return Brand.objects.filter(owner=user).first()


def _dashboard_payload(request, merchant: MerchantProfile):
    owned = _owned_brand(request.user)
    current_brand = None
    if merchant.brand_id:
        brand = Brand.objects.filter(pk=merchant.brand_id).first()
        if brand is not None:
            current_brand = {
                "brand": BrandSummarySerializer(brand).data,
                "is_owner": brand.owner_id == request.user.id,
            }

    incoming = []
    if not owned and not merchant.brand_id:
        invitations = (
            BrandInvitation.objects.filter(
                merchant=merchant,
                status=BrandInvitation.STATUS_PENDING,
            )
            .select_related("brand", "merchant")
            .prefetch_related("merchant__photos")
        )
        incoming = BrandIncomingInvitationSerializer(invitations, many=True).data

    return {
        "owned_brand": (
            BrandOwnerSerializer(owned, context={"request": request}).data if owned else None
        ),
        "current_brand": current_brand,
        "incoming_invitations": incoming,
    }


def _invite_target_error(target: MerchantProfile, user) -> str | None:
    if target.user_id == user.id:
        return "You can't invite your own store."
    if not target.is_approved:
        return "Only approved storefronts can be invited as branches."
    if target.brand_id is not None:
        return "This store is already part of a brand."
    if Brand.objects.filter(owner_id=target.user_id).exists():
        return "This store owner already manages a brand."
    if BrandInvitation.objects.filter(
        merchant=target,
        status=BrandInvitation.STATUS_PENDING,
    ).exists():
        return "This store already has a pending brand invitation."
    return None


@api_view(["GET"])
@permission_classes([AllowAny])
def brand_public(request, slug):
    """GET /api/brands/<slug>/ — public brand page with approved branches only."""
    key = _brand_cache_key(slug)
    data = cache.get(key)
    if data is not None:
        return Response(data)

    try:
        brand = Brand.objects.prefetch_related(
            Prefetch(
                "branches",
                queryset=(
                    MerchantProfile.objects.filter(is_approved=True)
                    .select_related("primary_category")
                    .prefetch_related("photos")
                ),
                to_attr="approved_branches",
            )
        ).get(slug=slug)
    except Brand.DoesNotExist:
        return Response({"error": "Brand not found."}, status=status.HTTP_404_NOT_FOUND)

    data = BrandPublicSerializer(brand).data
    cache.set(key, data, BRAND_CACHE_TTL)
    return Response(data)


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def brand_me(request):
    """GET/PATCH/DELETE /api/brands/me/ — owner dashboard, update, or delete brand."""
    merchant, error = _require_owner(request)
    if error is not None:
        return error

    if request.method == "GET":
        return Response(_dashboard_payload(request, merchant))

    brand = _owned_brand(request.user)
    if brand is None:
        return Response(
            {"error": "You don't have a brand yet."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if request.method == "PATCH":
        old_slug = brand.slug
        serializer = BrandWriteSerializer(brand, data=request.data, partial=True)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        try:
            brand = serializer.save()
        except IntegrityError:
            return Response(
                {"error": "This brand link is already taken."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        _invalidate_brand_and_branches(brand, old_slug=old_slug)
        return Response(_dashboard_payload(request, merchant))

    # DELETE — unlink every branch but keep the merchant profiles intact.
    slug = brand.slug
    branch_ids = list(brand.branches.values_list("id", flat=True))
    with transaction.atomic():
        brand.delete()
    merchant.refresh_from_db(fields=["brand"])
    _invalidate_brand_cache(slug)
    for branch in MerchantProfile.objects.filter(pk__in=branch_ids):
        _invalidate_merchant_cache(branch)
    return Response(_dashboard_payload(request, merchant))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def brand_create(request):
    """POST /api/brands/ — create a brand and link the owner's store as its home branch."""
    merchant, error = _require_owner(request)
    if error is not None:
        return error

    if _owned_brand(request.user) is not None:
        return Response(
            {"error": "You already have a brand."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if merchant.brand_id is not None:
        return Response(
            {"error": "This store is already linked to a brand. Leave that brand first."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    serializer = BrandWriteSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        with transaction.atomic():
            brand = serializer.save(owner=request.user)
            merchant.brand = brand
            merchant.save(update_fields=["brand", "updated_at"])
            BrandInvitation.objects.filter(
                merchant=merchant,
                status=BrandInvitation.STATUS_PENDING,
            ).update(
                status=BrandInvitation.STATUS_CANCELLED,
                responded_at=timezone.now(),
            )
    except IntegrityError:
        return Response(
            {"error": "You already have a brand, or that brand link is taken."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    _invalidate_brand_and_branches(brand)
    return Response(_dashboard_payload(request, merchant), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def brand_invite_create(request):
    """POST /api/brands/me/invites/ {merchant_slug} — invite an existing branch."""
    merchant, error = _require_owner(request)
    if error is not None:
        return error

    brand = _owned_brand(request.user)
    if brand is None:
        return Response(
            {"error": "Create a brand before inviting branches."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    serializer = BrandInviteCreateSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    target = (
        MerchantProfile.objects.filter(slug=serializer.validated_data["merchant_slug"])
        .select_related("user")
        .first()
    )
    if target is None:
        return Response(
            {"error": "No storefront found with that link."},
            status=status.HTTP_404_NOT_FOUND,
        )

    target_error = _invite_target_error(target, request.user)
    if target_error:
        return Response({"error": target_error}, status=status.HTTP_400_BAD_REQUEST)

    try:
        with transaction.atomic():
            invitation = BrandInvitation.objects.create(
                brand=brand,
                merchant=target,
                invited_by=request.user,
            )
    except IntegrityError:
        return Response(
            {"error": "This store already has a pending brand invitation."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    send_notification(
        user=target.user,
        title=f"You're invited to join {brand.name}",
        message=(
            f"{brand.name} wants to list {target.business_name} as a branch. "
            "Review the invitation in Brand & branches."
        ),
        notification_type=Notification.TYPE_BRAND_INVITE,
        merchant_name=brand.name,
        context_url="/merchant/brand",
    )
    return Response(
        _dashboard_payload(request, merchant),
        status=status.HTTP_201_CREATED,
    )


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def brand_invite_cancel(request, pk):
    """DELETE /api/brands/me/invites/<id>/ — cancel a pending outgoing invite."""
    merchant, error = _require_owner(request)
    if error is not None:
        return error

    brand = _owned_brand(request.user)
    if brand is None:
        return Response(
            {"error": "You don't have a brand yet."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    invitation = BrandInvitation.objects.filter(
        pk=pk,
        brand=brand,
        status=BrandInvitation.STATUS_PENDING,
    ).first()
    if invitation is None:
        return Response(
            {"error": "Invitation not found or no longer pending."},
            status=status.HTTP_404_NOT_FOUND,
        )

    invitation.status = BrandInvitation.STATUS_CANCELLED
    invitation.responded_at = timezone.now()
    invitation.save(update_fields=["status", "responded_at", "updated_at"])
    return Response(_dashboard_payload(request, merchant))


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def brand_branch_remove(request, pk):
    """DELETE /api/brands/me/branches/<id>/ — unlink a branch from owned brand."""
    merchant, error = _require_owner(request)
    if error is not None:
        return error

    brand = _owned_brand(request.user)
    if brand is None:
        return Response(
            {"error": "You don't have a brand yet."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    target = brand.branches.filter(pk=pk).select_related("user").first()
    if target is None:
        return Response({"error": "Branch not found."}, status=status.HTTP_404_NOT_FOUND)
    if target.user_id == brand.owner_id:
        return Response(
            {"error": "You can't remove your own storefront from your brand."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    slug = brand.slug
    with transaction.atomic():
        target.brand = None
        target.save(update_fields=["brand", "updated_at"])

    _invalidate_brand_cache(slug)
    _invalidate_merchant_cache(target)
    send_notification(
        user=target.user,
        title=f"Removed from {brand.name}",
        message=f"{target.business_name} is no longer listed as a branch of {brand.name}.",
        merchant_name=brand.name,
        context_url="/merchant/brand",
    )
    return Response(_dashboard_payload(request, merchant))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def brand_leave(request):
    """POST /api/brands/me/leave/ — current branch leaves its brand."""
    merchant, error = _require_owner(request)
    if error is not None:
        return error

    if merchant.brand_id is None:
        return Response(
            {"error": "This store isn't linked to a brand."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    brand = merchant.brand
    if brand.owner_id == request.user.id:
        return Response(
            {"error": "You own this brand. Delete it instead of leaving."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    brand_name = brand.name
    owner = brand.owner
    with transaction.atomic():
        merchant.brand = None
        merchant.save(update_fields=["brand", "updated_at"])

    _invalidate_brand_cache(brand.slug)
    _invalidate_merchant_cache(merchant)
    send_notification(
        user=owner,
        title=f"{merchant.business_name} left {brand_name}",
        message=f"{merchant.business_name} is no longer listed as a branch of {brand_name}.",
        merchant_name=brand_name,
        context_url="/merchant/brand",
    )
    return Response(_dashboard_payload(request, merchant))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def brand_invite_accept(request, pk):
    """POST /api/brands/invites/<id>/accept/ — link this storefront to the brand."""
    merchant, error = _require_owner(request)
    if error is not None:
        return error

    invitation = (
        BrandInvitation.objects.filter(
            pk=pk,
            merchant=merchant,
            status=BrandInvitation.STATUS_PENDING,
        )
        .select_related("brand")
        .first()
    )
    if invitation is None:
        return Response(
            {"error": "Invitation not found or no longer pending."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if _owned_brand(request.user) is not None:
        return Response(
            {"error": "You already manage a brand. You can't also join another brand."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if merchant.brand_id is not None:
        return Response(
            {"error": "This store is already part of a brand."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    brand = invitation.brand
    now = timezone.now()
    with transaction.atomic():
        merchant.brand = brand
        merchant.save(update_fields=["brand", "updated_at"])
        invitation.status = BrandInvitation.STATUS_ACCEPTED
        invitation.responded_at = now
        invitation.save(update_fields=["status", "responded_at", "updated_at"])
        BrandInvitation.objects.filter(
            merchant=merchant,
            status=BrandInvitation.STATUS_PENDING,
        ).exclude(pk=invitation.pk).update(
            status=BrandInvitation.STATUS_DECLINED,
            responded_at=now,
        )

    _invalidate_brand_cache(brand.slug)
    _invalidate_merchant_cache(merchant)
    send_notification(
        user=brand.owner,
        title=f"{merchant.business_name} joined {brand.name}",
        message=f"{merchant.business_name} is now listed as a branch of {brand.name}.",
        merchant_name=brand.name,
        context_url="/merchant/brand",
    )
    return Response(_dashboard_payload(request, merchant))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def brand_invite_decline(request, pk):
    """POST /api/brands/invites/<id>/decline/ — decline a pending invitation."""
    merchant, error = _require_owner(request)
    if error is not None:
        return error

    invitation = (
        BrandInvitation.objects.filter(
            pk=pk,
            merchant=merchant,
            status=BrandInvitation.STATUS_PENDING,
        )
        .select_related("brand")
        .first()
    )
    if invitation is None:
        return Response(
            {"error": "Invitation not found or no longer pending."},
            status=status.HTTP_404_NOT_FOUND,
        )

    invitation.status = BrandInvitation.STATUS_DECLINED
    invitation.responded_at = timezone.now()
    invitation.save(update_fields=["status", "responded_at", "updated_at"])
    brand = invitation.brand
    send_notification(
        user=brand.owner,
        title=f"{merchant.business_name} declined {brand.name}",
        message=f"{merchant.business_name} declined the invitation to join {brand.name}.",
        merchant_name=brand.name,
        context_url="/merchant/brand",
    )
    return Response(_dashboard_payload(request, merchant))
