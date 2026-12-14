from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import DEFAULT_VALUE_DECIMALS
from project.charts.mixins.NationalMapChartMixin import (
    IN_HECTARES,
    NationalMapChartMixin,
)
from project.charts.periods import chart_subtitle, conso_period_short
from public_data.models import LandConso


class ConsoAnnualChart(DiagnosticChart):
    @property
    def data(self):
        return LandConso.objects.filter(
            land_id=self.land.land_id,
            land_type=self.land.land_type,
            year__gte=2011,
        ).order_by("year")

    @property
    def data_table(self):
        headers = [
            "Année",
            "Consommation totale (ha)",
        ]

        return {
            "headers": headers,
            "rows": [
                {
                    "name": f"{item.year}",
                    "data": [
                        item.year,
                        item.total / 10000,  # Conversion m² -> ha
                    ],
                }
                for item in self.data
            ],
        }

    @property
    def series(self):
        data = [
            {
                "name": str(item.year),
                "y": item.total / 10000,  # Conversion m² -> ha
            }
            for item in self.data
        ]

        return [
            {
                "name": "Consommation totale",
                "data": data,
            },
        ]

    @property
    def param(self):
        return super().param | {
            "title": {
                "text": "Consommation annuelle d'ENAF",
                "style": {"fontSize": "14px", "fontWeight": "600"},
                "margin": 25,
            },
            "subtitle": chart_subtitle(
                self.land.name, conso_period_short(self.data.first().year, self.data.last().year)
            ),
            "series": self.series,
            "chart": {"type": "column", "height": 280},
            "yAxis": {"title": {"text": ""}},
            "xAxis": {
                "type": "category",
                "plotBands": [
                    {
                        "color": "#f5f5f5",
                        "from": -0.5,
                        "to": 9.5,
                        "label": {
                            "text": "Période de référence de la loi Climat & Résilience",
                            "style": {"color": "#666666", "fontWeight": "600"},
                        },
                        "className": "plotband_blue",
                    },
                ],
            },
            "tooltip": {
                "valueSuffix": " ha",
                "valueDecimals": DEFAULT_VALUE_DECIMALS,
                "pointFormat": "Consommation: {point.y:,.1f} ha",
                "headerFormat": "<b>{point.key}</b><br/>",
            },
            "legend": {"enabled": False},
        }


class ConsoAnnualChartNationalMap(NationalMapChartMixin, ConsoAnnualChart):
    """Graphique complémentaire de la carte nationale : seuls le titre et le sous-titre changent."""

    national_map_title = "Évolution annuelle de la consommation d'espaces"

    @property
    def national_map_period(self):
        # Toutes les années connues, quelle que soit la période choisie sur la carte
        return conso_period_short(self.data.first().year, self.data.last().year)

    @property
    def national_map_unit(self):
        return IN_HECTARES
