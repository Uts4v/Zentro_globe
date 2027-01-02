# merchants/serializers.py 
import uuid
from decimal import ROUND_HALF_UP

from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field
from .models import (
    Brand,
    BrandInvitation,
    MerchantCategory,
    MerchantPhoto,
    MerchantProfile,
    MenuItem,
    MenuCategory,
    MenuOptionGroup,
    MenuOption,
)
from .hours import merchant_is_open_now, today_hours, validate_opening_hours
import re


class CoordinateField(serializers.DecimalField):
    """
    Map coordinate stored as DECIMAL(9, 6).

    Browsers report GPS fixes with 10+ decimal places; round them to the
    column's 6 (~0.1 m) instead of rejecting the whole save.
    """

    def __init__(self, bound, **kwargs):
        kwargs.setdefault("max_digits", 9)
        kwargs.setdefault("decimal_places", 6)
        kwargs.setdefault("rounding", ROUND_HALF_UP)
        kwargs.setdefault("required", False)
        kwargs.setdefault("allow_null", True)
        super().__init__(min_value=-bound, max_value=bound, **kwargs)

    def validate_precision(self, value):
        # Range-check before quantize(): an out-of-range value would overflow
        # the 9-digit context there and raise instead of failing validation.
        if value > self.max_value:
            self.fail("max_value", max_value=self.max_value)
        if value < self.min_value:
            self.fail("min_value", min_value=self.min_value)
        return value


class MenuCategorySerializer(serializers.ModelSerializer):
    item_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = MenuCategory
        fields = [
            "id", "name", "emoji", "is_active", "display_order",
            "item_count", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_name(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("name cannot be blank.")
        if len(value) > 100:
            raise serializers.ValidationError("name is too long (max 100).")
        return value


class MenuOptionSerializer(serializers.ModelSerializer):
    group = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = MenuOption
        fields = [
            "id", "group", "name", "sku", "price", "price_delta",
            "is_default", "is_available", "display_order",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_name(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("name cannot be blank.")
        if len(value) > 100:
            raise serializers.ValidationError("name is too long (max 100).")
        return value


class MenuOptionGroupSerializer(serializers.ModelSerializer):
    options = MenuOptionSerializer(many=True, required=False)

    class Meta:
        model = MenuOptionGroup
        fields = [
            "id", "name", "kind", "required", "min_select", "max_select",
            "is_active", "display_order", "options",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, attrs):
        min_select = attrs.get("min_select", 0)
        max_select = attrs.get("max_select", 1)
        if max_select < 1:
            raise serializers.ValidationError("max_select must be at least 1.")
        if min_select > max_select:
            raise serializers.ValidationError("min_select cannot exceed max_select.")
        if attrs.get("kind") == "variant" and max_select != 1:
            raise serializers.ValidationError("Variant groups allow exactly one selection (max_select = 1).")
        return attrs


class MenuItemSerializer(serializers.ModelSerializer):
    discount_price = serializers.SerializerMethodField()
    discount_amount = serializers.SerializerMethodField()

    class Meta:
        model = MenuItem
        fields = [
            "id", "name", "description", "price", "image_url",
            "category", "is_available", "is_featured", "loyalty_reward",
            "points_per_item", "emoji", "calories",
            "discount_type", "discount_value", "discount_source",
            "discount_price", "discount_amount",
            "preparation_area", "requires_preparation",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2, allow_null=True))
    def get_discount_price(self, obj):
        return _discount_price(obj)

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2))
    def get_discount_amount(self, obj):
        return _discount_amount(obj)

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("price must be greater than zero.")
        return value

    def validate_points_per_item(self, value):
        if value < 0:
            raise serializers.ValidationError("points_per_item cannot be negative.")
        return value

    def validate_name(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("name cannot be blank.")
        if len(value) > 255:
            raise serializers.ValidationError("name is too long (max 255).")
        return value

    def validate_category(self, value):
        value = (value or "").strip()
        if len(value) > 100:
            raise serializers.ValidationError("category is too long (max 100).")
        return value


class MenuItemEditorSerializer(serializers.ModelSerializer):
    """Merchant-facing payload for the product editor — includes option groups."""
    groups = MenuOptionGroupSerializer(many=True, required=False, read_only=True, source="option_groups")
    category_name = serializers.CharField(source="category_ref.name", read_only=True, default=None)
    from_price = serializers.SerializerMethodField()
    discount_price = serializers.SerializerMethodField()
    discount_amount = serializers.SerializerMethodField()

    class Meta:
        model = MenuItem
        fields = [
            "id", "name", "description", "short_description", "price", "image_url",
            "category", "category_ref", "category_name",
            "is_available", "is_featured", "status",
            "loyalty_reward", "points_per_item", "emoji",
            "dietary_tags", "allergens", "calories", "tax_class", "display_order",
            "discount_type", "discount_value", "discount_source",
            "preparation_area", "requires_preparation",
            "groups", "from_price", "discount_price", "discount_amount",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "discount_source", "created_at", "updated_at"]

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2))
    def get_from_price(self, obj):
        return _from_price(obj)

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2, allow_null=True))
    def get_discount_price(self, obj):
        return _discount_price(obj)

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2))
    def get_discount_amount(self, obj):
        return _discount_amount(obj)

    def validate_discount_value(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("discount_value cannot be negative.")
        return value

    def _apply_manual_source(self, instance, validated_data):
        fields = ("discount_type", "discount_value")
        if not any(name in validated_data for name in fields):
            return
        new_type = validated_data.get("discount_type", instance.discount_type)
        new_value = validated_data.get("discount_value", instance.discount_value)
        if new_type != instance.discount_type or new_value != instance.discount_value:
            instance.discount_source = MenuItem.DISCOUNT_SOURCE_MANUAL

    def create(self, validated_data):
        validated_data["discount_source"] = MenuItem.DISCOUNT_SOURCE_MANUAL
        return super().create(validated_data)

    def update(self, instance, validated_data):
        self._apply_manual_source(instance, validated_data)
        return super().update(instance, validated_data)

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError("price cannot be negative.")
        return value

    def validate_points_per_item(self, value):
        if value < 0:
            raise serializers.ValidationError("points_per_item cannot be negative.")
        return value

    def validate_name(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("name cannot be blank.")
        if len(value) > 255:
            raise serializers.ValidationError("name is too long (max 255).")
        return value

    def validate_category(self, value):
        value = (value or "").strip()
        if len(value) > 100:
            raise serializers.ValidationError("category is too long (max 100).")
        return value

    def validate_category_ref(self, value):
        if value is None:
            return value
        merchant = self.context.get("merchant")
        if merchant is not None and value.merchant != merchant:
            raise serializers.ValidationError("Category does not belong to your business.")
        return value


class PublicMenuItemSerializer(serializers.ModelSerializer):
    """Customer-facing menu item — rich but safe. Server price is authoritative."""
    groups = MenuOptionGroupSerializer(many=True, required=False, read_only=True, source="option_groups")
    from_price = serializers.SerializerMethodField()
    discount_price = serializers.SerializerMethodField()
    discount_amount = serializers.SerializerMethodField()
    category_id = serializers.IntegerField(
        source="category_ref.id", read_only=True, default=None,
    )

    class Meta:
        model = MenuItem
        fields = [
            "id", "name", "description", "short_description", "price", "image_url",
            "emoji", "category", "category_id", "is_featured", "is_available", "status",
            "dietary_tags", "allergens", "calories", "points_per_item", "loyalty_reward",
            "discount_type", "discount_value", "discount_source",
            "groups", "from_price", "discount_price", "discount_amount",
        ]

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2))
    def get_from_price(self, obj):
        return _from_price(obj)

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2, allow_null=True))
    def get_discount_price(self, obj):
        return _discount_price(obj)

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2))
    def get_discount_amount(self, obj):
        return _discount_amount(obj)


def _from_price(menu_item):
    """Minimum purchasable unit price (informational for display only)."""
    from decimal import Decimal

    from config.menu_pricing import apply_discount, resolve_discount

    prices = []
    for group in menu_item.option_groups.filter(is_active=True, kind="variant"):
        for opt in group.options.filter(is_available=True, group__is_active=True):
            if opt.price is not None:
                prices.append(opt.price)
    if not prices:
        base = menu_item.price
        discount_type, discount_value = resolve_discount(menu_item)
        if discount_type != "none":
            base, _ = apply_discount(base, discount_type, discount_value)
        return base
    return min(prices)


def _discount_price(menu_item):
    """Effective base price after the in-force discount, or None when undiscounted."""
    from config.menu_pricing import apply_discount, resolve_discount

    discount_type, discount_value = resolve_discount(menu_item)
    if discount_type == "none":
        return None
    price, _ = apply_discount(menu_item.price, discount_type, discount_value)
    return price


def _discount_amount(menu_item):
    """Per-unit amount saved by the in-force discount (0 when none applies)."""
    from decimal import Decimal

    from config.menu_pricing import apply_discount, resolve_discount

    discount_type, discount_value = resolve_discount(menu_item)
    if discount_type == "none":
        return Decimal("0.00")
    _, cut = apply_discount(menu_item.price, discount_type, discount_value)
    return cut


class MerchantPhotoSerializer(serializers.ModelSerializer):
    """Merchant-managed gallery photo for the storefront and Discover."""

    class Meta:
        model = MerchantPhoto
        fields = ["id", "image_url", "caption", "display_order", "created_at"]
        read_only_fields = ["id", "display_order", "created_at"]

    def validate_image_url(self, value):
        value = (value or "").strip()
        lowered = value.lower()
        if not (lowered.startswith("http://") or lowered.startswith("https://")):
            raise serializers.ValidationError("Photo must be an http(s) image URL.")
        return value

    def validate_caption(self, value):
        return (value or "").strip()[:120]


def _merchant_cover_url(merchant) -> str:
    if merchant.banner_url:
        return merchant.banner_url
    try:
        photos = list(merchant.photos.all())
    except Exception:
        photos = []
    if photos:
        return photos[0].image_url
    return merchant.logo_url or ""


def _merchant_photos(merchant, limit=None):
    try:
        photos = list(merchant.photos.all())
    except Exception:
        photos = []
    if limit is not None:
        photos = photos[:limit]
    return MerchantPhotoSerializer(photos, many=True).data


class BrandSummarySerializer(serializers.ModelSerializer):
    """Compact brand badge embedded in public merchant payloads."""

    class Meta:
        model = Brand
        fields = ["id", "name", "slug", "logo_url", "theme_color"]


class BrandPublicBranchSerializer(serializers.ModelSerializer):
    """Approved branch card rendered on the public brand page."""

    primary_category_detail = serializers.SerializerMethodField()
    cover_url = serializers.SerializerMethodField()
    is_open_now = serializers.SerializerMethodField()
    today_hours = serializers.SerializerMethodField()

    class Meta:
        model = MerchantProfile
        fields = [
            "id", "business_name", "slug", "business_type",
            "primary_category_detail", "city", "area", "address", "phone",
            "logo_url", "banner_url", "cover_url", "description",
            "is_open", "is_open_now", "today_hours", "opening_hours",
            "latitude", "longitude",
        ]

    def get_primary_category_detail(self, obj):
        c = obj.primary_category
        return {"id": c.id, "slug": c.slug, "name": c.name, "icon": c.icon} if c else None

    def get_cover_url(self, obj):
        return _merchant_cover_url(obj)

    def get_is_open_now(self, obj):
        return merchant_is_open_now(obj)

    def get_today_hours(self, obj):
        return today_hours(obj.opening_hours, obj.timezone)


class BrandPublicSerializer(serializers.ModelSerializer):
    branches = serializers.SerializerMethodField()

    class Meta:
        model = Brand
        fields = [
            "id", "name", "slug", "description", "logo_url", "banner_url",
            "theme_color", "branches",
        ]

    def get_branches(self, obj):
        branches = getattr(obj, "approved_branches", None)
        if branches is None:
            branches = (
                obj.branches.filter(is_approved=True)
                .select_related("primary_category")
                .prefetch_related("photos")
            )
        branches = sorted(
            branches,
            key=lambda branch: (
                not merchant_is_open_now(branch),
                branch.business_name.lower(),
            ),
        )
        return BrandPublicBranchSerializer(branches, many=True).data


class BrandManagedBranchSerializer(serializers.ModelSerializer):
    cover_url = serializers.SerializerMethodField()
    is_open_now = serializers.SerializerMethodField()
    is_owner_branch = serializers.SerializerMethodField()

    class Meta:
        model = MerchantProfile
        fields = [
            "id", "business_name", "slug", "logo_url", "cover_url",
            "is_approved", "is_open", "is_open_now", "city", "area",
            "address", "is_owner_branch",
        ]

    def get_cover_url(self, obj):
        return _merchant_cover_url(obj)

    def get_is_open_now(self, obj):
        return merchant_is_open_now(obj)

    def get_is_owner_branch(self, obj):
        return obj.user_id == self.context.get("owner_id")


class BrandInvitationMerchantSerializer(serializers.ModelSerializer):
    cover_url = serializers.SerializerMethodField()

    class Meta:
        model = MerchantProfile
        fields = [
            "id", "business_name", "slug", "logo_url", "cover_url",
            "city", "area", "address", "is_approved",
        ]

    def get_cover_url(self, obj):
        return _merchant_cover_url(obj)


class BrandOutgoingInvitationSerializer(serializers.ModelSerializer):
    merchant = BrandInvitationMerchantSerializer(read_only=True)

    class Meta:
        model = BrandInvitation
        fields = ["id", "merchant", "status", "created_at"]


class BrandIncomingInvitationSerializer(serializers.ModelSerializer):
    brand = BrandSummarySerializer(read_only=True)
    merchant = BrandInvitationMerchantSerializer(read_only=True)

    class Meta:
        model = BrandInvitation
        fields = ["id", "brand", "merchant", "status", "created_at"]


class BrandOwnerSerializer(serializers.ModelSerializer):
    branches = serializers.SerializerMethodField()
    pending_invitations = serializers.SerializerMethodField()

    class Meta:
        model = Brand
        fields = [
            "id", "name", "slug", "description", "logo_url", "banner_url",
            "theme_color", "branches", "pending_invitations",
        ]

    def get_branches(self, obj):
        branches = list(
            obj.branches.select_related("primary_category").prefetch_related("photos")
            .order_by("-user_id", "business_name")
        )
        # The owner's own storefront always sits first so the home branch is obvious.
        branches.sort(key=lambda branch: (
            branch.user_id != obj.owner_id,
            branch.business_name.lower(),
        ))
        return BrandManagedBranchSerializer(
            branches,
            many=True,
            context={**self.context, "owner_id": obj.owner_id},
        ).data

    def get_pending_invitations(self, obj):
        invitations = (
            obj.invitations.filter(status=BrandInvitation.STATUS_PENDING)
            .select_related("merchant")
            .prefetch_related("merchant__photos")
        )
        return BrandOutgoingInvitationSerializer(invitations, many=True).data


class BrandWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ["name", "slug", "description", "logo_url", "banner_url", "theme_color"]
        extra_kwargs = {
            "slug": {"required": False, "allow_blank": True, "validators": []},
        }

    def validate_name(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("Brand name cannot be blank.")
        if len(value) > 120:
            raise serializers.ValidationError("Brand name is too long (max 120).")
        return value

    def validate_slug(self, value):
        value = (value or "").lower().strip()
        value = re.sub(r"[^\w-]", "", value.replace(" ", "-"))
        if not value:
            return ""
        qs = Brand.objects.filter(slug=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("This brand link is already taken.")
        return value

    def validate_theme_color(self, value):
        value = (value or "").strip()
        if value and not re.fullmatch(r"#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?", value):
            raise serializers.ValidationError("Theme color must be a hex value like #1e293b.")
        return value.lower()

    def validate(self, attrs):
        name = attrs.get("name", self.instance.name if self.instance else "")
        slug = attrs.get("slug")
        if slug == "" or (slug is None and not self.instance):
            base = re.sub(r"[^\w-]", "", name.lower().strip().replace(" ", "-"))
            base = base.strip("-")[:120] or "brand"
            qs = Brand.objects.all()
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            candidate = base
            counter = 1
            while qs.filter(slug=candidate).exists():
                candidate = f"{base}-{counter}"
                counter += 1
            attrs["slug"] = candidate
        return attrs


class BrandInviteCreateSerializer(serializers.Serializer):
    merchant_slug = serializers.CharField(max_length=140)

    def validate_merchant_slug(self, value):
        value = (value or "").strip().lower()
        if not value:
            raise serializers.ValidationError("Enter the store link of the branch to invite.")
        return value


class MerchantProfileSerializer(serializers.ModelSerializer):
    menu_items = MenuItemSerializer(many=True, read_only=True)
    brand = BrandSummarySerializer(read_only=True)
    primary_category = serializers.PrimaryKeyRelatedField(
        queryset=MerchantCategory.objects.filter(is_active=True), required=False, allow_null=True,
    )
    primary_category_detail = serializers.SerializerMethodField()
    free_item_pin_set = serializers.BooleanField(read_only=True)
    photos = MerchantPhotoSerializer(many=True, read_only=True)
    cover_url = serializers.SerializerMethodField()
    is_open_now = serializers.SerializerMethodField()
    today_hours = serializers.SerializerMethodField()

    def get_primary_category_detail(self, obj):
        c = obj.primary_category
        return {"id": c.id, "slug": c.slug, "name": c.name, "icon": c.icon} if c else None

    def get_cover_url(self, obj):
        return _merchant_cover_url(obj)

    def get_is_open_now(self, obj):
        return merchant_is_open_now(obj)

    def get_today_hours(self, obj):
        return today_hours(obj.opening_hours, obj.timezone)

    def validate_opening_hours(self, value):
        try:
            return validate_opening_hours(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc))

    def validate_city(self, value):
        return (value or "").strip()[:80]

    def validate_area(self, value):
        return (value or "").strip()[:80]
    latitude = CoordinateField(bound=90)
    longitude = CoordinateField(bound=180)
    subscription = serializers.SerializerMethodField()

    def get_subscription(self, obj):
        from subscriptions.entitlements import get_merchant_entitlements

        return get_merchant_entitlements(obj)

    class Meta:
        model = MerchantProfile
        fields = [
            "id", "business_name", "slug", "brand", "business_type",
            "primary_category", "primary_category_detail", "city", "area",
            "address", "phone", "logo_url", "banner_url", "photos", "cover_url",
            "description", "is_approved", "is_open", "is_open_now", "today_hours",
            "opening_hours", "is_featured",
            "onboarding_complete",
            "latitude", "longitude", "qr_code",
            "store_theme_color", "card_text_color", "card_background_image",
            "table_ordering_enabled", "allow_pickup", "allow_delivery", "allow_dine_in",
            "allow_point_transfer",
            "pos_enabled", "offline_pos_enabled",
            "credit_accounts_enabled", "debit_accounts_enabled",
            "discounts_enabled", "shift_management_enabled", "receipt_printing_enabled",
            "notification_sound_enabled", "receipt_footer_text",
            "max_worker_discount_percent", "manager_approval_threshold",
            "offline_discounts_allowed", "offline_credit_allowed", "payment_qr_url",
            "free_items_enabled", "free_item_pin_set",
            "tax_enabled", "tax_rate_percent", "tax_components",
            "tax_policy", "service_charge_percent", "service_charge_dine_in_only",
            "gst_number", "currency_code", "currency_symbol",
            "ai_enabled", "ai_insights_enabled", "ai_insights_time", "timezone",
            "pdf_menu_url", "pdf_menu_token",
            # Payment recording config (merchant-scoped, owner-only reads)
            "payment_methods_configured", "accepted_payment_methods",
            "payment_method_labels",
            "payment_qr_enabled", "payment_qrs", "payment_qr_url", "payment_qr_name",
            "payment_qr_instructions", "payment_qr_account_name",
            "subscription",
            "menu_items", "created_at", "updated_at",
        ]
        # tax_policy decides how tax is calculated (inclusive/exclusive, whether
        # discounts reduce the taxable value): a jurisdiction rule Zentro sets,
        # not a merchant preference.
        read_only_fields = [
            "id", "is_approved", "is_featured", "qr_code", "pdf_menu_token", "tax_policy",
            "subscription", "created_at", "updated_at",
        ]

    def validate_tax_components(self, value):
        from decimal import Decimal, InvalidOperation

        cleaned = []
        for comp in value or []:
            if not isinstance(comp, dict):
                raise serializers.ValidationError("Each tax component needs a name and a rate.")
            name = str(comp.get("name") or "").strip()[:50] or "Tax"
            try:
                rate = Decimal(str(comp.get("rate", 0)))
            except InvalidOperation:
                raise serializers.ValidationError(f"{name}: rate must be a number.")
            if rate < 0 or rate > 100:
                raise serializers.ValidationError(f"{name}: rate must be between 0 and 100.")
            cleaned.append({"name": name, "rate": float(rate.quantize(Decimal("0.01")))})
        return cleaned

    def validate_service_charge_percent(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError("Service charge must be between 0 and 100%.")
        return value

    def validate(self, attrs):
        # A lone latitude or longitude is a pin in the wrong place: either
        # both change together (set or cleared) or neither does.
        if ("latitude" in attrs) != ("longitude" in attrs):
            raise serializers.ValidationError(
                {"location": "latitude and longitude must be sent together."}
            )
        if "latitude" in attrs and (attrs["latitude"] is None) != (attrs["longitude"] is None):
            raise serializers.ValidationError(
                {"location": "latitude and longitude must both be set or both be cleared."}
            )
        self._validate_payment_settings(attrs)
        return attrs

    def _clean_payment_qr_url(self, value):
        value = (value or "").strip()
        if not value:
            return ""
        lowered = value.lower()
        if not (lowered.startswith("http://") or lowered.startswith("https://")):
            raise serializers.ValidationError("Payment QR must be an http(s) image URL.")
        return value

    def validate_payment_qrs(self, value):
        if value in (None, ""):
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError("Payment QRs must be a list.")
        if len(value) > 10:
            raise serializers.ValidationError("You can add up to 10 payment QRs.")
        cleaned = []
        seen_ids = set()
        for index, item in enumerate(value):
            if not isinstance(item, dict):
                raise serializers.ValidationError(f"Payment QR {index + 1} is invalid.")
            try:
                url = self._clean_payment_qr_url(item.get("url"))
            except serializers.ValidationError as exc:
                raise serializers.ValidationError(f"Payment QR {index + 1}: {exc.detail[0]}")
            if not url:
                raise serializers.ValidationError(f"Payment QR {index + 1}: image URL is required.")
            qr_id = str(item.get("id") or "").strip()[:64]
            if not qr_id or qr_id in seen_ids:
                qr_id = uuid.uuid4().hex
            seen_ids.add(qr_id)
            cleaned.append({
                "id": qr_id,
                "url": url,
                "name": str(item.get("name") or "").strip()[:80],
                "account_name": str(item.get("account_name") or "").strip()[:120],
                "instructions": str(item.get("instructions") or "").strip()[:255],
            })
        return cleaned

    def _validate_payment_settings(self, attrs):
        """
        Reject an enabled QR method with no QR image, and drop method keys that
        are not real, selectable methods.

        Runs on update against the *resulting* state (instance + attrs) so it
        catches both "enable QR now, no image yet" and "remove the image but
        leave QR enabled".
        """
        from pos.models import PosPayment

        selectable = {k for k, _ in PosPayment.METHOD_CHOICES
                      if k != PosPayment.METHOD_SPLIT}

        if "accepted_payment_methods" in attrs:
            cleaned, seen = [], set()
            for key in attrs["accepted_payment_methods"] or []:
                key = str(key).strip().lower()
                if key in selectable and key not in seen:
                    seen.add(key)
                    cleaned.append(key)
            attrs["accepted_payment_methods"] = cleaned
            attrs["payment_methods_configured"] = True

        legacy_map = {
            "payment_qr_url": "url",
            "payment_qr_name": "name",
            "payment_qr_instructions": "instructions",
            "payment_qr_account_name": "account_name",
        }
        if "payment_qrs" in attrs:
            entries = attrs["payment_qrs"]
        elif any(field in attrs for field in legacy_map):
            current = self.instance.payment_qr_entries() if self.instance else []
            if "payment_qr_url" in attrs:
                url = attrs["payment_qr_url"]
                if not url:
                    entries = []
                else:
                    first = current[0] if current else {}
                    entries = [{
                        "id": first.get("id") or uuid.uuid4().hex,
                        "url": url,
                        "name": str(
                            attrs.get(
                                "payment_qr_name",
                                first.get("name")
                                or (self.instance.payment_qr_name if self.instance else ""),
                            )
                            or ""
                        ).strip()[:80],
                        "account_name": str(
                            attrs.get(
                                "payment_qr_account_name",
                                first.get("account_name")
                                or (
                                    self.instance.payment_qr_account_name
                                    if self.instance else ""
                                ),
                            )
                            or ""
                        ).strip()[:120],
                        "instructions": str(
                            attrs.get(
                                "payment_qr_instructions",
                                first.get("instructions")
                                or (self.instance.payment_qr_instructions if self.instance else ""),
                            )
                            or ""
                        ).strip()[:255],
                    }]
            elif current:
                first = dict(current[0])
                for field, key in legacy_map.items():
                    if field in attrs:
                        limit = 255 if key == "instructions" else 120 if key == "account_name" else 80
                        first[key] = str(attrs[field] or "").strip()[:limit]
                entries = [first, *current[1:]]
            else:
                entries = []
            attrs["payment_qrs"] = entries
        else:
            entries = self.instance.payment_qr_entries() if self.instance else []

        if "payment_qrs" in attrs or any(field in attrs for field in legacy_map):
            first = entries[0] if entries else {}
            attrs["payment_qrs"] = entries
            attrs["payment_qr_url"] = first.get("url", "")
            attrs["payment_qr_name"] = first.get("name", "")
            attrs["payment_qr_instructions"] = first.get("instructions", "")
            attrs["payment_qr_account_name"] = first.get("account_name", "")

        qr_enabled = attrs.get(
            "payment_qr_enabled", self.instance.payment_qr_enabled if self.instance else False
        )
        if PosPayment.METHOD_BANK_QR in (attrs.get("accepted_payment_methods") or []) \
                and not entries:
            raise serializers.ValidationError({
                "accepted_payment_methods": "Add a payment QR image before enabling QR payment."
            })
        if qr_enabled and not entries:
            raise serializers.ValidationError({
                "payment_qr_enabled": "Upload a payment QR image before enabling QR payment."
            })

    def validate_payment_qr_url(self, value):
        """
        Only accept an http(s) image URL.

        The QR is rendered inside the POS sheet and the customer menu, so a
        `javascript:` or `data:` URL here would be stored verbatim and later
        handed to an <img src>. Restricting the scheme keeps stored QR
        references to the same re-encoded rasters that
        `POST /api/media/upload/` produces.
        """
        return self._clean_payment_qr_url(value)

    def validate_payment_method_labels(self, value):
        if value in (None, ""):
            return {}
        if not isinstance(value, dict):
            raise serializers.ValidationError("Payment method labels must be an object.")
        cleaned = {}
        for key, label in value.items():
            key = str(key).strip().lower()
            label = str(label or "").strip()[:60]
            if key and label:
                cleaned[key] = label
        return cleaned

    def validate_slug(self, value):
        value = value.lower().strip()
        value = re.sub(r"[^\w-]", "", value.replace(" ", "-"))
        if not value:
            raise serializers.ValidationError("Slug cannot be empty.")
        qs = MerchantProfile.objects.filter(slug=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("This slug is already taken.")
        return value


class MerchantPublicSerializer(serializers.ModelSerializer):
    """Public merchant data for customer-facing views — no private fields."""

    brand = BrandSummarySerializer(read_only=True)
    primary_category_detail = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()
    cover_url = serializers.SerializerMethodField()
    is_open_now = serializers.SerializerMethodField()
    today_hours = serializers.SerializerMethodField()

    class Meta:
        model = MerchantProfile
        fields = [
            "id", "business_name", "slug", "brand", "business_type", "gst_number",
            "primary_category_detail", "city", "area",
            "address", "phone", "logo_url", "banner_url", "photos", "cover_url",
            "description", "is_open", "is_open_now", "today_hours", "opening_hours",
            "is_featured", "latitude", "longitude",
            "store_theme_color", "card_text_color", "card_background_image",
            "table_ordering_enabled", "allow_pickup", "allow_delivery", "allow_dine_in",
        ]

    def get_primary_category_detail(self, obj):
        c = obj.primary_category
        return {"id": c.id, "slug": c.slug, "name": c.name, "icon": c.icon} if c else None

    def get_photos(self, obj):
        return _merchant_photos(obj)

    def get_cover_url(self, obj):
        return _merchant_cover_url(obj)

    def get_is_open_now(self, obj):
        return merchant_is_open_now(obj)

    def get_today_hours(self, obj):
        return today_hours(obj.opening_hours, obj.timezone)


class MerchantDiscoverySerializer(serializers.ModelSerializer):
    """Public fields for map/nearby discovery — nothing private."""
    brand = BrandSummarySerializer(read_only=True)
    distance_km = serializers.SerializerMethodField()
    active_offers_count = serializers.SerializerMethodField()
    top_offers = serializers.SerializerMethodField()
    primary_category_detail = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()
    cover_url = serializers.SerializerMethodField()
    is_open_now = serializers.SerializerMethodField()
    today_hours = serializers.SerializerMethodField()

    class Meta:
        model = MerchantProfile
        fields = [
            "id", "business_name", "slug", "brand", "business_type",
            "primary_category_detail", "city", "area",
            "address", "phone", "logo_url", "banner_url", "photos", "cover_url",
            "description", "is_open", "is_open_now", "today_hours", "opening_hours",
            "is_featured", "latitude", "longitude", "distance_km",
            "active_offers_count", "top_offers",
        ]

    def get_distance_km(self, obj):
        distance = self.context.get("distances", {}).get(obj.id)
        return round(distance, 2) if distance is not None else None

    def get_active_offers_count(self, obj):
        return int(self.context.get("offer_counts", {}).get(obj.id, 0))

    def get_top_offers(self, obj):
        return self.context.get("top_offers", {}).get(obj.id, [])

    def get_primary_category_detail(self, obj):
        c = obj.primary_category
        return {"id": c.id, "slug": c.slug, "name": c.name, "icon": c.icon} if c else None

    def get_photos(self, obj):
        return _merchant_photos(obj, limit=3)

    def get_cover_url(self, obj):
        return _merchant_cover_url(obj)

    def get_is_open_now(self, obj):
        return merchant_is_open_now(obj)

    def get_today_hours(self, obj):
        return today_hours(obj.opening_hours, obj.timezone)
