"""Tests du proxy S3 (config.views.S3ProxyView)."""

from unittest import mock

from botocore.exceptions import ClientError
from django.test import RequestFactory, SimpleTestCase

from config.views import S3ProxyView


class FakeBody:
    def __init__(self, content: bytes):
        self.content = content

    def iter_chunks(self, chunk_size=None):
        return iter([self.content])


def s3_object(content: bytes = b"tile-data", **extra):
    return {"Body": FakeBody(content), "ContentLength": len(content), **extra}


def client_error(code: str) -> ClientError:
    return ClientError({"Error": {"Code": code}}, "GetObject")


@mock.patch("config.views.S3ProxyView.get_s3_client")
class S3ProxyViewTest(SimpleTestCase):
    def get(self, location: str, path: str, **headers):
        request = RequestFactory().get(f"/s3/{location}/{path}", headers=headers)
        return S3ProxyView.as_view()(request, location=location, path=path)

    def test_proxies_object_with_headers(self, get_s3_client):
        get_s3_client.return_value.get_object.return_value = s3_object(
            b"pmtiles-data",
            ContentType="application/octet-stream",
            ETag='"abc"',
            CacheControl="max-age=60",
        )

        response = self.get("vector_tiles", "occupation_du_sol_1_01.pmtiles")

        get_s3_client.return_value.get_object.assert_called_once_with(
            Bucket=mock.ANY, Key="vector_tiles/occupation_du_sol_1_01.pmtiles"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(b"".join(response.streaming_content), b"pmtiles-data")
        self.assertEqual(response["Content-Length"], "12")
        self.assertEqual(response["Accept-Ranges"], "bytes")
        self.assertEqual(response["ETag"], '"abc"')
        self.assertEqual(response["Cache-Control"], "max-age=60")

    def test_forwards_range_request_as_partial_content(self, get_s3_client):
        get_s3_client.return_value.get_object.return_value = s3_object(b"0123", ContentRange="bytes 0-3/100")

        response = self.get("vector_tiles", "a.pmtiles", Range="bytes=0-3")

        get_s3_client.return_value.get_object.assert_called_once_with(
            Bucket=mock.ANY, Key="vector_tiles/a.pmtiles", Range="bytes=0-3"
        )
        self.assertEqual(response.status_code, 206)
        self.assertEqual(response["Content-Range"], "bytes 0-3/100")

    def test_forwards_content_encoding_for_gzipped_geojson(self, get_s3_client):
        get_s3_client.return_value.get_object.return_value = s3_object(
            b"gz", ContentType="application/json", ContentEncoding="gzip"
        )

        response = self.get("geojson", "diff_1_2_01.geojson.gz")

        self.assertEqual(response["Content-Encoding"], "gzip")
        self.assertEqual(response["Content-Type"], "application/json")

    def test_missing_key_returns_404(self, get_s3_client):
        get_s3_client.return_value.get_object.side_effect = client_error("NoSuchKey")
        self.assertEqual(self.get("geojson", "missing.geojson").status_code, 404)

    def test_invalid_range_returns_416(self, get_s3_client):
        get_s3_client.return_value.get_object.side_effect = client_error("InvalidRange")
        response = self.get("vector_tiles", "a.pmtiles", Range="bytes=999999-")
        self.assertEqual(response.status_code, 416)

    def test_unexpected_s3_error_returns_502(self, get_s3_client):
        get_s3_client.return_value.get_object.side_effect = client_error("AccessDenied")
        self.assertEqual(self.get("vector_tiles", "a.pmtiles").status_code, 502)

    def test_location_outside_allowlist_returns_404(self, get_s3_client):
        self.assertEqual(self.get("media", "secret.pdf").status_code, 404)
        get_s3_client.return_value.get_object.assert_not_called()

    def test_path_traversal_returns_404(self, get_s3_client):
        self.assertEqual(self.get("vector_tiles", "../media/secret.pdf").status_code, 404)
        get_s3_client.return_value.get_object.assert_not_called()
