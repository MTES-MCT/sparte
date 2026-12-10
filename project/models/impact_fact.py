from django.db import models

from public_data.models import AdminRef


class ImpactFact(models.Model):
    """
    Un fait daté de la mesure d'impact : pour un territoire et un jour donnés,
    combien de fois un événement s'est produit, et d'après quelle source.

    La table est recalculée par la commande `collect_impact` : on n'y écrit jamais
    à la main, chaque ligne se retrouve dans sa source (rapports, comptes, pages
    vues, clics sur les liens externes). Deux exceptions :
    - la source `matomo`, l'historique d'avant la mesure interne, importé une fois
      par `import_impact_matomo` et que la collecte ne touche pas ;
    - la source `package-rnu`, un fait déclaré : le détail des téléchargements a
      été supprimé avec la fonctionnalité (voir `project/impact.py`).
    """

    class Kind(models.TextChoices):
        RAPPORT_LOCAL_CREE = "rapport-local-cree", "Rapport local créé"
        RAPPORT_LOCAL_PERSONNALISE = "rapport-local-personnalise", "Rapport local personnalisé (texte ajouté)"
        RAPPORT_LOCAL_EXPORTE = "rapport-local-exporte", "Rapport local exporté en PDF"
        RAPPORT_LOCAL_DEMANDE = "rapport-local-demande", "Rapport local demandé (ancien système)"
        UTILISATEUR_INSCRIT = "utilisateur-inscrit", "Utilisateur inscrit (territoire principal)"
        DIAGNOSTIC_CONSULTE = "diagnostic-consulte", "Diagnostic consulté (visites)"
        LEVIER_CONSULTE = "levier-consulte", "Page de levier consultée (visites)"
        LIEN_CLIQUE = "lien-clique", "Lien externe cliqué"
        PACKAGE_RNU_TELECHARGE = "package-rnu-telecharge", "Package de rapports locaux des communes au RNU téléchargé"

    class Source(models.TextChoices):
        REPORT_DRAFT = "report-draft", "Brouillons de rapport"
        EXPORT_JOB = "export-job", "Exports PDF"
        REQUEST = "request", "Demandes de rapport (ancien système)"
        USER = "user", "Comptes utilisateurs"
        PAGE_VIEW = "page-view", "Pages vues du site"
        OUTLINK = "outlink", "Clics sur les liens externes"
        MATOMO = "matomo", "Historique Matomo (import)"
        PACKAGE_RNU = "package-rnu", "Packages RNU (déclaré)"

    land_type = models.CharField("Type de territoire", choices=AdminRef.CHOICES, max_length=7)
    land_id = models.CharField("Identifiant du territoire", max_length=255)
    date = models.DateField("Jour")
    kind = models.CharField("Événement", choices=Kind.choices, max_length=40)
    source = models.CharField("Source", choices=Source.choices, max_length=20)
    detail = models.CharField(
        "Détail",
        max_length=100,
        blank=True,
        default="",
        help_text="Précision sur l'événement : page de levier consultée, site du lien cliqué, etc.",
    )
    count = models.PositiveIntegerField("Nombre")

    class Meta:
        verbose_name = "Fait de la mesure d'impact"
        verbose_name_plural = "Faits de la mesure d'impact"
        ordering = ["-date", "land_type", "land_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["land_type", "land_id", "date", "kind", "source", "detail"],
                name="impact_fact_unique_par_jour",
            ),
        ]
        indexes = [
            models.Index(fields=["land_type", "land_id", "kind"]),
            models.Index(fields=["kind", "date"]),
        ]

    def __str__(self):
        return f"{self.get_kind_display()} - {self.land_type}/{self.land_id} - {self.date} ({self.count})"


class ImpactCollectivite(models.Model):
    """
    Vue de l'admin : la synthèse de la mesure d'impact par collectivité.

    Lecture seule de la table des territoires (`public_data_land`), limitée aux
    colonnes utiles ici. Ce n'est pas un modèle mandataire de `LandModel` : une
    migration de `project` dépendrait alors des dernières migrations de
    `public_data`, ce qui change l'ordre d'application sur une base neuve et casse
    d'anciennes migrations.
    """

    key = models.TextField(unique=True)
    land_id = models.CharField()
    land_type = models.CharField("Type de territoire", choices=AdminRef.CHOICES)
    land_type_slug = models.CharField()
    name = models.CharField("Collectivité")
    slug = models.CharField()

    class Meta:
        managed = False
        db_table = "public_data_land"
        verbose_name = "Mesure d'impact par collectivité"
        verbose_name_plural = "Mesure d'impact par collectivité"

    def __str__(self):
        return f"{self.name} ({self.land_id} - {self.land_type})"
