"""Notifications vers un salon Tchap (Matrix) par un compte bot.

Même envoi que utils/tchap.py côté site : PUT sur
/_matrix/client/v3/rooms/{room_id}/send/m.room.message/{txn_id}. Les messages des DAG sont
envoyés en texte brut (`body`) : la conversion HTML reste propre au site, pour ne pas la
dupliquer dans Airflow, déployé à part.
Sans configuration, la notification est ignorée ; une erreur d'envoi est journalisée
sans interrompre la tâche, et le jeton n'est jamais journalisé.
"""

import logging
import uuid
from typing import Optional
from urllib.parse import quote

import requests

from .BaseNotificationService import BaseNotificationService

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 10


class TchapNotificationService(BaseNotificationService):
    def __init__(
        self,
        homeserver_url: Optional[str],
        access_token: Optional[str],
        room_id: Optional[str],
    ):
        self.homeserver_url = homeserver_url
        self.access_token = access_token
        self.room_id = room_id

    def send(self, message: str) -> bool:
        if not (self.homeserver_url and self.access_token and self.room_id):
            logger.info("Tchap n'est pas configuré : notification ignorée.")
            return False

        url = (
            f"{self.homeserver_url.rstrip('/')}/_matrix/client/v3/rooms/{quote(self.room_id, safe='')}"
            f"/send/m.room.message/{uuid.uuid4().hex}"
        )
        content = {"msgtype": "m.text", "body": message.strip()}
        try:
            response = requests.put(
                url,
                json=content,
                headers={"Authorization": f"Bearer {self.access_token}"},
                timeout=TIMEOUT_SECONDS,
            )
        except requests.RequestException as error:
            # Le message d'erreur de requests contient l'URL mais jamais les en-têtes (donc pas le jeton).
            logger.error("Échec de l'envoi de la notification Tchap : %s: %s", error.__class__.__name__, error)
            return False

        if not response.ok:
            logger.error(
                "Tchap a refusé la notification (HTTP %s) : %s",
                response.status_code,
                response.text[:500],
            )
            return False
        return True
