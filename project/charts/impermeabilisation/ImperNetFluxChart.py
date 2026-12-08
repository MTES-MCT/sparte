from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import (
    ARTIFICIALISATION_COLOR,
    ARTIFICIALISATION_NETTE_COLOR,
    DEFAULT_VALUE_DECIMALS,
    DESARTIFICIALISATION_COLOR,
)
from project.charts.periods import ocsge_subtitle, ocsge_years
from public_data.models.impermeabilisation import LandImperFlux, LandImperFluxIndex


class ImperNetFluxChart(DiagnosticChart):
    name = "Imperméabilisation"
    required_params = ["millesime_new_index", "millesime_old_index"]

    def __init__(self, land, params, user=None):
        """
        Initialise le graphique de flux net d'imperméabilisation.

        Deux modes de paramètres sont possibles :
        1. Mode standard : params doit contenir 'millesime_new_index' et 'millesime_old_index'
        2. Mode département : params doit contenir 'millesime_new_index', 'millesime_old_index' ET 'departement'

        Args:
            land: Instance de LandModel représentant le territoire
            params: Dictionnaire de paramètres avec les clés requises
            user: Utilisateur connecté (optionnel)

        Raises:
            ValueError: Si les paramètres requis ne sont pas présents
        """
        super().__init__(land=land, params=params, user=user)

    @property
    def data(self) -> LandImperFluxIndex | LandImperFlux | None:
        if self.params.get("departement"):
            return LandImperFlux.objects.filter(
                land_type=self.land.land_type,
                land_id=self.land.land_id,
                millesime_new_index=self.params.get("millesime_new_index"),
                departement=self.params.get("departement"),
            ).first()
        else:
            return LandImperFluxIndex.objects.filter(
                land_type=self.land.land_type,
                land_id=self.land.land_id,
                millesime_new_index=self.params.get("millesime_new_index"),
            ).first()

    @property
    def series(self):
        # Si toutes les valeurs sont à 0, retourner None pour déclencher noData
        if self.data.flux_imper == 0 and self.data.flux_desimper == 0 and self.data.flux_imper_net == 0:
            return None

        return [
            {
                "data": [
                    {
                        "name": "Imperméabilisation",
                        "y": self.data.flux_imper,
                        "color": ARTIFICIALISATION_COLOR,
                    },
                    {
                        "name": "Désimperméabilisation",
                        "y": self.data.flux_desimper * -1,
                        "color": DESARTIFICIALISATION_COLOR,
                    },
                    {
                        "name": "Imperméabilisation nette",
                        "y": self.data.flux_imper_net,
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
            "title": {"text": "Imperméabilisation nette"},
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
            "lang": {"noData": "Aucun changement du sol n'est à l'origine d'imperméabilisation sur cette période."},
            "noData": {"style": {"fontWeight": "bold", "fontSize": "15px", "color": "#303030", "textAlign": "center"}},
        }

    @property
    def data_table(self):
        headers = [
            f"Imperméabilisation (ha) - {self.period_label}",
            f"Désimperméabilisation (ha) - {self.period_label}",
            f"Imperméabilisation nette (ha) - {self.period_label}",
        ]

        return {
            "headers": headers,
            "rows": [
                {
                    "name": "",  # not used
                    "data": [
                        round(self.data.flux_imper, DEFAULT_VALUE_DECIMALS),
                        round(self.data.flux_desimper, DEFAULT_VALUE_DECIMALS),
                        round(self.data.flux_imper_net, DEFAULT_VALUE_DECIMALS),
                    ],
                }
            ],
        }
