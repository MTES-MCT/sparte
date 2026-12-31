import re

from csp.constants import NONCE, UNSAFE_EVAL, UNSAFE_INLINE
from csp.utils import build_policy
from django.conf import settings
from django.template import Context, Template
from django.template.loader import get_template
from django.test import SimpleTestCase, TestCase, modify_settings, override_settings

from config.cache_backends import build_caches
from config.csp import (
    MATOMO,
    OSM_TILES,
    WEBPACK_DEV_SERVER,
    WEBPACK_DEV_SERVER_WS,
    build_csp_directives,
)


class HomeTests(TestCase):
    def test_home_status_code(self) -> None:
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)

    # maintenance view only redirects to own domain
    def test_maintenance_view_redirects_to_own_domain_when_trying_outside_domain(self) -> None:
        response = self.client.get("/maintenance?next=http://malicious.com")
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response.url, "/")

    def test_maintenance_view_redirects_to_own_domain(self) -> None:
        response = self.client.get("/maintenance?next=/contact")
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response.url, "/contact")

    def test_robots_txt_disallows_api_without_blocking_any_bot(self) -> None:
        response = self.client.get("/robots.txt")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/plain")
        content = response.content.decode()
        # une seule section, commune à tous les robots
        self.assertEqual(content.count("User-Agent:"), 1)
        self.assertIn("User-Agent: *\n", content)
        self.assertIn("Disallow: /api/\n", content)
        # aucun robot n'est exclu de tout le site
        self.assertNotIn("Disallow: /\n", content)


class SitemapTests(TestCase):
    """Le plan du site est construit sur DOMAIN_URL, pas sur l'hôte de la requête."""

    DOMAIN_URL = "https://mondiagartif.beta.gouv.fr/"

    def _land(self, land_type="COMM", land_id="01079", slug="01079-champagne-en-valromey", land_type_slug="commune"):
        from public_data.models.administration import LandModel

        return LandModel(
            key=f"{land_type}_{land_id}",
            land_type=land_type,
            land_id=land_id,
            slug=slug,
            land_type_slug=land_type_slug,
        )

    def test_index_lists_every_section_with_canonical_domain(self) -> None:
        from unittest.mock import patch

        with self.settings(DOMAIN_URL=self.DOMAIN_URL, ALLOWED_HOSTS=["*"]), patch(
            "config.sitemaps.LandSitemap.items", return_value=[]
        ):
            response = self.client.get("/sitemap.xml", HTTP_HOST="sparte.osc-fr1.scalingo.io")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/xml")
        content = response.content.decode()
        for section in ["pages", "commune", "epci", "departement", "scot", "region", "nation"]:
            self.assertIn(f"<loc>https://mondiagartif.beta.gouv.fr/sitemap-{section}.xml</loc>", content)
        for section in ["commune-consommation", "epci-friches", "region-rapport-local", "nation-trajectoires"]:
            self.assertIn(f"<loc>https://mondiagartif.beta.gouv.fr/sitemap-{section}.xml</loc>", content)
        self.assertNotIn("telechargements", content)
        self.assertNotIn("residences-secondaires", content)
        # 1 section statique + 6 types de territoire x 8 pages
        self.assertEqual(content.count("<sitemap>"), 1 + 6 * 8)
        self.assertNotIn("scalingo.io", content)
        self.assertNotIn("<loc>http://", content)

    def test_static_pages_section(self) -> None:
        with self.settings(DOMAIN_URL=self.DOMAIN_URL, ALLOWED_HOSTS=["*"]):
            response = self.client.get("/sitemap-pages.xml", HTTP_HOST="sparte.osc-fr1.scalingo.io")

        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn("<loc>https://mondiagartif.beta.gouv.fr/</loc>", content)
        self.assertIn("<loc>https://mondiagartif.beta.gouv.fr/rapport-local</loc>", content)
        self.assertIn("<loc>https://mondiagartif.beta.gouv.fr/accessibilite</loc>", content)
        self.assertNotIn("scalingo.io", content)

    def test_land_section_links_diagnostic_pages(self) -> None:
        from unittest.mock import patch

        lands = [self._land(), self._land(land_id="75056", slug="75056-paris")]
        with self.settings(DOMAIN_URL=self.DOMAIN_URL, ALLOWED_HOSTS=["*"]), patch(
            "config.sitemaps.LandSitemap.items", return_value=lands
        ):
            response = self.client.get("/sitemap-commune.xml")

        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn(
            "<loc>https://mondiagartif.beta.gouv.fr/diagnostic/commune/01079-champagne-en-valromey/</loc>", content
        )
        self.assertIn("<loc>https://mondiagartif.beta.gouv.fr/diagnostic/commune/75056-paris/</loc>", content)
        self.assertEqual(content.count("<url>"), 2)

    def test_land_sub_page_section(self) -> None:
        from unittest.mock import patch

        with self.settings(DOMAIN_URL=self.DOMAIN_URL), patch(
            "config.sitemaps.LandSitemap.items", return_value=[self._land()]
        ):
            response = self.client.get("/sitemap-commune-consommation.xml")

        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn(
            "<loc>https://mondiagartif.beta.gouv.fr/diagnostic/commune/01079-champagne-en-valromey/consommation</loc>",
            content,
        )
        self.assertIn("<priority>0.6</priority>", content)

    def test_land_section_uses_http_when_domain_url_is_http(self) -> None:
        from unittest.mock import patch

        with self.settings(DOMAIN_URL="http://localhost:8080/"), patch(
            "config.sitemaps.LandSitemap.items", return_value=[self._land()]
        ):
            response = self.client.get("/sitemap-commune.xml")

        self.assertIn(
            "<loc>http://localhost:8080/diagnostic/commune/01079-champagne-en-valromey/</loc>",
            response.content.decode(),
        )

    def test_unknown_section_is_404(self) -> None:
        response = self.client.get("/sitemap-inconnu.xml")
        self.assertEqual(response.status_code, 404)

    def test_land_sitemap_excludes_non_diagnosticable_lands(self) -> None:
        from config.sitemaps import LandSitemap

        queryset = LandSitemap("COMM").items()
        self.assertIn("is_diagnosticable", str(queryset.query))

    def test_robots_txt_points_to_sitemap(self) -> None:
        with self.settings(DOMAIN_URL=self.DOMAIN_URL, ALLOWED_HOSTS=["*"]):
            response = self.client.get("/robots.txt", HTTP_HOST="sparte.osc-fr1.scalingo.io")

        self.assertEqual(response.status_code, 200)
        self.assertIn("Sitemap: https://mondiagartif.beta.gouv.fr/sitemap.xml", response.content.decode())


MESSAGES_SETTINGS = {
    "MESSAGES_WIDGET_ACTIVATED": True,
    "TEAM_EMAIL": "equipe@example.org",
}


@override_settings(**MESSAGES_SETTINGS)
class ContactViewTests(TestCase):
    """La page de contact renvoie vers la fenêtre Messages du site, sans formulaire ni Crisp."""

    def test_page_offers_the_messages_window_and_the_team_email(self) -> None:
        response = self.client.get("/contact")
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertNotIn("plugins.crisp.chat", content)
        self.assertNotIn("<iframe", content)
        self.assertNotIn('name="content"', content)
        self.assertIn("data-open-messages", content)
        self.assertIn("mailto:equipe@example.org", content)

    @override_settings(MESSAGES_WIDGET_ACTIVATED=False)
    def test_page_only_gives_the_team_email_when_messages_is_off(self) -> None:
        response = self.client.get("/contact")
        self.assertEqual(response.status_code, 200)
        self.assertNotContains(response, "Nous écrire")
        self.assertContains(response, "mailto:equipe@example.org")

    def test_post_is_not_allowed(self) -> None:
        response = self.client.post("/contact", {"email": "personne@example.org", "content": "Bonjour"})
        self.assertEqual(response.status_code, 405)


CSP_MIDDLEWARE = "config.middlewares.ForceNonceCSPMiddleware"
HTTPS_SOURCES = {
    "media_url": "https://sparte.s3.fr-par.scw.cloud/media/",
    "airflow_s3_base_url": "https://sparte.s3.fr-par.scw.cloud",
    "s3_endpoint_url": "https://s3.fr-par.scw.cloud",
}


class ContentSecurityPolicyTests(TestCase):
    """L'en-tête Content-Security-Policy est émis au format django-csp 4 (politique dans config/csp.py)."""

    def setUp(self) -> None:
        if CSP_MIDDLEWARE not in settings.MIDDLEWARE:  # USE_CSP=0 dans l'environnement de test
            override = modify_settings(MIDDLEWARE={"prepend": CSP_MIDDLEWARE})
            override.enable()
            self.addCleanup(override.disable)

    def test_home_page_sends_header_with_matching_nonce(self) -> None:
        response = self.client.get("/")

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.has_header("Content-Security-Policy"))
        policy = response["Content-Security-Policy"]
        self.assertIn("default-src 'self'", policy)
        self.assertIn("frame-ancestors 'self'", policy)
        self.assertIn("form-action 'self'", policy)
        match = re.search(r"script-src [^;]*'nonce-([^']+)'", policy)
        self.assertIsNotNone(match)
        content = response.content.decode()
        self.assertIn(match.group(1), content)
        self.assertNotIn("[NONCE_PLACEHOLDER]", content)

    def test_report_only_mode_does_not_enforce_the_policy(self) -> None:
        policy = {"DIRECTIVES": build_csp_directives(local=False, **HTTPS_SOURCES)}
        with override_settings(CONTENT_SECURITY_POLICY=None, CONTENT_SECURITY_POLICY_REPORT_ONLY=policy):
            response = self.client.get("/")

        self.assertFalse(response.has_header("Content-Security-Policy"))
        self.assertIn("default-src 'self'", response["Content-Security-Policy-Report-Only"])

    def test_production_policy_only_allows_https_sources(self) -> None:
        directives = build_csp_directives(local=False, **HTTPS_SOURCES)

        self.assertIs(directives["upgrade-insecure-requests"], True)
        sources = [
            source
            for value in directives.values()
            if isinstance(value, list)
            for source in value
            if isinstance(source, str)
        ]
        self.assertEqual([source for source in sources if source.startswith(("http:", "ws:"))], [])
        policy = build_policy(config=directives)
        self.assertIn("upgrade-insecure-requests", policy)
        self.assertNotIn("http:", policy)
        self.assertNotIn("ws:", policy)

    def test_scripts_allow_neither_inline_code_nor_eval(self) -> None:
        # Les rapports « inline » et « eval » reçus en production viennent d'extensions de navigateur
        # et de robots : les scripts inline du site portent le nonce et aucun n'a besoin d'eval.
        directives = build_csp_directives(local=False, **HTTPS_SOURCES)

        for directive in ("default-src", "script-src"):
            self.assertNotIn(UNSAFE_INLINE, directives[directive])
            self.assertNotIn(UNSAFE_EVAL, directives[directive])
        self.assertIn(NONCE, directives["script-src"])

    def test_inline_scripts_of_templates_carry_the_nonce(self) -> None:
        # Sans nonce, un <script> inline serait bloqué (script-src n'autorise pas 'unsafe-inline')
        script_tag = re.compile(r"<script\b([^>]*)>", re.IGNORECASE)
        not_executed = re.compile(r"\btype\s*=\s*[\"']application/(ld\+)?json", re.IGNORECASE)
        template_files = [
            path
            for directory in (settings.BASE_DIR / "templates", *settings.BASE_DIR.glob("*/templates"))
            for path in directory.glob("**/*.html")
        ]
        inline_scripts = [
            (path, attributes)
            for path in template_files
            for attributes in script_tag.findall(path.read_text(encoding="utf-8"))
            if not re.search(r"\bsrc\s*=", attributes) and not not_executed.search(attributes)
        ]

        self.assertNotEqual(inline_scripts, [])
        self.assertEqual(
            [
                f"{path.relative_to(settings.BASE_DIR)}: <script{attributes}>"
                for path, attributes in inline_scripts
                if 'nonce="[NONCE_PLACEHOLDER]"' not in attributes
            ],
            [],
        )

    def test_browser_generated_images_are_allowed(self) -> None:
        # L'export PNG des graphiques et cartes Highcharts charge l'image depuis une URL blob:
        directives = build_csp_directives(local=False, **HTTPS_SOURCES)

        self.assertIn("blob:", directives["img-src"])

    def test_openstreetmap_tiles_are_allowed(self) -> None:
        # Fond de plan des cartes : tuiles demandées en fetch par MapLibre (connect-src) ou en image (img-src)
        directives = build_csp_directives(local=False, **HTTPS_SOURCES)

        self.assertIn(OSM_TILES, directives["connect-src"])
        self.assertIn(OSM_TILES, directives["img-src"])

    def test_matomo_tracking_pixel_is_allowed(self) -> None:
        # Balise <noscript> de utils/matomo_code.html et requêtes de matomo.js émises en image
        directives = build_csp_directives(local=False, **HTTPS_SOURCES)

        self.assertIn(MATOMO, directives["img-src"])

    def test_crisp_is_no_longer_allowed(self) -> None:
        # Le support passe par Messages (La Suite) : plus aucun domaine Crisp dans la politique
        policy = build_policy(config=build_csp_directives(local=False, **HTTPS_SOURCES))

        self.assertNotIn("crisp", policy)

    def test_report_uri_is_added_only_when_configured(self) -> None:
        report_uri = "https://sentry.example.org/api/21/security/?sentry_key=abc"
        directives = build_csp_directives(local=False, report_uri=report_uri, **HTTPS_SOURCES)

        self.assertEqual(directives["report-uri"], [report_uri])
        self.assertIn(f"report-uri {report_uri}", build_policy(config=directives))
        self.assertNotIn("report-uri", build_csp_directives(local=False, **HTTPS_SOURCES))

    def test_local_policy_tolerates_webpack_dev_server_and_local_s3(self) -> None:
        directives = build_csp_directives(local=True, **{**HTTPS_SOURCES, "s3_endpoint_url": "http://s3:7070"})

        self.assertNotIn("upgrade-insecure-requests", directives)
        for directive in ("script-src", "style-src", "img-src", "font-src", "connect-src"):
            self.assertIn(WEBPACK_DEV_SERVER, directives[directive])
        self.assertIn(WEBPACK_DEV_SERVER_WS, directives["connect-src"])
        self.assertIn("http://s3:7070", directives["img-src"])
        self.assertIn("http://s3:7070", directives["connect-src"])


class CacheSettingsTests(SimpleTestCase):
    """`USE_REDIS=0` doit couper tout accès à Redis sans casser le code qui appelle le cache."""

    def test_redis_cache_is_used_when_an_url_is_given(self) -> None:
        caches = build_caches(redis_url="redis://redis:6379/0")

        self.assertEqual(caches["default"]["BACKEND"], "config.cache_backends.LoggingRedisCache")
        self.assertEqual(caches["default"]["LOCATION"], "redis://redis:6379/0")

    def test_no_redis_is_configured_without_url(self) -> None:
        caches = build_caches(redis_url=None)

        self.assertEqual(caches, {"default": {"BACKEND": "config.cache_backends.RedisDummyCache"}})

    def test_cache_calls_made_by_the_code_work_without_redis(self) -> None:
        from django.core.cache import caches

        with override_settings(CACHES=build_caches(redis_url=None)):
            cache = caches["default"]
            cache.set("chart:x", {"a": 1}, timeout=60)
            # rien n'est gardé : chaque lecture est un défaut de cache
            self.assertIsNone(cache.get("chart:x"))
            # appel propre à django-redis, fait à l'enregistrement d'un projet
            self.assertIsNone(cache.delete_pattern("*project/1/*"))
            # appel du script de déploiement (commande clear_cache)
            cache.clear()


class RedisUnavailableTests(SimpleTestCase):
    """Redis configuré mais injoignable : le site répond sans cache au lieu de renvoyer une erreur 500."""

    # Port fermé : la connexion est refusée tout de suite, aucun Redis n'est nécessaire.
    UNREACHABLE_REDIS = "redis://127.0.0.1:1/0"

    def test_redis_options_tolerate_an_outage(self) -> None:
        options = build_caches(redis_url="redis://redis:6379/0")["default"]["OPTIONS"]

        self.assertIs(options["IGNORE_EXCEPTIONS"], True)
        self.assertEqual(options["SOCKET_CONNECT_TIMEOUT"], 1)
        self.assertEqual(options["SOCKET_TIMEOUT"], 2)
        self.assertIn("retry_on_error", options["CONNECTION_POOL_KWARGS"])

    def test_cache_calls_do_not_raise_when_redis_is_unreachable(self) -> None:
        from django.core.cache import caches

        with override_settings(CACHES=build_caches(redis_url=self.UNREACHABLE_REDIS)):
            cache = caches["default"]
            with self.assertLogs("django_redis.cache", level="ERROR"):
                # lecture d'un graphique : défaut de cache, la vue calcule sa réponse
                self.assertEqual(cache.get("chart:x", "défaut"), "défaut")
                cache.set("chart:x", {"a": 1}, timeout=60)
                # appel fait à l'enregistrement d'un projet
                cache.delete_pattern("*project/1/*")

    def test_ignored_errors_are_always_logged(self) -> None:
        from django.core.cache import caches

        # Aucun réglage à poser : sans journal, une panne de Redis passerait inaperçue.
        with override_settings(CACHES=build_caches(redis_url=self.UNREACHABLE_REDIS)):
            with self.assertLogs("django_redis.cache", level="ERROR") as logs:
                caches["default"].get("chart:x")

        self.assertEqual(len(logs.records), 1)
        self.assertIsNotNone(logs.records[0].exc_info)

    def test_clear_cache_command_still_fails_when_redis_is_unreachable(self) -> None:
        from django.core.management import call_command
        from redis.exceptions import ConnectionError as RedisConnectionError

        # Un cache non vidé au déploiement doit rester une erreur visible.
        with override_settings(CACHES=build_caches(redis_url=self.UNREACHABLE_REDIS)):
            with self.assertRaises(RedisConnectionError):
                call_command("clear_cache")

    def test_clear_cache_command_works_without_redis(self) -> None:
        from io import StringIO

        from django.core.management import call_command

        out = StringIO()
        with override_settings(CACHES=build_caches(redis_url=None)):
            call_command("clear_cache", stdout=out)

        self.assertIn('Cache "default" has been cleared!', out.getvalue())


class SriStaticTemplateTagTests(SimpleTestCase):
    """
    Les templates s'appuient sur le tag `sri_static` de django-sri, retiré dans la version 1.0 :
    on vérifie qu'ils compilent et que le tag produit bien un lien vers nos fichiers statiques.
    """

    TEMPLATES_USING_SRI = [
        "home/home.html",
        "home/home_rapport_local.html",
        "home/accessibilite.html",
        "home/download.html",
        "home/legal_notices.html",
        "home/privacy.html",
        "project/layout/base.html",
    ]

    def test_templates_using_sri_compile(self) -> None:
        for template_name in self.TEMPLATES_USING_SRI:
            with self.subTest(template=template_name):
                get_template(template_name)

    def test_sri_static_renders_a_stylesheet_link_to_our_static_file(self) -> None:
        html = Template('{% load sri %}{% sri_static "home/css/home.css" %}').render(Context())

        self.assertTrue(html.startswith("<link"), html)
        self.assertIn('rel="stylesheet"', html)
        self.assertIn('href="/static/home/css/home.css"', html)
        if settings.USE_SRI:
            self.assertIn('crossorigin="anonymous"', html)
            self.assertRegex(html, r'integrity="sha(256|384|512)-[A-Za-z0-9+/=]+"')
