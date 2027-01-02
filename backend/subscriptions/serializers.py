from rest_framework import serializers

from .models import (
    MarketPricing,
    MerchantSubscription,
    PlanPrice,
    SubscriptionEvent,
    SubscriptionPayment,
    SubscriptionPlan,
)
from .providers import serialize_providers
from .services import launch_slots_remaining, launch_slots_used


class PlanPriceSerializer(serializers.ModelSerializer):
    plan_code = serializers.CharField(source="plan.code", read_only=True)
    cycle_months = serializers.IntegerField(read_only=True)
    monthly_equivalent = serializers.SerializerMethodField()

    class Meta:
        model = PlanPrice
        fields = [
            "id",
            "plan_code",
            "billing_cycle",
            "cycle_months",
            "amount",
            "launch_year_one_amount",
            "monthly_equivalent",
            "is_recommended",
        ]

    def get_monthly_equivalent(self, obj: PlanPrice) -> str:
        months = obj.cycle_months or 1
        return f"{(obj.amount / months):.2f}"


class SubscriptionPlanSerializer(serializers.ModelSerializer):
    includes_pos = serializers.BooleanField(read_only=True)
    features = serializers.SerializerMethodField()

    class Meta:
        model = SubscriptionPlan
        fields = [
            "id",
            "code",
            "name",
            "tagline",
            "description",
            "display_order",
            "max_staff_logins",
            "unlimited_tables",
            "unlimited_menu_items",
            "includes_pos",
            "features",
        ]

    def get_features(self, obj: SubscriptionPlan) -> dict:
        return obj.feature_dict()


class MarketPricingSerializer(serializers.ModelSerializer):
    prices = serializers.SerializerMethodField()
    providers = serializers.SerializerMethodField()
    launch_slots_used = serializers.SerializerMethodField()
    launch_slots_remaining = serializers.SerializerMethodField()
    pos_self_serve_allowed = serializers.BooleanField(read_only=True)

    class Meta:
        model = MarketPricing
        fields = [
            "id",
            "market_code",
            "market_name",
            "currency_code",
            "currency_symbol",
            "tax_label",
            "tax_rate_percent",
            "tax_handled_externally",
            "branch_discount_percent",
            "setup_fee_amount",
            "setup_fee_waived_on_yearly",
            "trial_days",
            "grace_period_days",
            "ai_addon_monthly_price",
            "ai_monthly_request_limit",
            "launch_offer_enabled",
            "launch_offer_quota",
            "launch_slots_used",
            "launch_slots_remaining",
            "launch_offer_terms",
            "pos_requires_regulatory_approval",
            "pos_regulatory_approved",
            "pos_self_serve_allowed",
            "pos_regulatory_notice",
            "push_yearly_billing",
            "yearly_billing_note",
            "providers",
            "prices",
        ]

    def get_prices(self, obj: MarketPricing):
        qs = obj.plan_prices.filter(is_active=True, plan__is_active=True).select_related("plan")
        return PlanPriceSerializer(qs, many=True).data

    def get_providers(self, obj: MarketPricing):
        return serialize_providers(obj.supported_payment_providers or [])

    def get_launch_slots_used(self, obj: MarketPricing) -> int:
        return launch_slots_used(obj)

    def get_launch_slots_remaining(self, obj: MarketPricing) -> int:
        return launch_slots_remaining(obj)


class SubscriptionPaymentSerializer(serializers.ModelSerializer):
    target_plan_code = serializers.CharField(source="target_plan.code", read_only=True)
    target_plan_name = serializers.CharField(source="target_plan.name", read_only=True)
    market_code = serializers.CharField(source="market.market_code", read_only=True)
    merchant_name = serializers.CharField(source="merchant.business_name", read_only=True)

    class Meta:
        model = SubscriptionPayment
        fields = [
            "id",
            "invoice_number",
            "merchant_id",
            "merchant_name",
            "target_plan_code",
            "target_plan_name",
            "market_code",
            "target_billing_cycle",
            "include_ai_addon",
            "payment_type",
            "provider",
            "status",
            "currency_code",
            "base_plan_amount",
            "branch_discount_amount",
            "launch_discount_amount",
            "setup_fee_amount",
            "ai_addon_amount",
            "proration_credit_amount",
            "subtotal_amount",
            "tax_label",
            "tax_rate_percent",
            "tax_amount",
            "total_amount",
            "apply_launch_offer",
            "launch_terms_acknowledged",
            "external_reference",
            "proof_url",
            "payer_note",
            "provider_checkout_url",
            "verified_at",
            "rejection_reason",
            "created_at",
        ]


class SubscriptionEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionEvent
        fields = ["id", "event_type", "summary", "metadata", "created_at"]


class QuoteRequestSerializer(serializers.Serializer):
    plan_code = serializers.SlugField()
    billing_cycle = serializers.ChoiceField(choices=PlanPrice.CYCLE_CHOICES)
    market_code = serializers.CharField(required=False, allow_blank=True)
    include_ai_addon = serializers.BooleanField(required=False, default=False)
    apply_launch_offer = serializers.BooleanField(required=False, default=True)
    ai_only = serializers.BooleanField(required=False, default=False)


class CheckoutRequestSerializer(QuoteRequestSerializer):
    provider = serializers.ChoiceField(choices=SubscriptionPayment.PROVIDER_CHOICES)
    launch_terms_acknowledged = serializers.BooleanField(required=False, default=False)
    external_reference = serializers.CharField(required=False, allow_blank=True, max_length=160)
    proof_url = serializers.URLField(required=False, allow_blank=True)
    payer_note = serializers.CharField(required=False, allow_blank=True, max_length=500)


class SubmitProofSerializer(serializers.Serializer):
    external_reference = serializers.CharField(required=False, allow_blank=True, max_length=160)
    proof_url = serializers.URLField(required=False, allow_blank=True)
    payer_note = serializers.CharField(required=False, allow_blank=True, max_length=500)


class DowngradeRequestSerializer(serializers.Serializer):
    target_plan_code = serializers.SlugField(default=SubscriptionPlan.CODE_ORDER)
    target_billing_cycle = serializers.ChoiceField(
        choices=PlanPrice.CYCLE_CHOICES, required=False, allow_blank=True,
    )
    immediate = serializers.BooleanField(required=False, default=False)
