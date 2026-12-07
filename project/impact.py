"""
Collecte de la mesure d'impact.

Chaque fonction `_faits_*` lit une source du site et renvoie ses faits ; `collect`
remplace alors tous les faits de cette source. La collecte est donc rejouable :
la relancer donne le même résultat, sans doublon.
"""

from collections import Counter
from collections.abc import Callable
from datetime import date, datetime, time

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone
from django.utils.html import strip_tags

from project.models import (
    ExportJob,
    Project,
    ReportDraft,
    Request,
    RequestedDocumentChoices,
)
from project.models.audience import OutlinkClick, PageView
from project.models.impact_fact import ImpactFact
from public_data.models.administration import AdminRef, LandModel

Kind = ImpactFact.Kind
Source = ImpactFact.Source
RAPPORT_LOCAL = RequestedDocumentChoices.RAPPORT_LOCAL


def is_personnalise(content: dict | None) -> bool:
    """Un rapport est personnalisé dès qu'une de ses zones de texte contient du texte."""
    return any(strip_tags(zone or "").strip() for zone in (content or {}).values())


def _faits(lignes, kind: str, source: str) -> list[ImpactFact]:
    """Transforme des lignes (land_type, land_id, jour, nombre) en faits."""
    return [
        ImpactFact(land_type=land_type, land_id=land_id, date=jour, kind=kind, source=source, count=nombre)
        for land_type, land_id, jour, nombre in lignes
        if land_type and land_id and jour
    ]


def _faits_brouillons() -> list[ImpactFact]:
    brouillons = ReportDraft.objects.filter(report_type=RAPPORT_LOCAL)
    crees = (
        brouillons.annotate(jour=TruncDate("created_at"))
        .values_list("land_type", "land_id", "jour")
        .annotate(nombre=Count("id"))
        .order_by()
    )
    # Le brouillon ne garde que sa dernière date de modification : un rapport
    # personnalisé compte une fois, au jour de sa dernière modification.
    personnalises: Counter = Counter()
    for land_type, land_id, updated_at, content in brouillons.values_list(
        "land_type", "land_id", "updated_at", "content"
    ).iterator():
        if is_personnalise(content):
            personnalises[(land_type, land_id, timezone.localdate(updated_at))] += 1
    return _faits(crees, Kind.RAPPORT_LOCAL_CREE, Source.REPORT_DRAFT) + _faits(
        [(*cle, nombre) for cle, nombre in personnalises.items()],
        Kind.RAPPORT_LOCAL_PERSONNALISE,
        Source.REPORT_DRAFT,
    )


def _faits_exports() -> list[ImpactFact]:
    exports = (
        ExportJob.objects.filter(report_type=RAPPORT_LOCAL, status=ExportJob.Status.COMPLETED)
        .annotate(jour=TruncDate("created_at"))
        .values_list("land_type", "land_id", "jour")
        .annotate(nombre=Count("id"))
        .order_by()
    )
    return _faits(exports, Kind.RAPPORT_LOCAL_EXPORTE, Source.EXPORT_JOB)


def _faits_demandes() -> list[ImpactFact]:
    # `done` distingue l'ancien système (rapport généré puis envoyé par e-mail) du
    # nouveau, où une demande n'est qu'une trace de téléchargement d'un export.
    demandes = (
        Request.objects.filter(requested_document=RAPPORT_LOCAL, done=True, project__isnull=False)
        .annotate(jour=TruncDate("created_date"))
        .values_list("project__land_type", "project__land_id", "jour")
        .annotate(nombre=Count("id"))
        .order_by()
    )
    return _faits(demandes, Kind.RAPPORT_LOCAL_DEMANDE, Source.REQUEST)


def _faits_utilisateurs() -> list[ImpactFact]:
    # Un utilisateur compte pour son territoire principal, au jour de son inscription.
    # `created_at` est vide pour les comptes les plus anciens : `date_joined` prend le relais.
    utilisateurs = (
        get_user_model()
        .objects.annotate(jour=TruncDate(Coalesce("created_at", "date_joined")))
        .values_list("main_land_type", "main_land_id", "jour")
        .annotate(nombre=Count("id"))
        .order_by()
    )
    return _faits(utilisateurs, Kind.UTILISATEUR_INSCRIT, Source.USER)


LEVIERS = ("friches", "vacance-des-logements", "residences-secondaires")


def _faits_pages_vues() -> list[ImpactFact]:
    # On compte des visites, pas des pages : une visite qui affiche trois pages d'un
    # territoire le même jour vaut une consultation de son diagnostic.
    # Sans identifiant de visite (stockage du navigateur indisponible), chaque page
    # vue compte pour une visite : les regrouper en ferait une seule par jour.
    visites = Count("visit_id", distinct=True, filter=~Q(visit_id="")) + Count("id", filter=Q(visit_id=""))
    vues = PageView.objects.annotate(jour=TruncDate("created_at"))
    diagnostics = vues.values_list("land_type", "land_id", "jour").annotate(nombre=visites).order_by()
    leviers = (
        vues.filter(page__in=LEVIERS)
        .values_list("land_type", "land_id", "jour", "page")
        .annotate(nombre=visites)
        .order_by()
    )
    return _faits(diagnostics, Kind.DIAGNOSTIC_CONSULTE, Source.PAGE_VIEW) + [
        ImpactFact(
            land_type=land_type,
            land_id=land_id,
            date=jour,
            kind=Kind.LEVIER_CONSULTE,
            source=Source.PAGE_VIEW,
            detail=page,
            count=nombre,
        )
        for land_type, land_id, jour, page, nombre in leviers
    ]


def _faits_liens() -> list[ImpactFact]:
    clics = (
        OutlinkClick.objects.annotate(jour=TruncDate("created_at"))
        .values_list("land_type", "land_id", "jour", "host")
        .annotate(nombre=Count("id"))
        .order_by()
    )
    return [
        ImpactFact(
            land_type=land_type,
            land_id=land_id,
            date=jour,
            kind=Kind.LIEN_CLIQUE,
            source=Source.OUTLINK,
            detail=host,
            count=nombre,
        )
        for land_type, land_id, jour, host, nombre in clics
    ]


# Noms successifs des pages de leviers dans les adresses de l'ancien système.
LEVIERS_MATOMO = {
    "friches": "friches",
    "friches-urbaines": "friches",
    "vacance-des-logements": "vacance-des-logements",
    "logements-vacants": "vacance-des-logements",
    "logement-vacant": "vacance-des-logements",
    "residences-secondaires": "residences-secondaires",
}


def import_matomo(lignes) -> dict[str, int]:
    """
    Remplace l'historique Matomo des leviers consultés et des liens cliqués.

    `lignes` : dictionnaires `date` (AAAA-MM-JJ), `page`, `visits`, et soit
    `project_id` (adresses de l'ancien système, rattachées au territoire du
    projet), soit `land_type` et `land_id`. Une `page` de la forme
    `lien:<site>` désigne un clic sur un lien externe. Renvoie le bilan de l'import.
    """
    lignes = list(lignes)
    ids = {int(ligne["project_id"]) for ligne in lignes if ligne.get("project_id")}
    territoires = {
        pk: (land_type, land_id)
        for pk, land_type, land_id in Project.objects.filter(pk__in=ids).values_list("pk", "land_type", "land_id")
    }
    totaux: Counter = Counter()
    bilan = Counter(lues=len(lignes))
    for ligne in lignes:
        page = ligne["page"]
        if page.startswith("lien:"):
            kind, detail = Kind.LIEN_CLIQUE, page.removeprefix("lien:")
        else:
            kind, detail = Kind.LEVIER_CONSULTE, LEVIERS_MATOMO.get(page)
        if ligne.get("project_id"):
            land_type, land_id = territoires.get(int(ligne["project_id"]), (None, None))
        else:
            land_type, land_id = ligne.get("land_type"), ligne.get("land_id")
        if not detail:
            bilan["page_inconnue"] += 1
        elif not land_type or not land_id:
            bilan["territoire_inconnu"] += 1
        else:
            totaux[(land_type, land_id, ligne["date"], kind, detail)] += int(ligne["visits"])
    faits = [
        ImpactFact(
            land_type=land_type,
            land_id=land_id,
            date=jour,
            kind=kind,
            source=Source.MATOMO,
            detail=detail,
            count=nombre,
        )
        for (land_type, land_id, jour, kind, detail), nombre in totaux.items()
    ]
    with transaction.atomic():
        ImpactFact.objects.filter(source=Source.MATOMO).delete()
        ImpactFact.objects.bulk_create(faits, batch_size=2000)
    bilan["faits"] = len(faits)
    bilan["leviers_consultes"] = sum(n for cle, n in totaux.items() if cle[3] == Kind.LEVIER_CONSULTE)
    bilan["liens_cliques"] = sum(n for cle, n in totaux.items() if cle[3] == Kind.LIEN_CLIQUE)
    return dict(bilan)


# Les packages de rapports locaux des communes au RNU, un par département, ont
# existé de juillet 2024 au 20 février 2026. Le détail de leurs téléchargements a
# été supprimé avec la fonctionnalité : on sait seulement que tous ont été
# téléchargés au moins une fois. Le fait est donc déclaré, une fois par
# département, et daté du dernier jour où il a pu se produire.
PACKAGES_RNU_SUPPRIMES_LE = date(2026, 2, 20)
PACKAGES_RNU_DETAIL = "date et nombre de téléchargements inconnus"


def _departements() -> list[str]:
    return list(LandModel.objects.filter(land_type=AdminRef.DEPARTEMENT).values_list("land_id", flat=True))


def _faits_packages_rnu() -> list[ImpactFact]:
    return [
        ImpactFact(
            land_type=AdminRef.DEPARTEMENT,
            land_id=land_id,
            date=PACKAGES_RNU_SUPPRIMES_LE,
            kind=Kind.PACKAGE_RNU_TELECHARGE,
            source=Source.PACKAGE_RNU,
            detail=PACKAGES_RNU_DETAIL,
            count=1,
        )
        for land_id in _departements()
    ]


COLLECTEURS: dict[str, Callable[[], list[ImpactFact]]] = {
    Source.REPORT_DRAFT: _faits_brouillons,
    Source.EXPORT_JOB: _faits_exports,
    Source.REQUEST: _faits_demandes,
    Source.USER: _faits_utilisateurs,
    Source.PAGE_VIEW: _faits_pages_vues,
    Source.OUTLINK: _faits_liens,
    Source.PACKAGE_RNU: _faits_packages_rnu,
}


def collect() -> dict[str, int]:
    """Recalcule les faits de chaque source et renvoie le nombre de faits écrits par source."""
    bilan = {}
    for source, collecteur in COLLECTEURS.items():
        faits = collecteur()
        with transaction.atomic():
            ImpactFact.objects.filter(source=source).delete()
            ImpactFact.objects.bulk_create(faits, batch_size=2000)
        bilan[source] = len(faits)
    return bilan


def usage_par_statut(land_type: str, land_id: str) -> list[dict]:
    """
    Usage d'un territoire selon qui agit : un utilisateur dont c'est le territoire
    principal, un autre utilisateur connecté, ou un visiteur sans compte. Lu dans
    les tables du site. L'historique Matomo, importé sous forme de totaux par jour,
    ne permet pas cette distinction : il a sa propre colonne.
    """
    territoire = {"land_type": land_type, "land_id": land_id}
    visites = Count("visit_id", distinct=True, filter=~Q(visit_id="")) + Count("id", filter=Q(visit_id=""))
    connecte = Q(user__isnull=False)
    du_territoire = Q(user__main_land_type=land_type, user__main_land_id=land_id)

    def nombre_de_visites(vues, *groupes) -> int:
        par_jour = vues.annotate(jour=TruncDate("created_at")).values("jour", *groupes).annotate(n=visites).order_by()
        return sum(jour["n"] for jour in par_jour)

    def historique_matomo(kind) -> int:
        faits = ImpactFact.objects.filter(source=Source.MATOMO, kind=kind, **territoire)
        return faits.aggregate(total=Sum("count"))["total"] or 0

    vues = PageView.objects.filter(**territoire)
    clics = OutlinkClick.objects.filter(**territoire)
    brouillons = ReportDraft.objects.filter(report_type=RAPPORT_LOCAL, **territoire)
    exports = ExportJob.objects.filter(report_type=RAPPORT_LOCAL, status=ExportJob.Status.COMPLETED, **territoire)

    def ligne(libelle: str, compter, matomo: int | None = None, sans_compte: bool = True) -> dict:
        """`compter` donne le nombre pour un public ; un rapport ou un export exige un compte."""
        return {
            "libelle": libelle,
            "du_territoire": compter(connecte & du_territoire),
            "autres_comptes": compter(connecte & ~du_territoire),
            "sans_compte": compter(~connecte) if sans_compte else None,
            "matomo": matomo,
        }

    return [
        ligne("Consultations du diagnostic (visites)", lambda public: nombre_de_visites(vues.filter(public))),
        ligne(
            "Pages de leviers consultées (visites)",
            lambda public: nombre_de_visites(vues.filter(public, page__in=LEVIERS), "page"),
            matomo=historique_matomo(Kind.LEVIER_CONSULTE),
        ),
        ligne(
            "Liens externes cliqués",
            lambda public: clics.filter(public).count(),
            matomo=historique_matomo(Kind.LIEN_CLIQUE),
        ),
        ligne(
            "Rapports locaux créés (nouveau système)",
            lambda public: brouillons.filter(public).count(),
            sans_compte=False,
        ),
        ligne(
            "Exports PDF de rapport local (nouveau système)",
            lambda public: exports.filter(public).count(),
            sans_compte=False,
        ),
        ligne(
            "Comptes distincts ayant consulté",
            lambda public: vues.filter(public).values("user_id").distinct().count(),
            sans_compte=False,
        ),
    ]


def _ligne(date, evenement: str, detail: str = "", utilisateur=None, jour_seul: bool = False) -> dict:
    return {
        "date": date,
        "evenement": evenement,
        "detail": detail,
        "utilisateur": utilisateur,
        # L'historique Matomo n'est connu qu'au jour près, sans heure ni utilisateur.
        "jour_seul": jour_seul,
    }


def _journal_audience(territoire: dict, limit: int):
    for vue in PageView.objects.filter(**territoire).select_related("user")[:limit]:
        evenement = "Page de levier consultée" if vue.page in LEVIERS else "Page vue"
        yield _ligne(vue.created_at, evenement, vue.page, vue.user)
    for clic in OutlinkClick.objects.filter(**territoire).select_related("user")[:limit]:
        yield _ligne(clic.created_at, "Lien externe cliqué", f"{clic.host} (depuis {clic.page})", clic.user)


def _journal_matomo(territoire: dict, limit: int):
    libelles = {
        Kind.LEVIER_CONSULTE: "Page de levier consultée (historique Matomo)",
        Kind.LIEN_CLIQUE: "Lien externe cliqué (historique Matomo)",
    }
    faits = ImpactFact.objects.filter(source=Source.MATOMO, **territoire).order_by("-date")
    for fait in faits[:limit]:
        instant = timezone.make_aware(datetime.combine(fait.date, time.min))
        fois = f"{fait.count} fois" if fait.count > 1 else "1 fois"
        yield _ligne(
            instant, libelles.get(fait.kind, fait.get_kind_display()), f"{fait.detail}, {fois}", jour_seul=True
        )


def _journal_rapports(territoire: dict, limit: int):
    for brouillon in ReportDraft.objects.filter(**territoire).select_related("user").order_by("-updated_at")[:limit]:
        libelle = brouillon.get_report_type_display()
        yield _ligne(brouillon.created_at, f"{libelle} créé", brouillon.name, brouillon.user)
        # Le brouillon ne garde que sa dernière modification.
        if (brouillon.updated_at - brouillon.created_at).total_seconds() > 60:
            yield _ligne(
                brouillon.updated_at, f"{libelle} modifié (dernière modification)", brouillon.name, brouillon.user
            )
    for export in ExportJob.objects.filter(**territoire).select_related("user")[:limit]:
        libelle = export.get_report_type_display() or "Rapport"
        yield _ligne(export.created_at, f"{libelle} exporté en PDF", export.get_status_display(), export.user)


def _journal_ancien_systeme(territoire: dict, limit: int):
    demandes = Request.objects.filter(
        project__land_type=territoire["land_type"], project__land_id=territoire["land_id"]
    ).select_related("user")
    for demande in demandes.order_by("-created_date")[:limit]:
        yield _ligne(
            demande.created_date,
            f"{demande.get_requested_document_display()} demandé (ancien système)",
            "envoyé" if demande.done else "non envoyé",
            demande.user,
        )
    for projet in Project.objects.filter(**territoire).select_related("user").order_by("-created_date")[:limit]:
        yield _ligne(projet.created_date, "Diagnostic créé (ancien système)", projet.name or "", projet.user)


def _journal_utilisateurs(territoire: dict, limit: int):
    utilisateurs = get_user_model().objects.filter(
        main_land_type=territoire["land_type"], main_land_id=territoire["land_id"]
    )
    for utilisateur in utilisateurs.order_by("-date_joined")[:limit]:
        yield _ligne(utilisateur.created_at or utilisateur.date_joined, "Utilisateur inscrit", "", utilisateur)


def _journal_packages_rnu(territoire: dict, limit: int):
    for fait in ImpactFact.objects.filter(source=Source.PACKAGE_RNU, **territoire)[:limit]:
        instant = timezone.make_aware(datetime.combine(fait.date, time.min))
        yield _ligne(instant, f"{fait.get_kind_display()} (au plus tard ce jour)", fait.detail, jour_seul=True)


def journal(land_type: str, land_id: str, limit: int = 200) -> list[dict]:
    """
    Journal de toute l'activité connue sur un territoire, du plus récent au plus
    ancien : pages vues et leviers consultés, clics sortants, rapports, exports,
    demandes et diagnostics de l'ancien système, inscriptions. Lu directement dans
    les tables du site ; l'historique Matomo, lui, n'existe que dans les faits.
    """
    territoire = {"land_type": land_type, "land_id": land_id}
    lignes = [
        ligne
        for source in (
            _journal_audience,
            _journal_matomo,
            _journal_packages_rnu,
            _journal_rapports,
            _journal_ancien_systeme,
            _journal_utilisateurs,
        )
        for ligne in source(territoire, limit)
        if ligne["date"]
    ]
    lignes.sort(key=lambda ligne: ligne["date"], reverse=True)
    return lignes[:limit]
