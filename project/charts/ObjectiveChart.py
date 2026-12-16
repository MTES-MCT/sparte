from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import (
    CEREMA_CREDITS,
    DEFAULT_HEADER_FORMAT,
    DEFAULT_POINT_FORMAT,
    DEFAULT_VALUE_DECIMALS,
)
from project.charts.periods import (
    chart_subtitle,
    export_title,
    first_january,
    year_span,
)
from public_data.models import LandConso

TRAJECTORY_TITLE = "Trajectoire de consommation d'ENAF"
TRAJECTORY_PERIOD = year_span(first_january(2021), first_january(2031))


class ObjectiveChart(DiagnosticChart):
    """
    Graphique trajectoire de consommation par rapport à l'objectif 2031.
    """

    name = "suivi de l'objectif"

    @classmethod
    def validate_target(cls, value) -> float:
        """Valide et retourne un objectif comme float entre 0 et 100."""
        try:
            target = float(value)
        except (TypeError, ValueError):
            raise ValueError(f"L'objectif doit être un nombre, reçu: {value}")

        if not 0 <= target <= 100:
            raise ValueError(f"L'objectif doit être entre 0 et 100, reçu: {target}")

        return target

    @property
    def target_2031_custom(self) -> float | None:
        """Retourne la valeur validée de target_2031_custom ou None si non fourni."""
        value = self.params.get("target_2031_custom")
        if value is None or value == "":
            return None
        return self.validate_target(value)

    @property
    def _territorialisation_data(self) -> dict:
        """Cache les données de territorialisation pour éviter les appels multiples."""
        if not hasattr(self, "_cached_territorialisation"):
            self._cached_territorialisation = self.land.territorialisation
        return self._cached_territorialisation

    @property
    def is_dgaln_member(self) -> bool:
        """Vérifie si l'utilisateur est membre du groupe DGALN."""
        if self.user is None:
            return False
        return self.user.groups.filter(name="DGALN").exists()

    @property
    def target_territorialise(self) -> float | None:
        """Récupère l'objectif territorialisé (propre ou hérité d'un parent)."""
        return self._territorialisation_data.get("objectif")

    @property
    def has_territorialisation(self) -> bool:
        """Retourne True si un objectif territorialisé ou suggéré est défini et si l'utilisateur est DGALN."""
        return self.is_dgaln_member and self._territorialisation_data.get("has_objectif", False)

    @property
    def is_from_parent(self) -> bool:
        """Retourne True si l'objectif est hérité d'un territoire parent (suggéré)."""
        return self._territorialisation_data.get("is_from_parent", False)

    @property
    def conso_2011_2020(self) -> float:
        """Calcule la consommation cumulée du 1er janvier 2011 au 1er janvier 2021 en hectares."""
        conso_data = LandConso.objects.filter(
            land_id=self.land.land_id,
            land_type=self.land.land_type,
            year__gte=2011,
            year__lte=2020,
        )
        return sum(item.total / 10000 for item in conso_data)

    @property
    def conso_max_reference(self) -> float:
        """Calcule la consommation maximale autorisée selon l'objectif de référence."""
        target = self.target_territorialise if self.has_territorialisation else 50
        return self.conso_2011_2020 * (1 - target / 100)

    @property
    def conso_max_custom(self) -> float | None:
        """Calcule la consommation maximale autorisée selon l'objectif personnalisé."""
        if self.target_2031_custom is None:
            return None
        return self.conso_2011_2020 * (1 - self.target_2031_custom / 100)

    @property
    def param(self):
        return super().param | {
            "chart": {"type": "column"},
            "title": {"text": TRAJECTORY_TITLE},
            "subtitle": chart_subtitle(self.land.name, TRAJECTORY_PERIOD),
            "yAxis": [
                {
                    "title": {"text": "Consommation d'ENAF cumulée (en ha)"},
                    "labels": {"format": "{value} Ha"},
                    "opposite": True,
                },
                {
                    "title": {"text": "Consommation d'ENAF annuelle (en ha)"},
                    "labels": {"format": "{value} Ha"},
                    "min": 0,
                },
            ],
            "xAxis": {
                "type": "category",
                "categories": [str(i) for i in range(2021, 2031)],
            },
            "legend": {
                "layout": "horizontal",
                "align": "center",
                "verticalAlign": "bottom",
                "symbolRadius": 0,
                # Les libellés longs passent à la ligne au lieu d'être tronqués en mobile.
                "itemStyle": {"textOverflow": None},
            },
            "plotOptions": {"column": {"borderRadius": 0}, "line": {"marker": {"enabled": False}}},
            "tooltip": {
                "headerFormat": DEFAULT_HEADER_FORMAT,
                "pointFormat": DEFAULT_POINT_FORMAT,
                "valueSuffix": " Ha",
                "valueDecimals": DEFAULT_VALUE_DECIMALS,
            },
            "series": self.series,
        }

    @property
    def series(self):
        # Objectif de référence : territorialisé (réglementaire) ou national (50%)
        target_reference = self.target_territorialise if self.has_territorialisation else 50
        target_custom = self.target_2031_custom
        has_custom_target = target_custom is not None and target_custom != target_reference
        # Le taux peut venir d'hectares saisis : exact pour les calculs, arrondi pour les libellés.
        custom_percent = round(target_custom, 1) if has_custom_target else None

        # Couleurs et labels selon le type d'objectif
        if self.has_territorialisation:
            if self.is_from_parent:
                reference_label = f"suggéré ({target_reference}%)"
            else:
                reference_label = f"réglementaire ({target_reference}%)"
        else:
            reference_label = "national (50%)"

        color_bar = "#bce3d5"
        color_line = "#059669"

        series = [
            {
                "name": "Consommation d'ENAF annuelle réelle",
                "yAxis": 1,
                "data": list(),
                "color": "#D9D9D9",
                "zIndex": 3,
            },
            {
                "name": "Consommation d'ENAF cumulée réelle",
                "data": list(),
                "type": "line",
                "color": "#b5b5b5",
                "zIndex": 6,
            },
            {
                "name": f"Consommation d'ENAF annualisée selon objectif {reference_label}",
                "yAxis": 1,
                "data": list(),
                "color": color_bar,
                "zIndex": 2,
            },
            {
                "name": f"Consommation d'ENAF cumulée selon objectif {reference_label}",
                "data": list(),
                "type": "line",
                "dashStyle": "ShortDash",
                "color": color_line,
                "zIndex": 5,
            },
        ]

        if has_custom_target:
            series.extend(
                [
                    {
                        "name": f"Consommation d'ENAF annualisée selon objectif personnalisé ({custom_percent}%)",
                        "yAxis": 1,
                        "data": list(),
                        "color": "#d8ccff",  # Violet clair (purpleBorder)
                        "zIndex": 1,
                    },
                    {
                        "name": f"Consommation d'ENAF cumulée selon objectif personnalisé ({custom_percent}%)",
                        "data": list(),
                        "type": "line",
                        "dashStyle": "Dash",
                        "color": "#4318FF",  # Violet (purple)
                        "zIndex": 4,
                    },
                ]
            )

        total_real = 0
        total_2020 = 0

        conso_data = LandConso.objects.filter(
            land_id=self.land.land_id,
            land_type=self.land.land_type,
            year__gte=2011,
            year__lte=2024,
        ).order_by("year")

        for item in conso_data:
            # Conversion m² -> ha
            val = item.total / 10000

            if item.year <= 2020:
                total_2020 += val
            if item.year >= 2021:
                total_real += val
                series[1]["data"].append(
                    {
                        "name": str(item.year),
                        "y": total_real,
                        "progression": val,
                    }
                )
                series[0]["data"].append({"name": str(item.year), "y": val})

        annual_2020 = total_2020 / 10.0

        # Calcul de la trajectoire de référence (territorialisée ou nationale)
        annual_objective_reference = annual_2020 - (annual_2020 / 100.0 * target_reference)
        total_2031_reference = 0

        for year in range(2021, 2031):
            total_2031_reference += annual_objective_reference
            series[3]["data"].append(
                {
                    "name": str(year),
                    "y": total_2031_reference,
                    "progression": annual_objective_reference,
                }
            )
            series[2]["data"].append({"name": str(year), "y": annual_objective_reference})

        # Calcul de la trajectoire personnalisée si elle existe
        if has_custom_target:
            annual_objective_custom = annual_2020 - (annual_2020 / 100.0 * target_custom)
            total_2031_custom = 0

            for year in range(2021, 2031):
                total_2031_custom += annual_objective_custom
                series[5]["data"].append(
                    {
                        "name": str(year),
                        "y": total_2031_custom,
                        "progression": annual_objective_custom,
                    }
                )
                series[4]["data"].append({"name": str(year), "y": annual_objective_custom})

        return series

    @property
    def data_table(self):
        target_reference = self.target_territorialise if self.has_territorialisation else 50
        target_custom = self.target_2031_custom
        has_custom_target = target_custom is not None and target_custom != target_reference
        # Le taux peut venir d'hectares saisis : exact pour les calculs, arrondi pour les libellés.
        custom_percent = round(target_custom, 1) if has_custom_target else None

        if self.has_territorialisation:
            if self.is_from_parent:
                reference_label = f"suggéré ({target_reference}%)"
            else:
                reference_label = f"réglementaire ({target_reference}%)"
        else:
            reference_label = "national (50%)"

        headers = [
            "Année",
            "Consommation d'ENAF annuelle réelle (ha)",
            "Consommation d'ENAF cumulée réelle (ha)",
            f"Consommation d'ENAF annualisée selon objectif {reference_label} (ha)",
            f"Consommation d'ENAF cumulée selon objectif {reference_label} (ha)",
        ]

        if has_custom_target:
            headers.extend(
                [
                    f"Consommation d'ENAF annualisée selon objectif personnalisé ({custom_percent}%) (ha)",
                    f"Consommation d'ENAF cumulée selon objectif personnalisé ({custom_percent}%) (ha)",
                ]
            )

        real = {_["name"]: _["y"] for _ in self.series[0]["data"]}
        added_real = {_["name"]: _["y"] for _ in self.series[1]["data"]}
        objective_reference = {_["name"]: _["y"] for _ in self.series[2]["data"]}
        added_objective_reference = {_["name"]: _["y"] for _ in self.series[3]["data"]}

        years = set(real.keys()) | set(objective_reference.keys()) | set(added_real.keys())
        years |= set(added_objective_reference.keys())

        rows = []
        for year in sorted(years):
            row_data = [
                year,
                real.get(year, "-"),
                added_real.get(year, "-"),
                objective_reference.get(year, "-"),
                added_objective_reference.get(year, "-"),
            ]

            if has_custom_target:
                objective_custom = {_["name"]: _["y"] for _ in self.series[4]["data"]}
                added_objective_custom = {_["name"]: _["y"] for _ in self.series[5]["data"]}
                row_data.extend(
                    [
                        objective_custom.get(year, "-"),
                        added_objective_custom.get(year, "-"),
                    ]
                )

            rows.append({"name": year, "data": row_data})

        return {"headers": headers, "rows": rows}


class ObjectiveChartExport(ObjectiveChart):
    """Version Export avec un titre différent."""

    @property
    def param(self):
        return super().param | {
            "title": {"text": export_title(TRAJECTORY_TITLE, self.land.name, TRAJECTORY_PERIOD, "en ha")},
            "subtitle": {"text": ""},
            "credits": CEREMA_CREDITS,
        }
