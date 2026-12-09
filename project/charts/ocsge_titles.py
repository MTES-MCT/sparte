"""Titres, sous-titres et en-têtes communs aux graphiques OCS GE (artificialisation et imperméabilisation).

Le titre ne garde que le sujet du graphique ; le sous-titre donne le territoire et les années des
millésimes, jamais leurs numéros internes. Les classes ne diffèrent que par les millésimes qu'elles
montrent : un stock (un millésime), un flux entre deux millésimes donnés, ou un flux entre le millésime
demandé et le précédent.
"""

from project.charts.periods import (
    chart_subtitle,
    export_title,
    ocsge_territory,
    ocsge_years,
)


class OcsgeTitleMixin:
    """À combiner avec DiagnosticChart. Les sous-classes définissent `title` et `millesime_indexes`."""

    title = ""

    @property
    def millesime_indexes(self) -> tuple:
        raise NotImplementedError("Les sous-classes doivent définir millesime_indexes")

    @property
    def departement(self):
        return self.params.get("departement")

    @property
    def period_label(self) -> str:
        """Années des millésimes affichés (« 2022 », « 2019 – 2022 »)."""
        return ocsge_years(self.land, *self.millesime_indexes, departement=self.departement)

    @property
    def ocsge_title_param(self) -> dict:
        """Titre et sous-titre affichés sur le site."""
        return {
            "title": {"text": self.title},
            "subtitle": chart_subtitle(ocsge_territory(self.land, self.departement), self.period_label),
        }

    def ocsge_export_title_param(self, *details) -> dict:
        """Titre des rapports PDF, sans sous-titre : sujet – territoire (années, précisions)."""
        territory = ocsge_territory(self.land, self.departement)
        return {
            "title": {"text": export_title(self.title, territory, self.period_label, *details)},
            "subtitle": {"text": ""},
        }

    def flux_headers(self, theme: str, reverse: str) -> list:
        """En-têtes des colonnes de flux du tableau de données, datés par les années des millésimes."""
        return [
            f"{theme} (ha) - {self.period_label}",
            f"{reverse} (ha) - {self.period_label}",
            f"{theme} nette (ha) - {self.period_label}",
        ]


class OcsgeStockTitleMixin(OcsgeTitleMixin):
    """Stock à un millésime (paramètre `index`)."""

    @property
    def millesime_indexes(self) -> tuple:
        return (self.params.get("index"),)


class OcsgeFluxTitleMixin(OcsgeTitleMixin):
    """Flux entre deux millésimes donnés (`millesime_old_index` et `millesime_new_index`)."""

    @property
    def millesime_indexes(self) -> tuple:
        return (self.params.get("millesime_old_index"), self.params.get("millesime_new_index"))


class OcsgeFluxFromPreviousTitleMixin(OcsgeTitleMixin):
    """Flux entre le millésime `millesime_new_index` et le précédent."""

    @property
    def millesime_indexes(self) -> tuple:
        new_index = int(self.params.get("millesime_new_index"))
        return (new_index - 1, new_index)
