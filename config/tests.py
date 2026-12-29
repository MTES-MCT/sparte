import json
import re
import tempfile
from pathlib import Path
from unittest import mock

import requests
from django.conf import settings
from django.contrib import admin
from django.core.cache import caches
from django.core.exceptions import PermissionDenied
from django.http import HttpResponse
from django.middleware.common import CommonMiddleware
from django.test import (
    RequestFactory,
    SimpleTestCase,
    modify_settings,
    override_settings,
)

from config.views.AideView import ancre, duree_de_cache, extraire_article

NAVIGATION = [
    {
        "label": "Utilisation de la plateforme",
        "items": [
            {"label": "Vue d’ensemble", "slug": "category/utilisation"},
            {
                "label": "Découvrir Mon Diag Artif",
                "collapsed": True,
                "items": [{"label": "Mon guide", "slug": "article/mon-guide"}],
            },
        ],
    },
    {"label": "Communauté", "items": [{"label": "Nous contacter", "slug": "article/contact"}]},
]


def page_astro(titre: str, contenu: str) -> str:
    """Page telle que la produit Astro (aide/src/pages/[...slug].astro)."""
    return (
        f'<!DOCTYPE html><html lang="fr"><head><title>{titre}</title></head><body>'
        f"<article data-pagefind-body><h1>{titre}</h1>{contenu}</article></body></html>"
    )


class ExtraireArticleTests(SimpleTestCase):
    def test_titre_et_contenu(self) -> None:
        page = page_astro("Mon guide", "<p>Contenu</p><h1>Autre titre</h1>")
        self.assertEqual(extraire_article(page), ("Mon guide", "<p>Contenu</p><h1>Autre titre</h1>"))

    def test_espaces_avant_le_titre(self) -> None:
        page = "<article data-pagefind-body>\n  <h1>Titre</h1>\n<p>Texte</p>\n</article>"
        self.assertEqual(extraire_article(page), ("Titre", "\n<p>Texte</p>\n"))

    def test_page_sans_article_ou_sans_titre(self) -> None:
        self.assertIsNone(extraire_article("<html><body><h1>Titre</h1></body></html>"))
        self.assertIsNone(extraire_article("<article><p>Pas de titre</p></article>"))
        self.assertIsNone(extraire_article("<article><h1>Titre non fermé</article>"))
        self.assertIsNone(extraire_article("</article><article><h1>Titre</h1>"))


class AncreTests(SimpleTestCase):
    def test_identifiants_des_titres_d_astro(self) -> None:
        # Identifiants relevés dans les pages construites par Astro (github-slugger)
        self.assertEqual(ancre("Explorer et analyser les données"), "explorer-et-analyser-les-données")
        self.assertEqual(
            ancre("Ressources de la Direction Générale du Logement et de la Nature (DGALN)"),
            "ressources-de-la-direction-générale-du-logement-et-de-la-nature-dgaln",
        )


class AideViewTests(SimpleTestCase):
    """Le centre d'aide est servi depuis un faux dossier de build : les tests ne dépendent ni
    du build Astro ni de celui de webpack."""

    def setUp(self) -> None:
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        root = Path(temp_dir.name) / "dist"
        (root / "article" / "mon-guide").mkdir(parents=True)
        (root / "pagefind").mkdir()
        (root / "index.html").write_text(page_astro("Aide Mon Diag Artif", "<h2>Articles en vedette</h2>"))
        (root / "article" / "mon-guide" / "index.html").write_text(page_astro("Mon guide", "<p>Contenu du guide</p>"))
        (root / "navigation.json").write_text(json.dumps(NAVIGATION))
        (root / "pagefind" / "pagefind.js").write_text("export {};")
        (root / "pagefind" / "fragment").mkdir()
        (root / "pagefind" / "fragment" / "fr_0f01d4c.pf_fragment").write_bytes(b"fragment")
        (root / "pagefind" / "pagefind.fr_b15836bb2a.pf_meta").write_bytes(b"meta")
        (root / "images" / "articles").mkdir(parents=True)
        (root / "images" / "articles" / "capture.png").write_bytes(b"png")
        # Le gabarit du site charge le bundle webpack, absent quand il n'a pas été construit
        bundle = mock.patch("webpack_loader.loaders.WebpackLoader.get_bundle", return_value=[])
        bundle.start()
        self.addCleanup(bundle.stop)
        settings_override = override_settings(AIDE_ROOT=root)
        settings_override.enable()
        self.addCleanup(settings_override.disable)

    def test_accueil_dans_le_gabarit_du_site(self) -> None:
        response = self.client.get("/aide/")
        self.assertEqual(response.status_code, 200)
        self.assertTemplateUsed(response, "index.html")
        self.assertContains(response, 'class="fr-header"')
        self.assertContains(response, '<h1 class="fr-mb-2w">Centre d\'aide</h1>', html=True)
        self.assertContains(response, "Comment pouvons-nous vous aider ?")
        self.assertContains(response, "<h2>Articles en vedette</h2>", html=True)
        # L'accueil présente les rubriques en tuiles : grande barre de recherche, pas de menu latéral
        self.assertContains(response, 'class="fr-search-bar fr-search-bar--lg"')
        self.assertNotContains(response, 'class="fr-sidemenu')
        # Le script de recherche charge Pagefind depuis l'adresse de l'aide donnée par Django
        self.assertContains(response, 'data-racine="/aide/"')
        self.assertNotContains(response, "{#")  # commentaires de gabarit sur une seule ligne

    def test_aucun_commentaire_de_gabarit_affiche_sur_un_article(self) -> None:
        self.assertNotContains(self.client.get("/aide/article/mon-guide/"), "{#")

    def test_menu_lateral_sur_les_articles(self) -> None:
        response = self.client.get("/aide/article/mon-guide/")
        self.assertContains(response, 'class="fr-sidemenu')
        self.assertContains(response, 'class="fr-search-bar"')

    def test_article(self) -> None:
        response = self.client.get("/aide/article/mon-guide/")
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "<h1>Mon guide</h1>", html=True)
        self.assertContains(response, "<p>Contenu du guide</p>", html=True)

    def test_menu_ouvert_sur_la_page_courante(self) -> None:
        html = self.client.get("/aide/article/mon-guide/").content.decode()
        self.assertIn('href="/aide/article/mon-guide/" target="_self" aria-current="page"', html)
        # Les deux groupes parents sont dépliés, le groupe « Communauté » reste replié
        self.assertRegex(html, r'aria-expanded="true"[^>]*>Utilisation de la plateforme<')
        self.assertRegex(html, r'aria-expanded="true"[^>]*>Découvrir Mon Diag Artif<')
        self.assertRegex(html, r'aria-expanded="false"[^>]*>Communauté<')

    def test_fil_d_ariane(self) -> None:
        response = self.client.get("/aide/article/mon-guide/")
        fil = re.search(r'<ol class="fr-breadcrumb__list">(.*?)</ol>', response.content.decode(), re.S)[1]
        libelles = re.findall(r">([^<>]+)</a>", fil)
        self.assertEqual(
            [libelle.strip() for libelle in libelles],
            ["Accueil", "Centre d'aide", "Utilisation de la plateforme", "Découvrir Mon Diag Artif", "Mon guide"],
        )
        # La rubrique mène à sa page, la sous-rubrique à sa section dans cette page
        self.assertIn('href="/aide/category/utilisation/">Utilisation de la plateforme</a>', fil)
        self.assertIn('href="/aide/category/utilisation/#découvrir-mon-diag-artif">Découvrir Mon Diag Artif</a>', fil)

    def test_fil_d_ariane_sans_doublon_sur_une_page_de_rubrique(self) -> None:
        rubrique = Path(settings.AIDE_ROOT) / "category" / "utilisation"
        rubrique.mkdir(parents=True)
        (rubrique / "index.html").write_text(page_astro("Utilisation de la plateforme", "<p>Rubrique</p>"))
        html = self.client.get("/aide/category/utilisation/").content.decode()
        fil = re.search(r'<ol class="fr-breadcrumb__list">(.*?)</ol>', html, re.S)[1]
        self.assertEqual(fil.count("Utilisation de la plateforme"), 1)

    def test_liens_d_evitement(self) -> None:
        article = self.client.get("/aide/article/mon-guide/").content.decode()
        evitement = re.search(r'<div class="fr-skiplinks">(.*?)</div>', article, re.S)[1]
        self.assertEqual(
            re.findall(r'href="([^"]+)"', evitement), ["#contenu", "#aide-navigation", "#aide-recherche", "#footer"]
        )
        self.assertIn('id="aide-navigation"', article)
        self.assertIn('id="contenu"', article)
        # L'accueil n'a pas de menu latéral : pas de lien vers lui
        accueil = self.client.get("/aide/").content.decode()
        self.assertIn('class="fr-skiplinks"', accueil)
        self.assertNotIn('href="#aide-navigation"', accueil)

    def test_nombre_de_resultats_annonce(self) -> None:
        # Zone annoncée par les lecteurs d'écran (rôle status implicite de <output>), hors des résultats masqués
        response = self.client.get("/aide/article/mon-guide/")
        self.assertContains(response, '<output id="aide-recherche-statut" class="fr-sr-only"></output>', html=True)
        self.assertNotContains(response, "aria-live")

    def test_contact_en_fin_d_article_seulement(self) -> None:
        contact = "Vous n’avez pas trouvé votre réponse ?"
        self.assertContains(self.client.get("/aide/article/mon-guide/"), contact)
        self.assertNotContains(self.client.get("/aide/"), contact)
        rubrique = Path(settings.AIDE_ROOT) / "category" / "utilisation"
        rubrique.mkdir(parents=True)
        (rubrique / "index.html").write_text(page_astro("Utilisation de la plateforme", "<p>Rubrique</p>"))
        self.assertNotContains(self.client.get("/aide/category/utilisation/"), contact)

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

    def test_page_sans_article(self) -> None:
        illisible = Path(settings.AIDE_ROOT) / "article" / "illisible"
        illisible.mkdir(parents=True)
        (illisible / "index.html").write_text("<html><body><p>Pas d'article</p></body></html>")
        self.assertEqual(self.client.get("/aide/article/illisible/").status_code, 404)

    def test_page_absente(self) -> None:
        self.assertEqual(self.client.get("/aide/article/inconnu/").status_code, 404)
        self.assertEqual(self.client.get("/aide/images/inconnue.png").status_code, 404)

    def test_sortie_du_dossier_refusee(self) -> None:
        for adresse in [
            "/aide/..%2F..%2Fmanage.py",
            "/aide/%2e%2e/%2e%2e/manage.py",
            "/aide/..%5c..%5cmanage.py",
            "/aide//etc/passwd",
            "/aide/%2F%2Fevil.com",
            "/aide/x/..%2f..%2f..%2fREADME.md",
            "/aide/x/..%2f..%2f..%2fREADME.md/",
            "/aide/index.html%00",
        ]:
            with self.subTest(adresse=adresse):
                response = self.client.get(adresse)
                self.assertIn(response.status_code, (400, 404))
                self.assertNotIn("Location", response)

    def test_redirection_d_un_dossier_reste_dans_l_aide(self) -> None:
        for adresse, cible in [
            ("/aide/article/mon-guide", "/aide/article/mon-guide/"),
            ("/aide/images", "/aide/images/"),
            ("/aide/article/../images", "/aide/article/../images/"),  # le navigateur résout « .. » dans /aide/
        ]:
            with self.subTest(adresse=adresse):
                self.assertRedirects(self.client.get(adresse), cible, fetch_redirect_response=False)

    def test_pages_brutes_et_menu_non_servis(self) -> None:
        # Pages produites par Astro et menu, lus par Django seulement
        pages = ["/aide/index.html", "/aide/article/mon-guide/index.html", "/aide/INDEX.HTML", "/aide/navigation.json"]
        for adresse in pages:
            with self.subTest(adresse=adresse):
                self.assertEqual(self.client.get(adresse).status_code, 404)

    def test_duree_de_cache_des_fichiers(self) -> None:
        immuable = "public, max-age=31536000, immutable"
        for adresse, cache in [
            ("/aide/pagefind/fragment/fr_0f01d4c.pf_fragment", immuable),
            ("/aide/pagefind/pagefind.fr_b15836bb2a.pf_meta", immuable),
            ("/aide/pagefind/pagefind.js", "public, max-age=3600"),
            ("/aide/images/articles/capture.png", "public, max-age=3600"),
        ]:
            with self.subTest(adresse=adresse):
                response = self.client.get(adresse)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response["Cache-Control"], cache)
        self.assertEqual(duree_de_cache("robots.txt"), "public, max-age=300")
        self.assertEqual(duree_de_cache("pagefind/pagefind-entry.json"), "public, max-age=3600")
        self.assertEqual(duree_de_cache("pagefind/wasm.fr.pagefind"), "public, max-age=3600")

    def test_pas_de_cache_public_sur_les_pages(self) -> None:
        # Les pages portent le nonce de la CSP et l'état de connexion
        for adresse in ["/aide/", "/aide/article/mon-guide/"]:
            with self.subTest(adresse=adresse):
                self.assertNotIn("public", self.client.get(adresse).get("Cache-Control", ""))

    @override_settings(MATOMO_ACTIVATE=True)
    def test_terme_recherche_non_transmis_a_matomo(self) -> None:
        html = self.client.get("/aide/article/mon-guide/?q=terme").content.decode()
        # Adresse de la page sans ?q=… avant la mesure d'audience, champ de recherche sans « name »
        self.assertLess(html.index("['setCustomUrl', sansRechercheAide("), html.index("['trackPageView']"))
        self.assertIn("url.searchParams.delete('q')", html)
        self.assertNotIn('name="q"', html)

    def _script_src(self, response) -> str:
        csp = response.get("Content-Security-Policy") or response.get("Content-Security-Policy-Report-Only", "")
        return next((d for d in csp.split(";") if "script-src" in d), "")

    # La CI lance les tests avec USE_CSP=0 : le middleware CSP est ajouté pour ces tests.
    @modify_settings(MIDDLEWARE={"append": "config.middlewares.ForceNonceCSPMiddleware"})
    def test_csp_autorise_la_recherche_sans_scripts_inline_libres(self) -> None:
        response = self.client.get("/aide/")
        script_src = self._script_src(response)
        self.assertIn("'wasm-unsafe-eval'", script_src)
        self.assertNotIn("'unsafe-inline'", script_src)
        self.assertNotIn("'unsafe-eval'", script_src)
        # Le script de recherche porte le nonce de la politique
        nonce = re.search(r"'nonce-([^']+)'", script_src)[1]
        self.assertIn(f'<script type="module" nonce="{nonce}">', response.content.decode())
        self.assertIn("'wasm-unsafe-eval'", self._script_src(self.client.get("/aide/pagefind/pagefind.js")))

    @modify_settings(MIDDLEWARE={"append": "config.middlewares.ForceNonceCSPMiddleware"})
    def test_csp_du_reste_de_l_application_inchangee(self) -> None:
        script_src = self._script_src(self.client.get("/page-inexistante-hors-aide/"))
        self.assertIn("script-src", script_src)
        self.assertNotIn("wasm-unsafe-eval", script_src)


@override_settings(
    DEPLOYED_COMMIT="eb2a55b82f8fdadaa87f46777fe5ca3b6d12958c",
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
)
@mock.patch("config.version.requests.get")
class VersionTests(SimpleTestCase):
    def setUp(self):
        caches["default"].clear()

    def affichage(self) -> str:
        return str(admin.site.site_header).removeprefix("Mon Diagnostic Artificialisation ")

    def test_affiche_le_numero_de_la_release_deployee(self, get):
        get.return_value.json.return_value = [
            {"ref": "refs/tags/v12.6.2", "object": {"sha": "8793a352f06e4757787ec2e2d8d44c677c8281fa"}},
            {"ref": "refs/tags/v12.7", "object": {"sha": settings.DEPLOYED_COMMIT}},
        ]
        self.assertEqual(self.affichage(), "v12.7")
        self.affichage()
        get.assert_called_once()

    def test_affiche_le_commit_sans_release(self, get):
        get.return_value.json.return_value = []
        self.assertEqual(self.affichage(), "eb2a55b82")

    def test_affiche_le_commit_si_github_ne_repond_pas(self, get):
        get.side_effect = requests.ConnectionError
        self.assertEqual(self.affichage(), "eb2a55b82")

    @override_settings(DEPLOYED_COMMIT="")
    def test_ne_demande_rien_a_github_sans_commit_connu(self, get):
        self.assertEqual(self.affichage(), "(version inconnue)")
        get.assert_not_called()


class BlockedRobotsTests(SimpleTestCase):
    """Les robots de BLOCKED_ROBOTS sont refusés, les autres visiteurs passent."""

    def visite(self, user_agent: str) -> int:
        request = RequestFactory().get("/", headers={"user-agent": user_agent})
        return CommonMiddleware(lambda request: HttpResponse())(request).status_code

    def test_refuse_exasearchbot(self) -> None:
        with self.assertRaises(PermissionDenied):
            self.visite("Mozilla/5.0 (compatible; ExaSearchBot/1.0; +https://crawler.exa.ai/)")

    def test_laisse_passer_les_autres(self) -> None:
        for user_agent in ("Mozilla/5.0 (Macintosh) Firefox/146.0", "Mozilla/5.0 (compatible; Googlebot/2.1)"):
            self.assertEqual(self.visite(user_agent), 200)
