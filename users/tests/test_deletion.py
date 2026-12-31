from unittest import mock

from django.test import SimpleTestCase, TestCase, override_settings

from config.storages import ExportStorage
from home.models import Newsletter
from project.models import ExportJob, Request
from users.models import User
from utils.emails import delete_brevo_contact


class AccountDeletionTest(TestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email="jeanne.dupont@example.com", password="motdepasse", first_name="Jeanne", last_name="Dupont"
        )
        self.download = Request.objects.create(
            user=self.user,
            first_name="Jeanne",
            last_name="Dupont",
            email="Jeanne.Dupont@example.com",
            requested_document="rapport-complet",
        )
        self.other_download = Request.objects.create(
            first_name="Paul", last_name="Martin", email="paul@example.com", requested_document="rapport-local"
        )
        Newsletter.objects.create(email="jeanne.dupont@example.com")
        Newsletter.objects.create(email="paul@example.com")
        ExportJob.objects.create(user=self.user, pdf_file="rapport.pdf", status=ExportJob.Status.COMPLETED)

    def _delete_account(self, delete) -> tuple[mock.Mock, mock.Mock]:
        with (
            mock.patch("users.signals.delete_brevo_contact") as brevo,
            mock.patch.object(ExportStorage, "delete") as storage,
            self.captureOnCommitCallbacks(execute=True),
        ):
            delete()
        return brevo, storage

    def test_deletion_from_the_profile_erases_personal_data(self) -> None:
        self.client.force_login(self.user)

        brevo, storage = self._delete_account(lambda: self.client.post("/users/unsubscribe/"))

        self.assertFalse(User.objects.filter(email="jeanne.dupont@example.com").exists())
        self.assertFalse(ExportJob.objects.exists())
        # La demande reste comptée dans les statistiques, sans identité, historique compris
        self.download.refresh_from_db()
        self.assertIsNone(self.download.user)
        for request in [self.download, *Request.history.filter(id=self.download.pk)]:
            self.assertEqual((request.first_name, request.last_name, request.email), (None, None, ""))
        self.assertEqual(list(Newsletter.objects.values_list("email", flat=True)), ["paul@example.com"])
        storage.assert_called_once_with("rapport.pdf")
        brevo.assert_called_once_with("jeanne.dupont@example.com")

    def test_deletion_leaves_other_people_untouched(self) -> None:
        # Suppression groupée, comme depuis l'administration
        self._delete_account(User.objects.filter(pk=self.user.pk).delete)

        self.other_download.refresh_from_db()
        self.assertEqual(self.other_download.email, "paul@example.com")
        self.assertEqual(self.other_download.last_name, "Martin")

    def test_brevo_failure_does_not_block_the_deletion(self) -> None:
        with (
            mock.patch("users.signals.delete_brevo_contact", side_effect=ConnectionError),
            mock.patch.object(ExportStorage, "delete"),
            self.assertLogs("django.test", level="ERROR"),
            self.captureOnCommitCallbacks(execute=True),
        ):
            self.user.delete()
        self.assertFalse(User.objects.exists())


@mock.patch("utils.emails.delete")
class DeleteBrevoContactTest(SimpleTestCase):
    @override_settings(ENVIRONMENT="production", EMAIL_ENGINE="sendinblue")
    def test_contact_is_deleted_in_production(self, delete: mock.Mock) -> None:
        delete.return_value.status_code = 204
        delete_brevo_contact("jeanne+mda@example.com")
        self.assertEqual(
            delete.call_args.kwargs["url"], "https://api.brevo.com/v3/contacts/jeanne%2Bmda%40example.com"
        )

    @override_settings(ENVIRONMENT="staging", EMAIL_ENGINE="sendinblue")
    def test_other_environments_do_not_touch_the_contacts(self, delete: mock.Mock) -> None:
        delete_brevo_contact("jeanne@example.com")
        delete.assert_not_called()

    @override_settings(ENVIRONMENT="production", EMAIL_ENGINE="sendinblue")
    def test_unknown_contact_is_not_an_error(self, delete: mock.Mock) -> None:
        delete.return_value.status_code = 404
        delete_brevo_contact("jeanne@example.com")
        delete.return_value.raise_for_status.assert_not_called()
