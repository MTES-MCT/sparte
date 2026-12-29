"""
Réglages de Sentry qui évitent d'y envoyer des données personnelles.

`send_default_pii=False` retire l'utilisateur, son adresse IP et ses cookies. Il ne couvre ni
le contenu des formulaires, ni les variables locales jointes aux erreurs, ni les messages
d'erreur : les autres options s'en chargent.
"""

import re
from typing import Any

from sentry_sdk.scrubber import DEFAULT_DENYLIST, EventScrubber

PERSONAL_DATA_KEYS = [
    "email",
    "username",
    "first_name",
    "last_name",
    "siret",
    # Noms donnés par ProConnect
    "given_name",
    "usual_name",
]

# `%40` : arobase dans une adresse web
EMAIL_REGEX = re.compile(r"[\w.+-]{1,64}(?:@|%40)[\w-]{1,63}(?:\.[\w-]{1,63})+")


def mask_emails(value: Any) -> Any:
    if isinstance(value, str):
        return EMAIL_REGEX.sub("[e-mail]", value)
    if isinstance(value, dict):
        return {key: mask_emails(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [mask_emails(item) for item in value]
    return value


def before_send(event: Any, hint: Any) -> Any:
    return mask_emails(event)


def get_privacy_options() -> dict[str, Any]:
    return {
        "send_default_pii": False,
        "max_request_body_size": "never",
        "event_scrubber": EventScrubber(denylist=[*DEFAULT_DENYLIST, *PERSONAL_DATA_KEYS], recursive=True),
        "before_send": before_send,
    }
