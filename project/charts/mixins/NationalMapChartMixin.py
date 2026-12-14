"""
Titres des graphiques complémentaires de la carte nationale (/carte).

La carte nationale réutilise des graphiques écrits pour le diagnostic. Chaque graphique y a une
variante, qui hérite de celui du diagnostic et ne change que ses textes, selon une règle unique :

- titre : le sujet seul, comme dans le diagnostic. Il dit ce que le graphique montre, dans les mots
  de la ligne du menu qui l'a fait afficher ;
- sous-titre : au format du diagnostic (``chart_subtitle``), le territoire puis la période des
  années réellement représentées (« Rhône, 1er janv. 2011 – 1er janv. 2025 ») ou, pour un
  graphique de l'OCS GE, ses millésimes ; l'unité suit, à la ligne ;
- un millésime de l'OCS GE est désigné comme sur le reste du site, par son index (« millésime
  n°2 »), que la page explique, suivi des années du territoire entre parenthèses : le diagnostic
  ne donne que l'index pour un territoire à cheval sur des départements, et que l'année pour les
  autres.

Les graphiques du diagnostic et de l'export gardent ainsi leurs titres.
"""

from project.charts.periods import chart_subtitle

# Unité des surfaces, en tête de sous-titre
IN_HECTARES = "En hectares"


def millesime_years(item, suffix: str = "") -> list[int]:
    """
    Années d'un millésime de l'OCS GE : plusieurs pour un territoire à cheval sur des départements
    (données par index de millésime, champ `years`), une seule pour celles d'un département (`year`).
    """
    years = getattr(item, f"years{suffix}", None)
    return list(years) if years else [getattr(item, f"year{suffix}")]


def years_range(years) -> str:
    """« 2020 », ou « 2020 à 2023 » pour un millésime produit sur plusieurs années, selon les départements."""
    first, last = min(years), max(years)
    return str(first) if first == last else f"{first} à {last}"


def millesime_number(index, years=None) -> str:
    """« n°2 (2020) » : l'index d'un millésime, puis ses années ; l'index seul quand elles ne sont pas connues."""
    number = f"n°{index}"
    return f"{number} ({years_range(years)})" if years else number


def millesime_tick(index, years) -> str:
    """Étiquette d'un millésime sur un axe : l'index d'abord, ses années à la ligne."""
    return f"Millésime n°{index}<br/>({years_range(years)})"


def millesimes_text(millesimes: list[tuple[int, list[int]]]) -> str:
    """
    « millésime n°2 (2020) », ou « millésimes n°1 (2017) et n°2 (2020) » : les millésimes d'un
    stock, chacun donné par son index et ses années, dans l'ordre.
    """
    numbers = [millesime_number(index, years) for index, years in millesimes]
    if len(numbers) == 1:
        return f"millésime {numbers[0]}"
    return f"millésimes {', '.join(numbers[:-1])} et {numbers[-1]}"


def flux_period(old_index, new_index, flux=None) -> str:
    """
    « entre le millésime n°1 (2017) et le millésime n°2 (2020) » : les deux millésimes entre
    lesquels un flux est mesuré ; sans flux, leurs années ne sont pas connues.
    """
    old = millesime_number(old_index, millesime_years(flux, "_old") if flux else None)
    new = millesime_number(new_index, millesime_years(flux, "_new") if flux else None)
    return f"entre le millésime {old} et le millésime {new}"


class NationalMapChartMixin:
    """
    Variante d'un graphique du diagnostic pour la carte nationale : seuls le titre et le sous-titre
    changent. À placer avant la classe du graphique dans les bases de la variante.
    """

    # Titre de la variante : le sujet du graphique
    national_map_title = ""

    @property
    def national_map_period(self) -> str:
        """Période ou millésimes représentés, après le territoire dans le sous-titre ; vide sans eux."""
        return ""

    @property
    def national_map_unit(self) -> str:
        """Unité, à la ligne sous le territoire et la période."""
        raise NotImplementedError

    @property
    def param(self):
        param = super().param
        return param | {
            # Le style que le graphique donne à son titre est gardé
            "title": {**param.get("title", {}), "text": self.national_map_title},
            "subtitle": chart_subtitle(self.land.name, self.national_map_period, note=self.national_map_unit),
        }

    def get_param(self):
        param = super().get_param()
        # L'image téléchargée prend pour nom le sujet du graphique et le territoire
        param["exporting"] = {**param["exporting"], "filename": f"{self.national_map_title} - {self.land.name}"}
        return param
