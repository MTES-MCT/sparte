from urllib.parse import urlencode

from django.contrib.admin import AdminSite
from django.core.exceptions import PermissionDenied
from django.http import HttpResponse, HttpResponseRedirect
from django.urls import reverse
from mozilla_django_oidc.views import get_next_url

from oidc.mfa import has_valid_mfa


class AdminSiteProConnectMfa(AdminSite):
    """Administration ouverte seulement après une double authentification par ProConnect."""

    def has_permission(self, request) -> bool:
        return super().has_permission(request) and has_valid_mfa(request)

    def login(self, request, extra_context=None):
        next_url = get_next_url(request, "next") or reverse("admin:index")

        if self.has_permission(request):
            return HttpResponseRedirect(next_url)

        if request.user.is_authenticated and not super().has_permission(request):
            raise PermissionDenied("Ce compte n'a pas accès à l'administration")

        return HttpResponseRedirect(f"{reverse('oidc:oidc_login_mfa')}?{urlencode({'next': next_url})}")

    def logout(self, request, extra_context=None):
        # Ferme aussi la session ProConnect, qui rouvrirait sinon l'administration sans rien demander.
        # Pas de redirection : la CSP (form-action) la bloque quand un formulaire mène à un autre domaine.
        return HttpResponse(headers={"Refresh": f"0;url={reverse('users:signout')}"})
