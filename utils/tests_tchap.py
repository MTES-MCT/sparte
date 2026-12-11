from unittest import mock

import requests
from django.core.management import call_command
from django.test import SimpleTestCase, override_settings

from utils.tchap import BlockedDiagnostic, Tchap, markdown_to_html, send_message

TCHAP_SETTINGS = {
    "TCHAP_HOMESERVER_URL": "https://matrix.example.org/",
    "TCHAP_ACCESS_TOKEN": "jeton-secret",
    "TCHAP_ROOM_ID": "!salon:example.org",
    "TCHAP_ALERT_ROOM_ID": "!alertes:example.org",
}


class MarkdownToHtmlTests(SimpleTestCase):
    def test_converts_bold_links_headings_and_lists(self):
        text = "\n### Titre\n- **un** : [lien](https://exemple.fr/a?b=1&c=2)\n- deux\nFin"
        self.assertEqual(
            markdown_to_html(text),
            "<h3>Titre</h3>"
            '<ul><li><strong>un</strong> : <a href="https://exemple.fr/a?b=1&amp;c=2">lien</a></li>'
            "<li>deux</li></ul>"
            "<p>Fin</p>",
        )

    def test_keeps_line_breaks_inside_paragraphs(self):
        self.assertEqual(markdown_to_html("Date : x\nNom : y"), "<p>Date : x<br>Nom : y</p>")

    def test_escapes_user_html_and_ignores_non_http_links(self):
        html = markdown_to_html("<script>alert(1)</script> [x](javascript:alert(1))")
        self.assertNotIn("<script>", html)
        self.assertNotIn("<a ", html)
        self.assertIn("&lt;script&gt;", html)


@override_settings(**TCHAP_SETTINGS)
class SendMessageTests(SimpleTestCase):
    @mock.patch("utils.tchap.requests.put")
    def test_sends_message_to_matrix_room(self, put):
        put.return_value = mock.Mock(ok=True, status_code=200)

        self.assertTrue(send_message("**Bonjour**"))

        url = put.call_args.args[0]
        self.assertRegex(
            url,
            r"^https://matrix\.example\.org/_matrix/client/v3/rooms/%21salon%3Aexample\.org"
            r"/send/m\.room\.message/[0-9a-f]{32}$",
        )
        kwargs = put.call_args.kwargs
        self.assertEqual(kwargs["headers"], {"Authorization": "Bearer jeton-secret"})
        self.assertEqual(kwargs["timeout"], 10)
        self.assertEqual(
            kwargs["json"],
            {
                "msgtype": "m.text",
                "body": "**Bonjour**",
                "format": "org.matrix.custom.html",
                "formatted_body": "<p><strong>Bonjour</strong></p>",
            },
        )

    @mock.patch("utils.tchap.requests.put")
    def test_uses_a_new_transaction_id_for_each_message(self, put):
        put.return_value = mock.Mock(ok=True, status_code=200)
        send_message("a")
        send_message("a")
        self.assertNotEqual(put.call_args_list[0].args[0], put.call_args_list[1].args[0])

    @mock.patch("utils.tchap.requests.put")
    def test_network_error_is_logged_without_token(self, put):
        put.side_effect = requests.ConnectionError("connexion refusée")
        with self.assertLogs("utils.tchap", level="ERROR") as logs:
            self.assertFalse(send_message("x"))
        self.assertNotIn("jeton-secret", "\n".join(logs.output))

    @mock.patch("utils.tchap.requests.put")
    def test_http_error_is_logged(self, put):
        put.return_value = mock.Mock(ok=False, status_code=403, text='{"errcode": "M_FORBIDDEN"}')
        with self.assertLogs("utils.tchap", level="ERROR") as logs:
            self.assertFalse(send_message("x"))
        self.assertIn("403", logs.output[0])
        self.assertNotIn("jeton-secret", "\n".join(logs.output))

    @mock.patch("utils.tchap.requests.put")
    def test_blocked_diagnostic_goes_to_alert_room(self, put):
        put.return_value = mock.Mock(ok=True, status_code=200)
        alert = BlockedDiagnostic(data=[["2026-12-01", "Diag A"], ["2026-12-02", "Diag B"]])
        self.assertTrue(alert.send_now())
        self.assertIn("/rooms/%21alertes%3Aexample.org/", put.call_args.args[0])
        self.assertIn("<li>2026-12-01 : Diag A</li>", put.call_args.kwargs["json"]["formatted_body"])

    @mock.patch("utils.tchap.fire_and_forget")
    def test_send_runs_in_background(self, fire_and_forget):
        self.assertTrue(Tchap(msg="x").send())
        fire_and_forget.assert_called_once_with("x", None)

    @mock.patch("utils.tchap.requests.put")
    def test_management_command_never_fails(self, put):
        put.side_effect = requests.Timeout()
        with self.assertLogs("utils.tchap", level="ERROR"):
            call_command("tchap", msg="déploiement", stdout=mock.Mock())
        self.assertEqual(put.call_args.kwargs["json"]["body"], "déploiement")


@override_settings(TCHAP_HOMESERVER_URL="", TCHAP_ACCESS_TOKEN="", TCHAP_ROOM_ID="")
class UnconfiguredTests(SimpleTestCase):
    @mock.patch("utils.tchap.requests.put")
    def test_message_is_ignored_when_tchap_is_not_configured(self, put):
        with self.assertLogs("utils.tchap", level="INFO"):
            self.assertFalse(send_message("x"))
        put.assert_not_called()
