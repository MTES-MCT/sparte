"""
Limitation des tentatives de connexion par mot de passe.

Les échecs sont comptés dans le cache, sur une fenêtre fixe qui s'ouvre au premier échec.
Au-delà d'une limite, `LoginThrottleBackend`, placé en tête de `AUTHENTICATION_BACKENDS`,
refuse la connexion sans vérifier le mot de passe. Tous les formulaires de connexion sont
couverts (site, admin), ProConnect n'est pas concerné.

Sans Redis (`USE_REDIS=0`, développement local) ou si Redis ne répond pas, rien n'est limité :
la connexion reste possible.
"""

import hashlib
import logging

from django.core.cache import cache
from django.core.exceptions import PermissionDenied

logger = logging.getLogger(__name__)

WINDOW_SECONDS = 15 * 60

# Nombre d'échecs acceptés par fenêtre. La limite par adresse IP est large : les agents d'une
# même collectivité partagent souvent une seule adresse publique.
MAX_FAILURES = {
    "account_ip": 10,
    "account": 50,
    "ip": 100,
}


def get_client_ip(request) -> str:
    """
    Adresse du visiteur. Le routeur de Scalingo réécrit toujours X-Real-IP, à la différence de
    X-Forwarded-For, où il garde les valeurs envoyées par le client.
    https://doc.scalingo.com/platform/networking/public/routing
    """
    if request is None:
        return ""
    return request.META.get("HTTP_X_REAL_IP") or request.META.get("REMOTE_ADDR", "")


def _get_keys(request, username: str) -> dict[str, str]:
    account = username.strip().lower()
    ip = get_client_ip(request)
    values = {"account": account}
    if ip:
        values |= {"ip": ip, "account_ip": f"{account}|{ip}"}
    # Empreinte : ni adresse e-mail ni adresse IP en clair dans Redis.
    return {
        scope: f"login-failures:{scope}:{hashlib.sha256(value.encode()).hexdigest()}"
        for scope, value in values.items()
    }


def record_failure(request, username: str) -> None:
    try:
        for key in _get_keys(request, username).values():
            cache.add(key, 0, WINDOW_SECONDS)
            try:
                cache.incr(key)
            except ValueError:
                # Clé absente : cache factice, ou fenêtre expirée entre les deux appels.
                pass
    except Exception:
        logger.exception("Échec de connexion non compté : cache indisponible")


def reset_failures(request, username: str) -> None:
    """Après une connexion réussie. Le compteur de l'adresse IP est gardé : posséder un compte
    ne doit pas permettre d'essayer sans fin les mots de passe des autres."""
    try:
        keys = _get_keys(request, username)
        cache.delete_many([key for scope, key in keys.items() if scope != "ip"])
    except Exception:
        logger.exception("Compteur d'échecs de connexion non remis à zéro : cache indisponible")


def is_blocked(request, username: str) -> bool:
    try:
        keys = _get_keys(request, username)
        failures = cache.get_many(list(keys.values()))
    except Exception:
        logger.exception("Tentatives de connexion non limitées : cache indisponible")
        return False
    return any(failures.get(key, 0) >= MAX_FAILURES[scope] for scope, key in keys.items())


class LoginThrottleBackend:
    """
    N'authentifie personne : interrompt la connexion quand il y a eu trop d'échecs.

    La signature exige `username` et `password` : Django ignore ce backend pour ProConnect.
    Pas de méthode `get_user`, pour que `force_login` choisisse un vrai backend.
    """

    def authenticate(self, request, username, password):
        if username and is_blocked(request, username):
            logger.warning("Connexion refusée : trop de tentatives échouées")
            raise PermissionDenied("Trop de tentatives de connexion")
        return None
