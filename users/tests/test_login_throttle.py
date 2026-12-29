from django.core.cache import cache
from django.test import TestCase, override_settings

from config import settings
from users.login_throttle import MAX_FAILURES
from users.models import User

EMAIL = "john.doe@gmail.com"
PASSWORD = "ycvqB:U7aj%umbG3H<f8@D"


@override_settings(
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
    MIDDLEWARE=[m for m in settings.MIDDLEWARE if "csrf" not in m.lower()],
)
class LoginThrottleTest(TestCase):
    def setUp(self):
        cache.clear()
        for email in (EMAIL, "jane.doe@gmail.com"):
            User.objects.create_user(first_name="John", last_name="Doe", email=email, password=PASSWORD)

    def signin(self, password: str, email: str = EMAIL):
        return self.client.post("/users/signin/", data={"username": email, "password": password})

    def fail(self, times: int) -> None:
        for _ in range(times):
            self.signin(PASSWORD[::-1])

    def test_right_password_is_refused_after_too_many_failures(self) -> None:
        self.fail(MAX_FAILURES)
        response = self.signin(PASSWORD)
        self.assertFalse(response.wsgi_request.user.is_authenticated)
        self.assertContains(response, "Trop de tentatives de connexion")

    def test_other_accounts_are_not_blocked(self) -> None:
        self.fail(MAX_FAILURES)
        self.assertTrue(self.signin(PASSWORD, "jane.doe@gmail.com").wsgi_request.user.is_authenticated)

    def test_signing_in_resets_the_failures(self) -> None:
        self.fail(MAX_FAILURES - 1)
        self.assertTrue(self.signin(PASSWORD).wsgi_request.user.is_authenticated)
        self.client.logout()
        self.fail(1)
        self.assertTrue(self.signin(PASSWORD).wsgi_request.user.is_authenticated)
