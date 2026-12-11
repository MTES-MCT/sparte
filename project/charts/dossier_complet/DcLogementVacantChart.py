from django.utils.functional import cached_property

from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import INSEE_CREDITS, LOGEMENT_VACANT_RECENSEMENT_COLOR
from project.charts.periods import chart_subtitle
from public_data.models import AdminRef, LandDcLogement, LandDcPopulation


def _format_effectif(value) -> str:
    """Effectif du recensement en écriture française (« 26 280 »), ou « - » s'il manque."""
    return f"{value:,.0f}".replace(",", "\u202f") if value is not None else "-"


def _format_part(value) -> str:
    """Part en pourcentage en écriture française (« 7,9 »), ou « - » si elle manque."""
    return f"{value:.1f}".replace(".", ",") if value is not None else "-"


class DcLogementVacantChart(DiagnosticChart):
    """
    Part des logements vacants d'après le recensement de la population (INSEE), aux millésimes du
    recensement chargés dans l'application : 2011, 2016 et 2022.

    Ce graphique sert à lire la tendance de long terme, jamais à compter les logements à
    remobiliser : d'après Zéro Logement Vacant, le recensement permet « d'analyser l'évolution de
    la vacance dans le temps long », mais n'est pas recommandé pour un usage opérationnel, pour
    lequel la référence est LOVAC. Les deux sources n'ont pas la même définition du logement
    vacant : elles ne doivent pas figurer dans un même graphique ni dans un même chiffre.
    https://zerologementvacant.beta.gouv.fr/blog-et-actualites/combien-logements-vacants-france/

    La clé « custom » décrit la manière dont le territoire est recensé, pour que la page affiche
    l'avertissement adapté : enquête portant sur toute la population dans les communes de moins de
    10 000 habitants, échantillon dans celles de plus de 10 000 habitants.
    """

    name = "dc logement vacant"

    SERIES_NAME = "Part des logements vacants d'après le recensement de la population (INSEE)"
    # Millésimes du recensement présents dans le dossier complet chargé : suffixe de colonne, année.
    MILLESIMES = (("11", "2011"), ("16", "2016"), ("22", "2022"))
    SEUIL_ECHANTILLON = 10_000
    # Pour Paris, Lyon et Marseille, le dossier complet chargé additionne la commune et ses
    # arrondissements : les effectifs y sont doublés. Les parts restent justes, puisque numérateur
    # et dénominateur le sont tous les deux ; les effectifs, eux, ne sont pas affichés.
    COMMUNES_AUX_EFFECTIFS_DOUBLES = ("75056", "69123", "13055")

    @cached_property
    def logement(self):
        return LandDcLogement.objects.filter(
            land_id=self.land.land_id,
            land_type=self.land.land_type,
        ).first()

    @cached_property
    def population(self):
        return LandDcPopulation.objects.filter(
            land_id=self.land.land_id,
            land_type=self.land.land_type,
        ).first()

    @cached_property
    def points(self):
        """Un point par millésime : effectifs du recensement et part des logements vacants (%)."""
        points = []
        for suffix, year in self.MILLESIMES:
            vacants = getattr(self.logement, f"logements_vacants_{suffix}", None)
            logements = getattr(self.logement, f"logements_{suffix}", None)
            part = round(vacants / logements * 100, 1) if vacants is not None and logements else None
            points.append({"year": year, "vacants": vacants, "logements": logements, "part": part})
        return points

    @property
    def has_data(self) -> bool:
        return any(point["part"] is not None for point in self.points)

    @property
    def dernier_recensement(self) -> dict | None:
        """Dernier recensement disponible, affiché en tête de la section du recensement."""
        disponibles = [point for point in self.points if point["part"] is not None]
        if not disponibles:
            return None
        dernier = disponibles[-1]
        return {
            "year": dernier["year"],
            "part": dernier["part"],
            # Effectifs doublés pour Paris, Lyon et Marseille : seule la part est fiable.
            "vacants": dernier["vacants"] if self.effectifs_affichables else None,
        }

    @property
    def effectifs_affichables(self) -> bool:
        return not (
            self.land.land_type == AdminRef.COMMUNE and self.land.land_id in self.COMMUNES_AUX_EFFECTIFS_DOUBLES
        )

    @property
    def echelle(self) -> str:
        """Manière dont le territoire est recensé, d'après sa nature et sa population."""
        if self.land.land_type != AdminRef.COMMUNE:
            return "regroupement_de_communes"

        populations = [
            population
            for suffix, _ in self.MILLESIMES
            if (population := getattr(self.population, f"population_{suffix}", None)) is not None
        ]
        if not populations:
            return "commune_population_inconnue"
        if all(population < self.SEUIL_ECHANTILLON for population in populations):
            return "commune_moins_de_10000"
        if all(population >= self.SEUIL_ECHANTILLON for population in populations):
            return "commune_plus_de_10000"
        return "commune_seuil_franchi"

    @property
    def param(self):
        custom = {
            "echelle": self.echelle,
            "millesimes": [year for _, year in self.MILLESIMES],
            "has_data": self.has_data,
            "dernier_recensement": self.dernier_recensement,
        }
        if not self.has_data:
            return super().param | {"series": [], "custom": custom}

        return super().param | {
            "chart": {"type": "column"},
            "title": {"text": self.SERIES_NAME},
            "subtitle": chart_subtitle(self.land.name, "recensements de 2011, 2016 et 2022"),
            "credits": INSEE_CREDITS,
            "xAxis": {"categories": [point["year"] for point in self.points]},
            "yAxis": {
                "title": {"text": "Part des logements vacants (%)"},
                "labels": {"format": "{value}\u00a0%"},
            },
            "legend": {"enabled": False},
            "tooltip": {"shared": True},
            "plotOptions": {"column": {"borderWidth": 0}},
            "series": [
                {
                    "name": self.SERIES_NAME,
                    "data": [point["part"] for point in self.points],
                    "color": LOGEMENT_VACANT_RECENSEMENT_COLOR,
                    "tooltip": {"valueSuffix": "\u00a0%", "valueDecimals": 1},
                },
            ],
            "custom": custom,
        }

    @property
    def data_table(self):
        if not self.has_data:
            return None

        headers = ["Recensement"]
        if self.effectifs_affichables:
            headers += ["Logements vacants", "Ensemble des logements"]
        headers.append("Part des logements vacants (%)")

        rows = []
        for point in self.points:
            data = [point["year"]]
            if self.effectifs_affichables:
                data += [_format_effectif(point["vacants"]), _format_effectif(point["logements"])]
            data.append(_format_part(point["part"]))
            rows.append({"name": point["year"], "data": data})

        # Cellules déjà en écriture française : sans « formatCells », le tableau écrirait « 13,00 »
        # pour l'effectif d'une petite commune.
        return {"headers": headers, "rows": rows, "boldFirstColumn": True, "formatCells": False}
