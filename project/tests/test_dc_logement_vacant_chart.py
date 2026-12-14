"""Graphique des logements vacants d'après le recensement (INSEE), sans base de données.

D'après Zéro Logement Vacant, le recensement permet « d'analyser l'évolution de la vacance dans le
temps long », avec des précautions qui dépendent de la taille des communes : enquête portant sur
toute la population en dessous de 10 000 habitants, échantillon au-dessus.
https://zerologementvacant.beta.gouv.fr/blog-et-actualites/combien-logements-vacants-france/
"""
from unittest.mock import Mock, PropertyMock, patch

from django.test import SimpleTestCase

from project.charts.dossier_complet import DcLogementVacantChart
from public_data.models import LandModel


def build_chart(
    land_type="DEPART",
    land_id="01",
    name="Ain",
    logements=(284439, 308491, 334271),
    vacants=(20632, 24355, 26280),
    populations=(603827, 638425, 671289),
    has_logement=True,
    has_population=True,
):
    land = Mock(spec=LandModel)
    land.land_type = land_type
    land.land_id = land_id
    land.name = name

    logement = (
        Mock(
            logements_11=logements[0],
            logements_16=logements[1],
            logements_22=logements[2],
            logements_vacants_11=vacants[0],
            logements_vacants_16=vacants[1],
            logements_vacants_22=vacants[2],
        )
        if has_logement
        else None
    )
    population = (
        Mock(population_11=populations[0], population_16=populations[1], population_22=populations[2])
        if has_population
        else None
    )

    with patch.object(DcLogementVacantChart, "logement", new_callable=PropertyMock, return_value=logement):
        with patch.object(DcLogementVacantChart, "population", new_callable=PropertyMock, return_value=population):
            chart = DcLogementVacantChart(land=land, params={})
            return chart.chart, chart.data_table


class DcLogementVacantChartTest(SimpleTestCase):
    def test_shows_the_share_of_vacant_dwellings_at_the_loaded_census_vintages(self):
        options, _ = build_chart()

        self.assertEqual(options["xAxis"]["categories"], ["2011", "2016", "2022"])
        self.assertEqual(options["series"][0]["data"], [7.3, 7.9, 7.9])
        self.assertEqual(options["subtitle"]["text"], "Ain, recensements de 2011, 2016 et 2022")

    def test_names_the_census_and_never_mixes_it_with_lovac(self):
        options, table = build_chart()

        self.assertEqual(len(options["series"]), 1)
        self.assertEqual(
            options["series"][0]["name"], "Part des logements vacants d'après le recensement de la population (INSEE)"
        )
        self.assertIn("INSEE", options["credits"]["text"])
        texts = " ".join([options["title"]["text"], options["series"][0]["name"], *table["headers"]]).lower()
        self.assertNotIn("lovac", texts)
        self.assertNotIn("structurelle", texts)

    def test_table_gives_the_census_counts_in_french_notation(self):
        _, table = build_chart()

        self.assertEqual(
            table["headers"],
            ["Recensement", "Logements vacants", "Ensemble des logements", "Part des logements vacants (%)"],
        )
        self.assertEqual(table["rows"][2]["data"], ["2022", "26\u202f280", "334\u202f271", "7,9"])
        # Le tableau affiche ces cellules telles quelles : un effectif de 13 ne devient pas \u00ab 13,00 \u00bb.
        self.assertFalse(table["formatCells"])

    def test_scale_small_commune_is_surveyed_exhaustively(self):
        options, _ = build_chart(land_type="COMM", land_id="01001", populations=(780, 767, 859))

        self.assertEqual(options["custom"]["echelle"], "commune_moins_de_10000")

    def test_scale_large_commune_is_surveyed_by_sample(self):
        options, _ = build_chart(land_type="COMM", land_id="01053", populations=(39900, 41400, 43000))

        self.assertEqual(options["custom"]["echelle"], "commune_plus_de_10000")

    def test_scale_commune_that_crossed_the_threshold(self):
        options, _ = build_chart(land_type="COMM", land_id="01004", populations=(9700, 10200, 10900))

        self.assertEqual(options["custom"]["echelle"], "commune_seuil_franchi")

    def test_scale_commune_without_population(self):
        options, _ = build_chart(land_type="COMM", land_id="01001", has_population=False)

        self.assertEqual(options["custom"]["echelle"], "commune_population_inconnue")

    def test_scale_groupings_of_communes(self):
        for land_type in ["EPCI", "SCOT", "DEPART", "REGION", "CUSTOM"]:
            with self.subTest(land_type=land_type):
                options, _ = build_chart(land_type=land_type)

                self.assertEqual(options["custom"]["echelle"], "regroupement_de_communes")

    def test_counts_are_halved_for_communes_whose_loaded_counts_are_doubled(self):
        """Paris, Lyon et Marseille : commune et arrondissements sont additionnés dans les données chargées."""
        for land_id in ["75056", "69123", "13055"]:
            with self.subTest(land_id=land_id):
                options, table = build_chart(
                    land_type="COMM",
                    land_id=land_id,
                    logements=(559085, 598577, 637225),
                    vacants=(49644, 48917, 56922),
                    populations=(982536, 1031390, 1041548),
                )

                self.assertEqual(options["series"][0]["data"], [8.9, 8.2, 8.9])
                self.assertEqual(options["custom"]["dernier_recensement"]["vacants"], 28461)
                self.assertEqual(table["rows"][2]["data"], ["2022", "28\u202f461", "318\u202f612", "8,9"])
                self.assertEqual(options["custom"]["echelle"], "commune_plus_de_10000")

    def test_missing_vintage_is_left_empty(self):
        options, table = build_chart(logements=(None, 308491, 334271), vacants=(None, 24355, 26280))

        self.assertEqual(options["series"][0]["data"], [None, 7.9, 7.9])
        self.assertEqual(table["rows"][0]["data"], ["2011", "-", "-", "-"])

    def test_no_chart_without_census_data(self):
        options, table = build_chart(land_type="NATION", land_id="NATION", has_logement=False, has_population=False)

        self.assertEqual(options["series"], [])
        self.assertFalse(options["custom"]["has_data"])
        self.assertIsNone(table)
