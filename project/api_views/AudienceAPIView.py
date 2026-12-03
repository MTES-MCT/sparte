import re
from urllib.parse import urlsplit

from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from project.models import OutlinkClick, PageView
from project.models.audience import DIAGNOSTIC_PAGES
from public_data.models.administration import AdminRef, LandModel

VISIT_ID = re.compile(r"^[0-9a-f-]{8,36}$")
# Un nom de domaine, rien d'autre : ce texte venu d'une API publique s'affiche dans l'admin.
HOSTNAME = re.compile(r"^[a-z0-9]([a-z0-9.-]{0,98}[a-z0-9])?$")


class AudienceThrottle(SimpleRateThrottle):
    """
    Limite propre à la mesure d'audience, pour les visiteurs anonymes (par adresse)
    comme pour les comptes (par utilisateur). Sa portée lui est réservée : elle ne
    partage pas son compteur avec les autres limites anonymes du site.
    """

    scope = "audience"
    rate = "60/minute"

    def get_cache_key(self, request, view):
        ident = f"user-{request.user.pk}" if request.user.is_authenticated else self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class AudienceEventSerializer(serializers.Serializer):
    land_type = serializers.ChoiceField(choices=AdminRef.CHOICES)
    land_id = serializers.CharField(max_length=255)
    page = serializers.ChoiceField(choices=DIAGNOSTIC_PAGES)
    visit_id = serializers.RegexField(VISIT_ID, required=False, allow_blank=True, default="")

    def validate(self, data):
        if not LandModel.objects.filter(land_type=data["land_type"], land_id=data["land_id"]).exists():
            raise serializers.ValidationError("Territoire introuvable.")
        return data


class OutlinkClickSerializer(AudienceEventSerializer):
    host = serializers.RegexField(HOSTNAME)


class AudienceAPIView(APIView):
    """
    Enregistre un événement vu par le navigateur sur une page de diagnostic.

    Les visites sans compte comptent aussi : aucune authentification n'est exigée,
    mais l'utilisateur connecté est retenu quand il y en a un. La requête doit venir
    d'une page du site (en-tête `Origin`), et son débit est limité.
    """

    permission_classes = [AllowAny]
    throttle_classes = [AudienceThrottle]
    serializer_class: type[serializers.Serializer]
    model: type

    def post(self, request):
        # Un navigateur joint toujours `Origin` à un POST : son absence trahit un script.
        if urlsplit(request.headers.get("Origin", "")).netloc != request.get_host():
            raise PermissionDenied("Requête refusée.")
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user if request.user.is_authenticated else None
        self.model.objects.create(user=user, **serializer.validated_data)
        return Response(status=status.HTTP_204_NO_CONTENT)


class RecordPageViewAPIView(AudienceAPIView):
    """POST /api/audience/page-view/ {"land_type", "land_id", "page", "visit_id"}"""

    serializer_class = AudienceEventSerializer
    model = PageView


class RecordOutlinkClickAPIView(AudienceAPIView):
    """POST /api/audience/outlink/ {"land_type", "land_id", "page", "host", "visit_id"}"""

    serializer_class = OutlinkClickSerializer
    model = OutlinkClick
