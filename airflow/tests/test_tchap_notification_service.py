from unittest import mock

import requests
from include.notification import TchapNotificationService
from include.notification.TchapNotificationService import markdown_to_html


def make_service(**kwargs):
    params = {
        "homeserver_url": "https://matrix.example.org",
        "access_token": "jeton-secret",
        "room_id": "!salon:example.org",
    }
    params.update(kwargs)
    return TchapNotificationService(**params)


def test_markdown_to_html_handles_ocsge_message():
    message = "\n### Calcul terminé\n- Jeu de donnée : **occupation**\n- Année(s) : 2021, 2024\n"
    assert markdown_to_html(message) == (
        "<h3>Calcul terminé</h3><ul><li>Jeu de donnée : <strong>occupation</strong></li>"
        "<li>Année(s) : 2021, 2024</li></ul>"
    )


@mock.patch("include.notification.TchapNotificationService.requests.put")
def test_send_puts_matrix_message(put):
    put.return_value = mock.Mock(ok=True, status_code=200)

    assert make_service().send("### Titre\n- a") is True

    url = put.call_args.args[0]
    assert url.startswith(
        "https://matrix.example.org/_matrix/client/v3/rooms/%21salon%3Aexample.org/send/m.room.message/"
    )
    kwargs = put.call_args.kwargs
    assert kwargs["headers"] == {"Authorization": "Bearer jeton-secret"}
    assert kwargs["timeout"] == 10
    assert kwargs["json"] == {
        "msgtype": "m.text",
        "body": "### Titre\n- a",
        "format": "org.matrix.custom.html",
        "formatted_body": "<h3>Titre</h3><ul><li>a</li></ul>",
    }


@mock.patch("include.notification.TchapNotificationService.requests.put")
def test_send_is_ignored_without_configuration(put):
    assert make_service(access_token=None).send("x") is False
    put.assert_not_called()


@mock.patch("include.notification.TchapNotificationService.requests.put")
def test_send_logs_errors_without_raising_nor_leaking_token(put, caplog):
    put.side_effect = requests.ConnectionError("connexion refusée")
    assert make_service().send("x") is False

    put.side_effect = None
    put.return_value = mock.Mock(ok=False, status_code=401, text='{"errcode": "M_UNKNOWN_TOKEN"}')
    assert make_service().send("x") is False

    assert "401" in caplog.text
    assert "jeton-secret" not in caplog.text
