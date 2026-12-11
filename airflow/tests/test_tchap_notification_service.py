from unittest import mock

import requests
from include.notification import TchapNotificationService


def make_service(**kwargs):
    params = {
        "homeserver_url": "https://matrix.example.org",
        "access_token": "jeton-secret",
        "room_id": "!salon:example.org",
    }
    params.update(kwargs)
    return TchapNotificationService(**params)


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
    # Texte brut seulement : la conversion HTML est propre au site.
    assert kwargs["json"] == {"msgtype": "m.text", "body": "### Titre\n- a"}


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
