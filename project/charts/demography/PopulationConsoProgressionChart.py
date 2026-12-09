from project.charts.base_project_chart import DiagnosticChart
from project.charts.mixins.NationalMapChartMixin import (
    IN_HECTARES,
    NationalMapChartMixin,
    period_range,
)
from project.charts.periods import chart_subtitle, conso_period_short
from public_data.domain.containers import PublicDataContainer

CENSUS_YEARS = {2011, 2016, 2022}


class PopulationConsoProgressionChart(DiagnosticChart):
    required_params = ["start_date", "end_date"]
    name = "population conso progression"

    @property
    def data(self):
        """Get population and consumption data for the land."""
        land_population = PublicDataContainer.population_progression_service().get_by_land(
            land=self.land,
            start_date=int(self.params["start_date"]),
            end_date=int(self.params["end_date"]),
        )

        progression_consommation = (
            PublicDataContainer.consommation_progression_service()
            .get_by_land(
                land=self.land,
                start_date=int(self.params["start_date"]),
                end_date=int(self.params["end_date"]),
            )
            .consommation
        )

        return {
            "population": land_population.population,
            "consommation": progression_consommation,
        }

    @property
    def population_census_data(self):
        """Return population values only for census years, None for others."""
        start = int(self.params["start_date"])
        end = int(self.params["end_date"])
        pop_by_year = {
            year_data.year: year_data.population
            for year_data in self.data["population"]
            if not year_data.population_calculated
        }
        return [pop_by_year.get(year) if year in CENSUS_YEARS else None for year in range(start, end + 1)]

    @property
    def census_note(self):
        """La courbe de population ne relie que les recensements de la période (2011, 2016, 2022) : elle s'arrête
        avant la fin de la période de consommation, d'où une ligne du sous-titre qui donne ses propres années."""
        start = int(self.params["start_date"])
        years = [start + offset for offset, population in enumerate(self.population_census_data) if population]
        if not years:
            return None
        if len(years) == 1:
            return f"Population : recensement de {years[0]}"
        return f"Population : recensements de {', '.join(map(str, years[:-1]))} et {years[-1]}"

    @property
    def progression_consommation_dict(self):
        return {
            "total": [round(year.total, 2) for year in self.data["consommation"]],
            "habitat": [round(year.habitat, 2) for year in self.data["consommation"]],
        }

    @property
    def series(self):
        progression_consommation = self.progression_consommation_dict

        return [
            {
                "name": "Consommation d'ENAF totale",
                "type": "column",
                "yAxis": 1,
                "data": progression_consommation["total"],
                "tooltip": {"valueSuffix": " ha"},
                "color": "#CFD1E5",
                "id": "main",
            },
            {
                "name": "Consommation d'ENAF pour l'habitat",
                "type": "column",
                "yAxis": 1,
                "data": progression_consommation["habitat"],
                "tooltip": {"valueSuffix": " ha"},
                "color": "#6a6af4",
                "linkTo": "main",
            },
            {
                "name": "Population",
                "type": "spline",
                "data": self.population_census_data,
                "tooltip": {"valueSuffix": " hab"},
                "color": "#fa4b42",
                "connectNulls": True,
            },
        ]

    @property
    def param(self):
        return super().param | {
            "title": {"text": "Évolution de la consommation d'ENAF et de la population"},
            "subtitle": chart_subtitle(
                self.land.name,
                conso_period_short(self.params["start_date"], self.params["end_date"]),
                note=self.census_note,
            ),
            "credits": {"enabled": False},
            "plotOptions": {"series": {"grouping": False, "borderWidth": 0}},
            "xAxis": [
                {
                    "categories": [
                        str(year) for year in range(int(self.params["start_date"]), int(self.params["end_date"]) + 1)
                    ]
                }
            ],
            "yAxis": [
                {
                    "title": {"text": "Population totale (hab)", "style": {"color": "#fa4b42"}},
                    "labels": {"style": {"color": "#fa4b42"}},
                    "opposite": True,
                },
                {
                    "labels": {"style": {"color": "#6a6af4"}},
                    "title": {"text": "Consommation d'ENAF (ha)", "style": {"color": "#6a6af4"}},
                },
            ],
            "legend": {
                **super().param["legend"],
                "layout": "horizontal",
                "align": "center",
                "verticalAlign": "bottom",
            },
            "tooltip": {"shared": True},
            "series": self.series,
        }

    def _format_number(self, value):
        return f"{value:,.0f}" if value is not None else "-"

    def _format_consumption(self, value):
        return f"{value:.2f}" if value is not None else "-"

    def _get_value(self, data_list, index):
        return data_list[index] if index < len(data_list) else None

    @property
    def data_table(self):
        years = list(range(int(self.params["start_date"]), int(self.params["end_date"]) + 1))
        progression_consommation = self.progression_consommation_dict
        population_data = self.population_census_data

        headers = [
            "Année",
            "Population",
            "Consommation d'ENAF totale (ha)",
            "Consommation d'ENAF pour l'habitat (ha)",
        ]

        rows = []
        for i, year in enumerate(years):
            rows.append(
                {
                    "name": "",
                    "data": [
                        str(year),
                        self._format_number(self._get_value(population_data, i)),
                        self._format_consumption(self._get_value(progression_consommation["total"], i)),
                        self._format_consumption(self._get_value(progression_consommation["habitat"], i)),
                    ],
                }
            )

        return {
            "headers": headers,
            "rows": rows,
            "boldFirstColumn": True,
        }


class PopulationConsoProgressionChartNationalMap(NationalMapChartMixin, PopulationConsoProgressionChart):
    """Graphique complémentaire de la carte nationale : seuls le titre et le sous-titre changent."""

    national_map_title = "Consommation d'ENAF et population, par année"

    @property
    def national_map_period(self):
        return period_range(self.params["start_date"], self.params["end_date"])

    @property
    def national_map_subtitle(self):
        return f"{IN_HECTARES} par année et en nombre d'habitants aux recensements"
