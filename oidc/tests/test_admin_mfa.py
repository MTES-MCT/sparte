import json
import time
from importlib import import_module
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth.models import AnonymousUser
from django.core.exceptions import PermissionDenied
from django.test import RequestFactory, SimpleTestCase, override_settings

from oidc.admin_site import AdminSiteProConnectMfa
from oidc.backends import ProConnectAuthenticationBackend
from oidc.mfa import (
    MFA_ACR_VALUES,
    MFA_TIME_SESSION_KEY,
    MFA_VALIDITY_SECONDS,
    has_valid_mfa,
)
from oidc.views import ProConnectCallbackView, ProConnectMfaRequestView
from users.models import User

SESSION_ENGINE = "django.contrib.sessions.backends.signed_cookies"


def build_request(path: str, user=None, session=None):
    request = RequestFactory().get(path)
    request.session = session if session is not None else import_module(SESSION_ENGINE).SessionStore()
    request.user = user or AnonymousUser()
    return request


class AdminSiteProConnectMfaTest(SimpleTestCase):
    site = AdminSiteProConnectMfa()
    staff = User(pk=1, email="admin@beta.gouv.fr", is_staff=True)
    login_mfa = "/oidc/login-mfa/?next=%2Fadmin%2Fusers%2F"

    def test_staff_without_mfa_is_sent_to_proconnect(self) -> None:
        request = build_request("/admin/login/?next=/admin/users/", self.staff)
        self.assertFalse(self.site.has_permission(request))
        self.assertEqual(self.site.login(request).url, self.login_mfa)

    def test_anonymous_is_sent_to_proconnect(self) -> None:
        self.assertEqual(self.site.login(build_request("/admin/login/?next=/admin/users/")).url, self.login_mfa)

    def test_staff_with_mfa_is_allowed(self) -> None:
        request = build_request("/admin/login/?next=/admin/users/", self.staff)
        request.session[MFA_TIME_SESSION_KEY] = time.time()
        self.assertTrue(self.site.has_permission(request))
        self.assertEqual(self.site.login(request).url, "/admin/users/")

    def test_mfa_expires(self) -> None:
        request = build_request("/admin/", self.staff)
        request.session[MFA_TIME_SESSION_KEY] = time.time() - MFA_VALIDITY_SECONDS - 1
        self.assertFalse(self.site.has_permission(request))

    def test_user_who_is_not_staff_is_refused(self) -> None:
        request = build_request("/admin/login/", User(pk=2, email="agent@beta.gouv.fr"))
        request.session[MFA_TIME_SESSION_KEY] = time.time()
        self.assertFalse(self.site.has_permission(request))
        with self.assertRaises(PermissionDenied):
            self.site.login(request)

    def test_external_next_url_is_ignored(self) -> None:
        response = self.site.login(build_request("/admin/login/?next=https://exemple.org/"))
        self.assertEqual(response.url, "/oidc/login-mfa/?next=%2Fadmin%2F")

    def test_logout_also_closes_the_proconnect_session(self) -> None:
        # Une redirection serait bloquée par la directive form-action de la CSP
        response = self.site.logout(build_request("/admin/logout/", self.staff))
        self.assertEqual((response.status_code, response["Refresh"]), (200, "0;url=/users/signout/"))


@override_settings(SESSION_ENGINE=SESSION_ENGINE)
class ProConnectMfaLoginTest(SimpleTestCase):
    def login(self, acr: str | None, mfa_required: bool = True):
        """Demande de connexion puis retour de ProConnect avec le niveau `acr`."""
        request = build_request("/oidc/login-mfa/?next=/admin/")
        response = ProConnectMfaRequestView.as_view()(request)
        self.params = parse_qs(urlsplit(response.url).query)
        if not mfa_required:
            request.session.pop("proconnect_mfa_state")
        request.session.save()

        user = User(pk=1, email="admin@beta.gouv.fr", is_staff=True)
        user.proconnect_acr = acr
        self.callback = build_request(
            f"/oidc/callback/?code=code&state={self.params['state'][0]}", session=request.session
        )
        with (
            patch("mozilla_django_oidc.views.auth.authenticate", return_value=user),
            patch("mozilla_django_oidc.views.auth.login"),
        ):
            return ProConnectCallbackView.as_view()(self.callback)

    def test_mfa_is_required_from_proconnect(self) -> None:
        self.login("eidas1-mfa")
        claims = json.loads(self.params["claims"][0])
        self.assertEqual(claims, {"id_token": {"acr": {"essential": True, "values": MFA_ACR_VALUES}}})

    def test_every_mfa_level_opens_the_admin(self) -> None:
        for acr in MFA_ACR_VALUES:
            with self.subTest(acr=acr):
                self.assertEqual(self.login(acr).url, "/admin/")
                self.assertTrue(has_valid_mfa(self.callback))

    def test_login_is_refused_when_proconnect_does_not_confirm_the_mfa(self) -> None:
        for acr in ["eidas0", "eidas1", "", None]:
            with self.subTest(acr=acr), self.assertRaises(PermissionDenied):
                self.login(acr)
            self.assertFalse(has_valid_mfa(self.callback))

    def test_usual_login_still_works_without_mfa(self) -> None:
        self.assertEqual(self.login("eidas1", mfa_required=False).url, "/admin/")
        self.assertFalse(has_valid_mfa(self.callback))

    def test_level_comes_from_the_verified_id_token(self) -> None:
        user = User(email="admin@beta.gouv.fr")
        with patch("mozilla_django_oidc.auth.OIDCAuthenticationBackend.get_or_create_user", return_value=user):
            result = ProConnectAuthenticationBackend().get_or_create_user("access", "id", {"acr": "eidas2"})
        self.assertEqual(result.proconnect_acr, "eidas2")
