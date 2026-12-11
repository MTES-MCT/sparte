from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import (
    DEFAULT_VALUE_DECIMALS,
    LOGEMENT_VACANT_COLOR_SOCIAL,
)
from project.charts.periods import chart_subtitle, year_span
from public_data.domain.containers import PublicDataContainer


class LogementVacantTauxProgressionChart(DiagnosticChart):
    """
    Graphique d'évolution du taux de vacance de plus de 3 mois dans le parc des bailleurs sociaux
    (en %), d'après le RPLS.

    Le parc privé n'y figure pas. D'après Zéro Logement Vacant, « l'évolution de la vacance d'une
    année sur l'autre est difficilement réalisable en raison de ruptures statistiques entre les
    derniers millésimes » de LOVAC : seul le dernier millésime du parc privé est présenté ailleurs.
    https://zerologementvacant.beta.gouv.fr/blog-et-actualites/combien-logements-vacants-france/
    """

    SERIES_NAME = "Taux de vacance de plus de 3 mois dans le parc des bailleurs sociaux"

    required_params = ["start_date", "end_date"]

    @property
    def name(self):
        return f"logement vacant taux progression {self.params['start_date']}-{self.params['end_date']}"

    def _get_data(self):
        start_date = int(self.params["start_date"])
        end_date = int(self.params["end_date"])
        years = list(range(start_date, end_date + 1))

        logement_vacant_progression = (
            PublicDataContainer.logement_vacant_progression_service()
            .get_by_land(
                land=self.land,
                start_date=start_date,
                end_date=end_date,
            )
            .logement_vacant
        )

        data_parc_social_percent = [
            round(item.logements_vacants_parc_social_percent, 2)
            if item.logements_vacants_parc_social_percent is not None
            else None
            for item in logement_vacant_progression
        ]

        return {
            "years": years,
            "data_parc_social_percent": data_parc_social_percent,
        }

    def _get_series(self):
        if not self.land.has_logements_vacants_social:
            return []

        return [
            {
                "name": self.SERIES_NAME,
                "type": "column",
                "data": self._get_data()["data_parc_social_percent"],
                "color": LOGEMENT_VACANT_COLOR_SOCIAL,
                "tooltip": {"valueSuffix": "\u00a0%", "valueDecimals": DEFAULT_VALUE_DECIMALS},
            }
        ]

    @property
    def data_table(self):
        data = self._get_data()
        headers = ["Année"] + [str(year) for year in data["years"]]

        rows = []

        if self.land.has_logements_vacants_social:
            rows.append(
                {
                    "name": "",
                    "data": [f"{self.SERIES_NAME} (%)"] + data["data_parc_social_percent"],
                }
            )

        return {
            "headers": headers,
            "rows": rows,
            "boldFirstColumn": True,
        }

    @property
    def param(self):
        data = self._get_data()

        return super().param | {
            "chart": {"type": "column"},
            "title": {"text": "Évolution du taux de vacance de plus de trois mois dans le parc des bailleurs sociaux"},
            "subtitle": chart_subtitle(self.land.name, year_span(self.params["start_date"], self.params["end_date"])),
            "credits": {"enabled": False},
            "xAxis": {
                "categories": [str(year) for year in data["years"]],
            },
            "yAxis": {
                "title": {"text": "Taux de vacance de plus de 3 mois (%)"},
                "labels": {"format": "{value}\u00a0%"},
            },
            "tooltip": {
                "shared": True,
                "useHTML": True,
            },
            "plotOptions": {
                "column": {
                    "grouping": True,
                    "borderWidth": 0,
                },
            },
            "series": self._get_series(),
        }
