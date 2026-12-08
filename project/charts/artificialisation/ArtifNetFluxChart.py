from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import (
    ARTIFICIALISATION_COLOR,
    ARTIFICIALISATION_NETTE_COLOR,
    DEFAULT_VALUE_DECIMALS,
    DESARTIFICIALISATION_COLOR,
    OCSGE_CREDITS,
)
from project.charts.periods import (
    export_title,
    ocsge_subtitle,
    ocsge_territory,
    ocsge_years,
)
from public_data.models.artificialisation import LandArtifFlux, LandArtifFluxIndex


class ArtifNetFluxChart(DiagnosticChart):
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
    def period_label(self):
        """Années des deux millésimes comparés (« 2019 – 2022 »), jamais leurs numéros internes."""
        return ocsge_years(
            self.land,
            self.params.get("millesime_old_index"),
            self.params.get("millesime_new_index"),
            departement=self.params.get("departement"),
        )

    @property
    def param(self):
        return super().param | {
            "chart": {"type": "column"},
            "title": {"text": "Artificialisation nette"},
            "subtitle": ocsge_subtitle(
                self.land,
                self.params.get("millesime_old_index"),
                self.params.get("millesime_new_index"),
                departement=self.params.get("departement"),
            ),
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
            "subtitle": {"text": ""},
            "title": {
                "text": export_title(
                    base_param["title"]["text"],
                    ocsge_territory(self.land, self.params.get("departement")),
                    self.period_label,
                    "en ha",
                ),
            },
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
