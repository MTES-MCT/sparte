"""Proxy Django vers le bucket S3 Airflow (tuiles vectorielles et GeoJSON).

Sur certaines plateformes (ex. IGN-MUT), le bucket S3 n'est pas joignable depuis
le navigateur. Quand ``AWS_S3_USE_PROXY`` est activé, ``VECTOR_TILES_LOCATION``
et ``GEOJSON_LOCATION`` pointent vers ``/s3/…`` et cette vue relaie les requêtes
vers le bucket côté serveur.

L'accès S3 est signé avec ``AWS_ACCESS_KEY_ID``/``AWS_SECRET_ACCESS_KEY`` si elles
sont renseignées, anonyme (non signé) sinon.

Les tuiles PMTiles sont lues par le front via des requêtes HTTP partielles : l'en-tête
``Range`` est donc transmis à S3 et la réponse ``206 Partial Content`` (``Content-Range``,
``ETag``…) est restituée telle quelle.
"""

from functools import lru_cache

import boto3
from botocore import UNSIGNED
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings
from django.http import HttpResponse, StreamingHttpResponse
from django.views import View

# Seuls les préfixes publiés par Airflow sont exposés, pour ne pas ouvrir un proxy
# vers tout le bucket (ex. `media/`).
ALLOWED_LOCATIONS = ("vector_tiles", "geojson")

CHUNK_SIZE = 64 * 1024

ERROR_CODE_TO_STATUS = {
    "NoSuchKey": 404,
    "404": 404,
    "InvalidRange": 416,
}


@lru_cache(maxsize=1)
def get_s3_client():
    """Client S3 partagé (les clients boto3 sont thread-safe)."""
    config_kwargs = {
        "connect_timeout": 5,
        "read_timeout": 30,
        "retries": {"max_attempts": 2},
    }
    client_kwargs = {
        "endpoint_url": settings.AWS_S3_ENDPOINT_URL,
        "region_name": settings.AWS_S3_REGION_NAME,
    }
    if settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
        client_kwargs["aws_access_key_id"] = settings.AWS_ACCESS_KEY_ID
        client_kwargs["aws_secret_access_key"] = settings.AWS_SECRET_ACCESS_KEY
        config_kwargs["signature_version"] = settings.AWS_S3_SIGNATURE_VERSION
    else:
        config_kwargs["signature_version"] = UNSIGNED
    return boto3.client("s3", config=Config(**config_kwargs), **client_kwargs)


class S3ProxyView(View):
    def get(self, request, location: str, path: str) -> HttpResponse:
        if location not in ALLOWED_LOCATIONS or ".." in path.split("/"):
            return HttpResponse(status=404)

        params = {
            "Bucket": settings.AIRFLOW_S3_BUCKET_NAME,
            "Key": f"{location}/{path}",
        }
        range_header = request.headers.get("Range")
        if range_header:
            params["Range"] = range_header

        try:
            s3_object = get_s3_client().get_object(**params)
        except ClientError as e:
            error_code = e.response.get("Error", {}).get("Code", "")
            return HttpResponse(status=ERROR_CODE_TO_STATUS.get(error_code, 502))
        except BotoCoreError:
            return HttpResponse(status=502)

        response = StreamingHttpResponse(
            s3_object["Body"].iter_chunks(chunk_size=CHUNK_SIZE),
            status=206 if "ContentRange" in s3_object else 200,
            content_type=s3_object.get("ContentType") or "application/octet-stream",
        )
        response["Accept-Ranges"] = "bytes"
        response["Content-Length"] = s3_object["ContentLength"]
        if "ContentRange" in s3_object:
            response["Content-Range"] = s3_object["ContentRange"]
        if s3_object.get("ETag"):
            response["ETag"] = s3_object["ETag"]
        # Les GeoJSON sont publiés compressés (`.geojson.gz`, ContentEncoding gzip) :
        # l'en-tête doit être restitué pour que le navigateur décompresse.
        if s3_object.get("ContentEncoding"):
            response["Content-Encoding"] = s3_object["ContentEncoding"]
        response["Cache-Control"] = s3_object.get("CacheControl") or "max-age=86400"
        return response
