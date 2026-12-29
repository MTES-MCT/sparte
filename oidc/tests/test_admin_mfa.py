import json
import time
from importlib import import_module
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth.models import AnonymousUser
from django.test import RequestFactory, SimpleTestCase, override_settings

from oidc.admin_site import (
    MFA_ACR_VALUES,
    MFA_TIME_SESSION_KEY,
    MFA_VALIDITY_SECONDS,
    AdminSiteProConnectMfa,
)
from oidc.backends import ProConnectAuthenticationBackend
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

    def get_url_after_proconnect(self, response) -> str:
        """Adresse de l'administration rouverte au retour de ProConnect."""
        url = urlsplit(response.url)
        self.assertEqual(url.path, "/oidc/login-mfa/")
        return parse_qs(url.query)["next"][0]

    def test_mfa_is_asked_once(self) -> None:
        for user in (None, self.staff):
            with self.subTest(user=user):
                request = build_request("/admin/login/?next=/admin/users/", user)
                self.assertFalse(self.site.has_permission(request))
                url = self.get_url_after_proconnect(self.site.login(request))
                # ProConnect n'a pas confirmé la double authentification : refus, sans nouvelle demande
                response = self.site.login(build_request(url, self.staff))
                self.assertContains(response, "double authentification", status_code=403)

    def test_mfa_is_asked_again_when_the_session_was_closed(self) -> None:
        # Premier passage à ProConnect : le compte perd son mot de passe, ce qui ferme la session
        url = self.get_url_after_proconnect(self.site.login(build_request("/admin/login/", self.staff)))
        self.assertEqual(self.get_url_after_proconnect(self.site.login(build_request(url))), url)

    def test_staff_with_mfa_is_allowed(self) -> None:
        url = self.get_url_after_proconnect(self.site.login(build_request("/admin/login/?next=/admin/users/")))
        request = build_request(url, self.staff)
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
        self.assertEqual(self.site.login(request).status_code, 403)

    def test_external_next_url_is_ignored(self) -> None:
        response = self.site.login(build_request("/admin/login/?next=https://exemple.org/"))
        self.assertEqual(self.get_url_after_proconnect(response), "/admin/login/?next=%2Fadmin%2F&proconnect=1")

    def test_logout_also_closes_the_proconnect_session(self) -> None:
        self.assertEqual(self.site.logout(build_request("/admin/logout/", self.staff)).url, "/users/signout/")


@override_settings(SESSION_ENGINE=SESSION_ENGINE)
class ProConnectMfaLoginTest(SimpleTestCase):
    def login(self, acr: str | None, session=None):
        """Demande de connexion puis retour de ProConnect avec le niveau `acr` ; rend la session."""
        request = build_request("/oidc/login-mfa/?next=/admin/", session=session)
        response = ProConnectMfaRequestView.as_view()(request)
        self.params = parse_qs(urlsplit(response.url).query)

        user = User(pk=1, email="admin@beta.gouv.fr", is_staff=True)
        user.backend = "oidc.backends.ProConnectAuthenticationBackend"
        user.proconnect_acr = acr
        callback = build_request(f"/oidc/callback/?code=code&state={self.params['state'][0]}", session=request.session)
        with (
            patch("mozilla_django_oidc.views.auth.authenticate", return_value=user),
            patch("django.contrib.auth.user_logged_in.send"),
        ):
            ProConnectCallbackView.as_view()(callback)
        self.assertEqual(callback.user, user)
        return callback.session

    def test_mfa_is_required_from_proconnect(self) -> None:
        self.login("eidas1-mfa")
        claims = json.loads(self.params["claims"][0])
        self.assertEqual(claims, {"id_token": {"acr": {"essential": True, "values": MFA_ACR_VALUES}}})

    def test_only_mfa_levels_are_recorded(self) -> None:
        for acr in [*MFA_ACR_VALUES, "eidas0", "eidas1", "", None]:
            with self.subTest(acr=acr):
                self.assertEqual(MFA_TIME_SESSION_KEY in self.login(acr), acr in MFA_ACR_VALUES)

    def test_mfa_of_another_user_is_forgotten(self) -> None:
        session = import_module(SESSION_ENGINE).SessionStore()
        session.update({"_auth_user_id": "2", MFA_TIME_SESSION_KEY: 0})
        self.assertNotIn(MFA_TIME_SESSION_KEY, self.login("eidas1", session))

    def test_level_comes_from_the_verified_id_token(self) -> None:
        user = User(email="admin@beta.gouv.fr")
        with patch("mozilla_django_oidc.auth.OIDCAuthenticationBackend.get_or_create_user", return_value=user):
            result = ProConnectAuthenticationBackend().get_or_create_user("access", "id", {"acr": "eidas2"})
        self.assertEqual(result.proconnect_acr, "eidas2")
