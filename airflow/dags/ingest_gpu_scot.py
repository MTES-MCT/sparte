"""
Ce DAG télécharge les périmètres SCoT du dernier export hebdomadaire du GPU
(Géoportail de l'urbanisme, voir `include/gpu_export.py`) et les ingère dans PostgreSQL
via ogr2ogr.

Le fichier est un geopackage **non archivé** (contrairement à Admin Express, livré en
7z) : une seule couche `scot` (EPSG:4326, géométrie `the_geom`). Il fournit une géométrie
de périmètre SCoT fiable et indépendante d'une liste de communes, servant de référence au
rattachement géographique commune -> SCoT.

Chaque lancement reprend le dernier export et remplace le fichier du bucket.
"""

import os
import tempfile
from logging import getLogger

from include.container import DomainContainer as Container
from include.container import InfraContainer
from include.gpu_export import download_gpu_export_file, get_latest_gpu_export_file
from pendulum import datetime

from airflow.sdk import dag, task

logger = getLogger(__name__)

FILENAME = "gpu_scot.gpkg"
LAYER_NAME = "scot"
TABLE_NAME = "gpu_scot"
SRID = 4326


@dag(
    start_date=datetime(2024, 1, 1),
    schedule="@once",
    catchup=False,
    doc_md=__doc__,
    max_active_runs=1,
    default_args={"owner": "Alexis Athlani", "retries": 3},
    tags=["GPU", "SCOT"],
)
def ingest_gpu_scot():
    bucket_name = InfraContainer().bucket_name()

    @task.python
    def download() -> None:
        """Télécharge le geopackage du dernier export GPU et le dépose sur le bucket S3."""
        with tempfile.TemporaryDirectory() as tmp_dir:
            localpath = os.path.join(tmp_dir, FILENAME)

            export_file = get_latest_gpu_export_file(LAYER_NAME)
            logger.info(f"Téléchargement de {export_file.url}")
            download_gpu_export_file(export_file, localpath)

            InfraContainer().s3().put_file(localpath, f"{bucket_name}/{FILENAME}")

    @task.python
    def ingest() -> None:
        """Ingère la couche `scot` du geopackage dans PostgreSQL."""
        Container().s3_geopackage_file_to_db_table_handler().ingest_s3_geopackage_file_to_db_table(
            s3_bucket=bucket_name,
            s3_key=FILENAME,
            table_name=TABLE_NAME,
            layer_name=LAYER_NAME,
            srid=SRID,
        )

    download() >> ingest()


ingest_gpu_scot()
