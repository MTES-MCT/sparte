from project.charts.constants import (
    DEFAULT_VALUE_DECIMALS,
    LEGEND_NAVIGATION_EXPORT,
    OCSGE_CREDITS,
)
from project.charts.periods import export_title, ocsge_subtitle, ocsge_territory
from public_data.models import (
    LandArtifStockUsageComposition,
    LandArtifStockUsageCompositionIndex,
)

from .ArtifByCouverturePieChart import ArtifByCouverturePieChart


class ArtifByUsagePieChart(ArtifByCouverturePieChart):
    title = "Surfaces artificialisées par usage"
    name = "Artificialisation usage and usage pie chart"
    by_departement_klass = LandArtifStockUsageComposition
    by_index_klass = LandArtifStockUsageCompositionIndex

    @property
    def series(self):
        return [
            {
                "name": "Surface artificielle",
                "data": [
                    {
                        "name": item.label_short,
                        "y": item.surface,
                        "color": item.color,
                        "code": item.usage,
                        "long_name": item.label,
                        "surface": item.surface,
                    }
                    for item in self.data
                ],
            }
        ]

    @property
    def data_table(self):
        headers = [
            "Code",
            "Usage",
            "Surface (ha)",
            "Pourcentage de la surface artificielle (%)",
            "Pourcentage du territoire (%)",
        ]

        return {
            "headers": headers,
            "rows": [
                {
                    "name": "",  # not used
                    "data": [
                        item.usage,
                        item.label,
                        round(item.surface, 2),
                        round(item.percent_of_artif, 2),
                        round(item.percent_of_land, 2),
                    ],
                }
                for item in self.data
            ],
            "boldFirstColumn": True,
        }

    @property
    def param(self):
        return super().param | {
            "title": {"text": self.title},
            "subtitle": ocsge_subtitle(
                self.land, self.params.get("index"), departement=self.params.get("departement")
            ),
            "series": self.series,
            "chart": {"type": "pie"},
            "tooltip": {
                "valueSuffix": " Ha",
                "valueDecimals": DEFAULT_VALUE_DECIMALS,
                "pointFormat": "{point.code} - {point.long_name} - {point.percentage:.1f}% ({point.surface:,.1f} ha)",
                "headerFormat": "<b>{point.key}</b><br/>",
            },
            "plotOptions": {
                "pie": {
                    "innerSize": "60%",
                    "dataLabels": {
                        "enabled": True,
                        "overflow": "justify",
                        "format": "{point.name} - {point.percentage:.2f}%",
                        "style": {
                            "textOverflow": "clip",
                            "width": "100px",
                        },
                    },
                }
            },
        }


class ArtifUsagePieChartExport(ArtifByUsagePieChart):
    @property
    def param(self):
        return super().param | {
            "credits": OCSGE_CREDITS,
            "title": {
                "text": export_title(
                    self.title, ocsge_territory(self.land, self.params.get("departement")), self.period_label
                )
            },
            "subtitle": {"text": ""},
            "legend": {
                **super().param["legend"],
                "navigation": LEGEND_NAVIGATION_EXPORT,
            },
            "plotOptions": {
                **super().param["plotOptions"],
                "pie": {
                    **super().param["plotOptions"]["pie"],
                    "dataLabels": {
                        **super().param["plotOptions"]["pie"]["dataLabels"],
                        "format": "<b>{key}</b><br/>{point.y:,.1f} ha ({point.percentage:.1f}%)",
                    },
                },
            },
        }
