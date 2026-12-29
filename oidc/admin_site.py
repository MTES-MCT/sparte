import time
from urllib.parse import urlencode

from django.contrib.admin import AdminSite
from django.http import HttpResponse, HttpResponseRedirect
from django.urls import reverse
from mozilla_django_oidc.views import get_next_url

# Niveaux qui garantissent une double authentification
# https://partenaires.proconnect.gouv.fr/docs/fournisseur-service/double_authentification
MFA_ACR_VALUES = ["eidas0-mfa", "eidas1-mfa", "eidas2", "eidas3"]
# Heure de la dernière connexion dont ProConnect a confirmé la double authentification
MFA_TIME_SESSION_KEY = "proconnect_mfa_time"
# Durée d'une session ProConnect
MFA_VALIDITY_SECONDS = 12 * 60 * 60

ACCESS_DENIED_MESSAGE = (
    "Accès refusé. L'administration demande un compte administrateur et une connexion ProConnect avec "
    "double authentification. Pour changer de compte, déconnectez-vous d'abord du site."
)


class AdminSiteProConnectMfa(AdminSite):
    """Administration ouverte seulement après une double authentification par ProConnect."""

    def has_permission(self, request) -> bool:
        mfa_age = time.time() - request.session.get(MFA_TIME_SESSION_KEY, 0)
        return super().has_permission(request) and mfa_age < MFA_VALIDITY_SECONDS

    def login(self, request, extra_context=None):
        next_url = get_next_url(request, "next") or reverse("admin:index")

        if self.has_permission(request):
            return HttpResponseRedirect(next_url)

        # Au retour de ProConnect, refuser au lieu de relancer la demande sans fin
        if request.user.is_authenticated and ("proconnect" in request.GET or not super().has_permission(request)):
            return HttpResponse(ACCESS_DENIED_MESSAGE, status=403, content_type="text/plain; charset=utf-8")

        back_url = f"{reverse('admin:login')}?{urlencode({'next': next_url, 'proconnect': 1})}"
        return HttpResponseRedirect(f"{reverse('oidc:oidc_login_mfa')}?{urlencode({'next': back_url})}")

    def logout(self, request, extra_context=None):
        # Ferme aussi la session ProConnect, qui rouvrirait sinon l'administration sans rien demander
        return HttpResponseRedirect(reverse("users:signout"))
