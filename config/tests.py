import tempfile
from pathlib import Path

from django.test import SimpleTestCase, override_settings


class AideViewTests(SimpleTestCase):
    """Le site d'aide est servi depuis un faux dossier de build : le test ne dépend pas
    du build Astro."""

    def setUp(self) -> None:
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        root = Path(temp_dir.name)
        (root / "article" / "mon-guide").mkdir(parents=True)
        (root / "index.html").write_text("<h1>Accueil de l'aide</h1>")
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
