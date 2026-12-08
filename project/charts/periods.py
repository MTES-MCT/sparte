"""Aides à la rédaction des libellés de graphiques (périodes, articles).

Les données de consommation sont annuelles : une période « de 2011 à 2020 »
couvre les années 2011 à 2020 incluses, soit du 1er janvier 2011 au
1er janvier 2021. Ces fonctions ne servent qu'à l'affichage.
"""


def conso_period_short(start_year, end_year) -> str:
    return f"1er janv. {int(start_year)} – 1er janv. {int(end_year) + 1}"


def conso_period_long(start_year, end_year) -> str:
    return f"du 1er janvier {int(start_year)} au 1er janvier {int(end_year) + 1}"


def first_january(year) -> str:
    """Date d'un stock annuel (population, ménages…), mesuré au 1er janvier de l'année."""
    return f"1er janv. {int(year)}"


def chart_subtitle(*parts, note: str | None = None) -> dict:
    """Sous-titre commun des graphiques : le territoire puis la période, séparés par une virgule
    (« Lyon, 1er janv. 2011 – 1er janv. 2025 »). Le titre ne garde ainsi que le sujet du graphique
    et sa longueur ne dépend plus du nom du territoire. Une note éventuelle passe à la ligne."""
    text = ", ".join(str(part) for part in parts if part)
    if note:
        text = f"{text}<br/>{note}"
    return {"text": text}


def with_definite_article(label: str) -> str:
    """« Évolution de la population » -> « l'évolution de la population »,
    « Taux de résidences secondaires » -> « le taux de résidences secondaires »."""
    text = label[0].lower() + label[1:]
    return f"l'{text}" if text[0] in "aeiouyhéèêàâîôû" else f"le {text}"
