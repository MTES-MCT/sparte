from django.utils.functional import cached_property

from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import (
    LOGEMENT_VACANT_COLOR_GENERAL,
    LOGEMENT_VACANT_COLOR_PRIVE,
    LOGEMENT_VACANT_COLOR_SOCIAL,
)
from project.charts.periods import chart_subtitle, land_type_plural
from public_data.models import AdminRef, LandModel
from public_data.models.administration import LandGeoJSON
from public_data.models.urbanisme import LogementVacant


def _entier(value) -> str:
    """Effectif en écriture française (« 10 877 »), ou « - » s'il manque."""
    return f"{value:,.0f}".replace(",", "\u202f") if value is not None else "-"


def _decimal(value, decimals=2) -> str:
    """Nombre décimal en écriture française (« 3,33 »), ou « - » s'il manque."""
    return f"{value:.{decimals}f}".replace(".", ",") if value is not None else "-"


class LogementVacantMapBase(DiagnosticChart):
    required_params = ["child_land_type", "end_date"]

    @property
    def lands(self):
        return LandModel.objects.filter(
            parent_keys__contains=[self.land.key],
            land_type=self.params.get("child_land_type"),
        )

    @property
    def child_land_type_plural(self):
        return land_type_plural(self.params.get("child_land_type"))

    @cached_property
    def actual_year(self):
        end_date = int(self.params.get("end_date"))
        child_land_ids = list(self.lands.values_list("land_id", flat=True))
        child_land_type = self.params.get("child_land_type")

        available_year = (
            LogementVacant.objects.filter(
                land_id__in=child_land_ids,
                land_type=child_land_type,
                year__lte=end_date,
            )
            .order_by("-year")
            .values_list("year", flat=True)
            .first()
        )

        return available_year or end_date

    @cached_property
    def logement_vacant_data(self):
        child_land_ids = list(self.lands.values_list("land_id", flat=True))
        child_land_type = self.params.get("child_land_type")

        lv_qs = LogementVacant.objects.filter(
            land_id__in=child_land_ids,
            land_type=child_land_type,
            year=self.actual_year,
        )

        lv_dict = {lv.land_id: lv for lv in lv_qs}

        return [
            {
                "land_id": land.land_id,
                "logements_vacants_parc_general": lv.logements_vacants_parc_general,
                "logements_vacants_parc_general_percent": lv.logements_vacants_parc_general_percent,
                "logements_vacants_parc_prive": lv.logements_vacants_parc_prive,
                "logements_vacants_parc_social": lv.logements_vacants_parc_social,
                "logements_vacants_parc_prive_percent": lv.logements_vacants_parc_prive_percent,
                "logements_vacants_parc_social_percent": lv.logements_vacants_parc_social_percent,
                # Libellés en écriture française pour les infobulles : Highcharts écrirait « 2.86 ».
                "taux_label": _decimal(lv.logements_vacants_parc_general_percent),
                "total_label": _entier(lv.logements_vacants_parc_general),
                "prive_label": _entier(lv.logements_vacants_parc_prive),
                "social_label": _entier(lv.logements_vacants_parc_social),
                "prive_taux_label": _decimal(lv.logements_vacants_parc_prive_percent),
                "social_taux_label": _decimal(lv.logements_vacants_parc_social_percent),
                "secretise": land.logements_vacants_status == LandModel.LogementsVacantsStatus.DONNEES_INDISPONIBLES,
            }
            for land in self.lands
            if (lv := lv_dict.get(land.land_id))
        ]

    @property
    def data_table(self):
        headers = [
            AdminRef.get_label(self.params.get("child_land_type")),
            f"Taux de logements vacants actionnables (%) – millésime {self.actual_year}",
            f"Logements vacants actionnables – millésime {self.actual_year}",
            "Logements vacants de plus de 2 ans dans le parc privé",
            "Logements vacants de plus de 3 mois dans le parc des bailleurs sociaux",
        ]

        # Une seule requête pour les noms, plutôt qu'une par ligne.
        names = dict(self.lands.values_list("land_id", "name"))

        return {
            "headers": headers,
            "boldFirstColumn": True,
            # Cellules déjà en écriture française : le tableau les affiche telles quelles.
            "formatCells": False,
            "rows": [
                {
                    "name": d["land_id"],
                    "data": [
                        names.get(d["land_id"], ""),
                        _decimal(d["logements_vacants_parc_general_percent"]),
                        _entier(d["logements_vacants_parc_general"]),
                        _entier(d["logements_vacants_parc_prive"]),
                        _entier(d["logements_vacants_parc_social"]),
                    ],
                }
                for d in self.logement_vacant_data
                if not d["secretise"]
            ],
        }


class LogementVacantMapPercent(LogementVacantMapBase):
    """Taux des deux parcs réunis. Les sous-classes cartographient un seul parc."""

    value_key = "logements_vacants_parc_general_percent"
    title_prefix = "Taux de logements vacants actionnables"
    legend_title = "Taux de logements vacants actionnables (%)"
    max_color = LOGEMENT_VACANT_COLOR_GENERAL
    missing_label = "Données indisponibles"
    # Secrétisation : elle porte sur les données LOVAC du parc privé.
    hides_secretised = True
    # Effectif représenté en cercles proportionnels par-dessus l'aplat du taux (aucun par défaut).
    count_key = None
    count_label = "Nombre de logements vacants actionnables"
    # Aplat du taux. Sans lui, la carte ne montre que les cercles du nombre sur le contour des
    # territoires.
    show_rate = True
    tooltip_format = (
        "<b>{point.name}</b><br/>"
        "Taux de logements vacants actionnables\u00a0: {point.taux_label}\u00a0%<br/>"
        "Logements vacants actionnables\u00a0: {point.total_label}<br/>"
        "Parc privé (plus de 2 ans)\u00a0: {point.prive_label}<br/>"
        "Parc social (plus de 3 mois)\u00a0: {point.social_label}"
    )

    @property
    def name(self):
        return f"logement vacant map percent {self.value_key} {self.actual_year}"

    def _secretised(self, d):
        return self.hides_secretised and d["secretise"]

    def _parc_data_table(self, count_header, count_key):
        """Tableau d'un seul parc : effectif du millésime affiché."""
        names = dict(self.lands.values_list("land_id", "name"))
        return {
            "headers": [
                AdminRef.get_label(self.params.get("child_land_type")),
                f"{count_header} – millésime {self.actual_year}",
            ],
            "boldFirstColumn": True,
            # Cellules déjà en écriture française : le tableau les affiche telles quelles.
            "formatCells": False,
            "rows": [
                {
                    "name": d["land_id"],
                    "data": [names.get(d["land_id"], ""), _entier(d[count_key])],
                }
                for d in self.logement_vacant_data
                if not self._secretised(d)
            ],
        }

    @property
    def param(self):
        geojson = LandGeoJSON.for_parent(self.land.land_id, self.land.land_type, self.params.get("child_land_type"))

        # Données avec pourcentage valide (non secrétisées et pourcentage non null)
        data_with_values = [
            d for d in self.logement_vacant_data if not self._secretised(d) and d[self.value_key] is not None
        ]
        # Données secrétisées ou sans pourcentage
        data_missing = [d for d in self.logement_vacant_data if self._secretised(d) or d[self.value_key] is None]
        percent_values = [d[self.value_key] for d in data_with_values]

        base_param = {
            "chart": {
                "map": geojson,
            },
            "title": {"text": f"{self.title_prefix} des {self.child_land_type_plural}"},
            "subtitle": chart_subtitle(self.land.name, self.actual_year),
            "mapNavigation": {"enabled": True},
            "legend": {
                "title": {"text": self.legend_title},
                "backgroundColor": "#ffffff",
                "align": "right",
                "verticalAlign": "middle",
                "layout": "vertical",
            },
            "colorAxis": {
                "min": min(percent_values) if percent_values else 0,
                "max": max(percent_values) if percent_values else 1,
                "minColor": "#FFFFFF",
                "maxColor": self.max_color,
                "dataClassColor": "category",
            },
            "series": [
                {
                    "name": self.legend_title,
                    "data": data_with_values,
                    "joinBy": ["land_id"],
                    "allAreas": False,
                    "colorKey": self.value_key,
                    "opacity": 1,
                    "showInLegend": False,
                    "borderColor": "#999999",
                    "borderWidth": 1,
                    "dataLabels": {
                        "enabled": False,
                    },
                    "tooltip": {
                        "valueDecimals": 1,
                        # Libellés déjà en écriture française (virgule décimale, espaces
                        # insécables) : les formats de Highcharts écriraient « 2.86 ».
                        "pointFormat": self.tooltip_format,
                    },
                },
                {
                    "name": self.missing_label,
                    "data": [{**d, "color": "#e8e8e8"} for d in data_missing],
                    "joinBy": ["land_id"],
                    "allAreas": False,
                    "color": "#e8e8e8",
                    "opacity": 1,
                    # Pas d'entrée de légende pour une catégorie qu'aucun territoire ne remplit.
                    "showInLegend": bool(data_missing),
                    "borderColor": "#999999",
                    "borderWidth": 1,
                    "tooltip": {
                        "pointFormat": f"<b>{{point.name}}</b><br/>{self.missing_label}",
                    },
                },
            ],
        }
        if not self.show_rate:
            base_param.pop("colorAxis")
            base_param["legend"].pop("title")
            base_param["series"][0] = {
                "name": "Territoires",
                "data": [{"land_id": d["land_id"]} for d in data_with_values],
                "joinBy": ["land_id"],
                "color": "#ffffff",
                "borderColor": "#999999",
                "borderWidth": 1,
                "showInLegend": False,
                "enableMouseTracking": False,
            }
        if self.count_key:
            base_param["series"].append(self._count_bubbles(data_with_values))

        return DiagnosticChart.param.fget(self) | base_param

    def _count_bubbles(self, data_with_values):
        """Cercles proportionnels au nombre de logements vacants actionnables de chaque territoire."""
        return {
            "name": self.count_label,
            "type": "mapbubble",
            "joinBy": ["land_id"],
            "showInLegend": True,
            "maxSize": "8%",
            "color": "#000091",
            # Les cercles gardent leur couleur : l'échelle de couleur est celle du taux, en aplat.
            "colorAxis": False,
            "marker": {"fillOpacity": 0.5},
            "data": [{**d, "z": d[self.count_key]} for d in data_with_values if d[self.count_key]],
            "tooltip": {"pointFormat": self.tooltip_format},
        }


class LogementVacantMapPrive(LogementVacantMapPercent):
    """Taux de vacance de plus de deux ans du parc privé (LOVAC), celui de Zéro Logement Vacant."""

    value_key = "logements_vacants_parc_prive_percent"
    count_key = "logements_vacants_parc_prive"
    show_rate = False
    count_label = "Logements du parc privé vacants depuis plus de deux ans"
    title_prefix = "Logements vacants actionnables du parc privé"
    legend_title = "Logements vacants depuis plus de deux ans"
    max_color = LOGEMENT_VACANT_COLOR_GENERAL
    tooltip_format = "<b>{point.name}</b><br/>" "Logements vacants depuis plus de 2 ans\u00a0: {point.prive_label}"

    @property
    def data_table(self):
        return self._parc_data_table(
            "Logements du parc privé vacants depuis plus de 2 ans", "logements_vacants_parc_prive"
        )


class LogementVacantMapSocial(LogementVacantMapPercent):
    """
    Taux de vacance de plus de trois mois du parc des bailleurs sociaux (RPLS). Le RPLS recense
    tous leurs logements : un territoire sans taux n'en compte aucun, ce n'est pas une donnée
    manquante. La secrétisation de LOVAC ne le concerne pas.
    """

    value_key = "logements_vacants_parc_social_percent"
    count_key = "logements_vacants_parc_social"
    show_rate = False
    count_label = "Logements des bailleurs sociaux vacants depuis plus de trois mois"
    title_prefix = "Logements vacants actionnables du parc social"
    legend_title = "Logements vacants depuis plus de trois mois"
    max_color = LOGEMENT_VACANT_COLOR_SOCIAL
    missing_label = "Aucun logement des bailleurs sociaux"
    hides_secretised = False
    tooltip_format = "<b>{point.name}</b><br/>" "Logements vacants depuis plus de 3 mois\u00a0: {point.social_label}"

    @property
    def data_table(self):
        return self._parc_data_table(
            "Logements des bailleurs sociaux vacants depuis plus de 3 mois", "logements_vacants_parc_social"
        )


class LogementVacantMapAbsolute(LogementVacantMapBase):
    @property
    def name(self):
        return f"logement vacant map absolute {self.actual_year}"

    @staticmethod
    def _pie_slice(name, value, total, color):
        """Part d'un camembert, avec ses libellés d'infobulle en écriture française."""
        y = value or 0
        return {
            "name": name,
            "y": y,
            "color": color,
            "y_label": _entier(y),
            "part_label": _decimal(y / total * 100, 1) if total else "-",
        }

    @property
    def param(self):
        geojson = LandGeoJSON.for_parent(self.land.land_id, self.land.land_type, self.params.get("child_land_type"))
        names = dict(self.lands.values_list("land_id", "name"))

        data_with_values = [
            d
            for d in self.logement_vacant_data
            if not d["secretise"] and d["logements_vacants_parc_general"] is not None
        ]
        data_unavailable = [
            d for d in self.logement_vacant_data if d["secretise"] or d["logements_vacants_parc_general"] is None
        ]

        base_param = {
            "chart": {"map": geojson},
            "title": {"text": f"Nombre de logements vacants des {self.child_land_type_plural}"},
            "subtitle": chart_subtitle(self.land.name, self.actual_year),
            "mapNavigation": {"enabled": True},
            "legend": {
                "backgroundColor": "#ffffff",
                "align": "right",
                "verticalAlign": "middle",
                "layout": "vertical",
            },
            "series": [
                {
                    "name": "Territoires",
                    "data": [{"land_id": d["land_id"], "id": d["land_id"]} for d in data_with_values],
                    "joinBy": ["land_id"],
                    "color": "transparent",
                    "borderColor": "#999999",
                    "borderWidth": 1,
                    "showInLegend": False,
                    "enableMouseTracking": False,
                },
                {
                    "name": "Données indisponibles",
                    "data": [{"land_id": d["land_id"], "color": "#e8e8e8"} for d in data_unavailable],
                    "joinBy": ["land_id"],
                    "allAreas": False,
                    "color": "#e8e8e8",
                    "showInLegend": True,
                    "borderColor": "#999999",
                    "borderWidth": 1,
                    "tooltip": {"pointFormat": "<b>{point.name}</b><br/>Données indisponibles"},
                },
                {
                    "type": "mapbubble",
                    "name": "Parc privé (plus de 2 ans)",
                    "data": [],
                    "color": LOGEMENT_VACANT_COLOR_PRIVE,
                    "showInLegend": True,
                },
                {
                    "type": "mapbubble",
                    "name": "Parc social (plus de 3 mois)",
                    "data": [],
                    "color": LOGEMENT_VACANT_COLOR_SOCIAL,
                    "showInLegend": True,
                },
            ],
            "_pieSeries": [
                {
                    "type": "pie",
                    "name": names.get(d["land_id"], ""),
                    "zIndex": 6,
                    "size": 25,
                    "onPoint": {
                        "id": d["land_id"],
                        "z": d["logements_vacants_parc_general"],
                    },
                    "data": [
                        self._pie_slice(
                            "Parc privé (plus de 2 ans)",
                            d["logements_vacants_parc_prive"],
                            d["logements_vacants_parc_general"],
                            LOGEMENT_VACANT_COLOR_PRIVE,
                        ),
                        self._pie_slice(
                            "Parc social (plus de 3 mois)",
                            d["logements_vacants_parc_social"],
                            d["logements_vacants_parc_general"],
                            LOGEMENT_VACANT_COLOR_SOCIAL,
                        ),
                    ],
                    "showInLegend": False,
                    "dataLabels": {"enabled": False},
                    "tooltip": {
                        # Écriture française : Highcharts écrirait « 96.4% » et Python « 1,234 ».
                        "headerFormat": (
                            f"<b>{names.get(d['land_id'], '')}</b><br/>"
                            f"Logements vacants\u00a0: {_entier(d['logements_vacants_parc_general'])}<br/>"
                        ),
                        "pointFormat": (
                            '<span style="color:{point.color}">●</span> '
                            "{point.name}\u00a0: <b>{point.y_label}</b> ({point.part_label}\u00a0%)"
                        ),
                    },
                }
                for d in data_with_values
                if d["logements_vacants_parc_general"] and d["logements_vacants_parc_general"] > 0
            ],
        }

        return DiagnosticChart.param.fget(self) | base_param
