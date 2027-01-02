# orders/serializers.py
from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field
from .models import Order, OrderItem, OrderItemOption, DiningSession, KitchenOrderTicket


class OrderItemOptionSerializer(serializers.ModelSerializer):
    """
    One snapshotted variant/modifier selection on an order line.

    These rows are immutable history: they keep the name and price that were
    charged even after the merchant renames the group or reprices the option,
    so old receipts and KDS tickets must never resolve back to the live menu.
    """

    class Meta:
        model = OrderItemOption
        fields = [
            "id", "group_name", "option_name", "kind",
            "price_effect", "display_order",
        ]
        read_only_fields = fields


class OrderItemSerializer(serializers.ModelSerializer):
    """
    An order line plus its configuration snapshot.

    `special_instructions` and `options` are nullable/absent for historical rows
    created before those fields existed, which is why both are exposed with
    safe defaults rather than assumed present.
    """

    options = OrderItemOptionSerializer(many=True, read_only=True)
    variant_name = serializers.SerializerMethodField()
    modifier_summary = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id", "menu_item", "name", "price", "quantity", "subtotal",
            "list_unit_price", "discount_amount", "taxable_amount", "tax_amount",
            "total_amount", "tax_class", "refunded_quantity", "refunded_amount",
            "special_instructions", "options",
            "variant_name", "modifier_summary",
            "is_complimentary", "complimentary_value", "is_promotion_reward",
            "is_custom",
        ]
        read_only_fields = [
            "id", "is_complimentary", "complimentary_value",
            "is_promotion_reward", "is_custom",
        ]

    def _kind(self, opt):
        return getattr(opt, "kind", "modifier")

    def _snapshot_options(self, obj):
        """
        The line's snapshotted options as a list.

        `options` is a reverse manager, so it is only iterable via `.all()`.
        Views that serialise orders should prefetch `items__options`; this still
        works (with one query) when they do not.

        The result is memoised per instance because `variant_name` and
        `modifier_summary` both need it and would otherwise each trigger the
        same query.
        """
        cached = getattr(obj, "_serialized_options_cache", None)
        if cached is not None:
            return cached

        manager = getattr(obj, "options", None)
        if manager is None:
            resolved = []
        elif isinstance(manager, (list, tuple)):
            resolved = list(manager)
        else:
            resolved = list(manager.all())

        # Only cache when a real prefetch happened; a cached empty list on an
        # un-prefetched instance would be indistinguishable from "no options".
        if hasattr(manager, "_prefetched_objects_cache"):
            obj._serialized_options_cache = resolved
        return resolved

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_variant_name(self, obj):
        """Name of the chosen variant, or None for an unconfigured product."""
        for opt in self._snapshot_options(obj):
            if self._kind(opt) == "variant":
                return opt.option_name
        return None

    @extend_schema_field(serializers.ListField(child=serializers.DictField()))
    def get_modifier_summary(self, obj):
        """
        Flat list of chosen modifiers, for compact rendering in carts,
        receipts and KDS tiles without re-walking the nested structure.
        """
        return [
            {
                "group_name": opt.group_name,
                "option_name": opt.option_name,
                "price_effect": str(opt.price_effect),
            }
            for opt in self._snapshot_options(obj)
            if self._kind(opt) != "variant"
        ]


class KitchenOrderTicketSerializer(serializers.ModelSerializer):
    items = serializers.SerializerMethodField()
    order_id = serializers.IntegerField(read_only=True)
    dining_session_id = serializers.SerializerMethodField()

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_dining_session_id(self, obj):
        return str(obj.dining_session.session_id) if obj.dining_session else None

    def get_items(self, obj):
        if obj.items_data:
            return obj.items_data
        return [
            {
                "name": item.name,
                "quantity": item.quantity,
                "special_instructions": item.special_instructions or "",
                "options": [
                    {"group_name": o.group_name, "option_name": o.option_name, "kind": o.kind}
                    for o in item.options.all()
                ],
            }
            for item in obj.order_items.all()
        ]

    class Meta:
        model = KitchenOrderTicket
        fields = [
            "id", "uuid", "kot_number", "order_id",
            "dining_session_id", "status", "notes",
            "table_name_snapshot", "table_number_snapshot",
            "customer_name_snapshot", "fulfillment_type_snapshot",
            "items", "created_at",
        ]
        read_only_fields = fields


class OrderSerializer(serializers.ModelSerializer):
    items         = OrderItemSerializer(many=True, read_only=True)
    merchant_name = serializers.CharField(source="merchant.business_name", read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_phone = serializers.SerializerMethodField()
    merchant_id   = serializers.IntegerField(source="merchant.id",         read_only=True)
    kots          = serializers.SerializerMethodField()
    dining_session_id = serializers.SerializerMethodField()
    parent_bill_id = serializers.IntegerField(source="parent_bill.id", read_only=True, default=None)
    is_bill       = serializers.BooleanField(read_only=True)
    table_name_snapshot = serializers.SerializerMethodField()
    table_number_snapshot = serializers.SerializerMethodField()

    @extend_schema_field(serializers.CharField())
    def get_table_name_snapshot(self, obj):
        if obj.table_name_snapshot:
            return obj.table_name_snapshot
        if obj.table:
            return obj.table.name or f"Table {obj.table.table_number}"
        return ""

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_table_number_snapshot(self, obj):
        if obj.table_number_snapshot is not None:
            return obj.table_number_snapshot
        if obj.table:
            return obj.table.table_number
        return None

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_dining_session_id(self, obj):
        return str(obj.dining_session.session_id) if obj.dining_session else None

    @extend_schema_field(serializers.ListField(child=serializers.DictField()))
    def get_kots(self, obj):
        # Use list() instead of .exists() so prefetched `kots` are reused
        # instead of firing an extra EXISTS SQL query per order.
        kots = list(obj.kots.all())
        if kots:
            return KitchenOrderTicketSerializer(kots, many=True).data
        if obj.kot_number:
            return [{
                "id": obj.id,
                "uuid": str(obj.uuid),
                "kot_number": obj.kot_number,
                "order_id": obj.id,
                "dining_session_id": str(obj.dining_session.session_id) if obj.dining_session else None,
                "status": obj.status,
                "notes": obj.notes,
                "table_name_snapshot": obj.table_name_snapshot,
                "table_number_snapshot": obj.table_number_snapshot,
                "customer_name_snapshot": obj.customer.full_name if obj.customer else obj.guest_name_snapshot,
                "fulfillment_type_snapshot": obj.fulfillment_type,
                "items": [
                    {
                        "name": i.name,
                        "quantity": i.quantity,
                        "special_instructions": i.special_instructions or "",
                        "options": [
                            {"group_name": o.group_name, "option_name": o.option_name, "kind": o.kind}
                            for o in i.options.all()
                        ],
                    }
                    for i in obj.items.all()
                ],
                "created_at": obj.created_at.isoformat() if obj.created_at else None,
            }]
        return []

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_customer_name(self, obj):
        if obj.customer:
            return obj.customer.full_name
        if obj.guest_name_snapshot:
            return obj.guest_name_snapshot
        return None

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_customer_phone(self, obj):
        if obj.customer and obj.customer.user:
            return obj.customer.user.phone or None
        return None

    # Display helpers for redemption orders — null for regular orders
    reward_name = serializers.CharField(
        source="reward_redemption.reward.name", read_only=True, default=None
    )
    punch_card_name = serializers.CharField(
        source="punch_card_redemption.punch_card.name", read_only=True, default=None
    )

    table_id = serializers.PrimaryKeyRelatedField(
        source="table", read_only=True, default=None
    )

    # POS-related read-only fields
    worker_name = serializers.CharField(
        source="processed_by_worker.display_name", read_only=True, default=None
    )

    can_add_items = serializers.SerializerMethodField()

    @extend_schema_field(serializers.BooleanField())
    def get_can_add_items(self, obj):
        if obj.status not in (Order.STATUS_PENDING, Order.STATUS_CONFIRMED, Order.STATUS_PREPARING):
            return False
        request = self.context.get("request")
        if not request or not request.user or not request.user.is_authenticated:
            return False
        user = request.user
        if hasattr(user, "customer_profile") and obj.customer == user.customer_profile:
            return True
        if hasattr(user, "merchant_profile") and obj.merchant == user.merchant_profile:
            return True
        return False

    class Meta:
        model = Order
        fields = [
            "id", "uuid",
            "customer", "customer_name",
            "merchant", "merchant_id", "merchant_name",
            "status", "order_type", "source", "fulfillment_type",
            "subtotal", "discount_type", "discount_value", "discount_amount",
            "taxable_amount", "tax_amount", "tax_breakdown", "service_charge",
            "total_amount", "points_earned",
            "prices_include_tax", "pricing_version", "tax_policy_snapshot",
            "currency_code_snapshot", "currency_symbol_snapshot", "pricing_locked_at",
            "payment_status", "payment_method",
            "notes", "items",
            "cancellation_reason", "cancelled_by",
            "reward_name", "punch_card_name",
            "table_id", "table_name_snapshot", "table_number_snapshot",
            "processed_by_worker", "worker_name", "customer_phone",
            "pos_device", "cash_shift",
            "guest_session_id", "guest_name_snapshot",
            "kot_number", "kots", "dining_session_id", "parent_bill_id", "is_bill",
            "version", "client_mutation_id", "client_created_at",
            "can_add_items",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "uuid", "version", "created_at", "updated_at",
        ]


class CustomerOrderSerializer(serializers.ModelSerializer):
    """
    Customer-facing order view.

    Deliberately EXCLUDES POS-internal fields that a shopper should not see:
    processed_by_worker, worker_name, pos_device, cash_shift,
    client_mutation_id, and version. Used for the authenticated customer's
    my_orders and order responses (H-7).
    """

    items         = OrderItemSerializer(many=True, read_only=True)
    merchant_name = serializers.CharField(source="merchant.business_name", read_only=True)
    customer_name = serializers.SerializerMethodField()
    merchant_id   = serializers.IntegerField(source="merchant.id",         read_only=True)
    kots          = serializers.SerializerMethodField()
    dining_session_id = serializers.SerializerMethodField()
    is_bill       = serializers.BooleanField(read_only=True)
    table_name_snapshot = serializers.SerializerMethodField()
    table_number_snapshot = serializers.SerializerMethodField()

    @extend_schema_field(serializers.CharField())
    def get_table_name_snapshot(self, obj):
        if obj.table_name_snapshot:
            return obj.table_name_snapshot
        if obj.table:
            return obj.table.name or f"Table {obj.table.table_number}"
        return ""

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_table_number_snapshot(self, obj):
        if obj.table_number_snapshot is not None:
            return obj.table_number_snapshot
        if obj.table:
            return obj.table.table_number
        return None

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_dining_session_id(self, obj):
        return str(obj.dining_session.session_id) if obj.dining_session else None

    @extend_schema_field(serializers.ListField(child=serializers.DictField()))
    def get_kots(self, obj):
        # Use list() instead of .exists() so prefetched `kots` are reused
        # instead of firing an extra EXISTS SQL query per order.
        kots = list(obj.kots.all())
        if kots:
            return KitchenOrderTicketSerializer(kots, many=True).data
        if obj.kot_number:
            return [{
                "id": obj.id,
                "uuid": str(obj.uuid),
                "kot_number": obj.kot_number,
                "order_id": obj.id,
                "status": obj.status,
                "notes": obj.notes,
                "table_name_snapshot": obj.table_name_snapshot,
                "table_number_snapshot": obj.table_number_snapshot,
                "customer_name_snapshot": obj.customer.full_name if obj.customer else obj.guest_name_snapshot,
                "fulfillment_type_snapshot": obj.fulfillment_type,
                "items": [
                    {
                        "name": i.name,
                        "quantity": i.quantity,
                        "special_instructions": i.special_instructions or "",
                        "options": [
                            {"group_name": o.group_name, "option_name": o.option_name, "kind": o.kind}
                            for o in i.options.all()
                        ],
                    }
                    for i in obj.items.all()
                ],
                "created_at": obj.created_at.isoformat() if obj.created_at else None,
            }]
        return []

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_customer_name(self, obj):
        if obj.customer:
            return obj.customer.full_name
        if obj.guest_name_snapshot:
            return obj.guest_name_snapshot
        return None

    reward_name = serializers.CharField(
        source="reward_redemption.reward.name", read_only=True, default=None
    )
    punch_card_name = serializers.CharField(
        source="punch_card_redemption.punch_card.name", read_only=True, default=None
    )

    table_id = serializers.PrimaryKeyRelatedField(
        source="table", read_only=True, default=None
    )

    class Meta:
        model = Order
        fields = [
            "id", "uuid",
            "customer", "customer_name",
            "merchant", "merchant_id", "merchant_name",
            "status", "order_type", "source", "fulfillment_type",
            "subtotal", "discount_type", "discount_value", "discount_amount",
            "taxable_amount", "tax_amount", "tax_breakdown", "service_charge",
            "total_amount", "points_earned",
            "prices_include_tax", "pricing_version", "tax_policy_snapshot",
            "currency_code_snapshot", "currency_symbol_snapshot", "pricing_locked_at",
            "payment_status", "payment_method",
            "notes", "items",
            "cancellation_reason", "cancelled_by",
            "reward_name", "punch_card_name",
            "table_id", "table_name_snapshot", "table_number_snapshot",
            "kot_number", "kots", "dining_session_id", "is_bill",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "uuid", "created_at", "updated_at",
        ]


class CreateOrderItemSerializer(serializers.Serializer):
    menu_item_id = serializers.IntegerField(required=False, allow_null=True)
    quantity     = serializers.IntegerField(min_value=1)
    selections = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        default=list,
        help_text='[{"group_id": <id>, "option_id": <id>}, ...] selected variants/extras.',
    )
    special_instructions = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=500,
        help_text="Per-line special requests (stored as an immutable snapshot).",
    )
    # ── Ad-hoc "custom" line (staff only): a manual price, no menu item ───────
    is_custom = serializers.BooleanField(
        required=False,
        default=False,
        help_text="An ad-hoc line with a manual price and no menu item. Staff only.",
    )
    name = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255,
        help_text="The ad-hoc line's name (required when is_custom).",
    )
    price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=0,
        help_text="The manually entered unit price (required when is_custom).",
    )

    def validate(self, attrs):
        # Whether a caller may post an ad-hoc line is decided by the endpoint
        # (POS/merchant yes, customer-facing no) and signalled through context.
        if attrs.get("is_custom"):
            if not self.context.get("allow_custom"):
                raise serializers.ValidationError(
                    {"is_custom": "Custom items are not allowed here."}
                )
            if not (attrs.get("name") or "").strip():
                raise serializers.ValidationError({"name": "A custom item needs a name."})
            if attrs.get("price") is None:
                raise serializers.ValidationError({"price": "A custom item needs a price."})
            if attrs.get("selections"):
                raise serializers.ValidationError(
                    {"selections": "A custom item cannot carry menu options."}
                )
            attrs["name"] = attrs["name"].strip()
        elif attrs.get("menu_item_id") is None:
            raise serializers.ValidationError({"menu_item_id": "This field is required."})
        return attrs


class CreateOrderSerializer(serializers.Serializer):
    merchant_id = serializers.IntegerField()
    items       = CreateOrderItemSerializer(many=True)
    notes       = serializers.CharField(required=False, allow_blank=True, default="")
    client_mutation_id = serializers.UUIDField(
        required=False,
        allow_null=True,
        help_text="Optional idempotency key; a resubmitted key returns the existing order.",
    )
    fulfillment_type = serializers.ChoiceField(
        choices=["dine_in", "pickup", "delivery"],
        default="pickup",
        required=False,
    )
    table_token = serializers.CharField(
        required=False, allow_blank=True, default="",
        help_text="Public token of the scanned table (required for dine-in)",
    )
    claim_id = serializers.IntegerField(
        required=False, allow_null=True,
        help_text="A claimed Zentro Offer (VoucherClaim id) to apply to this order.",
    )
    reward_choice = serializers.DictField(
        required=False, allow_null=True,
        help_text='The free item for the offer: {"menu_item_id": 1, "selections": [...]}',
    )
    dining_session_id = serializers.UUIDField(
        required=False, allow_null=True,
        help_text="Optional existing dining session to attach to",
    )

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Order must contain at least one item.")
        return value


class CreateGuestOrderSerializer(serializers.Serializer):
    merchant_id = serializers.IntegerField()
    items       = CreateOrderItemSerializer(many=True)
    notes       = serializers.CharField(required=False, allow_blank=True, default="")
    table_token = serializers.CharField()
    guest_session_id = serializers.CharField(max_length=64)
    guest_name  = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    dining_session_id = serializers.UUIDField(
        required=False, allow_null=True,
        help_text="Optional existing dining session to attach to",
    )

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Order must contain at least one item.")
        return value


class AddItemsToOrderSerializer(serializers.Serializer):
    items = CreateOrderItemSerializer(many=True)
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    client_mutation_id = serializers.UUIDField(
        required=False,
        allow_null=True,
        help_text="Optional idempotency key for the add-items mutation.",
    )

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Must contain at least one item.")
        return value
