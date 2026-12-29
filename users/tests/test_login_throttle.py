from base64 import b64encode

from django.core.cache import cache
from django.test import TestCase, override_settings

from users.login_throttle import MAX_FAILURES
from users.models import User

EMAIL = "john.doe@gmail.com"
PASSWORD = "ycvqB:U7aj%umbG3H<f8@D"
WRONG_PASSWORD = PASSWORD[::-1]


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class LoginThrottleTest(TestCase):
    def setUp(self):
        cache.clear()
        for email in (EMAIL, "jane.doe@gmail.com"):
            User.objects.create_user(first_name="John", last_name="Doe", email=email, password=PASSWORD)

    def signin(self, password: str, email: str = EMAIL):
        return self.client.post("/users/signin/", data={"username": email, "password": password})

    def call_api(self, password: str):
        credentials = b64encode(f"{EMAIL}:{password}".encode()).decode()
        return self.client.get("/api/preference/commune/69123/", headers={"authorization": f"Basic {credentials}"})

    def test_right_password_is_refused_after_too_many_failures(self) -> None:
        for _ in range(MAX_FAILURES):
            self.signin(WRONG_PASSWORD)
        response = self.signin(PASSWORD)
        self.assertFalse(response.wsgi_request.user.is_authenticated)
        self.assertContains(response, "Trop de tentatives de connexion")

    def test_right_password_is_accepted_before_the_limit(self) -> None:
        for _ in range(MAX_FAILURES - 1):
            self.signin(WRONG_PASSWORD)
        self.assertTrue(self.signin(PASSWORD).wsgi_request.user.is_authenticated)

    def test_other_accounts_are_not_blocked(self) -> None:
        for _ in range(MAX_FAILURES):
            self.signin(WRONG_PASSWORD)
        self.assertTrue(self.signin(PASSWORD, "jane.doe@gmail.com").wsgi_request.user.is_authenticated)

    def test_api_shares_the_same_limit(self) -> None:
        self.assertEqual(self.call_api(PASSWORD).status_code, 200)
        for _ in range(MAX_FAILURES):
            self.call_api(WRONG_PASSWORD)
        self.assertEqual(self.call_api(PASSWORD).status_code, 403)
        self.assertFalse(self.signin(PASSWORD).wsgi_request.user.is_authenticated)
