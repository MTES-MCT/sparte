"""Carte de la part des logements vacants des territoires enfants d'après le recensement (INSEE)."""

from unittest.mock import Mock, PropertyMock, patch

from django.test import SimpleTestCase

from project.charts.dossier_complet import DcLogementVacantMap
from public_data.models import LandModel


def build_map(rows, child_land_type="COMM", year=None):
    """rows : {land_id: (nom, logements vacants, ensemble des logements)}."""
    land = Mock(spec=LandModel)
    land.land_type = "EPCI"
    land.land_id = "200046977"
    land.name = "Métropole de Lyon"

    dc_data = {
        land_id: Mock(
            logements_vacants_22=vacants,
            logements_22=logements,
            logements_vacants_11=vacants and vacants // 2,
            logements_11=logements,
        )
        for land_id, (_, vacants, logements) in rows.items()
    }
    lands = Mock()
    lands.values_list.return_value = [(land_id, name) for land_id, (name, _, _) in rows.items()]

    with patch.object(DcLogementVacantMap, "dc_data", new_callable=PropertyMock, return_value=dc_data), patch.object(
        DcLogementVacantMap, "lands", new_callable=PropertyMock, return_value=lands
    ), patch("project.charts.dossier_complet.DcInseeMap.LandGeoJSON"):
        params = {"child_land_type": child_land_type} | ({"year": year} if year else {})
        chart = DcLogementVacantMap(land=land, params=params)
        return chart.data, chart.data_table, chart.chart


class DcLogementVacantMapTest(SimpleTestCase):
    def test_counts_of_lyon_are_halved_and_its_share_unchanged(self):
        """Commune et arrondissements sont additionnés dans les données chargées de Lyon."""
        data, table, _ = build_map({"69123": ("Lyon", 56922, 637224)})

        self.assertEqual(data, [{"land_id": "69123", "part": 8.9, "part_label": "8,9", "vacants_label": "28 461"}])
        self.assertEqual(table["rows"][0]["data"], ["Lyon", "8,9", "28 461", "318 612"])

    def test_territory_without_vacant_dwelling_is_shown_at_zero(self):
        data, table, _ = build_map({"69279": ("Sathonay-Village", 0, 1200)})

        self.assertEqual(data[0]["part"], 0.0)
        self.assertEqual(table["rows"][0]["data"], ["Sathonay-Village", "0,0", "0", "1 200"])

    def test_territory_without_census_is_left_out_of_the_map(self):
        data, table, _ = build_map({"69999": ("Inconnue", None, None)})

        self.assertEqual(data, [])
        self.assertEqual(table["rows"][0]["data"], ["Inconnue", "-", "-", "-"])

    def test_year_can_be_chosen_among_the_census_vintages(self):
        data, _, options = build_map({"01001": ("Commune", 100, 1000)}, year="2011")

        self.assertEqual(data[0]["part"], 5.0)
        self.assertEqual(options["subtitle"]["text"], "Métropole de Lyon, 2011")

    def test_unknown_year_falls_back_to_the_latest_census(self):
        data, _, options = build_map({"01001": ("Commune", 100, 1000)}, year="2019")

        self.assertEqual(data[0]["part"], 10.0)
        self.assertEqual(options["subtitle"]["text"], "Métropole de Lyon, 2022")

    def test_color_scale_is_the_one_of_the_latest_census_whatever_the_year(self):
        rows = {"01001": ("A", 100, 1000), "01002": ("B", 200, 1000)}

        _, _, latest = build_map(rows)
        _, _, older = build_map(rows, year="2011")

        self.assertEqual((latest["colorAxis"]["min"], latest["colorAxis"]["max"]), (10.0, 20.0))
        self.assertEqual((older["colorAxis"]["min"], older["colorAxis"]["max"]), (10.0, 20.0))
