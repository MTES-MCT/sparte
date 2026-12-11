"""Notifications vers un salon Tchap (Matrix) par un compte bot.

Même fonctionnement que utils/tchap.py côté site : PUT sur
/_matrix/client/v3/rooms/{room_id}/send/m.room.message/{txn_id}, avec le texte brut dans
`body` et une version HTML simple (gras, liens, titres, listes) dans `formatted_body`.
Sans configuration, la notification est ignorée ; une erreur d'envoi est journalisée
sans interrompre la tâche, et le jeton n'est jamais journalisé.
"""

import html
import logging
import re
import uuid
from typing import List, Optional
from urllib.parse import quote

import requests

from .BaseNotificationService import BaseNotificationService

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 10

_BOLD = re.compile(r"\*\*(.+?)\*\*")
_LINK = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)")
_HEADING = re.compile(r"^(#{1,6})\s+(.*)$")
_LIST_ITEM = re.compile(r"^[-*]\s+(.*)$")


def _inline_to_html(text: str) -> str:
    escaped = html.escape(text, quote=True)
    escaped = _LINK.sub(r'<a href="\2">\1</a>', escaped)
    return _BOLD.sub(r"<strong>\1</strong>", escaped)


def markdown_to_html(text: str) -> str:
    """Convertit le markdown léger des notifications en HTML simple."""
    blocks: List[str] = []
    paragraph: List[str] = []
    items: List[str] = []

    def flush_paragraph():
        if paragraph:
            blocks.append("<p>" + "<br>".join(paragraph) + "</p>")
            paragraph.clear()

    def flush_list():
        if items:
            blocks.append("<ul>" + "".join(f"<li>{item}</li>" for item in items) + "</ul>")
            items.clear()

    for line in text.strip().splitlines():
        stripped = line.strip()
        list_item = _LIST_ITEM.match(stripped)
        heading = _HEADING.match(stripped)
        if list_item:
            flush_paragraph()
            items.append(_inline_to_html(list_item.group(1)))
        elif heading:
            flush_paragraph()
            flush_list()
            level = len(heading.group(1))
            blocks.append(f"<h{level}>{_inline_to_html(heading.group(2))}</h{level}>")
        elif not stripped:
            flush_paragraph()
            flush_list()
        else:
            flush_list()
            paragraph.append(_inline_to_html(stripped))

    flush_paragraph()
    flush_list()
    return "".join(blocks)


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
        content = {
            "msgtype": "m.text",
            "body": message.strip(),
            "format": "org.matrix.custom.html",
            "formatted_body": markdown_to_html(message),
        }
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
