from project.charts.constants import LEGEND_NAVIGATION_EXPORT, OCSGE_CREDITS
from project.charts.mixins.NationalMapChartMixin import (
    IN_HECTARES,
    NationalMapChartMixin,
    flux_period,
)
from public_data.models.artificialisation import (
    LandArtifFluxCouvertureComposition,
    LandArtifFluxCouvertureCompositionIndex,
)

from .ArtifFluxByUsage import ArtifFluxByUsage


class ArtifFluxByCouverture(ArtifFluxByUsage):
    name = "Artificialisation"
    sol = "couverture"
    model = LandArtifFluxCouvertureCompositionIndex
    model_by_departement = LandArtifFluxCouvertureComposition


class ArtifFluxByCouvertureExport(ArtifFluxByCouverture):
    @property
    def categories(self):
        """Version export: affiche uniquement le code (usage ou couverture)"""
        return [getattr(item, self.sol) for item in self.data]

    @property
    def series(self):
        base_series = super().series
        if not base_series:
            return None

        # Ajouter les dataLabels avec la couleur de la série
        for serie in base_series:
            serie["dataLabels"] = {
                "enabled": True,
                "format": "{point.y:,.2f}",
                "allowOverlap": True,
                "style": {
                    "textOutline": "none",
                    "color": serie["color"],
                },
            }
        return base_series

    @property
    def param(self):
        return super().param | {
            "chart": {"type": "bar", "height": 600},
            "credits": OCSGE_CREDITS,
            **self.ocsge_export_title_param("en ha"),
            "legend": {
                **super().param["legend"],
                "navigation": LEGEND_NAVIGATION_EXPORT,
            },
            "plotOptions": {
                "bar": {
                    "groupPadding": 0.2,
                    "borderWidth": 0,
                }
            },
        }


class ArtifFluxByCouvertureNationalMap(NationalMapChartMixin, ArtifFluxByCouverture):
    """Graphique complémentaire de la carte nationale : seuls le titre et le sous-titre changent."""

    national_map_title = "Artificialisation et désartificialisation par type de couverture du sol"

    @property
    def national_map_period(self):
        # Comme pour le graphique du diagnostic, le flux est mesuré depuis le millésime précédent
        new_index = int(self.params["millesime_new_index"])
        return flux_period(new_index - 1, new_index, self.data.first())

    @property
    def national_map_unit(self):
        return IN_HECTARES
