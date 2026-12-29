import hashlib
from contextlib import suppress

from django.contrib.auth.backends import ModelBackend
from django.core.cache import cache
from django.core.exceptions import PermissionDenied

MAX_FAILURES = 10
WINDOW_SECONDS = 15 * 60


def _get_key(username: str) -> str:
    # Empreinte : pas d'adresse e-mail en clair dans Redis
    return f"login-failures:{hashlib.sha256(username.strip().lower().encode()).hexdigest()}"


def is_blocked(username: str) -> bool:
    return cache.get(_get_key(username), 0) >= MAX_FAILURES


class ThrottledModelBackend(ModelBackend):
    """
    Connexion par mot de passe, refusée pendant 15 minutes au plus après 10 échecs sur un même
    compte. Couvre tous les formulaires (site, admin). Sans Redis (`USE_REDIS=0`), rien n'est limité.
    """

    def authenticate(self, request, username=None, password=None, **kwargs):
        if username is None or password is None:
            return None

        if is_blocked(username):
            raise PermissionDenied("Trop de tentatives de connexion")

        user = super().authenticate(request, username=username, password=password, **kwargs)
        key = _get_key(username)
        if user:
            cache.delete(key)
        elif not cache.add(key, 1, WINDOW_SECONDS):
            with suppress(ValueError):  # la clé a pu expirer entre les deux appels
                cache.incr(key)
        return user
