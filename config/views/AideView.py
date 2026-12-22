import base64
import hashlib
import re
from functools import lru_cache
from pathlib import Path

from csp.constants import WASM_UNSAFE_EVAL
from django.conf import settings
from django.http import HttpResponseBase, HttpResponseRedirect
from django.utils._os import safe_join
from django.views import View
from django.views.static import serve

# Contenu des balises <script> sans attribut src (scripts inline d'Astro/Starlight)
INLINE_SCRIPT = re.compile(rb"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.DOTALL | re.IGNORECASE)


@lru_cache(maxsize=256)
def inline_script_hashes(html_path: Path, mtime: float) -> tuple[str, ...]:
    """Empreintes CSP (``'sha256-…'``) des scripts inline d'une page du site d'aide.

    ``mtime`` fait partie de la clé du cache : une page reconstruite est relue.
    """
    scripts = INLINE_SCRIPT.findall(html_path.read_bytes())
    digests = {base64.b64encode(hashlib.sha256(script).digest()).decode() for script in scripts}
    return tuple(f"'sha256-{digest}'" for digest in sorted(digests))


class AideView(View):
    """Sert le site d'aide statique construit par Astro dans ``settings.AIDE_ROOT``.

    Astro produit une page par dossier (``article/mon-guide/index.html``) : une adresse
    terminée par « / » sert l'``index.html`` du dossier, et une adresse de dossier sans
    « / » final est redirigée vers celle qui en a un, comme les liens internes du site.
    ``serve`` refuse les chemins qui sortent du dossier et répond 404 aux fichiers absents.

    La CSP de l'application n'autorise que les scripts portant son nonce : chaque réponse
    du site d'aide l'étend avec les empreintes des scripts inline de la page servie, et avec
    ``'wasm-unsafe-eval'``, dont la recherche Pagefind a besoin pour compiler son module
    WebAssembly (cette source n'autorise pas ``eval`` en JavaScript).
    """

    def get(self, request, path: str = "") -> HttpResponseBase:
        if path and not path.endswith("/") and Path(safe_join(settings.AIDE_ROOT, path)).is_dir():
            return HttpResponseRedirect(f"{request.path}/")
        if not path or path.endswith("/"):
            path = f"{path}index.html"
        response = serve(request, path, document_root=settings.AIDE_ROOT)
        script_src = [WASM_UNSAFE_EVAL]
        if path.endswith(".html"):
            html_path = Path(safe_join(settings.AIDE_ROOT, path))
            script_src += inline_script_hashes(html_path, html_path.stat().st_mtime)
        # Le middleware ne lit que l'attribut du mode actif (CSP appliquée ou Report-Only)
        response._csp_update = response._csp_update_ro = {"script-src": script_src}
        return response
