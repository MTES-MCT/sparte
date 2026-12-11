"""Envoi de notifications internes vers un salon Tchap (Matrix).

Les messages partent d'un compte bot par l'API client-serveur Matrix :
PUT {homeserver}/_matrix/client/v3/rooms/{room_id}/send/m.room.message/{txn_id}
(https://spec.matrix.org/latest/client-server-api/#put_matrixclientv3roomsroomidsendeventtypetxnid).

Les messages s'écrivent dans le markdown léger déjà utilisé auparavant (gras, liens,
titres, listes). Le corps `body` garde ce texte brut, qui reste lisible tel quel, et
`formatted_body` en donne une version HTML limitée aux balises autorisées par la
spécification (`m.room.message` au format `org.matrix.custom.html`). Tout le texte est
échappé avant conversion : un contenu saisi par un utilisateur ne peut pas injecter de HTML.

Sans les variables TCHAP_HOMESERVER_URL, TCHAP_ACCESS_TOKEN et TCHAP_ROOM_ID, les
notifications sont ignorées (journal de niveau info), comme en développement local.
Les erreurs d'envoi sont journalisées sans jamais remonter à l'appelant ; le jeton
n'apparaît dans aucun journal.
"""

import html
import logging
import re
import threading
import uuid
from typing import List, Optional
from urllib.parse import quote

import requests
from django.conf import settings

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


def build_message_content(msg: str) -> dict:
    return {
        "msgtype": "m.text",
        "body": msg.strip(),
        "format": "org.matrix.custom.html",
        "formatted_body": markdown_to_html(msg),
    }


def send_message(msg: str, room_id: Optional[str] = None) -> bool:
    """Envoie le message de façon synchrone. Ne lève jamais d'exception."""
    homeserver_url = settings.TCHAP_HOMESERVER_URL
    access_token = settings.TCHAP_ACCESS_TOKEN
    room_id = room_id or settings.TCHAP_ROOM_ID

    if not (homeserver_url and access_token and room_id):
        logger.info("Tchap n'est pas configuré : notification ignorée.")
        return False

    url = (
        f"{homeserver_url.rstrip('/')}/_matrix/client/v3/rooms/{quote(room_id, safe='')}"
        f"/send/m.room.message/{uuid.uuid4().hex}"
    )
    try:
        response = requests.put(
            url,
            json=build_message_content(msg),
            headers={"Authorization": f"Bearer {access_token}"},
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


def fire_and_forget(msg: str, room_id: Optional[str] = None) -> None:
    threading.Thread(target=send_message, args=(msg, room_id)).start()


class Tchap:
    """Notification vers le salon Tchap de l'équipe (TCHAP_ROOM_ID par défaut)."""

    def __init__(self, msg: str, room_id: Optional[str] = None):
        self.msg = msg
        self.room_id = room_id

    def send(self) -> bool:
        """Envoi en arrière-plan : n'attend pas la réponse du serveur."""
        fire_and_forget(self.msg, self.room_id)
        return True

    def send_now(self) -> bool:
        """Envoi synchrone : renvoie True si le serveur a accepté le message."""
        return send_message(self.msg, self.room_id)


class BlockedDiagnostic(Tchap):
    """Alerte sur des diagnostics bloqués, envoyée dans TCHAP_ALERT_ROOM_ID."""

    def __init__(self, data: List[List[str]]):
        lines = [f"**Il y a {len(data)} diagnostics bloqués !**"]
        lines += [f"- {date} : {diagnostic}" for date, diagnostic in data]
        super().__init__(msg="\n".join(lines), room_id=settings.TCHAP_ALERT_ROOM_ID)
