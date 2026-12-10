from unittest.mock import patch

from django.test import SimpleTestCase, TestCase
from django.urls import reverse
from django.utils import timezone

from project.impact import (
    collect,
    import_matomo,
    is_personnalise,
    journal,
    usage_par_statut,
)
from project.models import (
    ExportJob,
    ImpactFact,
    OutlinkClick,
    PageView,
    Project,
    ReportDraft,
    Request,
)
from users.models import User

Kind = ImpactFact.Kind
COMMUNE = {"land_type": "COMM", "land_id": "88029"}
EPCI = {"land_type": "EPCI", "land_id": "200068757"}


class IsPersonnaliseTests(SimpleTestCase):
    def test_empty_contents_are_not_personalised(self) -> None:
        self.assertFalse(is_personnalise(None))
        self.assertFalse(is_personnalise({}))
        self.assertFalse(is_personnalise({"introduction": "", "conclusion": "<p></p>"}))
        self.assertFalse(is_personnalise({"introduction": "<p>   </p>"}))

    def test_any_text_makes_the_report_personalised(self) -> None:
        self.assertTrue(is_personnalise({"introduction": "", "conclusion": "<p>Notre analyse</p>"}))


class CollectImpactTests(TestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email="test@test.com", password="testpass123", first_name="Test", last_name="User"
        )
        self.today = timezone.localdate()
        # La table des territoires n'existe pas dans la base de test : par défaut, aucun département.
        patcher = patch("project.impact._departements", return_value=[])
        self.departements = patcher.start()
        self.addCleanup(patcher.stop)

    def total(self, kind: str, land: dict) -> int:
        return sum(ImpactFact.objects.filter(kind=kind, **land).values_list("count", flat=True))

    def draft(self, report_type: str = "rapport-local", content: dict | None = None, **land) -> ReportDraft:
        return ReportDraft.objects.create(
            user=self.user, report_type=report_type, name="Rapport", content=content or {}, **land
        )

    def export(self, report_type: str = "rapport-local", status: str = ExportJob.Status.COMPLETED, **land) -> None:
        ExportJob.objects.create(user=self.user, report_type=report_type, status=status, **land)

    def test_counts_local_report_drafts_per_territory(self) -> None:
        self.draft(**COMMUNE)
        self.draft(content={"introduction": "<p>Notre analyse</p>"}, **COMMUNE)
        self.draft(content={"introduction": "<p></p>"}, **EPCI)
        self.draft(report_type="rapport-complet", **COMMUNE)
        self.draft()

        collect()

        self.assertEqual(self.total(Kind.RAPPORT_LOCAL_CREE, COMMUNE), 2)
        self.assertEqual(self.total(Kind.RAPPORT_LOCAL_PERSONNALISE, COMMUNE), 1)
        self.assertEqual(self.total(Kind.RAPPORT_LOCAL_CREE, EPCI), 1)
        self.assertEqual(self.total(Kind.RAPPORT_LOCAL_PERSONNALISE, EPCI), 0)
        self.assertEqual(ImpactFact.objects.filter(source=ImpactFact.Source.REPORT_DRAFT).count(), 3)
        self.assertEqual(set(ImpactFact.objects.values_list("date", flat=True)), {self.today})

    def test_counts_only_completed_local_report_exports(self) -> None:
        self.export(**COMMUNE)
        self.export(**COMMUNE)
        self.export(status=ExportJob.Status.FAILED, **COMMUNE)
        self.export(report_type="rapport-complet", **COMMUNE)

        collect()

        self.assertEqual(self.total(Kind.RAPPORT_LOCAL_EXPORTE, COMMUNE), 2)

    def test_counts_requests_of_the_former_system_on_their_project_territory(self) -> None:
        project = Project.objects.create(name="Diagnostic", user=self.user, **EPCI)
        common = {"user": self.user, "email": self.user.email, "requested_document": "rapport-local"}
        Request.objects.create(project=project, done=True, **common)
        Request.objects.create(project=project, done=False, **common)
        Request.objects.create(project=None, done=True, **common)
        Request.objects.create(
            project=project, done=True, user=self.user, email=self.user.email, requested_document="rapport-complet"
        )

        collect()

        self.assertEqual(self.total(Kind.RAPPORT_LOCAL_DEMANDE, EPCI), 1)
        self.assertEqual(ImpactFact.objects.count(), 1)

    def test_counts_users_on_their_main_territory(self) -> None:
        for index in range(2):
            User.objects.create_user(
                email=f"agent{index}@test.com",
                password="testpass123",
                first_name="Agent",
                last_name="Territorial",
                main_land_type=COMMUNE["land_type"],
                main_land_id=COMMUNE["land_id"],
            )

        collect()

        # L'utilisateur de setUp n'a pas de territoire principal : il n'est compté nulle part.
        self.assertEqual(self.total(Kind.UTILISATEUR_INSCRIT, COMMUNE), 2)
        self.assertEqual(ImpactFact.objects.filter(kind=Kind.UTILISATEUR_INSCRIT).count(), 1)

    def test_collect_can_be_replayed_without_duplicates(self) -> None:
        self.draft(**COMMUNE)
        self.export(**COMMUNE)

        first = collect()
        second = collect()

        self.assertEqual(first, second)
        self.assertEqual(ImpactFact.objects.count(), 2)
        self.assertEqual(self.total(Kind.RAPPORT_LOCAL_CREE, COMMUNE), 1)

    def test_collect_removes_facts_whose_source_disappeared(self) -> None:
        draft = self.draft(**COMMUNE)
        collect()
        draft.delete()

        collect()

        self.assertEqual(ImpactFact.objects.count(), 0)

    def test_counts_visits_not_page_views(self) -> None:
        for page in ("synthese", "friches", "friches"):
            PageView.objects.create(page=page, visit_id="visite-1", **COMMUNE)
        PageView.objects.create(page="vacance-des-logements", visit_id="visite-2", **COMMUNE)
        PageView.objects.create(page="consommation", visit_id="visite-3", **EPCI)

        collect()

        self.assertEqual(self.total(Kind.DIAGNOSTIC_CONSULTE, COMMUNE), 2)
        self.assertEqual(self.total(Kind.DIAGNOSTIC_CONSULTE, EPCI), 1)
        leviers = dict(ImpactFact.objects.filter(kind=Kind.LEVIER_CONSULTE, **COMMUNE).values_list("detail", "count"))
        self.assertEqual(leviers, {"friches": 1, "vacance-des-logements": 1})
        self.assertEqual(self.total(Kind.LEVIER_CONSULTE, EPCI), 0)

    def test_page_views_without_visit_id_count_as_separate_visits(self) -> None:
        for _ in range(3):
            PageView.objects.create(page="friches", visit_id="", **COMMUNE)
        PageView.objects.create(page="friches", visit_id="visite-1", **COMMUNE)

        collect()

        self.assertEqual(self.total(Kind.DIAGNOSTIC_CONSULTE, COMMUNE), 4)
        self.assertEqual(self.total(Kind.LEVIER_CONSULTE, COMMUNE), 4)

    def test_counts_outlink_clicks_per_destination(self) -> None:
        for _ in range(2):
            OutlinkClick.objects.create(page="friches", host="cartofriches.cerema.fr", **COMMUNE)
        OutlinkClick.objects.create(page="friches", host="urbanvitaliz.fr", **COMMUNE)

        collect()

        liens = dict(ImpactFact.objects.filter(kind=Kind.LIEN_CLIQUE, **COMMUNE).values_list("detail", "count"))
        self.assertEqual(liens, {"cartofriches.cerema.fr": 2, "urbanvitaliz.fr": 1})

    def test_collect_keeps_the_matomo_history(self) -> None:
        import_matomo(
            [{"date": "2025-06-30", "land_type": "COMM", "land_id": "88029", "page": "friches", "visits": "3"}]
        )

        collect()

        self.assertEqual(self.total(Kind.LEVIER_CONSULTE, COMMUNE), 3)

    def test_declares_one_downloaded_rnu_package_per_departement(self) -> None:
        self.departements.return_value = ["88", "2A"]

        collect()
        collect()

        packages = ImpactFact.objects.filter(kind=Kind.PACKAGE_RNU_TELECHARGE)
        self.assertEqual(
            sorted(packages.values_list("land_type", "land_id", "count")), [("DEPART", "2A", 1), ("DEPART", "88", 1)]
        )
        self.assertEqual(self.total(Kind.PACKAGE_RNU_TELECHARGE, COMMUNE), 0)


class ImportMatomoTests(TestCase):
    def test_attaches_former_urls_to_the_project_territory_and_merges_page_names(self) -> None:
        project = Project.objects.create(name="Diagnostic", **EPCI)
        report = import_matomo(
            [
                {"date": "2025-01-10", "project_id": str(project.pk), "page": "logements-vacants", "visits": "2"},
                {"date": "2025-01-10", "project_id": str(project.pk), "page": "vacance-des-logements", "visits": "1"},
                {"date": "2025-06-23", "project_id": str(project.pk), "page": "friches-urbaines", "visits": "4"},
                {"date": "2025-06-23", "project_id": "999999", "page": "friches", "visits": "5"},
                {"date": "2025-06-23", "project_id": str(project.pk), "page": "consommation", "visits": "7"},
            ]
        )

        facts = {
            (str(date), detail): count
            for date, detail, count in ImpactFact.objects.filter(source="matomo", **EPCI).values_list(
                "date", "detail", "count"
            )
        }
        self.assertEqual(facts, {("2025-01-10", "vacance-des-logements"): 3, ("2025-06-23", "friches"): 4})
        self.assertEqual(report["territoire_inconnu"], 1)
        self.assertEqual(report["page_inconnue"], 1)
        self.assertEqual(report["leviers_consultes"], 7)

    def test_imports_outlink_clicks_attached_to_a_territory(self) -> None:
        report = import_matomo(
            [{"date": "2026-06-02", **COMMUNE, "page": "lien:cartofriches.cerema.fr", "visits": "2"}]
        )

        fact = ImpactFact.objects.get()
        self.assertEqual((fact.kind, fact.detail, fact.count), (Kind.LIEN_CLIQUE, "cartofriches.cerema.fr", 2))
        self.assertEqual(report["liens_cliques"], 2)

    def test_each_import_replaces_the_previous_one(self) -> None:
        row = {"date": "2025-06-30", "land_type": "COMM", "land_id": "88029", "page": "friches", "visits": "3"}
        import_matomo([row])
        import_matomo([{**row, "visits": "1"}])

        self.assertEqual(list(ImpactFact.objects.values_list("count", flat=True)), [1])


class JournalTests(TestCase):
    def test_lists_every_known_activity_of_a_territory_most_recent_first(self) -> None:
        user = User.objects.create_user(
            email="agent@test.com",
            password="testpass123",
            first_name="Agent",
            last_name="Territorial",
            **{
                "main_land_type": COMMUNE["land_type"],
                "main_land_id": COMMUNE["land_id"],
            },
        )
        ReportDraft.objects.create(user=user, report_type="rapport-local", name="Rapport", **COMMUNE)
        ExportJob.objects.create(user=user, report_type="rapport-local", status="completed", **COMMUNE)
        PageView.objects.create(page="friches", user=user, **COMMUNE)
        OutlinkClick.objects.create(page="friches", host="urbanvitaliz.fr", **COMMUNE)
        PageView.objects.create(page="consommation", **COMMUNE)
        PageView.objects.create(page="friches", **EPCI)
        import_matomo([{"date": "2025-06-30", **COMMUNE, "page": "vacance-des-logements", "visits": "3"}])

        lines = journal(**COMMUNE)

        self.assertEqual(
            sorted(line["evenement"] for line in lines),
            [
                "Lien externe cliqué",
                "Page de levier consultée",
                "Page de levier consultée (historique Matomo)",
                "Page vue",
                "Rapport local créé",
                "Rapport local exporté en PDF",
                "Utilisateur inscrit",
            ],
        )
        self.assertEqual(lines, sorted(lines, key=lambda line: line["date"], reverse=True))


class AudienceApiTests(TestCase):
    """La table des territoires n'existe pas en test : sa lecture est remplacée."""

    ORIGIN = "http://testserver"

    def post(self, name: str, land_exists: bool = True, origin: str | None = ORIGIN, **data):
        payload = {**COMMUNE, "page": "friches", "visit_id": "0000-1111", **data}
        headers = {"HTTP_ORIGIN": origin} if origin else {}
        with patch("project.api_views.AudienceAPIView.LandModel.objects.filter") as land_filter:
            land_filter.return_value.exists.return_value = land_exists
            return self.client.post(reverse(f"api:{name}"), payload, content_type="application/json", **headers)

    def test_records_an_anonymous_page_view(self) -> None:
        response = self.post("audience-page-view")

        self.assertEqual(response.status_code, 204)
        view = PageView.objects.get()
        self.assertEqual(
            (view.land_type, view.land_id, view.page, view.visit_id), ("COMM", "88029", "friches", "0000-1111")
        )
        self.assertIsNone(view.user)

    def test_keeps_the_logged_in_user(self) -> None:
        user = User.objects.create_user(email="a@test.com", password="testpass123", first_name="A", last_name="B")
        self.client.force_login(user)

        self.post("audience-page-view")

        self.assertEqual(PageView.objects.get().user, user)

    def test_rejects_requests_that_do_not_come_from_a_page_of_the_site(self) -> None:
        self.assertEqual(self.post("audience-page-view", origin=None).status_code, 403)
        self.assertEqual(self.post("audience-page-view", origin="https://ailleurs.example").status_code, 403)
        self.assertEqual(PageView.objects.count(), 0)

    def test_rejects_unknown_pages_and_unknown_territories(self) -> None:
        self.assertEqual(self.post("audience-page-view", page="admin").status_code, 400)
        self.assertEqual(self.post("audience-page-view", land_exists=False).status_code, 400)
        self.assertEqual(PageView.objects.count(), 0)

    def test_records_an_outlink_click_by_its_destination_site(self) -> None:
        response = self.post("audience-outlink", host="cartofriches.cerema.fr")

        self.assertEqual(response.status_code, 204)
        self.assertEqual(OutlinkClick.objects.get().host, "cartofriches.cerema.fr")

    def test_rejects_destinations_that_are_not_domain_names(self) -> None:
        for host in ("<script>alert(1)<", 'exemple.fr"onmouseover=alert(1)', "=cmd|calc.exe", "a" * 101):
            self.assertEqual(self.post("audience-outlink", host=host).status_code, 400, host)
        self.assertEqual(self.post("audience-outlink").status_code, 400)
        self.assertEqual(OutlinkClick.objects.count(), 0)


class UsageParStatutTests(TestCase):
    def test_separates_local_users_other_accounts_anonymous_visitors_and_the_matomo_history(self) -> None:
        local = User.objects.create_user(
            email="agent@test.com",
            password="testpass123",
            first_name="Agent",
            last_name="Local",
            main_land_type=COMMUNE["land_type"],
            main_land_id=COMMUNE["land_id"],
        )
        other = User.objects.create_user(email="ddt@test.com", password="testpass123", first_name="A", last_name="B")
        PageView.objects.create(page="synthese", visit_id="locale", user=local, **COMMUNE)
        PageView.objects.create(page="friches", visit_id="locale", user=local, **COMMUNE)
        PageView.objects.create(page="friches", visit_id="autre", user=other, **COMMUNE)
        PageView.objects.create(page="friches", visit_id="anonyme-1", **COMMUNE)
        PageView.objects.create(page="consommation", visit_id="anonyme-2", **COMMUNE)
        OutlinkClick.objects.create(page="friches", host="urbanvitaliz.fr", **COMMUNE)
        ReportDraft.objects.create(user=local, report_type="rapport-local", name="Rapport", **COMMUNE)
        ReportDraft.objects.create(user=other, report_type="rapport-local", name="Rapport", **COMMUNE)
        ExportJob.objects.create(user=other, report_type="rapport-local", status="completed", **COMMUNE)
        PageView.objects.create(page="friches", visit_id="ailleurs", user=local, **EPCI)
        import_matomo([{"date": "2025-06-30", **COMMUNE, "page": "friches", "visits": "3"}])

        rows = {
            row["libelle"]: (row["du_territoire"], row["autres_comptes"], row["sans_compte"], row["matomo"])
            for row in usage_par_statut(**COMMUNE)
        }

        self.assertEqual(
            rows,
            {
                "Consultations du diagnostic (visites)": (1, 1, 2, None),
                "Pages de leviers consultées (visites)": (1, 1, 1, 3),
                "Liens externes cliqués": (0, 0, 1, 0),
                "Rapports locaux créés (nouveau système)": (1, 1, None, None),
                "Exports PDF de rapport local (nouveau système)": (0, 1, None, None),
                "Comptes distincts ayant consulté": (1, 1, None, None),
            },
        )
