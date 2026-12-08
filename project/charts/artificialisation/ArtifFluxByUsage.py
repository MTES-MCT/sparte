from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import (
    ARTIFICIALISATION_COLOR,
    ARTIFICIALISATION_NETTE_COLOR,
    DEFAULT_VALUE_DECIMALS,
    DESARTIFICIALISATION_COLOR,
    LEGEND_NAVIGATION_EXPORT,
    OCSGE_CREDITS,
)
from project.charts.periods import (
    export_title,
    ocsge_subtitle,
    ocsge_territory,
    ocsge_years,
)
from public_data.models.artificialisation import (
    LandArtifFluxUsageComposition,
    LandArtifFluxUsageCompositionIndex,
)


class ArtifFluxByUsage(DiagnosticChart):
    name = "Artificialisation"
    sol = "usage"
    model = LandArtifFluxUsageCompositionIndex
    model_by_departement = LandArtifFluxUsageComposition
    required_params = ["millesime_new_index"]

    def __init__(self, land, params, user=None):
        super().__init__(land=land, params=params, user=user)

    @property
    def data(self):
        if self.params.get("departement"):
            return self.model_by_departement.objects.filter(
                land_type=self.land.land_type,
                land_id=self.land.land_id,
                millesime_new_index=self.params.get("millesime_new_index"),
                departement=self.params.get("departement"),
            )
        else:
            return self.model.objects.filter(
                land_type=self.land.land_type,
                land_id=self.land.land_id,
                millesime_new_index=self.params.get("millesime_new_index"),
            )

    @property
    def series(self):
        # Si pas de données, retourner None pour déclencher noData
        if not self.data.exists():
            return None

        return [
            {
                "name": "Artificialisation",
                "data": list(self.data.values_list("flux_artif", flat=True)),
                "color": ARTIFICIALISATION_COLOR,
            },
            {
                "name": "Désartificialisation",
                "data": [item * -1 for item in self.data.values_list("flux_desartif", flat=True)],
                "color": DESARTIFICIALISATION_COLOR,
            },
            {
                "name": "Artificialisation nette",
                "data": list(self.data.values_list("flux_artif_net", flat=True)),
                "color": ARTIFICIALISATION_NETTE_COLOR,
            },
        ]

    @property
    def categories(self):
        categories = []
        for item in self.data:
            categories.append(
                f"{item.label_short} ({getattr(item, self.sol)}) <span style='color:{item.color}'></span>"
            )
        return categories

    @property
    def period_label(self):
        """Années des deux millésimes comparés (« 2019 – 2022 »), jamais leurs numéros internes."""
        new_index = int(self.params.get("millesime_new_index"))
        return ocsge_years(self.land, new_index - 1, new_index, departement=self.params.get("departement"))

    @property
    def title(self):
        return f"Artificialisation par {self.sol}"

    @property
    def param(self):
        return super().param | {
            "chart": {"type": "column"},
            "title": {"text": self.title},
            "subtitle": ocsge_subtitle(
                self.land,
                int(self.params.get("millesime_new_index")) - 1,
                self.params.get("millesime_new_index"),
                departement=self.params.get("departement"),
            ),
            "tooltip": {
                "pointFormat": "{point.y}",
                "valueSuffix": " Ha",
                "valueDecimals": DEFAULT_VALUE_DECIMALS,
                "headerFormat": "<b>{point.key}</b><br/>",
            },
            "xAxis": {
                "minPadding": 0.2,
                "maxPadding": 0.2,
                "startOnTick": True,
                "endOnTick": True,
                "categories": self.categories,
                "crop": False,
                "overflow": "allow",
            },
            "yAxis": {
                "title": {"text": "Surface (en ha)"},
                "plotLines": [
                    {
                        "value": 0,
                        "color": "black",
                        "width": 2,
                    }
                ],
            },
            "legend": {
                "align": "center",
                "verticalAlign": "top",
                "layout": "horizontal",
            },
            "plotOptions": {
                "column": {
                    "dataLabels": {"enabled": True, "format": "{point.y:,.2f}", "allowOverlap": True},
                    "groupPadding": 0.2,
                    "borderWidth": 0,
                }
            },
            "series": self.series,
            "lang": {"noData": "Aucun changement du sol n'est à l'origine d'artificialisation sur cette période."},
            "noData": {"style": {"fontWeight": "bold", "fontSize": "15px", "color": "#303030", "textAlign": "center"}},
        }

    @property
    def data_table(self):
        # Déterminer le libellé de la colonne en fonction du type (usage ou couverture)
        sol_label = self.sol.capitalize()

        headers = [
            "Code",
            sol_label,
            f"Artificialisation (ha) - {self.period_label}",
            f"Désartificialisation (ha) - {self.period_label}",
            f"Artificialisation nette (ha) - {self.period_label}",
        ]

        return {
            "headers": headers,
            "rows": [
                {
                    "name": "",  # not used
                    "data": [
                        getattr(item, self.sol),
                        item.label_short,
                        round(item.flux_artif, DEFAULT_VALUE_DECIMALS),
                        round(item.flux_desartif, DEFAULT_VALUE_DECIMALS),
                        round(item.flux_artif_net, DEFAULT_VALUE_DECIMALS),
                    ],
                }
                for item in self.data
            ],
            "boldFirstColumn": True,
        }


class ArtifFluxByUsageExport(ArtifFluxByUsage):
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
            "title": {
                "text": export_title(
                    self.title,
                    ocsge_territory(self.land, self.params.get("departement")),
                    self.period_label,
                    "en ha",
                )
            },
            "subtitle": {"text": ""},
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
