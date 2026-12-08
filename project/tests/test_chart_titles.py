"""Titres et sous-titres des graphiques : règles de rédaction, sans base de données.

Les graphiques sont construits sans passer par leur __init__ (qui calcule toutes les données) :
seules les propriétés de titre sont évaluées, sur un territoire factice.
"""
from types import SimpleNamespace
from unittest.mock import PropertyMock, patch

from django.test import SimpleTestCase

from highcharts.charts import Chart
from project.charts.artificialisation.ArtifByCouverturePieChart import (
    ArtifByCouverturePieChart,
    ArtifByCouverturePieChartExport,
)
from project.charts.artificialisation.ArtifFluxByUsage import ArtifFluxByUsage
from project.charts.artificialisation.ArtifMap import ArtifMap
from project.charts.artificialisation.ArtifNetFluxChart import ArtifNetFluxChart
from project.charts.consommation.AnnualConsoComparisonChart import (
    AnnualConsoComparisonChart,
)
from project.charts.consommation.ComparisonMap import ComparisonMap
from project.charts.consommation.ConsoMap import ConsoMapRelative
from project.charts.demography.PopulationConsoProgressionChart import (
    PopulationConsoProgressionChart,
)
from project.charts.dossier_complet.DcEmploiConsoComparisonChart import (
    DcEmploiConsoComparisonChart,
)
from project.charts.dossier_complet.DcMenagesConsoComparisonChart import (
    DcMenagesConsoComparisonChart,
)
from project.charts.dossier_complet.DcPopulationConsoMap import DcPopulationConsoMap
from project.charts.impermeabilisation.ImperNetFluxChart import ImperNetFluxChart
from project.charts.ObjectiveChart import ObjectiveChart, ObjectiveChartExport
from project.charts.ocsge_titles import OcsgeTitleMixin
from project.charts.periods import (
    NBSP,
    compared_territories,
    conso_period_short,
    export_title,
    first_january,
    land_type_plural,
    ocsge_territory,
    ocsge_years,
)
from project.charts.urbanisme.FricheTypeChart import FricheTypeChart
from project.charts.urbanisme.LogementVacantMap import LogementVacantMapPercent
from public_data.models import AdminRef


def millesime(index, year, departement, name):
    return {"index": index, "year": year, "departement": departement, "departement_name": name}


# Cap Atlantique : deux départements aux millésimes décalés.
CAP_ATLANTIQUE = SimpleNamespace(
    name="CA de la Presqu'île de Guérande Atlantique (Cap Atlantique)",
    land_id="244400610",
    land_type=AdminRef.EPCI,
    is_interdepartemental=True,
    millesimes=[
        millesime(1, 2019, "44", "Loire-Atlantique"),
        millesime(2, 2022, "44", "Loire-Atlantique"),
        millesime(1, 2017, "56", "Morbihan"),
        millesime(2, 2020, "56", "Morbihan"),
    ],
)
# Beaune : deux départements aux mêmes années.
BEAUNE = SimpleNamespace(
    name="CA Beaune, Côte et Sud",
    is_interdepartemental=True,
    millesimes=[
        millesime(1, 2020, "21", "Côte-d'Or"),
        millesime(2, 2023, "21", "Côte-d'Or"),
        millesime(1, 2020, "71", "Saône-et-Loire"),
        millesime(2, 2023, "71", "Saône-et-Loire"),
    ],
)
# Département d'un seul tenant, dont certains EPCI débordent sur un département voisin.
ALPES_DE_HAUTE_PROVENCE = SimpleNamespace(
    name="Alpes-de-Haute-Provence",
    land_id="04",
    land_type=AdminRef.DEPARTEMENT,
    is_interdepartemental=False,
    millesimes=[
        millesime(1, 2018, "04", "Alpes-de-Haute-Provence"),
        millesime(2, 2021, "04", "Alpes-de-Haute-Provence"),
    ],
)
LES_SABLES = SimpleNamespace(name="Les Sables-d'Olonne", land_id="85194", land_type=AdminRef.COMMUNE, millesimes=[])


def bare(chart_class, land, params, **cached):
    """Instance d'un graphique sans calcul de ses données ; `cached` remplit ses cached_property."""
    chart = chart_class.__new__(chart_class)
    chart.land = land
    chart.params = params
    chart.user = None
    chart.__dict__.update(cached)
    return chart


class PeriodLabelTest(SimpleTestCase):
    def test_dates_ne_se_coupent_pas(self):
        self.assertEqual(first_january(2025), f"1er{NBSP}janv.{NBSP}2025")
        period = conso_period_short(2011, 2024)
        self.assertEqual(period, f"1er{NBSP}janv.{NBSP}2011{NBSP}– 1er{NBSP}janv.{NBSP}2025")
        # Highcharts ne revient à la ligne que sur une espace ordinaire : la seule est après le tiret.
        self.assertEqual(period.split(" "), [f"1er{NBSP}janv.{NBSP}2011{NBSP}–", f"1er{NBSP}janv.{NBSP}2025"])

    def test_titre_export_sans_preposition_collee_au_nom(self):
        for name in ["Les Sables-d'Olonne", "Alpes-de-Haute-Provence", "La Réunion"]:
            title = export_title("Consommation d'ENAF", name, "1er janv. 2011 – 1er janv. 2025", "en ha")
            self.assertEqual(title, f"Consommation d'ENAF – {name} (1er janv. 2011 – 1er janv. 2025, en ha)")
            self.assertNotIn(f" à {name}", title)
            self.assertNotIn(f" de {name}", title)
        self.assertEqual(export_title("Sujet", "Lyon"), "Sujet – Lyon")

    def test_territoires_de_comparaison_seulement_s_il_y_en_a(self):
        self.assertEqual(compared_territories("La Réunion", ["974"]), "La Réunion")
        self.assertEqual(compared_territories("Lyon", ["69123", "69266"]), "Lyon et territoires de comparaison")

    def test_pluriels_des_types_de_territoire(self):
        self.assertEqual(land_type_plural(AdminRef.EPCI), "EPCI")
        self.assertEqual(land_type_plural(AdminRef.SCOT), "SCoT")
        self.assertEqual(land_type_plural(AdminRef.COMMUNE), "communes")
        self.assertEqual(land_type_plural(AdminRef.DEPARTEMENT), "départements")
        self.assertEqual(land_type_plural(AdminRef.REGION), "régions")


class OcsgeYearsTest(SimpleTestCase):
    def test_un_departement(self):
        self.assertEqual(ocsge_years(ALPES_DE_HAUTE_PROVENCE, 1, 2), f"2018{NBSP}– 2021")
        self.assertEqual(ocsge_years(ALPES_DE_HAUTE_PROVENCE, "2"), "2021")

    def test_departements_aux_memes_annees(self):
        self.assertEqual(ocsge_years(BEAUNE, 1, 2), f"2020{NBSP}– 2023")

    def test_departements_aux_annees_decalees(self):
        self.assertEqual(
            ocsge_years(CAP_ATLANTIQUE, 1, 2), f"2017{NBSP}– 2020 ou 2019{NBSP}– 2022 selon le département"
        )
        self.assertEqual(ocsge_years(CAP_ATLANTIQUE, 2), "2020 ou 2022 selon le département")

    def test_filtre_sur_un_departement(self):
        self.assertEqual(ocsge_years(CAP_ATLANTIQUE, 1, 2, departement="56"), f"2017{NBSP}– 2020")
        self.assertEqual(
            ocsge_territory(CAP_ATLANTIQUE, "56"),
            "CA de la Presqu'île de Guérande Atlantique (Cap Atlantique) (partie Morbihan)",
        )
        self.assertEqual(ocsge_territory(CAP_ATLANTIQUE), CAP_ATLANTIQUE.name)

    def test_sans_millesime(self):
        self.assertEqual(ocsge_years(LES_SABLES, 1, 2), "")


class OcsgeChartTitlesTest(SimpleTestCase):
    def test_flux_net_sans_numero_de_millesime(self):
        chart = bare(ArtifNetFluxChart, CAP_ATLANTIQUE, {"millesime_old_index": 1, "millesime_new_index": 2})
        with patch.object(ArtifNetFluxChart, "series", new_callable=PropertyMock, return_value=None):
            param = chart.param
        self.assertEqual(param["title"]["text"], "Artificialisation nette")
        self.assertEqual(
            param["subtitle"]["text"],
            f"{CAP_ATLANTIQUE.name}, 2017{NBSP}– 2020 ou 2019{NBSP}– 2022 selon le département",
        )
        self.assertNotIn("millésime", param["subtitle"]["text"])

    def test_flux_par_usage(self):
        chart = bare(ArtifFluxByUsage, ALPES_DE_HAUTE_PROVENCE, {"millesime_new_index": 2})
        self.assertEqual(chart.title, "Artificialisation par usage")
        self.assertEqual(chart.period_label, f"2018{NBSP}– 2021")

    def test_camembert_sans_double_espace(self):
        params = {"index": 2}
        chart = bare(ArtifByCouverturePieChart, CAP_ATLANTIQUE, params, data=[])
        param = chart.param
        self.assertEqual(param["title"]["text"], "Surfaces artificialisées par couverture")
        self.assertEqual(param["subtitle"]["text"], f"{CAP_ATLANTIQUE.name}, 2020 ou 2022 selon le département")

        export = bare(ArtifByCouverturePieChartExport, LES_SABLES, params, data=[])
        title = export.param["title"]["text"]
        self.assertEqual(title, "Surfaces artificialisées par couverture – Les Sables-d'Olonne")
        self.assertNotIn("  ", title)

    def test_entetes_et_titre_d_export_filtre_sur_un_departement(self):
        params = {"millesime_old_index": 1, "millesime_new_index": 2, "departement": "56"}
        chart = bare(ImperNetFluxChart, CAP_ATLANTIQUE, params)
        self.assertEqual(
            chart.flux_headers("Imperméabilisation", "Désimperméabilisation"),
            [
                f"Imperméabilisation (ha) - 2017{NBSP}– 2020",
                f"Désimperméabilisation (ha) - 2017{NBSP}– 2020",
                f"Imperméabilisation nette (ha) - 2017{NBSP}– 2020",
            ],
        )
        self.assertEqual(
            chart.ocsge_export_title_param("en ha"),
            {
                "title": {
                    "text": f"Imperméabilisation nette – {CAP_ATLANTIQUE.name} (partie Morbihan) "
                    f"(2017{NBSP}– 2020, en ha)"
                },
                "subtitle": {"text": ""},
            },
        )

    def test_millesimes_a_definir_par_la_sous_classe(self):
        with self.assertRaises(NotImplementedError):
            bare(OcsgeTitleMixin, CAP_ATLANTIQUE, {}).period_label

    def test_carte_d_un_departement_d_un_seul_tenant(self):
        """Les années viennent du territoire affiché, même si ses EPCI débordent sur un département voisin."""
        chart = bare(
            ArtifMap, ALPES_DE_HAUTE_PROVENCE, {"child_land_type": AdminRef.EPCI, "index": 2, "previous_index": 1}
        )
        self.assertEqual(chart.title, "Artificialisation des EPCI")
        self.assertEqual(chart.period_label, f"2018{NBSP}– 2021")


class ConsoChartTitlesTest(SimpleTestCase):
    def test_trajectoire_a_un_titre_et_un_sous_titre(self):
        with patch.object(ObjectiveChart, "series", new_callable=PropertyMock, return_value=[]):
            param = bare(ObjectiveChart, LES_SABLES, {}).param
            export_param = bare(ObjectiveChartExport, LES_SABLES, {}).param
        self.assertEqual(param["title"]["text"], "Trajectoire de consommation d'ENAF")
        self.assertEqual(
            param["subtitle"]["text"], f"Les Sables-d'Olonne, 1er{NBSP}janv.{NBSP}2021{NBSP}– 1er{NBSP}janv.{NBSP}2031"
        )
        self.assertEqual(
            export_param["title"]["text"],
            "Trajectoire de consommation d'ENAF – Les Sables-d'Olonne "
            f"(1er{NBSP}janv.{NBSP}2021{NBSP}– 1er{NBSP}janv.{NBSP}2031, en ha)",
        )
        axis_titles = [axis["title"]["text"] for axis in param["yAxis"]]
        self.assertTrue(all(title.startswith("Consommation d'ENAF") for title in axis_titles))

    def test_comparaison_sans_territoire_de_comparaison(self):
        reunion = SimpleNamespace(name="La Réunion", land_id="974", land_type=AdminRef.DEPARTEMENT)
        alone = bare(AnnualConsoComparisonChart, reunion, {}, comparison_lands=[reunion])
        self.assertEqual(alone.compared_territories_label, "La Réunion")
        compared = bare(AnnualConsoComparisonChart, reunion, {}, comparison_lands=[reunion, LES_SABLES])
        self.assertEqual(compared.compared_territories_label, "La Réunion et territoires de comparaison")

    def test_echelle_de_couleur_quand_min_egale_max(self):
        self.assertEqual(ComparisonMap.color_axis_bounds([1.1998843263691485]), (0, 1.1998843263691485))
        self.assertEqual(ComparisonMap.color_axis_bounds([0, 0]), (0, 1))
        self.assertEqual(ComparisonMap.color_axis_bounds([]), (0, 1))
        self.assertEqual(ComparisonMap.color_axis_bounds([0.5, 2.0]), (0.5, 2.0))

    def test_carte_et_barres_de_comparaison_ont_des_titres_distincts(self):
        self.assertNotEqual(ComparisonMap.title, "Consommation d'ENAF")

    def test_carte_relative_nomme_la_consommation_d_espaces(self):
        chart = bare(ConsoMapRelative, LES_SABLES, {"child_land_type": AdminRef.SCOT})
        self.assertEqual(chart.title_subject, "Consommation d'ENAF relative à la surface des SCoT")

    def test_bulles_sans_unite_dans_le_titre(self):
        menages = bare(DcMenagesConsoComparisonChart, LES_SABLES, {})
        emploi = bare(DcEmploiConsoComparisonChart, LES_SABLES, {})
        self.assertEqual(
            menages.title_subject, "Consommation d'ENAF pour l'habitat au regard de l'évolution du nombre de ménages"
        )
        self.assertEqual(
            emploi.title_subject, "Consommation d'ENAF pour l'activité au regard de l'évolution de l'emploi"
        )
        self.assertEqual(menages.conso_label, "Consommation d'ENAF pour l'habitat relative à la surface (%)")

    def test_carte_bivariee(self):
        chart = bare(DcPopulationConsoMap, ALPES_DE_HAUTE_PROVENCE, {"child_land_type": AdminRef.EPCI})
        self.assertEqual(
            chart.get_chart_title(), "Rythmes annuels de consommation d'ENAF et évolution de la population des EPCI"
        )

    def test_population_tracee_jusqu_au_dernier_recensement(self):
        chart = bare(PopulationConsoProgressionChart, LES_SABLES, {"start_date": 2011, "end_date": 2024})
        census = [10, None, None, None, None, 12] + [None] * 5 + [13, None, None]
        with patch.object(
            PopulationConsoProgressionChart, "population_census_data", new_callable=PropertyMock, return_value=census
        ):
            self.assertEqual(chart.census_note, "Population : recensements de 2011, 2016 et 2022")


class OtherChartTitlesTest(SimpleTestCase):
    def test_carte_de_vacance(self):
        chart = bare(LogementVacantMapPercent, ALPES_DE_HAUTE_PROVENCE, {"child_land_type": AdminRef.SCOT})
        self.assertEqual(chart.child_land_type_plural, "SCoT")

    def test_friches_titre_complet(self):
        self.assertTrue(FricheTypeChart.title.startswith("Friches sans projet"))

    def test_regle_mobile_reduit_titre_et_legende(self):
        class Dummy(Chart):
            param = {"title": {"text": "Titre"}}

        rule = Dummy(add_series=False).chart["responsive"]["rules"][0]
        self.assertEqual(rule["condition"], {"maxWidth": 600})
        self.assertIn("fontSize", rule["chartOptions"]["title"]["style"])
        self.assertIsNone(rule["chartOptions"]["legend"]["itemWidth"])
