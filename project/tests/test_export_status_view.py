import json
from unittest import mock

from django.test import RequestFactory, SimpleTestCase

from project.api_views.ExportStatusView import ExportStatusView
from project.models import ExportJob


class ExportStatusViewTest(SimpleTestCase):
    def test_failed_job_does_not_expose_error_detail(self) -> None:
        job = ExportJob(
            status=ExportJob.Status.FAILED, error="Erreur de communication: ConnectionError: détail interne"
        )
        request = RequestFactory().get("/project/export/status/abc/")
        request.user = mock.Mock(is_authenticated=True)

        with mock.patch.object(ExportJob.objects, "get", return_value=job):
            response = ExportStatusView.as_view()(request, job_id="abc")

        self.assertEqual(response.status_code, 500)
        payload = json.loads(response.content)
        self.assertEqual(payload["status"], "failed")
        self.assertNotIn("détail interne", payload["error"])
