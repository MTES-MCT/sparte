import csv
from dataclasses import dataclass
from datetime import timedelta

from django.contrib import messages
from django.contrib.admin import SimpleListFilter
from django.contrib.admin.models import CHANGE, LogEntry
from django.contrib.admin.utils import unquote
from django.contrib.auth import get_user_model
from django.contrib.contenttypes.models import ContentType
from django.contrib.gis import admin
from django.core.exceptions import PermissionDenied
from django.db.models import Case, Max, Min, OuterRef, Subquery, Sum, Value, When
from django.db.models.functions import Coalesce, TruncMonth
from django.http import HttpResponse
from django.shortcuts import redirect
from django.template.response import TemplateResponse
from django.urls import exceptions, path, reverse
from django.utils import timezone
from django.utils.html import format_html
from simple_history.admin import SimpleHistoryAdmin

from project.impact import (
    RAPPORT_LOCAL,
    collect,
    is_personnalise,
    journal,
    usage_par_statut,
)
from project.models import (
    ExportJob,
    ImpactCollectivite,
    ImpactFact,
    OutlinkClick,
    PageView,
    Project,
    ReportDraft,
    Request,
)
from public_data.models import AdminRef


@admin.register(ExportJob)
class ExportJobAdmin(admin.ModelAdmin):
    model = ExportJob
    list_display = (
        "job_id",
        "user",
        "status",
        "created_at",
        "updated_at",
        "link_to_pdf",
    )
    list_filter = ("status", "created_at")
    search_fields = ("job_id", "user__email")
    readonly_fields = (
        "job_id",
        "created_at",
        "updated_at",
        "link_to_pdf",
    )
    list_select_related = ("user",)

    def link_to_pdf(self, obj):
        if obj.pdf_file:
            return format_html('<a href="{}" target="_blank">Télécharger le PDF</a>', obj.pdf_file.url)
        return "-"

    link_to_pdf.short_description = "Fichier PDF"


@admin.register(ReportDraft)
class ReportDraftAdmin(admin.ModelAdmin):
    model = ReportDraft
    list_display = (
        "name",
        "user",
        "report_type",
        "land_type",
        "land_id",
        "created_at",
        "updated_at",
    )
    list_filter = ("report_type", "land_type", "created_at")
    search_fields = ("name", "user__email", "land_id")
    readonly_fields = ("id", "created_at", "updated_at")
    list_select_related = ("user",)


@admin.register(Project)
class ProjectAdmin(SimpleHistoryAdmin):
    model = Project
    list_select_related = ("user",)
    list_display = (
        "name",
        "user",
        "analyse_start_date",
        "analyse_end_date",
    )
    readonly_fields = (
        "cities",
        "async_complete",
        "is_ready_to_be_displayed",
    )
    search_fields = (
        "name",
        "user__email",
    )


@admin.register(Request)
class RequestAdmin(admin.ModelAdmin):
    model = Request
    list_display = (
        "email",
        "created_date",
        "link_to_user",
        "sent_date",
        "project_id",
        "link_to_project",
        "link_to_project_admin",
    )
    search_fields = ("email",)
    list_filter = ("done", "created_date", "sent_date")
    fieldsets = (
        (
            "Information personnelle",
            {
                "fields": (
                    "first_name",
                    "last_name",
                    "email",
                    "link_to_user",
                    "created_date",
                )
            },
        ),
        (
            "Requête",
            {
                "fields": (
                    "requested_document",
                    "du_en_cours",
                    "competence_urba",
                )
            },
        ),
        (
            "Réponse",
            {
                "description": "Suivre le traitement de la demande",
                "fields": (
                    "project_id",
                    "link_to_project",
                    "link_to_project_admin",
                    "sent_file",
                    "sent_date",
                    "done",
                ),
            },
        ),
    )
    readonly_fields = (
        "requested_document",
        "first_name",
        "last_name",
        "email",
        "project",
        "user",
        "link_to_user",
        "link_to_project",
        "link_to_project_admin",
        "created_date",
        "updated_date",
        "project_id",
    )

    def link_to_user(self, obj):
        if obj.user_id:
            link = reverse("admin:users_user_change", args=[obj.user_id])
            return format_html(f'<a href="{link}">Accès à la fiche</a>')
        else:
            return format_html("Demande anonyme")

    link_to_user.short_description = "Utilisateur"  # type: ignore

    def link_to_project(self, obj):
        try:
            project = Project.objects.get(id=obj.project_id)
            link = reverse(
                "project:home",
                kwargs={"land_type": AdminRef.code_to_slug(project.land_type), "land_slug": project.land_slug},
            )
            return format_html(f'<a href="{link}">Accès à la fiche</a>')
        except (Project.DoesNotExist, exceptions.NoReverseMatch):
            return format_html("Diagnostic inconnu")

    link_to_project.short_description = "Projet public"  # type: ignore

    def link_to_project_admin(self, obj):
        try:
            link = reverse("admin:project_project_change", args=[obj.project_id])
            return format_html(f'<a href="{link}">Accès à la dans l\'admin</a>')
        except exceptions.NoReverseMatch:
            return format_html("Diagnostic inconnu")

    link_to_project.short_description = "Projet admin"  # type: ignore


class ReadOnlyAdminMixin:
    """Admin de consultation : les données viennent d'une collecte, on ne les saisit pas."""

    # Django appelle ces méthodes avec la requête, et parfois l'objet : la réponse
    # est la même pour tous, d'où des arguments acceptés sans être nommés.

    def has_add_permission(self, *args, **kwargs):
        return False

    def has_change_permission(self, *args, **kwargs):
        return False

    def has_delete_permission(self, *args, **kwargs):
        return False


@admin.register(ImpactFact)
class ImpactFactAdmin(ReadOnlyAdminMixin, admin.ModelAdmin):
    model = ImpactFact
    list_display = ("date", "land_type", "land_id", "kind", "detail", "source", "count")
    list_filter = ("kind", "source", "land_type")
    search_fields = ("land_id", "detail")
    date_hierarchy = "date"


class AudienceEventAdmin(ReadOnlyAdminMixin, admin.ModelAdmin):
    list_filter = ("page", "land_type")
    search_fields = ("land_id", "user__email")
    date_hierarchy = "created_at"
    list_select_related = ("user",)


@admin.register(PageView)
class PageViewAdmin(AudienceEventAdmin):
    list_display = ("created_at", "land_type", "land_id", "page", "user", "visit_id")


@admin.register(OutlinkClick)
class OutlinkClickAdmin(AudienceEventAdmin):
    list_display = ("created_at", "land_type", "land_id", "page", "host", "user")
    list_filter = ("host", "page", "land_type")
    search_fields = ("land_id", "host", "user__email")


def _somme_des_faits(*kinds):
    """Total des faits d'un territoire pour les événements donnés (0 s'il n'y en a pas)."""
    faits = (
        ImpactFact.objects.filter(land_type=OuterRef("land_type"), land_id=OuterRef("land_id"), kind__in=kinds)
        .order_by()
        .values("land_type", "land_id")
        .annotate(total=Sum("count"))
        .values("total")
    )
    return Coalesce(Subquery(faits), 0)


def _date_des_faits(agregat):
    faits = (
        ImpactFact.objects.filter(land_type=OuterRef("land_type"), land_id=OuterRef("land_id"))
        .order_by()
        .values("land_type", "land_id")
        .annotate(jour=agregat("date"))
        .values("jour")
    )
    return Subquery(faits)


@dataclass(frozen=True)
class Colonne:
    """Une colonne de la mesure d'impact : ce qu'elle additionne, ce qu'elle veut dire, ce qu'elle vaut."""

    nom: str
    titre: str
    kinds: tuple
    definition: str
    # Points du score d'impact, acquis dès que la colonne dépasse zéro (0 : hors barème).
    # Chaque critère est binaire, pour que le score ne dépende ni du volume ni du trafic automatisé.
    points: int = 0

    def affichage(self):
        """La colonne telle que la liste de l'admin l'attend : une fonction triable."""

        @admin.display(description=self.titre, ordering=self.nom)
        def valeur(obj):
            return getattr(obj, self.nom)

        return valeur


_K = ImpactFact.Kind
# Une demande de l'ancien système est un rapport local généré puis envoyé en PDF :
# elle compte à la fois comme rapport créé et comme export.
COLONNES = (
    Colonne(
        "utilisateurs",
        "Utilisateurs",
        (_K.UTILISATEUR_INSCRIT,),
        "comptes dont la collectivité est le territoire principal, datés du jour d'inscription.",
    ),
    Colonne(
        "consultations",
        "Consultations",
        (_K.DIAGNOSTIC_CONSULTE,),
        "visites ayant affiché au moins une page du diagnostic, une fois par visite et par jour "
        "(enregistrées par le site depuis la mise en service de la mesure).",
    ),
    Colonne(
        "rapports_crees",
        "Rapports locaux créés",
        (_K.RAPPORT_LOCAL_CREE, _K.RAPPORT_LOCAL_DEMANDE),
        "brouillons de rapport local, plus les demandes de rapport local de l'ancien système.",
        points=30,
    ),
    Colonne(
        "rapports_personnalises",
        "Rapports personnalisés",
        (_K.RAPPORT_LOCAL_PERSONNALISE,),
        "rapports dont au moins une zone de texte a été remplie (nouveau système seulement).",
        points=20,
    ),
    Colonne(
        "rapports_exportes",
        "Exports PDF",
        (_K.RAPPORT_LOCAL_EXPORTE, _K.RAPPORT_LOCAL_DEMANDE),
        "exports PDF terminés, plus les demandes de rapport local de l'ancien système : "
        "chaque demande y produisait un rapport, envoyé en PDF.",
        points=10,
    ),
    Colonne(
        "packages_rnu",
        "Package RNU téléchargé",
        (_K.PACKAGE_RNU_TELECHARGE,),
        "package des rapports locaux des communes au RNU, proposé par département de juillet 2024 à "
        "février 2026. Tous ont été téléchargés au moins une fois : le fait est déclaré pour chaque "
        "département (1), sans date ni nombre, le détail ayant été supprimé avec la fonctionnalité.",
        points=10,
    ),
    Colonne(
        "leviers_consultes",
        "Leviers consultés",
        (_K.LEVIER_CONSULTE,),
        "visites ayant affiché une page de levier : friches, vacance des logements, résidences secondaires.",
        points=20,
    ),
    Colonne(
        "liens_cliques",
        "Liens cliqués",
        (_K.LIEN_CLIQUE,),
        "clics sur un lien sortant du site depuis une page du diagnostic.",
        points=20,
    ),
)


class AvecLevierFilter(SimpleListFilter):
    title = "usage des leviers"
    parameter_name = "leviers"

    def lookups(self, request, model_admin):
        return (
            ("consulte", "Au moins un levier consulté"),
            ("clic", "Au moins un lien cliqué"),
            ("non", "Aucun levier consulté"),
        )

    def queryset(self, request, queryset):
        if self.value() == "consulte":
            return queryset.filter(leviers_consultes__gt=0)
        if self.value() == "clic":
            return queryset.filter(liens_cliques__gt=0)
        if self.value() == "non":
            return queryset.filter(leviers_consultes=0)
        return queryset


class AvecRapportLocalFilter(SimpleListFilter):
    title = "rapport local"
    parameter_name = "rapport_local"

    def lookups(self, request, model_admin):
        return (("oui", "Au moins un rapport local"), ("non", "Aucun rapport local"))

    def queryset(self, request, queryset):
        if self.value() == "oui":
            return queryset.filter(rapports_crees__gt=0)
        if self.value() == "non":
            return queryset.filter(rapports_crees=0)
        return queryset


@admin.register(ImpactCollectivite)
class ImpactCollectiviteAdmin(ReadOnlyAdminMixin, admin.ModelAdmin):
    """Synthèse de la mesure d'impact : une ligne par collectivité, une fiche par clic."""

    JOURNAL_LIMIT = 200
    # Le site n'a pas de planificateur : la mesure se recalcule d'elle-même quand un
    # administrateur ouvre ces pages et que le dernier recalcul a plus d'une heure.
    COLLECT_MAX_AGE = timedelta(hours=1)
    COLLECT_LOG_ID = "collect"

    list_display = (
        "name",
        "land_type",
        "land_id",
        "score",
        *(colonne.affichage() for colonne in COLONNES),
        "premiere_activite",
        "derniere_activite",
    )
    list_display_links = ("name",)
    list_filter = (AvecRapportLocalFilter, AvecLevierFilter, "land_type")
    search_fields = ("name", "land_id")
    actions = ("exporter_en_csv",)

    def get_queryset(self, request):
        return (
            super()
            .get_queryset(request)
            .annotate(
                **{colonne.nom: _somme_des_faits(*colonne.kinds) for colonne in COLONNES},
                premiere_activite=_date_des_faits(Min),
                derniere_activite=_date_des_faits(Max),
            )
            .annotate(
                score=sum(
                    Case(When(**{f"{colonne.nom}__gt": 0}, then=Value(colonne.points)), default=Value(0))
                    for colonne in COLONNES
                    if colonne.points
                )
            )
            # Tri par défaut posé ici, et non dans `ordering` : l'admin applique
            # `ordering` avant les annotations, qu'il ne connaît donc pas encore.
            .order_by("-score", "-rapports_crees", "-leviers_consultes", "name")
        )

    # --- colonnes calculées -------------------------------------------------

    @admin.display(description="Score d'impact", ordering="score")
    def score(self, obj):
        return obj.score

    @admin.display(description="Première activité", ordering="premiere_activite")
    def premiere_activite(self, obj):
        return obj.premiere_activite

    @admin.display(description="Dernière activité", ordering="derniere_activite")
    def derniere_activite(self, obj):
        return obj.derniere_activite

    # --- recalcul de la mesure ----------------------------------------------

    def _collectes(self):
        """Les recalculs passés, tenus dans le journal d'administration (pas de table dédiée)."""
        return LogEntry.objects.filter(
            content_type=ContentType.objects.get_for_model(ImpactFact), object_id=self.COLLECT_LOG_ID
        )

    def derniere_collecte(self):
        return self._collectes().aggregate(instant=Max("action_time"))["instant"]

    def recalculer(self, request) -> int:
        bilan = collect()
        LogEntry.objects.create(
            user_id=request.user.pk,
            content_type=ContentType.objects.get_for_model(ImpactFact),
            object_id=self.COLLECT_LOG_ID,
            object_repr="Mesure d'impact",
            action_flag=CHANGE,
            change_message=f"Recalcul de la mesure d'impact : {sum(bilan.values())} faits.",
        )
        return sum(bilan.values())

    def recalculer_si_necessaire(self, request) -> bool:
        """Recalcule si le dernier recalcul a plus d'une heure ; dit si un recalcul a eu lieu."""
        derniere = self.derniere_collecte()
        if derniere is not None and timezone.now() - derniere <= self.COLLECT_MAX_AGE:
            return False
        self.recalculer(request)
        return True

    def get_urls(self):
        urls = [
            path(
                "recalculer/",
                self.admin_site.admin_view(self.recalculer_view),
                name="project_impactcollectivite_recalculer",
            )
        ]
        return urls + super().get_urls()

    def recalculer_view(self, request):
        """Bouton « Recalculer la mesure » : relance la collecte sans attendre l'échéance."""
        if request.method != "POST" or not self.has_view_permission(request):
            raise PermissionDenied
        nombre = self.recalculer(request)
        self.message_user(request, f"Mesure d'impact recalculée : {nombre} faits.", messages.SUCCESS)
        return redirect(reverse("admin:project_impactcollectivite_changelist"))

    # --- pages --------------------------------------------------------------

    def changelist_view(self, request, extra_context=None):
        # Le droit d'accès se vérifie avant tout recalcul : sans lui, la page ne doit rien déclencher.
        if not self.has_view_permission(request):
            raise PermissionDenied
        self.recalculer_si_necessaire(request)
        contexte = {"colonnes": COLONNES, "derniere_collecte": self.derniere_collecte(), **(extra_context or {})}
        return super().changelist_view(request, extra_context=contexte)

    def change_view(self, request, object_id, form_url="", extra_context=None):
        """Le clic sur un territoire ouvre sa fiche : score, synthèse, publics, rapports, leviers, journal."""
        land = self.get_object(request, unquote(object_id))
        if land is None:
            return self._get_obj_does_not_exist_redirect(request, self.opts, object_id)
        if not self.has_view_permission(request, land):
            raise PermissionDenied
        if self.recalculer_si_necessaire(request):
            # La fiche lit les faits : après un recalcul, on relit le territoire.
            land = self.get_object(request, unquote(object_id))

        territoire = {"land_type": land.land_type, "land_id": land.land_id}
        faits = ImpactFact.objects.filter(**territoire)
        par_mois = {}
        for mois, kind, total in (
            faits.annotate(mois=TruncMonth("date")).order_by().values_list("mois", "kind").annotate(total=Sum("count"))
        ):
            par_mois.setdefault(mois, {})[kind] = total
        details = (
            faits.order_by().values("detail").annotate(total=Sum("count"), dernier=Max("date")).order_by("-total")
        )
        context = {
            **self.admin_site.each_context(request),
            "title": f"Mesure d'impact : {land.name}",
            "opts": self.opts,
            "land": land,
            "land_type_label": AdminRef.get_label(land.land_type),
            "diagnostic_url": reverse("project:home", args=[land.land_type_slug, land.slug]),
            "derniere_collecte": self.derniere_collecte(),
            "colonnes": COLONNES,
            "score": land.score,
            "bareme": [
                {"colonne": colonne, "nombre": getattr(land, colonne.nom), "atteint": getattr(land, colonne.nom) > 0}
                for colonne in COLONNES
                if colonne.points
            ],
            "totaux": [(colonne.titre, getattr(land, colonne.nom)) for colonne in COLONNES],
            # Mêmes regroupements que la liste : une colonne peut additionner plusieurs événements.
            "mois": [
                (mois, [sum(valeurs.get(kind, 0) for kind in colonne.kinds) for colonne in COLONNES])
                for mois, valeurs in sorted(par_mois.items(), reverse=True)
            ],
            "usage_par_statut": usage_par_statut(**territoire),
            "leviers": details.filter(kind=ImpactFact.Kind.LEVIER_CONSULTE),
            "liens": details.filter(kind=ImpactFact.Kind.LIEN_CLIQUE),
            "brouillons": [
                {
                    "objet": brouillon,
                    "personnalise": is_personnalise(brouillon.content),
                    "zones_remplies": sum(
                        is_personnalise({"zone": zone}) for zone in (brouillon.content or {}).values()
                    ),
                }
                for brouillon in ReportDraft.objects.filter(report_type=RAPPORT_LOCAL, **territoire)
                .select_related("user")
                .order_by("-updated_at")
            ],
            "demandes": Request.objects.filter(
                requested_document=RAPPORT_LOCAL,
                done=True,
                project__land_type=land.land_type,
                project__land_id=land.land_id,
            )
            .select_related("user")
            .order_by("-created_date"),
            "exports": ExportJob.objects.filter(report_type=RAPPORT_LOCAL, **territoire)
            .select_related("user")
            .order_by("-created_at"),
            "utilisateurs": get_user_model()
            .objects.filter(main_land_type=land.land_type, main_land_id=land.land_id)
            .order_by("-date_joined"),
            "nombre_faits": faits.count(),
            "journal": journal(**territoire, limit=self.JOURNAL_LIMIT),
            "journal_limit": self.JOURNAL_LIMIT,
        }
        return TemplateResponse(request, "admin/project/impactcollectivite/detail.html", context)

    @admin.action(description="Exporter la sélection en CSV", permissions=["view"])
    def exporter_en_csv(self, request, queryset):
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="mesure-impact-collectivites.csv"'
        response.write("﻿")
        writer = csv.writer(response, delimiter=";")
        writer.writerow(
            [
                "Collectivité",
                "Type",
                "Identifiant",
                "Score d'impact",
                *(colonne.titre for colonne in COLONNES),
                "Première",
                "Dernière",
            ]
        )
        for land in queryset:
            writer.writerow(
                [
                    land.name,
                    land.land_type,
                    land.land_id,
                    land.score,
                    *(getattr(land, colonne.nom) for colonne in COLONNES),
                    land.premiere_activite or "",
                    land.derniere_activite or "",
                ]
            )
        return response
