from project.charts.base_project_chart import DiagnosticChart
from project.charts.constants import (
    CEREMA_CREDITS,
    LEGEND_NAVIGATION_EXPORT,
    MAP_NAVIGATION_EXPORT,
    MAP_NORTH_INDICATOR,
)
from project.charts.periods import chart_subtitle, conso_period_short
from public_data.models import AdminRef, LandConsoStats, LandModel
from public_data.models.administration import LandGeoJSON


def _export_title(title: str, land_name: str, unit: str | None = None) -> str:
    """Ajoute le territoire au titre d'une carte en gardant la période entre parenthèses à la fin :
    « Flux … des communes (1er janv. 2011 – 1er janv. 2025) » ->
    « Flux … des communes sur le territoire X (1er janv. 2011 – 1er janv. 2025, en ha) »."""
    subject, _, period = title.rpartition(" (")
    if not subject:
        return f"{title} sur le territoire {land_name}" + (f" ({unit})" if unit else "")
    details = period.removesuffix(")")
    if unit:
        details = f"{details}, {unit}"
    return f"{subject} sur le territoire {land_name} ({details})"


class ConsoMap(DiagnosticChart):
    def __init__(self, land, params, user=None):
        """
        Initialise la carte de consommation d'espaces.

        Args:
            land: Instance de LandModel représentant le territoire
            params: Dictionnaire de paramètres devant contenir 'child_land_type', 'start_date', et 'end_date'
            user: Utilisateur connecté (optionnel)

        Raises:
            ValueError: Si les paramètres requis ne sont pas présents
        """
        if "child_land_type" not in params:
            raise ValueError("Le paramètre 'child_land_type' est obligatoire")

        if "start_date" not in params:
            raise ValueError("Le paramètre 'start_date' est obligatoire")

        if "end_date" not in params:
            raise ValueError("Le paramètre 'end_date' est obligatoire")

        super().__init__(land=land, params=params, user=user)

    @property
    def lands(self):
        return LandModel.objects.filter(
            parent_keys__contains=[f"{self.land.land_type}_{self.land.land_id}"],
            land_type=self.params.get("child_land_type"),
        )

    @property
    def start_year(self):
        return int(self.params.get("start_date"))

    @property
    def end_year(self):
        return int(self.params.get("end_date"))

    @property
    def conso_data(self):
        """
        Récupère les données de consommation par territoire pour la période donnée.
        Utilise LandConsoStats qui contient déjà les totaux par période.
        """
        child_land_ids = list(self.lands.values_list("land_id", flat=True))

        # Get all stats in one query
        stats_list = LandConsoStats.objects.filter(
            land_id__in=child_land_ids,
            land_type=self.params.get("child_land_type"),
            from_year=self.start_year,
            to_year=self.end_year,
        ).order_by("land_id")

        # Build a mapping: one stat per land_id (take first if multiple)
        stats_dict = {}
        for stats in stats_list:
            if stats.land_id not in stats_dict:
                stats_dict[stats.land_id] = stats

        return stats_dict

    @property
    def data(self):
        """
        Transforme les données de consommation en format utilisable par la carte.
        Les surfaces sont déjà en m² dans LandConsoStats, on les convertit en ha.
        Calcule aussi la densité de consommation (ha consommés / ha de surface totale).
        """
        data = []
        for land_id, stats in self.conso_data.items():
            # Get the land object to access its surface
            land = self.lands.get(land_id=land_id)

            # Calculate density: consumption (ha) / territory surface (ha)
            # Multiply by 100 to get percentage
            # stats.total is in m², need to convert to ha first
            conso_density_percent = (stats.total / 10000 / land.surface * 100) if land.surface > 0 else 0

            data.append(
                {
                    "land_id": land_id,
                    "land_type": self.params.get("child_land_type"),
                    "total_conso_ha": stats.total / 10000,
                    "conso_density_percent": conso_density_percent,
                    "activite_ha": (stats.activite or 0) / 10000,
                    "habitat_ha": (stats.habitat or 0) / 10000,
                    "mixte_ha": (stats.mixte or 0) / 10000,
                    "route_ha": (stats.route or 0) / 10000,
                    "ferroviaire_ha": (stats.ferroviaire or 0) / 10000,
                    "inconnu_ha": (stats.inconnu or 0) / 10000,
                }
            )

        return data

    @property
    def data_table(self):
        headers = [
            AdminRef.get_label(self.params.get("child_land_type")),
            f"Consommation relative à la surface (%) - {conso_period_short(self.start_year, self.end_year)}",
            f"Consommation totale (ha) - {conso_period_short(self.start_year, self.end_year)}",
            "Habitat (ha)",
            "Activité (ha)",
            "Mixte (ha)",
            "Route (ha)",
            "Ferroviaire (ha)",
            "Inconnu (ha)",
        ]

        return {
            "headers": headers,
            "boldFirstColumn": True,
            "rows": [
                {
                    "name": "",  # not used
                    "data": [
                        self.lands.get(land_id=d["land_id"]).name,
                        round(d["conso_density_percent"], 2),
                        round(d["total_conso_ha"], 2),
                        round(d["habitat_ha"], 2),
                        round(d["activite_ha"], 2),
                        round(d["mixte_ha"], 2),
                        round(d["route_ha"], 2),
                        round(d["ferroviaire_ha"], 2),
                        round(d["inconnu_ha"], 2),
                    ],
                }
                for d in self.data
            ],
        }

    @property
    def formatted_child_land_type(self):
        """
        Retourne le label de EPCI et SCOT en majuscule, sinon en minuscule
        """
        child_land_type = self.params.get("child_land_type")
        if child_land_type in [AdminRef.SCOT, AdminRef.EPCI]:
            return AdminRef.get_label(self.params.get("child_land_type"))
        return AdminRef.get_label(self.params.get("child_land_type")).lower()

    title_label = "Consommation d'ENAF"

    @property
    def title_subject(self):
        return f"{self.title_label} des {self.formatted_child_land_type}s"

    @property
    def title_period(self):
        return conso_period_short(self.start_year, self.end_year)

    @property
    def title_territory(self):
        return self.land.name

    @property
    def export_base_title(self):
        """Titre complet (sujet et période), sur lequel les exports ajoutent le territoire."""
        return f"{self.title_subject} ({self.title_period})"

    @property
    def param(self):
        geojson = LandGeoJSON.for_parent(self.land.land_id, self.land.land_type, self.params.get("child_land_type"))

        # Filter out territories with no data
        data_with_values = self.data

        return super().param | {
            "chart": {
                "map": geojson,
            },
            "title": {"text": self.title_subject},
            "subtitle": chart_subtitle(self.title_territory, self.title_period),
            "mapNavigation": {"enabled": True},
            "legend": {
                "title": {"text": "Consommation relative à la surface (%)"},
                "backgroundColor": "#ffffff",
                "bubbleLegend": {
                    "enabled": True,
                    "borderWidth": 1,
                    "legendIndex": 100,
                    "labels": {"format": "{value:.0f} ha"},
                    "color": "transparent",
                    "borderColor": "#000",
                    "connectorDistance": 40,
                    "connectorColor": "#000",
                },
            },
            "colorAxis": {
                "min": min([d["conso_density_percent"] for d in data_with_values]) if data_with_values else 0,
                "max": max([d["conso_density_percent"] for d in data_with_values]) if data_with_values else 1,
                "minColor": "#FFFFFF",
                "maxColor": "#e1000f",  # Red color for consumption
                "dataClassColor": "category",
            },
            "series": [
                {
                    "name": "Consommation relative à la surface",
                    "data": self.data,
                    "joinBy": ["land_id"],
                    "colorKey": "conso_density_percent",
                    "opacity": 1,
                    "showInLegend": False,
                    "dataLabels": {
                        "enabled": False,
                    },
                    "tooltip": {
                        "valueDecimals": 1,
                        "pointFormat": (
                            "<b>{point.name}</b>:<br/>"
                            "Consommation relative à la surface: {point.conso_density_percent:,.2f} %<br/>"
                            "Total: {point.total_conso_ha:,.1f} ha<br/>"
                            "Habitat: {point.habitat_ha:,.1f} ha<br/>"
                            "Activité: {point.activite_ha:,.1f} ha<br/>"
                            "Mixte: {point.mixte_ha:,.1f} ha<br/>"
                            "Route: {point.route_ha:,.1f} ha<br/>"
                            "Ferroviaire: {point.ferroviaire_ha:,.1f} ha"
                        ),
                    },
                },
                {
                    "name": "Consommation totale",
                    "type": "mapbubble",
                    "joinBy": ["land_id"],
                    "showInLegend": True,
                    "maxSize": 50,
                    "marker": {
                        "fillOpacity": 0.5,
                    },
                    "color": "#ff5b5b",
                    "data": [
                        {
                            "land_id": d["land_id"],
                            "z": d["total_conso_ha"],
                            "color": "#FC9292",
                            "total_conso_ha": d["total_conso_ha"],
                            "habitat_ha": d["habitat_ha"],
                            "activite_ha": d["activite_ha"],
                            "mixte_ha": d["mixte_ha"],
                            "route_ha": d["route_ha"],
                            "ferroviaire_ha": d["ferroviaire_ha"],
                            "inconnu_ha": d["inconnu_ha"],
                            "conso_density_percent": d["conso_density_percent"],
                        }
                        for d in self.data
                        if d["total_conso_ha"] > 0
                    ],
                    "tooltip": {
                        "valueDecimals": 1,
                        "pointFormat": (
                            "<b>{point.name}</b>:<br/>"
                            "Consommation relative à la surface: {point.conso_density_percent:,.2f} %<br/>"
                            "Total: {point.total_conso_ha:,.1f} ha<br/>"
                            "Habitat: {point.habitat_ha:,.1f} ha<br/>"
                            "Activité: {point.activite_ha:,.1f} ha<br/>"
                            "Mixte: {point.mixte_ha:,.1f} ha<br/>"
                            "Route: {point.route_ha:,.1f} ha<br/>"
                            "Ferroviaire: {point.ferroviaire_ha:,.1f} ha"
                        ),
                    },
                },
            ],
        }


class ConsoMapExport(ConsoMap):
    @property
    def param(self):
        base_param = super().param
        series = base_param["series"].copy()
        # Activer les dataLabels sur la première série (carte)
        series[0] = {
            **series[0],
            "dataLabels": {
                "enabled": True,
                "format": "{point.conso_density_percent:.1f}",
                "style": {"fontSize": "8px", "textOutline": "1px white"},
            },
        }
        return base_param | {
            "chart": {
                **base_param["chart"],
            },
            "credits": CEREMA_CREDITS,
            "mapNavigation": MAP_NAVIGATION_EXPORT,
            "legend": {
                **base_param["legend"],
                "navigation": LEGEND_NAVIGATION_EXPORT,
            },
            "title": {
                "text": _export_title(self.export_base_title, self.land.name),
            },
            "subtitle": {"text": ""},
            "series": series,
        }


class ConsoMapRelative(ConsoMap):
    """Carte de consommation relative à la surface (sans bulles)"""

    @property
    def _container_land(self):
        """For communes, show at EPCI level to give context."""
        if self.land.land_type != AdminRef.COMMUNE:
            return self.land
        if hasattr(self, "_cached_container_land"):
            return self._cached_container_land
        epci_key = next(
            (k for k in self.land.parent_keys if k.startswith(f"{AdminRef.EPCI}_")),
            None,
        )
        self._cached_container_land = LandModel.objects.filter(key=epci_key).first() if epci_key else self.land
        return self._cached_container_land

    @property
    def lands(self):
        container = self._container_land
        return LandModel.objects.filter(
            parent_keys__contains=[f"{container.land_type}_{container.land_id}"],
            land_type=self.params.get("child_land_type"),
        )

    @property
    def highlight_land_id(self):
        if self.land.land_type == AdminRef.COMMUNE:
            return self.land.land_id
        return self.params.get("highlight_land_id")

    def _build_series(self):
        tooltip_format = {
            "valueDecimals": 1,
            "pointFormat": (
                "<b>{point.name}</b>:<br/>"
                "Consommation relative à la surface: {point.conso_density_percent:,.2f} %<br/>"
                "Total: {point.total_conso_ha:,.1f} ha<br/>"
            ),
        }

        main_series = {
            "name": "Consommation relative à la surface",
            "data": self.data,
            "joinBy": ["land_id"],
            "colorKey": "conso_density_percent",
            "opacity": 1,
            "showInLegend": False,
            "borderColor": "#999999",
            "borderWidth": 1,
            "dataLabels": {"enabled": False},
            "tooltip": tooltip_format,
        }

        highlighted = self.highlight_land_id
        if not highlighted:
            return [main_series]

        highlight_point = next((p for p in self.data if p["land_id"] == highlighted), None)
        if not highlight_point:
            return [main_series]

        highlight_series = {
            "name": "Territoire sélectionné",
            "data": [highlight_point],
            "joinBy": ["land_id"],
            "colorKey": "conso_density_percent",
            "allAreas": False,
            "opacity": 1,
            "borderColor": "#000000",
            "borderWidth": 3,
            "dataLabels": {"enabled": False},
            "tooltip": tooltip_format,
            "showInLegend": False,
        }

        return [main_series, highlight_series]

    title_label = "Consommation relative à la surface"

    @property
    def title_territory(self):
        """Pour une commune, la carte montre son territoire parent."""
        if self.land.land_type == AdminRef.COMMUNE:
            return f"{self.land.name} ({self._container_land.name})"
        return self.land.name

    @property
    def export_base_title(self):
        if self.land.land_type == AdminRef.COMMUNE:
            return f"{self.title_subject} - {self.land.name} ({self._container_land.name}, {self.title_period})"
        return super().export_base_title

    @property
    def param(self):
        container = self._container_land
        geojson = LandGeoJSON.for_parent(container.land_id, container.land_type, self.params.get("child_land_type"))

        # Filter out territories with no data
        data_with_values = [d for d in self.data if d["total_conso_ha"] > 0]

        base_param = {
            "chart": {
                "map": geojson,
            },
            "title": {"text": self.title_subject},
            "subtitle": chart_subtitle(self.title_territory, self.title_period),
            "mapNavigation": {"enabled": True},
            "legend": {
                "title": {"text": "Consommation relative à la surface (%)"},
                "backgroundColor": "#ffffff",
                "align": "right",
                "verticalAlign": "middle",
                "layout": "vertical",
            },
            "colorAxis": {
                "min": min([d["conso_density_percent"] for d in data_with_values]) if data_with_values else 0,
                "max": max([d["conso_density_percent"] for d in data_with_values]) if data_with_values else 1,
                "minColor": "#FFFFFF",
                "maxColor": "#6a6af4",
                "dataClassColor": "category",
            },
            "series": self._build_series(),
        }

        return DiagnosticChart.param.fget(self) | base_param


class ConsoMapRelativeExport(ConsoMapRelative):
    """Version export de la carte de consommation relative"""

    @property
    def param(self):
        base_param = super().param
        series = base_param["series"].copy()
        # Activer les dataLabels sur la première série (carte)
        series[0] = {
            **series[0],
            "dataLabels": {
                "enabled": True,
                "format": "{point.conso_density_percent:.1f}",
                "style": {"fontSize": "8px", "textOutline": "1px white"},
            },
        }
        return base_param | {
            "chart": {
                **base_param["chart"],
                "height": 600,
            },
            "credits": CEREMA_CREDITS,
            "mapNavigation": MAP_NAVIGATION_EXPORT,
            "legend": {
                **base_param["legend"],
                "navigation": LEGEND_NAVIGATION_EXPORT,
                "layout": "horizontal",
                "align": "center",
                "verticalAlign": "bottom",
            },
            "title": {
                "text": _export_title(self.export_base_title, self.land.name, "en %"),
            },
            "subtitle": MAP_NORTH_INDICATOR,
            "series": series,
        }


class ConsoMapBubble(ConsoMap):
    """Carte de flux de consommation (bulles uniquement)"""

    @property
    def data_table(self):
        headers = [
            AdminRef.get_label(self.params.get("child_land_type")),
            f"Consommation totale (ha) - {conso_period_short(self.start_year, self.end_year)}",
            "Habitat (ha)",
            "Activité (ha)",
            "Mixte (ha)",
            "Route (ha)",
            "Ferroviaire (ha)",
            "Inconnu (ha)",
        ]

        return {
            "headers": headers,
            "boldFirstColumn": True,
            "rows": [
                {
                    "name": "",  # not used
                    "data": [
                        self.lands.get(land_id=d["land_id"]).name,
                        round(d["total_conso_ha"], 2),
                        round(d["habitat_ha"], 2),
                        round(d["activite_ha"], 2),
                        round(d["mixte_ha"], 2),
                        round(d["route_ha"], 2),
                        round(d["ferroviaire_ha"], 2),
                        round(d["inconnu_ha"], 2),
                    ],
                }
                for d in self.data
            ],
        }

    title_label = "Flux de consommation d'ENAF"

    @property
    def param(self):
        geojson = LandGeoJSON.for_parent(self.land.land_id, self.land.land_type, self.params.get("child_land_type"))

        base_param = {
            "chart": {
                "map": geojson,
            },
            "title": {"text": self.title_subject},
            "subtitle": chart_subtitle(self.title_territory, self.title_period),
            "mapNavigation": {"enabled": True},
            "legend": {
                "title": {"text": "Consommation totale (ha)"},
                "backgroundColor": "#ffffff",
                "align": "right",
                "verticalAlign": "middle",
                "layout": "vertical",
                "bubbleLegend": {
                    "enabled": True,
                    "borderWidth": 1,
                    "legendIndex": 100,
                    "labels": {"format": "{value:.0f} ha"},
                    "color": "transparent",
                    "borderColor": "#000",
                    "connectorDistance": 40,
                    "connectorColor": "#000",
                },
            },
            "series": [
                {
                    "name": "Territoires",
                    "data": self.data,
                    "joinBy": ["land_id"],
                    "borderColor": "#999999",
                    "borderWidth": 1,
                    "color": "#ffffff",
                    "nullColor": "#ffffff",
                    "showInLegend": False,
                    "dataLabels": {
                        "enabled": False,
                    },
                    "tooltip": {
                        "enabled": False,
                    },
                    "enableMouseTracking": False,
                },
                {
                    "name": "Consommation totale",
                    "type": "mapbubble",
                    "joinBy": ["land_id"],
                    "showInLegend": True,
                    "maxSize": "8%",
                    "marker": {
                        "fillOpacity": 0.5,
                    },
                    "color": "#6a6af4",
                    "data": [
                        {
                            "land_id": d["land_id"],
                            "z": d["total_conso_ha"],
                            "color": "#6a6af4",
                            "total_conso_ha": d["total_conso_ha"],
                            "habitat_ha": d["habitat_ha"],
                            "activite_ha": d["activite_ha"],
                            "mixte_ha": d["mixte_ha"],
                            "route_ha": d["route_ha"],
                            "ferroviaire_ha": d["ferroviaire_ha"],
                            "inconnu_ha": d["inconnu_ha"],
                        }
                        for d in self.data
                    ],
                    "tooltip": {
                        "valueDecimals": 1,
                        "pointFormat": ("<b>{point.name}</b>:<br/>" "Total: {point.total_conso_ha:,.1f} ha<br/>"),
                    },
                },
            ],
        }

        return DiagnosticChart.param.fget(self) | base_param


class ConsoMapBubbleExport(ConsoMapBubble):
    """Version export de la carte de flux de consommation (bulles)"""

    @property
    def param(self):
        base_param = super().param
        series = base_param["series"].copy()
        # Activer les dataLabels sur la première série (carte)
        series[0] = {
            **series[0],
            "dataLabels": {
                "enabled": True,
                "format": "{point.total_conso_ha:.1f}",
                "style": {"fontSize": "8px", "textOutline": "1px white"},
            },
        }
        return base_param | {
            "chart": {
                **base_param["chart"],
                "height": 600,
            },
            "credits": CEREMA_CREDITS,
            "mapNavigation": MAP_NAVIGATION_EXPORT,
            "legend": {
                **base_param["legend"],
                "navigation": LEGEND_NAVIGATION_EXPORT,
                "align": "center",
                "verticalAlign": "bottom",
                "layout": "horizontal",
            },
            "title": {
                "text": _export_title(self.export_base_title, self.land.name, "en ha"),
            },
            "subtitle": MAP_NORTH_INDICATOR,
            "series": series,
        }
