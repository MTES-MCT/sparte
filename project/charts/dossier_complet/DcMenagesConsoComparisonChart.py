from project.charts.periods import conso_period_short, export_title
from public_data.models import LandDcMenages

from .DcConsoComparisonBubbleChart import DcConsoComparisonBubbleChart


class DcMenagesConsoComparisonChart(DcConsoComparisonBubbleChart):
    indicator_model = LandDcMenages
    indicator_name = "Évolution du nombre de ménages"
    conso_field = "habitat"
    conso_subject = "Consommation d'ENAF pour l'habitat"
    start_field_11 = "menages_11"
    end_field_16 = "menages_16"
    start_field_16 = "menages_16"
    end_field_22 = "menages_22"
    x_axis_label = "Évolution du nombre de ménages (%)"


class DcMenagesConsoComparisonChartExport(DcMenagesConsoComparisonChart):
    @property
    def param(self):
        return super().param | {
            "title": {
                "text": export_title(
                    self.title_subject,
                    self.compared_territories_label,
                    conso_period_short(self.params["start_date"], self.params["end_date"]),
                )
            },
            "subtitle": {"text": ""},
        }
