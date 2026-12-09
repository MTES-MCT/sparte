from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import DEFAULT_VALUE_DECIMALS
from project.charts.periods import chart_subtitle, ocsge_years
from public_data.models import LandImperStockIndex


class ImperSyntheseChart(DiagnosticChart):
    @property
    def data(self):
        return LandImperStockIndex.objects.filter(
            land_id=self.land.land_id,
            land_type=self.land.land_type,
        ).order_by("millesime_index")

    @property
    def years(self):
        return [f"{'-'.join(map(str, stock_index.years))}" for stock_index in self.data]

    def get_formatted_flux_percent_str(self, value):
        if value is None:
            return ""
        if value > 0:
            return f'<span style="color: var(--text-default-error)">(+{round(value, DEFAULT_VALUE_DECIMALS)}%)</span>'
        elif value < 0:
            return f'<span style="color: var(--text-default-success)">({round(value, DEFAULT_VALUE_DECIMALS)}%)</span>'

    def get_formatted_flux_surface_str(self, value):
        if value is None:
            return ""
        if value > 0:
            return (
                f"<span style='color: var(--text-default-error)'>(+{round(value, DEFAULT_VALUE_DECIMALS)} ha)</span>"
            )
        elif value < 0:
            return (
                f"<span style='color: var(--text-default-success)'>({round(value, DEFAULT_VALUE_DECIMALS)} ha)</span>"
            )

    @property
    def series(self):
        return [
            {
                "name": "Stock d'imperméabilisation",
                "data": [
                    {
                        "y": stock_index.percent,
                        "flux_percent_str": self.get_formatted_flux_percent_str(stock_index.flux_percent),
                        "flux_stock_str": self.get_formatted_flux_surface_str(stock_index.flux_surface),
                        "stock": stock_index.surface,
                    }
                    for stock_index in self.data
                ],
                "color": "#f4cfc4",
            }
        ]

    title = "Évolution du stock de surfaces imperméabilisées"

    @property
    def period_label(self):
        """Années du premier et du dernier millésime (« 2019 – 2022 »), jamais leurs numéros internes."""
        first, last = self.data.first(), self.data.last()
        if not first:
            return ""
        return ocsge_years(self.land, first.millesime_index, last.millesime_index)

    @property
    def param(self):
        return {
            "chart": {"type": "bar"},
            "title": {"text": self.title},
            "subtitle": chart_subtitle(self.land.name, self.period_label),
            "xAxis": {
                "categories": self.years,
                "title": {"text": None},
            },
            "yAxis": {
                "min": 0,
                "title": {"text": "%", "align": "high"},
                "labels": {"overflow": "justify"},
                "gridLineWidth": 0,
            },
            "tooltip": {
                "valueSuffix": " %",
                "valueDecimals": DEFAULT_VALUE_DECIMALS,
                "pointFormat": """
                    Part imperméabilisée : <b>{point.y:.2f}%</b> {point.flux_percent_str} <br/>
                    Surface imperméabilisée : <b>{point.stock:,.2f} ha</b> {point.flux_stock_str}
                """,
            },
            "plotOptions": {
                "bar": {
                    "dataLabels": {
                        "enabled": True,
                        "format": "{point.y:.2f}%",
                    }
                }
            },
            "legend": {
                "enabled": False,
            },
            "credits": {"enabled": False},
            "series": self.series,
        }

    @property
    def data_table(self):
        return {
            "headers": [],
            "rows": [],
        }
