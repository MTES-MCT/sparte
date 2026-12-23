import html
import json
import posixpath
import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

from csp.constants import WASM_UNSAFE_EVAL
from django.conf import settings
from django.http import Http404, HttpResponseBase, HttpResponseRedirect
from django.template.response import TemplateResponse
from django.urls import reverse
from django.utils._os import safe_join
from django.utils.safestring import mark_safe
from django.views import View
from django.views.static import serve


def extraire_article(page: str) -> tuple[str, str] | None:
    """Titre et contenu d'une page produite par Astro : ``<article …><h1>Titre</h1>contenu</article>``.

    Recherche par positions (sans expression régulière, au coût linéaire) : contenu jusqu'au
    dernier ``</article>``, titre jusqu'au premier ``</h1>``. ``None`` si la page n'a pas cette forme.
    """
    debut = page.find("<article")
    fin = page.rfind("</article>")
    fin_balise = page.find(">", debut) if debut != -1 else -1
    if fin_balise == -1 or fin < fin_balise:
        return None
    debut_contenu = fin_balise + 1
    article = page[debut_contenu:fin].lstrip()
    if not article.startswith("<h1>"):
        return None
    titre, fin_titre, contenu = article.removeprefix("<h1>").partition("</h1>")
    return (titre, contenu) if fin_titre else None


@dataclass
class EntreeMenu:
    """Entrée du menu latéral de l'aide : une page ou un groupe (``enfants``).

    L'``url`` d'un groupe, utilisée par le fil d'Ariane, mène à sa page de rubrique (« Vue
    d'ensemble ») ou, pour une sous-rubrique, à sa section dans la page de la rubrique.
    """

    libelle: str
    url: str | None = None
    enfants: list["EntreeMenu"] = field(default_factory=list)
    active: bool = False
    identifiant: str = ""  # id HTML du bloc repliable d'un groupe


@lru_cache(maxsize=256)
def lire_page(html_path: Path, mtime: float) -> tuple[str, str]:
    """Titre et contenu (HTML) d'une page d'aide. ``mtime`` renouvelle le cache après un build."""
    article = extraire_article(html_path.read_text(encoding="utf-8"))
    if article is None:
        raise Http404("Page d'aide illisible")
    return article


@lru_cache(maxsize=4)
def lire_navigation(json_path: Path, mtime: float) -> list[dict]:
    return json.loads(json_path.read_text(encoding="utf-8"))


def ancre(titre: str) -> str:
    """Identifiant donné par Astro (github-slugger) au titre d'une section."""
    return re.sub(r"[^\w\- ]", "", titre.lower()).replace(" ", "-")


def url_page(slug: str) -> str:
    return f"/aide/{slug}/" if slug else "/aide/"


def construire_menu(
    elements: list[dict], url_courante: str, prefixe: str = "aide-menu", url_rubrique: str | None = None
) -> list[EntreeMenu]:
    """Menu de ``navigation.json``, avec la page courante et ses groupes parents marqués actifs."""
    menu = []
    for rang, element in enumerate(elements, start=1):
        if "items" in element:
            identifiant = f"{prefixe}-{rang}"
            vue = next((item for item in element["items"] if item.get("slug", "").startswith("category/")), None)
            if vue:
                url = url_page(vue["slug"])
            else:
                url = f"{url_rubrique}#{ancre(element['label'])}" if url_rubrique else None
            enfants = construire_menu(element["items"], url_courante, identifiant, url)
            active = any(enfant.active for enfant in enfants)
            menu.append(EntreeMenu(element["label"], url, enfants, active, identifiant))
        else:
            url = url_page(element["slug"])
            menu.append(EntreeMenu(element["label"], url=url, active=url == url_courante))
    return menu


def fil_d_ariane(menu: list[EntreeMenu]) -> list[EntreeMenu]:
    """Groupes du menu qui mènent à la page courante, du plus général au plus précis."""
    for entree in menu:
        if entree.active and entree.enfants:
            return [entree] + fil_d_ariane(entree.enfants)
    return []


# Fichiers de Pagefind nommés d'après le hachage de leur contenu : fragments, index et métadonnées
FICHIER_PAGEFIND_HACHE = re.compile(
    r"pagefind/(?:fragment/[^/]+\.pf_fragment|index/[^/]+\.pf_index|pagefind\.[^/]+\.pf_meta)"
)


def duree_de_cache(path: str) -> str:
    """En-tête ``Cache-Control`` d'un fichier de l'aide servi tel quel.

    Les fichiers de Pagefind au nom haché ne changent jamais ; les autres (``pagefind.js``,
    ``pagefind-worker.js``, module WebAssembly, ``pagefind-entry.json``, que Pagefind charge
    d'ailleurs avec un paramètre anti-cache) et les images, au nom stable, sont gardés une heure ;
    tout autre fichier cinq minutes.
    """
    if FICHIER_PAGEFIND_HACHE.fullmatch(path):
        return "public, max-age=31536000, immutable"
    if path.startswith(("pagefind/", "images/")):
        return "public, max-age=3600"
    return "public, max-age=300"


class AideView(View):
    """Sert le centre d'aide, dont le contenu est construit par Astro dans ``settings.AIDE_ROOT``.

    Astro produit une page par dossier (``article/mon-guide/index.html``) : une adresse
    terminée par « / » est affichée dans le gabarit du site (en-tête, pied de page et DSFR),
    avec la recherche Pagefind et, sauf sur l'accueil qui présente les rubriques en tuiles, le
    menu latéral de ``navigation.json``. Une adresse de dossier sans « / » final est redirigée
    vers celle qui en a un, comme les liens internes.
    Les autres fichiers (images, index de recherche) sont servis tels quels par ``serve``,
    qui refuse les chemins sortant du dossier et répond 404 aux fichiers absents. Les pages
    brutes d'Astro (``*.html``) et ``navigation.json``, lus par Django seulement, n'y sont pas
    servis. Chaque fichier a une durée de cache selon son nom (``duree_de_cache``) ; les pages,
    qui portent le nonce de la CSP et l'état de connexion, n'ont pas de cache public.

    La recherche Pagefind compile un module WebAssembly : chaque réponse ajoute
    ``'wasm-unsafe-eval'`` au ``script-src`` de la CSP (cette source n'autorise pas ``eval``
    en JavaScript).
    """

    def get(self, request, path: str = "") -> HttpResponseBase:
        root = Path(settings.AIDE_ROOT)
        if "\x00" in path:
            raise Http404("Page d'aide introuvable")
        if path and not path.endswith("/"):
            fichier = Path(safe_join(root, path))
            if fichier.is_dir():
                return HttpResponseRedirect(reverse("aide_page", kwargs={"path": f"{path}/"}))
            if fichier.suffix.lower() == ".html" or fichier.name == "navigation.json":
                raise Http404("Fichier d'aide introuvable")
            response = serve(request, path, document_root=root)
            response["Cache-Control"] = duree_de_cache(posixpath.normpath(path).lstrip("/"))
        else:
            response = self.page(request, root, path)
        # Le middleware ne lit que l'attribut du mode actif (CSP appliquée ou Report-Only)
        response._csp_update = response._csp_update_ro = {"script-src": [WASM_UNSAFE_EVAL]}
        return response

    def page(self, request, root: Path, path: str) -> TemplateResponse:
        html_path = Path(safe_join(root, path, "index.html"))
        if not html_path.is_file():
            raise Http404("Page d'aide introuvable")
        titre, contenu = lire_page(html_path, html_path.stat().st_mtime)
        nav_path = root / "navigation.json"
        navigation = lire_navigation(nav_path, nav_path.stat().st_mtime) if nav_path.is_file() else []
        menu = construire_menu(navigation, f"/aide/{path}")
        return TemplateResponse(
            request,
            "aide/page.html",
            {
                "titre": mark_safe(titre),  # contenu du dépôt, déjà échappé par Astro
                "contenu": mark_safe(contenu),
                "menu": menu,
                # Une page de rubrique porte le nom de son groupe : pas de doublon dans le fil
                "fil_d_ariane": [g for g in fil_d_ariane(menu) if g.libelle != html.unescape(titre)],
                "accueil_aide": path == "",
                # Un article se termine par un encadré pour contacter l'équipe
                "article_aide": path.startswith("article/"),
            },
        )
