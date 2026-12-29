from unittest import mock

from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase
from django.utils.functional import SimpleLazyObject

from users.middleware import ProfileCompletionMiddleware


def utilisateur_interdit():
    raise AssertionError("request.user ne doit pas être chargé")


class ProfileCompletionMiddlewareTests(SimpleTestCase):
    def setUp(self) -> None:
        self.reponse = HttpResponse("suite")
        self.middleware = ProfileCompletionMiddleware(lambda request: self.reponse)

    def requete(self, path: str, user) -> object:
        request = RequestFactory().get(path)
        request.user = user
        return request

    def test_adresses_exclues_sans_charger_l_utilisateur(self) -> None:
        for path in ["/aide/", "/aide/pagefind/pagefind.js", "/static/app.js", "/api/lands/", "/oidc/callback/"]:
            with self.subTest(path=path):
                request = self.requete(path, SimpleLazyObject(utilisateur_interdit))
                self.assertIs(self.middleware(request), self.reponse)

    def test_profil_incomplet_redirige_hors_des_adresses_exclues(self) -> None:
        user = mock.Mock(is_authenticated=True, is_profile_complete=False)
        response = self.middleware(self.requete("/diagnostic/mes-territoires?tri=nom", user))
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response["Location"], "/users/complete-profile/?next=/diagnostic/mes-territoires?tri=nom")

    def test_profil_complet_ou_visiteur_non_connecte(self) -> None:
        for user in [
            mock.Mock(is_authenticated=True, is_profile_complete=True),
            mock.Mock(is_authenticated=False, is_profile_complete=False),
        ]:
            with self.subTest(user=user):
                self.assertIs(self.middleware(self.requete("/diagnostic/mes-territoires", user)), self.reponse)
