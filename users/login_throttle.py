import hashlib
from contextlib import suppress

from django.contrib.auth.signals import user_login_failed
from django.core.cache import cache
from django.core.exceptions import PermissionDenied
from django.dispatch import receiver

MAX_FAILURES = 10
WINDOW_SECONDS = 15 * 60


def _get_key(username: str) -> str:
    # Empreinte : pas d'adresse e-mail en clair dans Redis
    return f"login-failures:{hashlib.sha256(username.strip().lower().encode()).hexdigest()}"


def is_blocked(username: str) -> bool:
    return cache.get(_get_key(username), 0) >= MAX_FAILURES


class LoginThrottleBackend:
    """
    Refuse la connexion par mot de passe à un compte après 10 échecs en 15 minutes, jusqu'à la fin
    de ces 15 minutes. Couvre tous les accès (site, admin, API). Sans Redis (`USE_REDIS=0`), rien
    n'est limité.

    Se place avant `ModelBackend`, qui vérifie le mot de passe et reste inscrit dans les sessions :
    le remplacer déconnecterait les utilisateurs.
    """

    # Les formulaires envoient `username`, l'API `email`. La connexion par ProConnect n'envoie
    # pas de mot de passe : Django n'appelle pas ce backend.
    def authenticate(self, request, password, username="", email=""):
        if is_blocked(username or email):
            raise PermissionDenied("Trop de tentatives de connexion")


@receiver(user_login_failed)
def count_failure(credentials, **kwargs):
    if username := credentials.get("username") or credentials.get("email"):
        key = _get_key(username)
        if not cache.add(key, 1, WINDOW_SECONDS):
            with suppress(ValueError):  # la clé a pu expirer entre les deux appels
                cache.incr(key)
