import base64
import hashlib
import tempfile
from pathlib import Path

from django.test import SimpleTestCase, modify_settings, override_settings


class AideViewTests(SimpleTestCase):
    """Le site d'aide est servi depuis un faux dossier de build : le test ne dépend pas
    du build Astro."""

    def setUp(self) -> None:
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        root = Path(temp_dir.name)
        (root / "article" / "mon-guide").mkdir(parents=True)
        (root / "index.html").write_text(
            "<h1>Accueil de l'aide</h1><script>console.log('theme')</script><script src='/aide/a.js'></script>"
        )
        (root / "article" / "mon-guide" / "index.html").write_text("<h1>Mon guide</h1>")
        (root / "pagefind").mkdir()
        (root / "pagefind" / "pagefind.js").write_text("export {};")
        settings_override = override_settings(AIDE_ROOT=root)
        settings_override.enable()
        self.addCleanup(settings_override.disable)

    def test_accueil(self) -> None:
        response = self.client.get("/aide/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Accueil de l'aide", b"".join(response.streaming_content))

    def test_article(self) -> None:
        response = self.client.get("/aide/article/mon-guide/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Mon guide", b"".join(response.streaming_content))

    def test_fichier(self) -> None:
        response = self.client.get("/aide/pagefind/pagefind.js")
        self.assertEqual(response.status_code, 200)
        self.assertIn("javascript", response["Content-Type"])

    def test_dossier_sans_barre_finale_redirige(self) -> None:
        response = self.client.get("/aide/article/mon-guide")
        self.assertRedirects(response, "/aide/article/mon-guide/", fetch_redirect_response=False)

    def test_aide_sans_barre_finale_redirige(self) -> None:
        response = self.client.get("/aide")
        self.assertRedirects(response, "/aide/", fetch_redirect_response=False, status_code=301)

    def test_page_absente(self) -> None:
        self.assertEqual(self.client.get("/aide/article/inconnu/").status_code, 404)

    def test_sortie_du_dossier_refusee(self) -> None:
        self.assertIn(self.client.get("/aide/..%2F..%2Fmanage.py").status_code, (400, 404))

    def _csp(self, response) -> str:
        return response.get("Content-Security-Policy") or response.get("Content-Security-Policy-Report-Only", "")

    # La CI lance les tests avec USE_CSP=0 : le middleware CSP est ajouté pour ces tests.
    @modify_settings(MIDDLEWARE={"append": "config.middlewares.ForceNonceCSPMiddleware"})
    def test_csp_autorise_les_scripts_inline_de_la_page_et_le_wasm(self) -> None:
        empreinte = base64.b64encode(hashlib.sha256(b"console.log('theme')").digest()).decode()
        script_src = next(d for d in self._csp(self.client.get("/aide/")).split(";") if "script-src" in d)
        self.assertIn(f"'sha256-{empreinte}'", script_src)
        self.assertIn("'wasm-unsafe-eval'", script_src)
        self.assertNotIn("'unsafe-inline'", script_src)
        self.assertNotIn("'unsafe-eval'", script_src)

    @modify_settings(MIDDLEWARE={"append": "config.middlewares.ForceNonceCSPMiddleware"})
    def test_csp_du_reste_de_l_application_inchangee(self) -> None:
        csp = self._csp(self.client.get("/page-inexistante-hors-aide/"))
        self.assertIn("script-src", csp)
        self.assertNotIn("wasm-unsafe-eval", csp)
