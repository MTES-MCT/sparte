"""
DAG qui produit les tuiles vectorielles allégées du carroyage de consommation d'espaces
pour la carte nationale (`/carte`, France entière et Hexagone).

Le fichier `carroyage_lea.pmtiles` des diagnostics contient tous les attributs (98 colonnes)
à tous les zooms : ses tuiles de petite échelle pèsent des dizaines de Mo, ce qui le rend
inutilisable pour afficher la France entière. Ce DAG en produit une version allégée,
`carroyage_national.pmtiles` : consommation totale par année seulement, zooms 3 à 8.

Le fichier est multi-résolution. À l'échelle du pays un carreau de 1 km fait moins d'un
pixel : les petits zooms reçoivent donc des blocs de 5 km puis 2 km de côté, calculés par le
modèle dbt `for_vector_tiles_carroyage_national`, qui portent la même densité (m² par km²)
sous les mêmes attributs que les carreaux de 1 km. Voir `ZOOMS_BY_RESOLUTION_KM`, dans
`include/carroyage_national.py` : ce découpage et les options tippecanoe sont partagés avec
le carroyage de l'artificialisation (`create_carroyage_artif_national_vector_tiles`).

Le DAG produit aussi un fichier par destination de la consommation (`DESTINATIONS`), pour que
la carte ne charge que celle qui est affichée : `carroyage_national_<destination>.pmtiles`,
calculé par le modèle `for_vector_tiles_carroyage_national_<destination>` avec les mêmes
résolutions, les mêmes attributs et les mêmes options que le fichier de la consommation totale.
Chaque fichier contient une seule couche, qui porte son nom sans l'extension (voir
`get_tileset_names`).

Les sept modèles sont construits ensemble, à partir du même état de la source : les tests dbt
comparent la somme des destinations au total.

Prérequis : le DAG `ingest_carroyage_lea` a déjà tourné (le modèle
`for_vector_tiles_carroyage_lea` existe).
"""

from include.carroyage_national import ZOOMS_BY_RESOLUTION_KM, get_tippecanoe_options
from include.container import DomainContainer
from include.container import InfraContainer as Container
from include.dbt import DbtBuild
from include.utils import multiline_string_to_single_line
from pendulum import datetime

from airflow.sdk import TaskGroup, dag, task

VECTOR_TILES_DIR = "vector_tiles"
VECTOR_TILES_SCHEMA = "public_for_vector_tiles"
DBT_MODEL_PREFIX = "for_vector_tiles_"

# Jeu de tuiles de la consommation totale, et destinations qui ont chacune le leur. Les
# destinations doivent être celles de la macro dbt `carroyage_national_destinations` : un test
# pytest compare les deux listes.
TOTAL_TILESET_NAME = "carroyage_national"
DESTINATIONS = ["habitat", "activite", "mixte", "route", "ferroviaire", "inconnu"]


def get_destination_tileset_name(destination: str) -> str:
    return f"{TOTAL_TILESET_NAME}_{destination}"


def get_tileset_names() -> list[str]:
    """
    Retourne les noms des jeux de tuiles produits : celui de la consommation totale, puis
    celui de chaque destination.

    Tout se déduit de ce nom : le modèle dbt (`for_vector_tiles_<nom>`), l'export
    (`<nom>.geojson`), le fichier de tuiles (`<nom>.pmtiles`) et sa couche (`<nom>` :
    tippecanoe nomme la couche d'après le fichier qu'il lit).
    """
    return [TOTAL_TILESET_NAME, *(get_destination_tileset_name(destination) for destination in DESTINATIONS)]


def get_dbt_model_name(tileset_name: str) -> str:
    return f"{DBT_MODEL_PREFIX}{tileset_name}"


def get_geojson_key(tileset_name: str) -> str:
    return f"{VECTOR_TILES_DIR}/{tileset_name}.geojson"


def get_pmtiles_key(tileset_name: str) -> str:
    return f"{VECTOR_TILES_DIR}/{tileset_name}.pmtiles"


TIPPECANOE_OPTIONS = get_tippecanoe_options(ZOOMS_BY_RESOLUTION_KM)


@dag(
    start_date=datetime(2026, 11, 12),
    schedule="@once",
    catchup=False,
    doc_md=__doc__,
    max_active_runs=1,
    # Sept exports puis sept passages de tippecanoe : deux à la fois au plus, pour ne pas
    # saturer l'entrepôt ni la machine qui écrit les tuiles
    max_active_tasks=2,
    default_args={"owner": "Alexis Athlani", "retries": 3},
    tags=["Majic", "Cerema", "Carte nationale"],
)
def create_carroyage_national_vector_tiles():
    bucket_name = Container().bucket_name()

    # Sans « + » : seuls les modèles allégés sont construits, pas leurs parents
    dbt_build = DbtBuild(select=[get_dbt_model_name(tileset_name) for tileset_name in get_tileset_names()], retries=0)

    @task.python
    def postgis_to_geojson(tileset_name: str):
        """Exporte un carroyage allégé, toutes résolutions empilées, vers GeoJSONSeq."""
        sql = f"""
            SELECT
                *
            FROM
                {VECTOR_TILES_SCHEMA}.{get_dbt_model_name(tileset_name)}
        """
        return (
            DomainContainer()
            .sql_to_geojsonseq_on_s3_handler()
            .export_sql_result_to_geojsonseq_on_s3(
                sql=multiline_string_to_single_line(sql),
                s3_key=get_geojson_key(tileset_name),
                s3_bucket=bucket_name,
            )
        )

    @task.python
    def geojson_to_pmtiles(tileset_name: str) -> str:
        """Convertit le GeoJSON en PMTiles avec tippecanoe et l'upload sur S3."""
        path_on_s3 = (
            DomainContainer()
            .geojson_on_s3_to_pmtiles_on_s3_handler()
            .convert_geojson_to_pmtiles_on_s3(
                s3_bucket=bucket_name,
                s3_geojson_key=get_geojson_key(tileset_name),
                s3_pmtiles_key=get_pmtiles_key(tileset_name),
                tippecanoe_options=TIPPECANOE_OPTIONS,
            )
        )
        if path_on_s3 is None:
            raise ValueError(f"Le carroyage {tileset_name} ne contient pas assez de données pour générer des tuiles")
        return path_on_s3

    @task.python
    def make_pmtiles_public(tileset_name: str):
        """Rend le fichier PMTiles accessible publiquement."""
        DomainContainer().s3_handler().set_key_publicly_visible(get_pmtiles_key(tileset_name), bucket_name)

    def publish_tileset(tileset_name: str):
        """Enchaîne l'export, la conversion et la publication d'un jeu de tuiles, après dbt."""
        (
            dbt_build
            >> postgis_to_geojson(tileset_name)
            >> geojson_to_pmtiles(tileset_name)
            >> make_pmtiles_public(tileset_name)
        )

    # Les tâches de la consommation totale gardent leur nom ; celles d'une destination sont
    # regroupées sous le sien (`habitat.postgis_to_geojson`, etc.)
    publish_tileset(TOTAL_TILESET_NAME)
    for destination in DESTINATIONS:
        with TaskGroup(group_id=destination):
            publish_tileset(get_destination_tileset_name(destination))


create_carroyage_national_vector_tiles()
