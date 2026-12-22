from pathlib import Path

from django.conf import settings
from django.http import HttpResponseBase, HttpResponseRedirect
from django.utils._os import safe_join
from django.views import View
from django.views.static import serve


class AideView(View):
    """Sert le site d'aide statique construit par Astro dans ``settings.AIDE_ROOT``.

    Astro produit une page par dossier (``article/mon-guide/index.html``) : une adresse
    terminée par « / » sert l'``index.html`` du dossier, et une adresse de dossier sans
    « / » final est redirigée vers celle qui en a un, comme les liens internes du site.
    ``serve`` refuse les chemins qui sortent du dossier et répond 404 aux fichiers absents.
    """

    def get(self, request, path: str = "") -> HttpResponseBase:
        if path and not path.endswith("/") and Path(safe_join(settings.AIDE_ROOT, path)).is_dir():
            return HttpResponseRedirect(f"{request.path}/")
        if not path or path.endswith("/"):
            path = f"{path}index.html"
        return serve(request, path, document_root=settings.AIDE_ROOT)
