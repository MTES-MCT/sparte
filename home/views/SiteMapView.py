from django.urls import reverse
from django.views.generic import TemplateView

from utils.views import BreadCrumbMixin

# Pages d'un diagnostic, dans l'ordre du menu latéral du tableau de bord : (nom de route, intitulé)
DIAGNOSTIC_PAGES = [
    ("project:home", "Synthèse"),
    ("project:report_local", "Rapport triennal local"),
    ("project:report_target_2031", "Trajectoire de sobriété foncière"),
    ("project:report_conso", "Consommation d'espaces naturels, agricoles et forestiers"),
    ("project:report_artif", "Artificialisation"),
    ("project:report_imper", "Imperméabilisation"),
    ("project:report_logement_vacant", "Vacance des logements"),
    ("project:report_friches", "Friches"),
    ("project:report_downloads", "Téléchargements"),
]


class SiteMapView(BreadCrumbMixin, TemplateView):
    """Plan du site lisible par les usagers (le plan destiné aux moteurs de recherche est sitemap.xml)."""

    template_name = "home/plan_du_site.html"

    def get_context_data(self, **kwargs):
        kwargs["diagnostic_pages"] = [
            {"url": reverse(route, args=["nation", "france"]), "label": label} for route, label in DIAGNOSTIC_PAGES
        ]
        return super().get_context_data(**kwargs)
