# merchants/models.py
import secrets
from django.db import models
from django.conf import settings


def _generate_table_token():
    return f"TBL-{secrets.token_urlsafe(8)}".upper()


def _generate_pdf_menu_token():
    return f"MENU-{secrets.token_urlsafe(8)}".upper()


class MerchantCategory(models.Model):
    """
    Controlled business taxonomy (Food & Drink → Café, Restaurant…) used for
    discovery filters. Seeded by migration; edited by platform admins only.
    """

    name = models.CharField(max_length=80)
    slug = models.SlugField(max_length=80, unique=True)
    parent = models.ForeignKey(
        "self", on_delete=models.PROTECT, null=True, blank=True, related_name="children",
    )
    icon = models.CharField(max_length=8, blank=True, default="")
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "merchant_categories"
        ordering = ["display_order", "name"]
        verbose_name_plural = "merchant categories"

    def __str__(self):
        return f"{self.parent.name} › {self.name}" if self.parent_id else self.name


class MerchantProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="merchant_profile",
    )

    # Renamed: store_name → business_name, store_slug → slug
    # db_column keeps the existing DB column so no data is lost
    business_name = models.CharField(max_length=255, db_column="store_name")
    slug = models.SlugField(unique=True, db_column="store_slug")

    business_type = models.CharField(max_length=100, blank=True)
    primary_category = models.ForeignKey(
        MerchantCategory, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="merchants",
        help_text="Controlled category used for discovery (replaces free-text business_type).",
    )
    city = models.CharField(max_length=80, blank=True, default="", db_index=True)
    area = models.CharField(
        max_length=80, blank=True, default="",
        help_text="Neighbourhood / area within the city, for 'choose your area' filtering.",
    )
    address = models.TextField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    logo_url = models.URLField(blank=True)
    banner_url = models.URLField(blank=True)
    description = models.TextField(blank=True)
    is_approved = models.BooleanField(default=False)
    is_open = models.BooleanField(default=True)

    # New fields
    onboarding_complete = models.BooleanField(default=False)
    latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    qr_code = models.TextField(blank=True)  # stores the public URL or SVG string

    store_theme_color = models.CharField(max_length=7, blank=True, default="", help_text="Hex color for customer store view, e.g. #1e293b")
    card_text_color = models.CharField(max_length=7, blank=True, default="", help_text="Hex color for loyalty card text, e.g. #ffffff")
    card_background_image = models.URLField(blank=True, default="", help_text="Background image URL for the customer loyalty card")

    # Table ordering settings
    table_ordering_enabled = models.BooleanField(
        default=False,
        help_text="Enable table-based ordering for dine-in customers",
    )
    allow_pickup = models.BooleanField(default=True)
    allow_delivery = models.BooleanField(default=False)
    allow_dine_in = models.BooleanField(default=False)
    allow_point_transfer = models.BooleanField(
        default=False,
        help_text="Allow customers to transfer points to other members of this business",
    )

    # ── POS feature flags ─────────────────────────────────────────────────────
    pos_enabled = models.BooleanField(
        default=False,
        help_text="Enable the Point of Sale system for this merchant",
    )
    offline_pos_enabled = models.BooleanField(
        default=False,
        help_text="Allow POS to queue orders offline and sync later",
    )
    credit_accounts_enabled = models.BooleanField(
        default=False,
        help_text="Allow customers to purchase on credit",
    )
    discounts_enabled = models.BooleanField(
        default=False,
        help_text="Allow staff to apply discounts at POS",
    )
    shift_management_enabled = models.BooleanField(
        default=False,
        help_text="Require cash shifts for POS operations",
    )
    receipt_printing_enabled = models.BooleanField(
        default=False,
        help_text="Enable receipt printing from POS",
    )
    notification_sound_enabled = models.BooleanField(
        default=True,
        help_text=(
            "Master switch for notification sounds across all POS terminals "
            "and merchant devices"
        ),
    )
    receipt_footer_text = models.TextField(
        blank=True, default="",
        help_text="Custom message printed at the bottom center of bills and receipts (empty = hidden)",
    )

    # POS settings
    max_worker_discount_percent = models.DecimalField(
        max_digits=5, decimal_places=2, default=0,
        help_text="Maximum discount percentage a worker can apply without manager approval",
    )
    manager_approval_threshold = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Discount amount above which manager approval is required",
    )
    offline_discounts_allowed = models.BooleanField(
        default=False,
        help_text="Allow applying discounts while offline",
    )
    # ── Free items given by staff ─────────────────────────────────────────────
    free_items_enabled = models.BooleanField(
        default=False,
        help_text="Allow staff to give free items at the POS",
    )
    free_item_pin_hash = models.CharField(
        max_length=128, blank=True, default="",
        help_text="Hashed PIN staff must enter to give a free item (empty = no PIN)",
    )
    offline_credit_allowed = models.BooleanField(
        default=False,
        help_text="Allow credit sales while offline",
    )
    debit_accounts_enabled = models.BooleanField(
        default=False,
        help_text="Enable prepaid debit accounts (customer wallet / stored value)",
    )
    tax_enabled = models.BooleanField(
        default=True,
        help_text="Master toggle: enable/disable tax calculations system-wide",
    )
    tax_rate_percent = models.DecimalField(
        max_digits=5, decimal_places=2, default=6.00,
        help_text="Legacy VAT rate. Kept for backward compat; prefer tax_components.",
    )

    # ── Currency & multi-tax ──────────────────────────────────────────────────
    gst_number = models.CharField(
        max_length=50, blank=True, default="",
        help_text="GST / Tax Identification Number",
    )
    currency_code = models.CharField(
        max_length=3, default="NPR",
        help_text="ISO 4217 currency code (e.g. NPR, INR, USD, THB)",
    )
    currency_symbol = models.CharField(
        max_length=5, default="Rs",
        help_text="Display currency symbol (e.g. Rs, ₹, $, ฿)",
    )
    # How tax is calculated (orders.pricing.tax.POLICIES). Controlled by Zentro
    # per jurisdiction (Django admin), not by merchants: it decides whether
    # prices include tax and whether discounts reduce the taxable value.
    tax_policy = models.CharField(
        max_length=20,
        choices=[
            ("legacy", "Tax on full price, before discounts (legacy)"),
            ("exclusive", "Tax added at checkout; discounts reduce the taxable value"),
            ("inclusive", "Prices include tax; discounts reduce the taxable value"),
        ],
        default="exclusive",
    )
    service_charge_percent = models.DecimalField(
        max_digits=5, decimal_places=2, default=0,
        help_text="Service charge added to orders, as a percent of the discounted goods value (0 = off).",
    )
    service_charge_dine_in_only = models.BooleanField(
        default=True,
        help_text="Apply the service charge to dine-in orders only.",
    )
    tax_components = models.JSONField(
        default=list, blank=True,
        help_text=(
            'List of tax components, e.g. '
            '[{"name":"VAT","rate":13}] or [{"name":"CGST","rate":9},{"name":"SGST","rate":9}]. '
            "Falls back to tax_rate_percent when empty."
        ),
    )

    # ── Preparation routing ────────────────────────────────────────────────────
    preparation_routing_enabled = models.BooleanField(
        default=False,
        help_text="Route order items to separate preparation areas (bar, kitchen, etc.)",
    )

    # ── AI feature flags ───────────────────────────────────────────────────────
    ai_enabled = models.BooleanField(
        default=False,
        help_text="Enable AI features for this merchant (assistant chat, insights)",
    )
    ai_insights_enabled = models.BooleanField(
        default=False,
        help_text="Enable daily AI-generated business insights",
    )
    ai_insights_time = models.TimeField(
        null=True, blank=True,
        help_text="Preferred local time for daily insight generation",
    )
    timezone = models.CharField(
        max_length=50, default="Asia/Kathmandu",
        help_text="Merchant's local timezone for scheduling",
    )

    # ── PDF Menu ────────────────────────────────────────────────────────────────
    pdf_menu_url = models.URLField(
        blank=True,
        default="",
        help_text="URL of the uploaded PDF menu file",
    )
    pdf_menu_token = models.CharField(
        max_length=64,
        blank=True,
        editable=False,
        help_text="Public token for accessing the PDF menu via QR",
    )
    pdf_menu_page_count = models.IntegerField(
        default=0,
        help_text="Number of pages rendered as images from the uploaded PDF menu",
    )

    # ── Payment recording settings ──────────────────────────────────────────────
    # Zentro *records* how a customer paid; it does not process the card or
    # wallet transaction. Every method (Cash, Card, QR, Bank Transfer, Mobile
    # Wallet, Other) is confirmed manually by staff with no external terminal.
    # `accepted_payment_methods` is an ordered list of PosPayment.METHOD_*
    # values; `payment_methods_configured` distinguishes "merchant never
    # touched this setting" (all methods offered) from an explicit selection.
    payment_methods_configured = models.BooleanField(
        default=False,
        help_text="True once the merchant has saved an explicit accepted-methods list",
    )
    accepted_payment_methods = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "Ordered list of payment method keys this merchant accepts, e.g. "
            '["cash", "card", "bank_qr", "other"]. Empty means "not configured".'
        ),
    )
    payment_method_labels = models.JSONField(
        default=dict,
        blank=True,
        help_text=(
            'Optional per-method display overrides, e.g. '
            '{"bank_qr": "Fonepay QR", "mobile_wallet": "eSewa"}.'
        ),
    )

    # Merchant-specific payment QRs shown at POS when the QR method is selected.
    # `payment_qrs` holds up to 10 entries; staff pick which one to show. The
    # legacy single-QR fields mirror the first entry for older clients.
    payment_qr_enabled = models.BooleanField(
        default=False,
        help_text="Show this merchant's payment QR when a QR payment is selected",
    )
    payment_qrs = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "Payment QR entries, e.g. "
            '[{"id":"...","url":"https://...","name":"eSewa","account_name":"",'
            '"instructions":""}]. Up to 10 entries.'
        ),
    )
    payment_qr_url = models.URLField(
        blank=True,
        default="",
        help_text="Merchant's own payment QR image, shown at POS for QR payments",
    )
    payment_qr_name = models.CharField(
        max_length=80,
        blank=True,
        default="",
        help_text='Display name for the QR, e.g. "Fonepay QR" or "eSewa"',
    )
    payment_qr_instructions = models.CharField(
        max_length=255,
        blank=True,
        default="",
        help_text='Short customer-facing hint, e.g. "Scan the QR and show confirmation to staff."',
    )
    payment_qr_account_name = models.CharField(
        max_length=120,
        blank=True,
        default="",
        help_text="Account or display name printed under the QR",
    )

    # ── Discover / storefront ─────────────────────────────────────────────────
    opening_hours = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "Weekly opening hours, one entry per day: "
            '[{"day": 0, "closed": false, "open": "09:00", "close": "18:00"}]. '
            "Day 0 is Monday. Empty means hours are not configured."
        ),
    )
    is_featured = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Curated merchant shown in the Featured merchants section of Discover.",
    )
    brand = models.ForeignKey(
        "Brand",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="branches",
        help_text="Optional brand this storefront belongs to as a branch.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "merchant_profiles"

    def save(self, *args, **kwargs):
        if not self.pdf_menu_token:
            self.pdf_menu_token = self._unique_pdf_menu_token()
        super().save(*args, **kwargs)

    def _unique_pdf_menu_token(self):
        token = _generate_pdf_menu_token()
        while MerchantProfile.objects.filter(pdf_menu_token=token).exclude(pk=self.pk).exists():
            token = _generate_pdf_menu_token()
        return token

    def regenerate_pdf_menu_token(self):
        self.pdf_menu_token = self._unique_pdf_menu_token()
        self.save(update_fields=["pdf_menu_token", "updated_at"])

    # ── Payment method helpers ───────────────────────────────────────────────
    def accepted_payment_method_keys(self):
        """
        Return the ordered list of payment method keys this merchant accepts.

        Falls back to every method Zentro can record when the merchant has never
        saved the setting, so existing merchants keep working untouched.
        `split` is never offered: it is resolved automatically when a tender is
        split across methods rather than chosen by staff.
        """
        from pos.models import PosPayment

        selectable = [k for k, _ in PosPayment.METHOD_CHOICES if k != PosPayment.METHOD_SPLIT]
        stored = self.accepted_payment_methods
        # Older merchant settings saved the selection without setting the flag.
        if not isinstance(stored, (list, tuple)) or (
            not self.payment_methods_configured and not stored
        ):
            return selectable
        chosen = [k for k in stored if k in selectable]
        # Preserve METHOD_CHOICES order so the UI never reorders itself based on
        # however the merchant ticked the boxes.
        return [k for k in selectable if k in set(chosen)]

    def accepts_payment_method(self, method):
        return method in self.accepted_payment_method_keys()

    def payment_method_label(self, method):
        """Display label for `method`, honouring any merchant override."""
        from pos.models import PosPayment

        overrides = self.payment_method_labels if isinstance(self.payment_method_labels, dict) else {}
        custom = (overrides.get(method) or "").strip()
        if custom:
            return custom
        return dict(PosPayment.METHOD_CHOICES).get(method, method)

    # ── Free item PIN ────────────────────────────────────────────────────────
    @property
    def free_item_pin_set(self) -> bool:
        return bool(self.free_item_pin_hash)

    def set_free_item_pin(self, raw_pin: str) -> None:
        from django.contrib.auth.hashers import make_password

        self.free_item_pin_hash = make_password(raw_pin) if raw_pin else ""

    def check_free_item_pin(self, raw_pin: str) -> bool:
        from django.contrib.auth.hashers import check_password

        if not self.free_item_pin_hash:
            return True
        return bool(raw_pin) and check_password(str(raw_pin), self.free_item_pin_hash)

    def payment_qr_entries(self):
        """Return the configured payment QR entries, falling back to legacy fields."""
        raw = self.payment_qrs if isinstance(self.payment_qrs, list) else []
        entries = []
        for index, item in enumerate(raw):
            if not isinstance(item, dict):
                continue
            url = str(item.get("url") or "").strip()
            if not url:
                continue
            entries.append({
                "id": str(item.get("id") or f"qr-{index + 1}"),
                "url": url,
                "name": str(item.get("name") or "").strip(),
                "account_name": str(item.get("account_name") or "").strip(),
                "instructions": str(item.get("instructions") or "").strip(),
            })
        if entries:
            return entries
        if self.payment_qr_url:
            return [{
                "id": "legacy",
                "url": self.payment_qr_url,
                "name": str(self.payment_qr_name or "").strip(),
                "account_name": str(self.payment_qr_account_name or "").strip(),
                "instructions": str(self.payment_qr_instructions or "").strip(),
            }]
        return []

    def can_accept_qr_payment(self):
        """QR is only offered when enabled *and* an actual QR image is set."""
        return bool(self.payment_qr_enabled and self.payment_qr_entries())

    def __str__(self):
        return self.business_name


class Brand(models.Model):
    """A merchant-owned brand that groups multiple storefront branches."""

    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True, default="")
    logo_url = models.URLField(blank=True, default="")
    banner_url = models.URLField(blank=True, default="")
    theme_color = models.CharField(
        max_length=7,
        blank=True,
        default="",
        help_text="Optional hex accent color for the public brand page, e.g. #1e293b.",
    )
    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="owned_brand",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "brands"
        ordering = ["name"]

    def __str__(self):
        return self.name


class BrandInvitation(models.Model):
    """Invitation from a brand owner to link an existing branch storefront."""

    STATUS_PENDING = "pending"
    STATUS_ACCEPTED = "accepted"
    STATUS_DECLINED = "declined"
    STATUS_CANCELLED = "cancelled"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_ACCEPTED, "Accepted"),
        (STATUS_DECLINED, "Declined"),
        (STATUS_CANCELLED, "Cancelled"),
    ]

    brand = models.ForeignKey(Brand, on_delete=models.CASCADE, related_name="invitations")
    merchant = models.ForeignKey(
        MerchantProfile,
        on_delete=models.CASCADE,
        related_name="brand_invitations",
    )
    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sent_brand_invitations",
    )
    status = models.CharField(
        max_length=16,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
    )
    responded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "brand_invitations"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["merchant"],
                condition=models.Q(status="pending"),
                name="unique_pending_brand_invitation_per_merchant",
            ),
        ]
        indexes = [
            models.Index(fields=["brand", "status"], name="brand_invit_brand_stat_idx"),
            models.Index(fields=["merchant", "status"], name="brand_invit_merch_stat_idx"),
        ]

    def __str__(self):
        return f"{self.brand.name} → {self.merchant.business_name} ({self.status})"


class MerchantPhoto(models.Model):
    """A real store photo shown in the customer store gallery and Discover cards."""

    merchant = models.ForeignKey(
        MerchantProfile, on_delete=models.CASCADE, related_name="photos",
    )
    image_url = models.URLField(max_length=500)
    caption = models.CharField(max_length=120, blank=True, default="")
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "merchant_photos"
        ordering = ["display_order", "id"]
        indexes = [
            models.Index(fields=["merchant", "display_order"], name="merchant_photo_order_idx"),
        ]

    def __str__(self):
        return f"{self.merchant.business_name} photo #{self.pk or 'new'}"


class MenuCategory(models.Model):
    """Structured category for a merchant's menu (replaces free-text category)."""

    merchant = models.ForeignKey(
        MerchantProfile,
        on_delete=models.CASCADE,
        related_name="menu_categories",
    )
    name = models.CharField(max_length=100)
    emoji = models.CharField(max_length=10, blank=True, default="")
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "menu_categories"
        ordering = ["display_order", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["merchant", "name"],
                name="unique_category_name_per_merchant",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.merchant.business_name})"


class MenuOptionGroup(models.Model):
    """
    A selectable group attached to a menu item.

    Two kinds:
      - variant:  mutually-exclusive choices that change the base product
                  (Size, Temperature, Serving). Each option carries an
                  absolute `price`.
      - modifier: optional ad-ons you can pick multiple of (Extra cheese,
                  no onion). Each option carries a `price_delta`.
    """

    KIND_VARIANT = "variant"
    KIND_MODIFIER = "modifier"
    KIND_CHOICES = [
        (KIND_VARIANT, "Variant"),
        (KIND_MODIFIER, "Modifier"),
    ]

    merchant = models.ForeignKey(
        MerchantProfile,
        on_delete=models.CASCADE,
        related_name="option_groups",
    )
    menu_item = models.ForeignKey(
        "MenuItem",
        on_delete=models.CASCADE,
        related_name="option_groups",
    )
    name = models.CharField(max_length=100)
    kind = models.CharField(max_length=20, choices=KIND_CHOICES, default=KIND_MODIFIER)
    required = models.BooleanField(default=False)
    min_select = models.PositiveIntegerField(default=0)
    max_select = models.PositiveIntegerField(default=1)
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "menu_option_groups"
        ordering = ["display_order", "id"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(min_select__gte=0) & models.Q(max_select__gte=1),
                name="menu_option_group_selection_bounds",
            ),
            # A required group can never have min_select == 0: "required"
            # must mean the customer cannot skip it.
            models.CheckConstraint(
                condition=~models.Q(required=True, min_select=0),
                name="menu_option_group_required_has_min",
            ),
            # A group that allows picking at least two options cannot be a
            # single-select variant group (variant groups are max_select=1).
            models.CheckConstraint(
                condition=~models.Q(kind="variant", max_select__gt=1),
                name="menu_option_group_variant_single_select",
            ),
            # Selection counts must never require more picks than the group
            # permits, otherwise no valid selection could ever exist.
            models.CheckConstraint(
                condition=models.Q(min_select__lte=models.F("max_select")),
                name="menu_option_group_min_le_max",
            ),
        ]

    def save(self, *args, **kwargs):
        """
        Normalise the selection bounds so callers never have to remember them.

        The CheckConstraints above are a backstop for raw SQL, but the merchant
        product editor and the public API both legitimately create groups with
        just `required=True` and nothing else, so the invariant is enforced here
        rather than pushed onto every call site:

          * add-on (modifier) groups are optional unless marked required.
          * "required" means at least one pick, so min_select floors at 1.
          * min_select can never exceed max_select, or the group could never
            be satisfied and the product would become unorderable.
          * variant groups are single-select by definition.
        """
        # Add-ons are optional unless the merchant marks the group Required:
        # a minimum left over on a non-required add-on group must never force
        # a pick at the till.
        if self.kind == self.KIND_MODIFIER and not self.required:
            self.min_select = 0

        if self.required and (self.min_select or 0) < 1:
            self.min_select = 1

        if self.max_select is None or self.max_select < 1:
            self.max_select = 1

        if self.kind == self.KIND_VARIANT and self.max_select > 1:
            self.max_select = 1

        if (self.min_select or 0) > self.max_select:
            self.min_select = self.max_select

        super().save(*args, **kwargs)

    def __str__(self):
        kind_label = "Variant" if self.kind == self.KIND_VARIANT else "Modifier"
        return f"{self.name} ({kind_label}) — {self.menu_item.name}"


class MenuOption(models.Model):
    """A single selectable option inside a MenuOptionGroup."""

    merchant = models.ForeignKey(
        MerchantProfile,
        on_delete=models.CASCADE,
        related_name="menu_options",
    )
    group = models.ForeignKey(
        MenuOptionGroup,
        on_delete=models.CASCADE,
        related_name="options",
    )
    name = models.CharField(max_length=100)
    sku = models.CharField(max_length=100, blank=True, default="")
    price = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        help_text="Absolute price for variant options. Falls back to the item price when null.",
    )
    price_delta = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Price add-on for modifier options (e.g. +50 for extra cheese).",
    )
    is_default = models.BooleanField(default=False)
    is_available = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "menu_options"
        ordering = ["display_order", "id"]
        constraints = [
            # Modifier add-ons can only ever *raise* the price, never lower it.
            models.CheckConstraint(
                condition=models.Q(price_delta__gte=0),
                name="menu_option_price_delta_non_negative",
            ),
            # A variant price, when set, must not be negative.
            models.CheckConstraint(
                condition=models.Q(price__isnull=True) | models.Q(price__gte=0),
                name="menu_option_price_non_negative",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.group.name})"


class MenuItem(models.Model):
    STATUS_ACTIVE = "active"
    STATUS_DRAFT = "draft"
    STATUS_ARCHIVED = "archived"
    STATUS_CHOICES = [
        (STATUS_ACTIVE, "Active"),
        (STATUS_DRAFT, "Draft"),
        (STATUS_ARCHIVED, "Archived"),
    ]

    DISCOUNT_NONE = "none"
    DISCOUNT_PERCENTAGE = "percentage"
    DISCOUNT_FIXED = "fixed"
    DISCOUNT_TYPE_CHOICES = [
        (DISCOUNT_NONE, "No discount"),
        (DISCOUNT_PERCENTAGE, "Percentage"),
        (DISCOUNT_FIXED, "Fixed amount"),
    ]
    DISCOUNT_SOURCE_MANUAL = "manual"
    DISCOUNT_SOURCE_SPECIAL = "special"
    DISCOUNT_SOURCE_CHOICES = [
        (DISCOUNT_SOURCE_MANUAL, "Set by merchant"),
        (DISCOUNT_SOURCE_SPECIAL, "Synced from Today's Special"),
    ]

    merchant = models.ForeignKey(
        MerchantProfile,
        on_delete=models.CASCADE,
        related_name="menu_items",
    )
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    short_description = models.CharField(
        max_length=200, blank=True,
        help_text="One-line subtitle shown under the product tile name.",
    )
    price = models.DecimalField(max_digits=10, decimal_places=2)
    discount_type = models.CharField(
        max_length=20, choices=DISCOUNT_TYPE_CHOICES, default=DISCOUNT_NONE,
        help_text="Item-level discount applied to the base price (variants keep their own price).",
    )
    discount_value = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        help_text="Percentage (0-100) or fixed amount depending on discount_type.",
    )
    discount_source = models.CharField(
        max_length=20, choices=DISCOUNT_SOURCE_CHOICES, default=DISCOUNT_SOURCE_MANUAL,
        help_text="Whether the discount was set directly or synced from a Today's Special.",
    )
    image_url = models.URLField(blank=True)
    category = models.CharField(max_length=100, blank=True)
    category_ref = models.ForeignKey(
        MenuCategory,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="menu_items",
    )
    is_available = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default=STATUS_ACTIVE,
        help_text="Lifecycle status; archived items are hidden everywhere.",
    )
    loyalty_reward = models.BooleanField(default=True)
    points_per_item = models.IntegerField(default=1)
    emoji = models.CharField(max_length=10, default="☕")
    tax_class = models.CharField(
        max_length=12,
        choices=[
            ("standard", "Standard (taxed)"),
            ("exempt", "Tax exempt"),
            ("zero_rated", "Zero-rated"),
        ],
        default="standard",
    )
    dietary_tags = models.JSONField(
        default=list, blank=True,
        help_text='e.g. ["vegetarian", "vegan", "spicy", "gluten-free", "bestseller"]',
    )
    allergens = models.JSONField(
        default=list, blank=True,
        help_text='e.g. ["dairy", "nuts", "shellfish"]',
    )
    calories = models.PositiveIntegerField(
        null=True, blank=True,
        help_text="Energy per serving in kcal; blank when unknown.",
    )
    display_order = models.PositiveIntegerField(default=0)

    # ── Preparation routing (optional) ─────────────────────────────────────────
    preparation_area = models.ForeignKey(
        "orders.PreparationArea",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="menu_items",
        help_text="Specific preparation area for this item (overrides category default)",
    )
    requires_preparation = models.BooleanField(
        default=True,
        help_text="Whether this item requires preparation (set False for packaged goods)",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "menu_items"
        ordering = ["category", "name"]

    def __str__(self):
        # updated to use new field name
        return f"{self.name} - {self.merchant.business_name}"


class TableArea(models.Model):
    """Where customers sit: Main Dining, Bar, Rooftop, Conference Hall…

    Merchants name their own areas. This is a DINING area and is unrelated
    to orders.PreparationArea (where food and drinks are made).
    """

    merchant = models.ForeignKey(
        MerchantProfile,
        on_delete=models.CASCADE,
        related_name="table_areas",
    )
    branch = models.ForeignKey(
        MerchantProfile,
        on_delete=models.CASCADE,
        null=True, blank=True,
        related_name="+",
        help_text="Reserved for future multi-branch support. Null = the merchant's single location.",
    )
    name = models.CharField(max_length=100)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "merchant_table_areas"
        ordering = ["display_order", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["merchant", "name"],
                name="unique_table_area_name_per_merchant",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.merchant.business_name})"


class MerchantTable(models.Model):
    merchant = models.ForeignKey(
        MerchantProfile,
        on_delete=models.CASCADE,
        related_name="tables",
    )
    # The QR (public_token) belongs to the TABLE, never to the area: moving
    # or renaming a table or its area must not change the token.
    area = models.ForeignKey(
        TableArea,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="tables",
    )
    seats = models.PositiveSmallIntegerField(default=4)
    name = models.CharField(
        max_length=100,
        help_text="User-facing label, e.g. 'Table 4', 'Patio A', 'VIP Lounge'",
    )
    table_number = models.PositiveIntegerField(
        help_text="Numeric ordering label for sorting",
    )
    public_token = models.CharField(
        max_length=64,
        unique=True,
        editable=False,
        default=_generate_table_token,
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "merchant_tables"
        constraints = [
            models.UniqueConstraint(
                fields=["merchant", "table_number"],
                name="unique_table_number_per_merchant",
            ),
        ]
        ordering = ["table_number"]

    def __str__(self):
        return f"{self.name} ({self.merchant.business_name})"

    def regenerate_token(self):
        self.public_token = _generate_table_token()
        self.save(update_fields=["public_token", "updated_at"])