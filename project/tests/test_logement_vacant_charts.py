"""Tests for LogementVacant charts with required parameters validation."""

from unittest.mock import Mock, PropertyMock, patch

from django.test import SimpleTestCase, TestCase

from project.charts.urbanisme import (
    LogementVacantMapAbsolute,
    LogementVacantMapPercent,
    LogementVacantMapPrive,
    LogementVacantMapSocial,
    LogementVacantTauxProgressionChart,
)
from project.charts.urbanisme.LogementVacantMap import LogementVacantMapBase
from public_data.models import LandModel
from utils.schema import init_unmanaged_schema_for_tests


class BaseLogementVacantChartTestCase(TestCase):
    """Base test case with common setup for logement vacant chart tests."""

    def setUp(self):
        """Set up mock land and params for tests."""
        super().setUp()
        init_unmanaged_schema_for_tests()

        self.mock_land = Mock(spec=LandModel)
        self.mock_land.land_id = "69123"
        self.mock_land.land_type = "COMM"
        self.mock_land.name = "Lyon 3e"
        self.mock_land.official_id = "69123"

        self.params = {
            "start_date": "2019",
            "end_date": "2023",
        }


class LogementVacantTauxProgressionChartTest(BaseLogementVacantChartTestCase):
    """Tests for LogementVacantTauxProgressionChart."""

    @patch("public_data.domain.containers.PublicDataContainer.logement_vacant_progression_service")
    def test_chart_initialization_with_valid_params(self, mock_service):
        """Test that chart initializes with valid land and params."""
        mock_progression = Mock()
        mock_progression.logement_vacant = []
        mock_service.return_value.get_by_land.return_value = mock_progression

        chart = LogementVacantTauxProgressionChart(land=self.mock_land, params=self.params)

        self.assertEqual(chart.land, self.mock_land)
        self.assertEqual(chart.params, self.params)

    def test_chart_initialization_missing_start_date(self):
        """Test that chart raises ValueError when start_date is missing."""
        params = {"end_date": "2023"}

        with self.assertRaises(ValueError) as context:
            LogementVacantTauxProgressionChart(land=self.mock_land, params=params)

        self.assertIn("Missing required parameters: start_date", str(context.exception))

    def test_chart_initialization_missing_end_date(self):
        """Test that chart raises ValueError when end_date is missing."""
        params = {"start_date": "2019"}

        with self.assertRaises(ValueError) as context:
            LogementVacantTauxProgressionChart(land=self.mock_land, params=params)

        self.assertIn("Missing required parameters: end_date", str(context.exception))

    def test_chart_initialization_missing_both_params(self):
        """Test that chart raises ValueError when both required params are missing."""
        params = {}

        with self.assertRaises(ValueError) as context:
            LogementVacantTauxProgressionChart(land=self.mock_land, params=params)

        self.assertIn("Missing required parameters", str(context.exception))
        self.assertIn("start_date", str(context.exception))
        self.assertIn("end_date", str(context.exception))


class LogementVacantSansSuiviAnnuelLovacTest(SimpleTestCase):
    """Sans base de données (services simulés).

    Zéro Logement Vacant : « L'évolution de la vacance d'une année sur l'autre est difficilement
    réalisable en raison de ruptures statistiques entre les derniers millésimes » de LOVAC.
    Aucun graphique ne doit donc présenter le parc privé année par année ; seul le parc des
    bailleurs sociaux (RPLS), que cette phrase ne concerne pas, garde une série annuelle.
    https://zerologementvacant.beta.gouv.fr/blog-et-actualites/combien-logements-vacants-france/
    """

    params = {"start_date": "2020", "end_date": "2024"}

    def setUp(self):
        self.land = Mock(spec=LandModel)
        self.land.name = "Ain"
        self.land.has_logements_vacants_social = True

        patcher = patch("public_data.domain.containers.PublicDataContainer.logement_vacant_progression_service")
        self.addCleanup(patcher.stop)
        patcher.start().return_value.get_by_land.return_value = Mock(
            logement_vacant=[
                Mock(logements_vacants_parc_prive_percent=prive, logements_vacants_parc_social_percent=social)
                for prive, social in [(4.11, 1.37), (4.18, 2.11), (4.02, 1.83), (4.0, 1.2), (3.7, 1.13)]
            ]
        )

    def test_annual_chart_only_follows_social_housing(self):
        chart = LogementVacantTauxProgressionChart(land=self.land, params=self.params)

        self.assertEqual(
            [serie["name"] for serie in chart.chart["series"]],
            ["Taux de vacance de plus de 3 mois dans le parc des bailleurs sociaux"],
        )
        self.assertEqual(chart.chart["series"][0]["data"], [1.37, 2.11, 1.83, 1.2, 1.13])
        self.assertIn("bailleurs sociaux", chart.chart["title"]["text"])

    def test_annual_table_has_no_private_housing_row(self):
        table = LogementVacantTauxProgressionChart(land=self.land, params=self.params).data_table

        self.assertEqual(table["headers"], ["Année", "2020", "2021", "2022", "2023", "2024"])
        self.assertEqual(len(table["rows"]), 1)
        self.assertNotIn("parc privé", table["rows"][0]["data"][0])

    def test_annual_chart_is_empty_without_social_housing_data(self):
        self.land.has_logements_vacants_social = False

        chart = LogementVacantTauxProgressionChart(land=self.land, params=self.params)

        self.assertEqual(chart.chart["series"], [])
        self.assertEqual(chart.data_table["rows"], [])

    def test_maps_name_the_vintage_they_show(self):
        fake_map = Mock(params={"child_land_type": "COMM"}, actual_year=2024, logement_vacant_data=[])
        fake_map.lands.values_list.return_value = []

        headers = LogementVacantMapBase.data_table.fget(fake_map)["headers"]

        self.assertIn("Taux de logements vacants actionnables (%) – millésime 2024", headers)
        self.assertIn("Logements vacants actionnables – millésime 2024", headers)


class LogementVacantMapLabelsTest(SimpleTestCase):
    """Libellés des cartes, sans base de données.

    Les cartes additionnent deux parcs comptés selon deux durées de vacance : plus de 2 ans dans le
    parc privé (LOVAC, comme Zéro Logement Vacant), plus de 3 mois dans le
    parc social (RPLS). Légendes, infobulles et tableaux doivent donner la durée de chaque parc.
    """

    def build_options(self, chart_class, child_land_type="COMM", logement_vacant_data=()):
        land = Mock(spec=LandModel)
        land.land_id = "01"
        land.land_type = "DEPART"
        land.name = "Ain"

        with patch("project.charts.urbanisme.LogementVacantMap.LandGeoJSON.for_parent", return_value={}):
            with patch.object(LogementVacantMapBase, "logement_vacant_data", new_callable=PropertyMock) as data:
                with patch.object(LogementVacantMapBase, "actual_year", new_callable=PropertyMock) as year:
                    with patch.object(LogementVacantMapBase, "lands", new_callable=PropertyMock) as lands:
                        data.return_value = list(logement_vacant_data)
                        year.return_value = 2024
                        lands.return_value.values_list.return_value = [("200069193", "CC de la Dombes")]
                        return chart_class(
                            land=land, params={"child_land_type": child_land_type, "end_date": "2024"}
                        ).chart

    def test_table_headers_give_the_vacancy_duration_of_each_stock(self):
        fake_map = Mock(params={"child_land_type": "COMM"}, actual_year=2024, logement_vacant_data=[])
        fake_map.lands.values_list.return_value = []

        headers = LogementVacantMapBase.data_table.fget(fake_map)["headers"]

        self.assertIn("Logements vacants de plus de 2 ans dans le parc privé", headers)
        self.assertIn("Logements vacants de plus de 3 mois dans le parc des bailleurs sociaux", headers)

    def test_rate_map_tooltip_gives_the_vacancy_duration_of_each_stock(self):
        options = self.build_options(LogementVacantMapPercent)

        self.assertEqual(options["title"]["text"], "Taux de logements vacants actionnables des communes")
        self.assertEqual(options["subtitle"]["text"], "Ain, 2024")
        tooltip = options["series"][0]["tooltip"]["pointFormat"]
        self.assertIn("Parc privé (plus de 2 ans)", tooltip)
        self.assertIn("Parc social (plus de 3 mois)", tooltip)

    def test_count_map_legend_gives_the_vacancy_duration_of_each_stock(self):
        options = self.build_options(LogementVacantMapAbsolute)

        self.assertEqual(options["title"]["text"], "Nombre de logements vacants des communes")
        self.assertEqual(options["subtitle"]["text"], "Ain, 2024")
        legend = [serie["name"] for serie in options["series"]]
        self.assertIn("Parc privé (plus de 2 ans)", legend)
        self.assertIn("Parc social (plus de 3 mois)", legend)

    def test_private_and_social_maps_add_count_bubbles_and_say_they_are_actionable(self):
        point = {
            "land_id": "200069193",
            "secretise": False,
            "logements_vacants_parc_prive_percent": 2.1,
            "logements_vacants_parc_social_percent": 0.0,
            "logements_vacants_parc_prive": 120,
            "logements_vacants_parc_social": 0,
        }
        for chart_class, title, count in [
            (LogementVacantMapPrive, "Logements vacants actionnables du parc privé des communes", 120),
            (LogementVacantMapSocial, "Logements vacants actionnables du parc social des communes", 0),
        ]:
            with self.subTest(chart_class=chart_class.__name__):
                options = self.build_options(chart_class, logement_vacant_data=[point])

                self.assertEqual(options["title"]["text"], title)
                bubbles = [serie for serie in options["series"] if serie.get("type") == "mapbubble"]
                self.assertEqual(len(bubbles), 1)
                # Le nombre seul, sans aplat du taux.
                self.assertNotIn("colorAxis", options)
                self.assertNotIn("colorKey", options["series"][0])
                # Pas de cercle pour un territoire sans logement vacant.
                self.assertEqual([d["z"] for d in bubbles[0]["data"]], [count] if count else [])

    def test_titles_do_not_pluralize_acronyms(self):
        """« des EPCI », « des SCoT » : un sigle ne prend pas de « s »."""
        for child_land_type, expected in [
            ("EPCI", "des EPCI"),
            ("SCOT", "des SCoT"),
            ("DEPART", "des départements"),
        ]:
            with self.subTest(child_land_type=child_land_type):
                options = self.build_options(LogementVacantMapPercent, child_land_type=child_land_type)

                self.assertTrue(options["title"]["text"].endswith(expected))

    def test_tooltips_and_table_are_written_the_french_way(self):
        """Virgule décimale et espaces insécables : Highcharts et Python écriraient « 2.86 » et « 1,234 »."""
        point = {
            "land_id": "200069193",
            "logements_vacants_parc_general": 1234,
            "logements_vacants_parc_general_percent": 2.857,
            "logements_vacants_parc_prive": 1200,
            "logements_vacants_parc_social": 34,
            "taux_label": "2,86",
            "total_label": "1\u202f234",
            "prive_label": "1\u202f200",
            "social_label": "34",
            "secretise": False,
        }

        rate_map = self.build_options(LogementVacantMapPercent, child_land_type="EPCI", logement_vacant_data=[point])
        self.assertIn("{point.taux_label}\u00a0%", rate_map["series"][0]["tooltip"]["pointFormat"])

        count_map = self.build_options(LogementVacantMapAbsolute, child_land_type="EPCI", logement_vacant_data=[point])
        pie = count_map["_pieSeries"][0]
        self.assertIn("1\u202f234", pie["tooltip"]["headerFormat"])
        self.assertIn("{point.part_label}\u00a0%", pie["tooltip"]["pointFormat"])
        self.assertEqual(
            [(s["y_label"], s["part_label"]) for s in pie["data"]], [("1\u202f200", "97,2"), ("34", "2,8")]
        )

        fake_map = Mock(params={"child_land_type": "EPCI"}, actual_year=2024, logement_vacant_data=[point])
        fake_map.lands.values_list.return_value = [("200069193", "CC de la Dombes")]
        table = LogementVacantMapBase.data_table.fget(fake_map)
        self.assertFalse(table["formatCells"])
        self.assertEqual(table["rows"][0]["name"], "200069193")
        self.assertEqual(table["rows"][0]["data"], ["CC de la Dombes", "2,86", "1\u202f234", "1\u202f200", "34"])
