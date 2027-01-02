from drf_spectacular.openapi import AutoSchema
from drf_spectacular.types import OpenApiTypes
from rest_framework.generics import GenericAPIView
from rest_framework.views import APIView


class ZentroAutoSchema(AutoSchema):
    def _get_serializer(self):
        view = self.view
        if isinstance(view, GenericAPIView) or not isinstance(view, APIView):
            return super()._get_serializer()
        has_serializer = (
            callable(getattr(view, "get_serializer", None))
            or callable(getattr(view, "get_serializer_class", None))
            or hasattr(view, "serializer_class")
        )
        if not has_serializer:
            return OpenApiTypes.OBJECT
        return super()._get_serializer()
