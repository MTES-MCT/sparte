"""Aides à la rédaction des libellés de graphiques (périodes, articles, territoires).

Les données de consommation sont annuelles : une période « de 2011 à 2020 »
couvre les années 2011 à 2020 incluses, soit du 1er janvier 2011 au
1er janvier 2021. Ces fonctions ne servent qu'à l'affichage.

Les dates et les périodes courtes sont écrites avec des espaces insécables :
Highcharts ne revient à la ligne que sur une espace ordinaire, une date ne
peut donc plus être coupée (« 1er » / « janv. 2025 ») et une période ne se
coupe qu'après le tiret.
"""

from public_data.models.administration import AdminRef

NBSP = "\u00a0"


def year_span(start, end) -> str:
    """« 2019 – 2022 », coupable seulement après le tiret."""
    return f"{start}{NBSP}– {end}"


def conso_period_short(start_year, end_year) -> str:
    return year_span(first_january(start_year), first_january(int(end_year) + 1))


def conso_period_long(start_year, end_year) -> str:
    return f"du 1er janvier {int(start_year)} au 1er janvier {int(end_year) + 1}"


def first_january(year) -> str:
    """Date d'un stock annuel (population, ménages…), mesuré au 1er janvier de l'année."""
    return f"1er{NBSP}janv.{NBSP}{int(year)}"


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


def export_title(subject: str, territory: str, *details) -> str:
    """Titre d'un graphique des rapports PDF, qui n'a pas de sous-titre : le sujet, puis le territoire
    après un tiret pour ne jamais accoler de préposition à son nom (« à Les Sables-d'Olonne »,
    « de Alpes-de-Haute-Provence »), puis les précisions entre parenthèses :
    « Consommation d'ENAF – Lyon (1er janv. 2011 – 1er janv. 2025, en ha) »."""
    text = f"{subject} – {territory}"
    details_text = ", ".join(str(detail) for detail in details if detail)
    return f"{text} ({details_text})" if details_text else text


def compared_territories(land_name: str, lands) -> str:
    """Territoire principal d'un graphique de comparaison, suivi de la mention des territoires de
    comparaison seulement s'il y en a (la liste contient toujours le territoire principal)."""
    if len(lands) > 1:
        return f"{land_name} et territoires de comparaison"
    return land_name


CHILD_LAND_TYPE_PLURALS = {
    AdminRef.COMMUNE: "communes",
    AdminRef.EPCI: "EPCI",
    AdminRef.SCOT: "SCoT",
    AdminRef.DEPARTEMENT: "départements",
    AdminRef.REGION: "régions",
}


def land_type_plural(land_type: str) -> str:
    """Pluriel d'un type de territoire dans une phrase : « des communes », « des EPCI », « des SCoT »
    (sigles invariables), « des départements »."""
    return CHILD_LAND_TYPE_PLURALS.get(land_type, AdminRef.get_label(land_type).lower())


def _millesimes(land) -> list:
    """Millésimes OCS GE du territoire (liste vide s'il n'en a pas)."""
    millesimes = getattr(land, "millesimes", None)
    return list(millesimes) if isinstance(millesimes, (list, tuple)) else []


def ocsge_years(land, *indexes, departement: str | None = None) -> str:
    """Années des millésimes OCS GE d'un territoire, à la place de leurs numéros internes.

    Un indice donne la date d'un stock (« 2022 »), deux indices une période (« 2019 – 2022 »).
    Les millésimes d'un territoire à cheval sur plusieurs départements n'ont pas toujours les mêmes
    années : les périodes distinctes sont alors toutes données (« 2017 – 2020 ou 2019 – 2022 selon
    le département »). Avec ``departement``, seules les années de ce département sont retenues.
    """
    wanted = [int(index) for index in indexes]
    years_by_departement = {}
    for millesime in _millesimes(land):
        if departement and str(millesime.get("departement")) != str(departement):
            continue
        if int(millesime["index"]) in wanted:
            years_by_departement.setdefault(millesime.get("departement"), {})[int(millesime["index"])] = int(
                millesime["year"]
            )

    spans = sorted(
        {
            tuple(years[index] for index in wanted)
            for years in years_by_departement.values()
            if all(index in years for index in wanted)
        }
    )
    labels = [year_span(*span) if len(span) > 1 else str(span[0]) for span in spans]
    if len(labels) <= 1:
        return labels[0] if labels else ""
    return f"{', '.join(labels[:-1])} ou {labels[-1]} selon le département"


def ocsge_territory(land, departement: str | None = None) -> str:
    """Nom du territoire, précisé de la partie affichée quand les données sont filtrées sur un
    département : « CA Cap Atlantique (partie Loire-Atlantique) »."""
    if not departement:
        return land.name
    names = {str(millesime.get("departement")): millesime.get("departement_name") for millesime in _millesimes(land)}
    return f"{land.name} (partie {names.get(str(departement)) or departement})"


def ocsge_subtitle(land, *indexes, departement: str | None = None) -> dict:
    """Sous-titre des graphiques OCS GE : territoire, puis années des millésimes."""
    return chart_subtitle(ocsge_territory(land, departement), ocsge_years(land, *indexes, departement=departement))
