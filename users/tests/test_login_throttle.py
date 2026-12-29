from unittest.mock import patch

from django.contrib.auth import authenticate
from django.core.cache import cache
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings

from config import settings
from users.login_throttle import (
    MAX_FAILURES,
    get_client_ip,
    is_blocked,
    record_failure,
    reset_failures,
)
from users.models import User

EMAIL = "john.doe@gmail.com"
PASSWORD = "ycvqB:U7aj%umbG3H<f8@D"

local_cache = override_settings(
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "login-throttle"}}
)
without_csrf = override_settings(MIDDLEWARE=[m for m in settings.MIDDLEWARE if "csrf" not in m.lower()])


def request_from(ip: str):
    return RequestFactory().post("/users/signin/", headers={"x-real-ip": ip})


@local_cache
class LoginThrottleCountersTest(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def fail(self, times: int, ip: str = "192.0.2.1", email: str = EMAIL) -> None:
        for _ in range(times):
            record_failure(request_from(ip), email)

    def test_blocked_only_once_the_limit_is_reached(self) -> None:
        self.fail(MAX_FAILURES["account_ip"] - 1)
        self.assertFalse(is_blocked(request_from("192.0.2.1"), EMAIL))
        self.fail(1)
        self.assertTrue(is_blocked(request_from("192.0.2.1"), EMAIL))

    def test_email_case_and_spaces_do_not_bypass_the_limit(self) -> None:
        self.fail(MAX_FAILURES["account_ip"])
        self.assertTrue(is_blocked(request_from("192.0.2.1"), f" {EMAIL.upper()} "))

    def test_other_accounts_and_other_addresses_are_not_blocked(self) -> None:
        self.fail(MAX_FAILURES["account_ip"])
        self.assertFalse(is_blocked(request_from("192.0.2.1"), "jane.doe@gmail.com"))
        self.assertFalse(is_blocked(request_from("192.0.2.2"), EMAIL))

    def test_account_is_blocked_when_attempts_come_from_many_addresses(self) -> None:
        for i in range(MAX_FAILURES["account"]):
            self.fail(1, ip=f"192.0.2.{i}")
        self.assertTrue(is_blocked(request_from("198.51.100.1"), EMAIL))

    def test_address_is_blocked_when_it_tries_many_accounts(self) -> None:
        for i in range(MAX_FAILURES["ip"]):
            self.fail(1, email=f"compte{i}@example.org")
        self.assertTrue(is_blocked(request_from("192.0.2.1"), "autre@example.org"))

    def test_success_resets_the_account_but_not_the_address(self) -> None:
        for i in range(MAX_FAILURES["ip"]):
            self.fail(1, email=f"compte{i}@example.org")
        self.fail(MAX_FAILURES["account_ip"], ip="192.0.2.2")
        reset_failures(request_from("192.0.2.2"), EMAIL)
        self.assertFalse(is_blocked(request_from("192.0.2.2"), EMAIL))
        reset_failures(request_from("192.0.2.1"), "compte1@example.org")
        self.assertTrue(is_blocked(request_from("192.0.2.1"), "compte1@example.org"))

    def test_client_ip_ignores_the_header_a_client_can_forge(self) -> None:
        request = RequestFactory().get("/", headers={"x-forwarded-for": "203.0.113.9", "x-real-ip": "192.0.2.1"})
        self.assertEqual(get_client_ip(request), "192.0.2.1")

    def test_login_stays_possible_when_the_cache_is_down(self) -> None:
        with (
            patch("users.login_throttle.cache.get_many", side_effect=ConnectionError),
            patch("users.login_throttle.cache.add", side_effect=ConnectionError),
            self.assertLogs("users.login_throttle", level="ERROR"),
        ):
            record_failure(request_from("192.0.2.1"), EMAIL)
            self.assertFalse(is_blocked(request_from("192.0.2.1"), EMAIL))

    @override_settings(CACHES={"default": {"BACKEND": "config.cache_backends.RedisDummyCache"}})
    def test_nothing_is_limited_without_redis(self) -> None:
        self.fail(MAX_FAILURES["account_ip"] + 1)
        self.assertFalse(is_blocked(request_from("192.0.2.1"), EMAIL))


@local_cache
@without_csrf
class LoginThrottleSigninTest(TestCase):
    def setUp(self):
        cache.clear()
        User.objects.create_user(first_name="John", last_name="Doe", email=EMAIL, password=PASSWORD)

    def signin(self, password: str, ip: str = "192.0.2.1"):
        return self.client.post(
            "/users/signin/", data={"username": EMAIL, "password": password}, headers={"x-real-ip": ip}
        )

    def test_right_password_is_refused_after_too_many_failures(self) -> None:
        for _ in range(MAX_FAILURES["account_ip"]):
            self.signin(PASSWORD[::-1])
        response = self.signin(PASSWORD)
        self.assertFalse(response.wsgi_request.user.is_authenticated)
        self.assertContains(response, "Trop de tentatives de connexion")

    def test_same_account_can_still_sign_in_from_another_address(self) -> None:
        for _ in range(MAX_FAILURES["account_ip"]):
            self.signin(PASSWORD[::-1])
        self.assertTrue(self.signin(PASSWORD, ip="192.0.2.2").wsgi_request.user.is_authenticated)

    def test_signing_in_resets_the_failures(self) -> None:
        for _ in range(MAX_FAILURES["account_ip"] - 1):
            self.signin(PASSWORD[::-1])
        self.assertTrue(self.signin(PASSWORD).wsgi_request.user.is_authenticated)
        self.client.logout()
        self.signin(PASSWORD[::-1])
        self.assertTrue(self.signin(PASSWORD).wsgi_request.user.is_authenticated)

    def test_every_password_form_is_covered(self) -> None:
        request = request_from("192.0.2.1")
        for _ in range(MAX_FAILURES["account_ip"]):
            authenticate(request, username=EMAIL, password=PASSWORD[::-1])
        self.assertIsNone(authenticate(request, username=EMAIL, password=PASSWORD))
