from drf_spectacular.utils import inline_serializer
from rest_framework import serializers


AuthTokensResponseSerializer = inline_serializer(
    name="AuthTokensResponse",
    fields={
        "access": serializers.CharField(help_text="JWT access token. Send as `Authorization: Bearer <access>`."),
        "refresh": serializers.CharField(help_text="JWT refresh token for `POST /api/auth/token/refresh/`."),
        "role": serializers.CharField(),
        "email": serializers.EmailField(),
        "full_name": serializers.CharField(),
    },
)

LogoutRequestSerializer = inline_serializer(
    name="LogoutRequest",
    fields={"refresh": serializers.CharField(help_text="Refresh token to blacklist.")},
)

MessageResponseSerializer = inline_serializer(
    name="MessageResponse",
    fields={"detail": serializers.CharField()},
)

ErrorResponseSerializer = inline_serializer(
    name="ErrorResponse",
    fields={"detail": serializers.CharField(required=False)},
)

OrderPreviewResponseSerializer = inline_serializer(
    name="OrderPreviewResponse",
    fields={
        "merchant_id": serializers.IntegerField(),
        "currency": serializers.DictField(child=serializers.CharField()),
        "subtotal": serializers.CharField(),
        "discount_amount": serializers.CharField(),
        "taxable_amount": serializers.CharField(),
        "tax_amount": serializers.CharField(),
        "tax_breakdown": serializers.ListField(child=serializers.DictField()),
        "charges": serializers.ListField(child=serializers.DictField()),
        "service_charge": serializers.CharField(),
        "prices_include_tax": serializers.BooleanField(),
        "total_amount": serializers.CharField(),
        "points_earned": serializers.IntegerField(),
        "lines": serializers.ListField(child=serializers.DictField()),
        "pricing": serializers.DictField(),
        "offer": serializers.DictField(allow_null=True),
    },
)
