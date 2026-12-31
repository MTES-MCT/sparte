def format_anchor_for_credits(link: str, text: str) -> str:
    return f"<a style='color:blue' href='{link}'>{text}</a>"


DEFAULT_HEADER_FORMAT = "<b>{series.name}</b><br/>"
DEFAULT_POINT_FORMAT = "{point.name}: {point.y}"
DEFAULT_VALUE_DECIMALS = 2
CREDIT_PIXEL_SIZE = 10
DEFAULT_CREDIT_STYLE = {
    "cursor": "initial",
    "color": "#161616",
    "font-size": f"{CREDIT_PIXEL_SIZE}px",
}
DEFAULT_CREDIT_POSITION = {
    "y": -3,
    "align": "right",
    "verticalAlign": "bottom",
}


def get_multiple_line_credit_position(line_count=2) -> dict[str, int]:
    return {
        "y": CREDIT_PIXEL_SIZE * -1 * line_count,
    }


DEFAULT_HREF = "https://mondiagartif.beta.gouv.fr/"


CEREMA_CREDITS = {
    "enabled": True,
    "text": "Graphique : MonDiagnosticArtificialisation | Données : Fichiers fonciers au 1er janvier 2025 (Cerema)",
    "style": DEFAULT_CREDIT_STYLE,
    "position": DEFAULT_CREDIT_POSITION,
    "href": DEFAULT_HREF,
}

OCSGE_CREDITS = {
    "enabled": True,
    "text": "Graphique : MonDiagnosticArtificialisation | Données : OCS GE (IGN)",
    "style": DEFAULT_CREDIT_STYLE,
    "position": DEFAULT_CREDIT_POSITION,
    "href": DEFAULT_HREF,
}

OCSGE_CARTOFRICHES_CREDITS = {
    "enabled": True,
    "text": "Graphique : MonDiagnosticArtificialisation | Données : Cartofriches (Cerema), OCS GE (IGN)",
    "style": DEFAULT_CREDIT_STYLE,
    "position": DEFAULT_CREDIT_POSITION,
    "href": DEFAULT_HREF,
}

IMPERMEABLE_OCSGE_CREDITS = {
    **OCSGE_CREDITS,
    "position": get_multiple_line_credit_position(line_count=3),
    "text": "Graphique : MonDiagnosticArtificialisation | Données : OCS GE (IGN)",  # noqa E501
}

INSEE_CREDITS = {
    "enabled": True,
    "text": "Graphique : MonDiagnosticArtificialisation | Données : INSEE",
    "style": DEFAULT_CREDIT_STYLE,
    "position": DEFAULT_CREDIT_POSITION,
    "href": DEFAULT_HREF,
}


def missing_ocsge_diff_message(missing_indicateur: str) -> str:
    return (
        "Aucune différence d'usage ou de couverture du sol n'a été enregistrée sur cette période "
        "pour ce territoire.<br>"
        f"Il est donc impossible d'observer des mouvements d'{missing_indicateur}."
    )


MISSING_OCSGE_DIFF_MESSAGE_ARTIF = missing_ocsge_diff_message("artificialisation")
MISSING_OCSGE_DIFF_MESSAGE_IMPER = missing_ocsge_diff_message("imperméabilisation")

LANG_MISSING_OCSGE_DIFF_ARTIF = {
    "noData": MISSING_OCSGE_DIFF_MESSAGE_ARTIF,
}
LANG_MISSING_OCSGE_DIFF_IMPER = {
    "noData": MISSING_OCSGE_DIFF_MESSAGE_IMPER,
}

NO_DATA_STYLE = {
    "position": "absolute",
    "backgroundColor": "#ffffff",
    "textAlign": "center",
    "textAlignLast": "center",
    "fontSize": "0.85em",
    "padding": "15px",
}

LEGEND_NAVIGATION_EXPORT = {"enabled": False}
MAP_NAVIGATION_EXPORT = {"enabled": False}

MAP_NORTH_INDICATOR = {
    "text": "N ↑",
    "align": "right",
    "verticalAlign": "top",
    "x": -10,
    "y": 50,
    "style": {
        "fontSize": "16px",
        "fontWeight": "bold",
        "color": "#000",
    },
}


def map_export_title(text: str) -> dict:
    """Titre d'une carte exportée : il laisse une marge à droite pour l'indicateur du nord (« N ↑ »),
    que Highcharts place en sous-titre flottant et que la fin d'une ligne de titre venait toucher."""
    return {"text": text, "widthAdjust": -120}


HIGHLIGHT_COLOR = "#FA4B42"
ARTIFICIALISATION_COLOR = "#FA4B42"
DESARTIFICIALISATION_COLOR = "#00E272"
ARTIFICIALISATION_NETTE_COLOR = "#6A6AF4"
NON_ARTIFICIEL_COLOR = DESARTIFICIALISATION_COLOR
IMPERMEABILISATION_COLOR = "#FA4B42"
NON_IMPERMEABLE_COLOR = "#00E272"
AUTORISATION_CONSTRUCTION_COLOR = "#FF8E6E"
LOGEMENT_VACANT_COLOR_GENERAL = "#D6AE73"
LOGEMENT_VACANT_COLOR_PRIVE = "#E2D6BD"
LOGEMENT_VACANT_COLOR_SOCIAL = "#C09F6D"
CONSOMMATION_TOTALE_COLOR = "#CFD1E5"
CONSOMMATION_HABITAT_COLOR = "#6A6AF4"

# Titres et graduations d'un axe : teinte foncée de la série mesurée, les couleurs de séries étant trop claires
# pour du texte (contraste minimal de 4,5 sur fond blanc, RGAA 3.2)
HIGHLIGHT_TEXT_COLOR = "#C9191E"
CONSOMMATION_HABITAT_TEXT_COLOR = "#4A4AD0"
DESTINATION_ACTIVITE_TEXT_COLOR = "#2F7470"
LOGEMENT_VACANT_TEXT_COLOR = "#7A6033"

# Couleurs des destinations de consommation (palette Highcharts - voir highcharts/charts.py)
DESTINATION_HABITAT_COLOR = "#6a6af4"
DESTINATION_ACTIVITE_COLOR = "#8ecac7"
DESTINATION_MIXTE_COLOR = "#eeb088"
DESTINATION_ROUTE_COLOR = "#cab8ee"
DESTINATION_FERROVIAIRE_COLOR = "#6b8abc"
DESTINATION_INCONNU_COLOR = "#86cdf2"

CARROYAGE_DESTINATION_CONFIG = {
    "total": {
        "label": "Total",
        "suffix": "",
        "color": DESTINATION_HABITAT_COLOR,
        "light_text": True,
    },
    "habitat": {
        "label": "Habitat",
        "suffix": "_habitat",
        "color": DESTINATION_HABITAT_COLOR,
        "light_text": True,
    },
    "activite": {
        "label": "Activité",
        "suffix": "_activite",
        "color": DESTINATION_ACTIVITE_COLOR,
        "light_text": False,
    },
    "mixte": {
        "label": "Mixte",
        "suffix": "_mixte",
        "color": DESTINATION_MIXTE_COLOR,
        "light_text": False,
    },
    "route": {
        "label": "Route",
        "suffix": "_route",
        "color": DESTINATION_ROUTE_COLOR,
        "light_text": False,
    },
    "ferroviaire": {
        "label": "Ferroviaire",
        "suffix": "_ferroviaire",
        "color": DESTINATION_FERROVIAIRE_COLOR,
        "light_text": True,
    },
    "inconnu": {
        "label": "Inconnu",
        "suffix": "_inconnu",
        "color": DESTINATION_INCONNU_COLOR,
        "light_text": False,
    },
}
