from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import (
    ARTIFICIALISATION_COLOR,
    ARTIFICIALISATION_NETTE_COLOR,
    DEFAULT_VALUE_DECIMALS,
    DESARTIFICIALISATION_COLOR,
    OCSGE_CREDITS,
)
from project.charts.mixins.NationalMapChartMixin import (
    IN_HECTARES,
    NationalMapChartMixin,
    flux_period,
)
from project.charts.ocsge_titles import OcsgeFluxTitleMixin
from public_data.models.artificialisation import LandArtifFlux, LandArtifFluxIndex


class ArtifNetFluxChart(OcsgeFluxTitleMixin, DiagnosticChart):
    title = "Artificialisation nette"
    name = "Artificialisation"
    required_params = ["millesime_new_index", "millesime_old_index"]

    def __init__(self, land, params, user=None):
        super().__init__(land=land, params=params, user=user)

    @property
    def data(self) -> LandArtifFluxIndex | LandArtifFlux | None:
        if self.params.get("departement"):
            return LandArtifFlux.objects.filter(
                land_type=self.land.land_type,
                land_id=self.land.land_id,
                millesime_new_index=self.params.get("millesime_new_index"),
                departement=self.params.get("departement"),
            ).first()
        else:
            return LandArtifFluxIndex.objects.filter(
                land_type=self.land.land_type,
                land_id=self.land.land_id,
                millesime_new_index=self.params.get("millesime_new_index"),
            ).first()

    @property
    def series(self):
        # Si toutes les valeurs sont à 0, retourner None pour déclencher noData
        if self.data.flux_artif == 0 and self.data.flux_desartif == 0 and self.data.flux_artif_net == 0:
            return None

        return [
            {
                "data": [
                    {
                        "name": "Artificialisation",
                        "y": self.data.flux_artif,
                        "color": ARTIFICIALISATION_COLOR,
                    },
                    {
                        "name": "Désartificialisation",
                        "y": self.data.flux_desartif * -1,
                        "color": DESARTIFICIALISATION_COLOR,
                    },
                    {
                        "name": "Artificialisation nette",
                        "y": self.data.flux_artif_net,
                        "color": ARTIFICIALISATION_NETTE_COLOR,
                    },
                ],
            }
        ]

    @property
    def param(self):
        return super().param | {
            "chart": {"type": "column"},
            **self.ocsge_title_param,
            "yAxis": {
                "title": {"text": "Surface (en ha)"},
            },
            "tooltip": {
                "pointFormat": "{point.y}",
                "valueSuffix": " Ha",
                "valueDecimals": DEFAULT_VALUE_DECIMALS,
                "headerFormat": "<b>{point.key}</b><br/>",
            },
            "xAxis": {"type": "category"},
            "legend": {"enabled": False},
            "plotOptions": {
                "column": {
                    "dataLabels": {"enabled": True, "format": "{point.y:,.1f}"},
                    "pointPadding": 0.2,
                    "borderWidth": 0,
                }
            },
            "series": self.series,
            "lang": {"noData": "Aucun changement du sol n'est à l'origine d'artificialisation sur cette période."},
            "noData": {"style": {"fontWeight": "bold", "fontSize": "15px", "color": "#303030", "textAlign": "center"}},
        }

    @property
    def data_table(self):
        headers = [
            *self.flux_headers("Artificialisation", "Désartificialisation"),
        ]

        return {
            "headers": headers,
            "rows": [
                {
                    "name": "",  # not used
                    "data": [
                        round(self.data.flux_artif, DEFAULT_VALUE_DECIMALS),
                        f"-{round(self.data.flux_desartif, DEFAULT_VALUE_DECIMALS)}",
                        round(self.data.flux_artif_net, DEFAULT_VALUE_DECIMALS),
                    ],
                }
            ],
        }


class ArtifNetFluxChartExport(ArtifNetFluxChart):
    """Version export du graphique de flux d'artificialisation nette"""

    @property
    def param(self):
        base_param = super().param
        return base_param | {
            "credits": OCSGE_CREDITS,
            **self.ocsge_export_title_param("en ha"),
            "tooltip": {"enabled": False},
            "plotOptions": {
                "column": {
                    "dataLabels": {
                        "enabled": True,
                        "format": "{point.y:,.1f}",
                        "style": {
                            "fontSize": "11px",
                            "fontWeight": "bold",
                        },
                    },
                    "pointPadding": 0.2,
                    "borderWidth": 0,
                }
            },
        }


class ArtifNetFluxChartNationalMap(NationalMapChartMixin, ArtifNetFluxChart):
    """Graphique complémentaire de la carte nationale : seuls le titre et le sous-titre changent."""

    national_map_title = "Artificialisation, désartificialisation et artificialisation nette"

    @property
    def national_map_period(self):
        return flux_period(self.params["millesime_old_index"], self.params["millesime_new_index"], self.data)

    @property
    def national_map_unit(self):
        return IN_HECTARES
