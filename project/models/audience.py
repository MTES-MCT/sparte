from django.conf import settings
from django.db import models

from public_data.models import AdminRef

# Pages d'un diagnostic, désignées par le dernier segment de leur adresse
# (`/diagnostic/<type>/<territoire>/<page>`). La synthèse n'a pas de segment.
DIAGNOSTIC_PAGES = (
    "synthese",
    "consommation",
    "trajectoires",
    "artificialisation",
    "impermeabilisation",
    "rapport-local",
    "vacance-des-logements",
    "friches",
    "residences-secondaires",
    "telechargements",
)


class AudienceEvent(models.Model):
    """
    Ce que le site retient d'un événement vu par le navigateur : un territoire, une
    page, un instant. Ni adresse IP ni agent utilisateur ; `visit_id` est un
    identifiant aléatoire propre à un onglet, qui sert seulement à ne pas compter
    deux fois la même visite.
    """

    created_at = models.DateTimeField("Date", auto_now_add=True)
    land_type = models.CharField("Type de territoire", choices=AdminRef.CHOICES, max_length=7)
    land_id = models.CharField("Identifiant du territoire", max_length=255)
    page = models.CharField("Page", max_length=50)
    visit_id = models.CharField("Visite", max_length=36, blank=True, default="")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        verbose_name="Utilisateur connecté",
        blank=True,
        null=True,
        related_name="+",
    )

    class Meta:
        abstract = True
        ordering = ["-created_at"]


class PageView(AudienceEvent):
    """Une page de diagnostic affichée assez longtemps pour être lue."""

    class Meta(AudienceEvent.Meta):
        verbose_name = "Page vue"
        verbose_name_plural = "Pages vues"
        indexes = [
            models.Index(fields=["land_type", "land_id", "created_at"]),
            models.Index(fields=["page", "created_at"]),
        ]

    def __str__(self):
        return f"{self.page} - {self.land_type}/{self.land_id} - {self.created_at:%Y-%m-%d %H:%M}"


class OutlinkClick(AudienceEvent):
    """Un clic sur un lien qui sort du site, depuis une page de diagnostic."""

    host = models.CharField("Site de destination", max_length=100)

    class Meta(AudienceEvent.Meta):
        verbose_name = "Clic sur un lien externe"
        verbose_name_plural = "Clics sur les liens externes"
        indexes = [
            models.Index(fields=["land_type", "land_id", "created_at"]),
            models.Index(fields=["host", "created_at"]),
        ]

    def __str__(self):
        return f"{self.host} - {self.land_type}/{self.land_id} - {self.created_at:%Y-%m-%d %H:%M}"
