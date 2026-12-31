"""
Double authentification par ProConnect.

https://partenaires.proconnect.gouv.fr/docs/fournisseur-service/double_authentification
"""

import json
import time

# Niveaux qui garantissent une double authentification
MFA_ACR_VALUES = ["eidas0-mfa", "eidas1-mfa", "eidas2", "eidas3"]

MFA_CLAIMS = json.dumps({"id_token": {"acr": {"essential": True, "values": MFA_ACR_VALUES}}})

# Durée d'une session ProConnect
MFA_VALIDITY_SECONDS = 12 * 60 * 60

# Heure de la dernière double authentification de l'utilisateur connecté
MFA_TIME_SESSION_KEY = "proconnect_mfa_time"
# `state` de la dernière demande de connexion qui exigeait une double authentification
MFA_STATE_SESSION_KEY = "proconnect_mfa_state"


def is_mfa_acr(acr: str | None) -> bool:
    return acr in MFA_ACR_VALUES


def record_mfa(request) -> None:
    request.session[MFA_TIME_SESSION_KEY] = time.time()


def has_valid_mfa(request) -> bool:
    return time.time() - request.session.get(MFA_TIME_SESSION_KEY, 0) < MFA_VALIDITY_SECONDS
