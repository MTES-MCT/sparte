"""
DAG qui produit les tuiles vectorielles du carroyage de l'artificialisation pour la carte
nationale (`/carte`, rubrique « Visualiser l'artificialisation »).

Le fichier produit, `carroyage_artif_national.pmtiles`, montre l'artificialisation sur le
maillage du carroyage de la consommation d'espaces (`carroyage_national.pmtiles`, DAG
`create_carroyage_national_vector_tiles`) : les carreaux de 1 km × 1 km de la grille EPSG:3035
du Cerema, regroupés en blocs de 2 km puis 5 km aux petits zooms. Chaque carreau ou bloc porte
la surface artificialisée (`artif`) et la surface désartificialisée (`desartif`) entre les
deux millésimes OCS GE de chaque département, en m² par km², les mêmes ramenées à une année
(`artif_annuel`, `desartif_annuel`, la durée entre deux millésimes variant d'un département à
l'autre), leur différence (`artif_net_annuel`, le rythme annuel d'artificialisation nette : c'est
lui que la carte dessine), et les codes des régions, des départements et des EPCI qu'il recoupe.

La grille du Cerema ne couvre que la métropole. Les DROM ont la leur, tracée dans la projection
d'origine de chaque territoire, aux mêmes résolutions : leurs carreaux figurent deux fois dans
le fichier, à leur position réelle et déplacés près de l'Hexagone, là où le fond de la France
entière place leur région (attribut `placement`, absent en métropole).

Le découpage par zoom et les options tippecanoe sont ceux du carroyage de la consommation
(`include/carroyage_national.py`) : les deux cartes changent de résolution aux mêmes zooms.

Ce que le DAG écrit :
- dans l'entrepôt, les tables des quatre modèles de `DBT_MODELS` (`dbt build`, tests de données
  compris), deux pour la métropole et deux pour les DROM. Le premier de chaque paire répartit
  les objets de différence OCS GE entre les carreaux, le second les regroupe par résolution :
  les deux requêtes de la métropole s'exécutent en une quinzaine de secondes (mesuré en
  lecture seule le 1er décembre 2026) ;
- sur S3, `vector_tiles/carroyage_artif_national.geojson` (export intermédiaire) puis
  `vector_tiles/carroyage_artif_national.pmtiles`, rendu lisible publiquement.

Prérequis : les modèles `difference_commune_artif`, `artif_flux_commune`, `commune` et
`national_map_drom_placement` sont construits (le DAG `ocsge` a tourné avec dbt). Seuls les
quatre modèles ci-dessus le sont ici, pas leurs parents.

À relancer après chaque livraison d'un millésime OCS GE : quand le DAG `ocsge` lance dbt, il
reconstruit ces tables, qui descendent de ses sources, mais pas les tuiles, et la carte
montrerait l'ancien flux du département, sans le dire.

Le DAG n'a pas de planification : il ne tourne que lorsqu'on le déclenche.
"""

from include.carroyage_national import (
    RESOLUTION_ATTRIBUTE,
    ZOOMS_BY_RESOLUTION_KM,
    get_tippecanoe_options,
)
from include.container import DomainContainer
from include.container import InfraContainer as Container
from include.dbt import DbtBuild
from include.utils import multiline_string_to_single_line
from pendulum import datetime

from airflow.sdk import dag, task

TILESET_NAME = "carroyage_artif_national"
GEOJSON_KEY = f"vector_tiles/{TILESET_NAME}.geojson"
PMTILES_KEY = f"vector_tiles/{TILESET_NAME}.pmtiles"

# Nom de la couche dans les tuiles : la carte le déclare comme `source-layer`
LAYER_NAME = TILESET_NAME

# Modèles des tuiles, écrits l'un après l'autre dans le même fichier : la métropole, puis les
# DROM. Ils ont les mêmes colonnes, dans le même ordre.
TILES_MODELS = [f"for_vector_tiles_{TILESET_NAME}", f"for_vector_tiles_{TILESET_NAME}_drom"]

# Sans « + » : seuls ces quatre modèles sont construits, pas leurs parents. dbt construit
# d'abord les carreaux de 1 km par commune, que les modèles des tuiles regroupent.
DBT_MODELS = ["artif_flux_carroyage_commune", "artif_flux_carroyage_drom_commune", *TILES_MODELS]

# Colonnes des modèles écrites dans les tuiles : toutes, sauf l'identifiant `idcarreau`, que
# les options partagées font écarter par tippecanoe. Le front lit ces attributs par leur nom.
# `placement` n'est écrit que pour les carreaux des DROM : il est nul en métropole.
TILE_ATTRIBUTES = [
    RESOLUTION_ATTRIBUTE,
    "artif",
    "desartif",
    "artif_annuel",
    "desartif_annuel",
    "artif_net_annuel",
    "placement",
    "REGION",
    "DEPART",
    "EPCI",
]

# Les options du carroyage de la consommation, aux mêmes zooms, et le nom de la couche : il
# ne doit pas dépendre du nom du fichier que tippecanoe lit.
TIPPECANOE_OPTIONS = [*get_tippecanoe_options(ZOOMS_BY_RESOLUTION_KM), f"--layer={LAYER_NAME}"]


def get_export_sql() -> str:
    """
    Requête de l'export : toutes les colonnes des modèles des tuiles, mis bout à bout.

    Sans guillemets : le gestionnaire d'export place la requête entre guillemets doubles dans
    une commande shell, où ceux de la requête disparaîtraient. Les colonnes "REGION", "DEPART"
    et "EPCI" ne peuvent donc pas y être nommées, et c'est tippecanoe qui écarte l'identifiant.
    """
    return " UNION ALL ".join(f"SELECT * FROM public_for_vector_tiles.{model}" for model in TILES_MODELS)


@dag(
    start_date=datetime(2026, 12, 1),
    # Pas de `@once` : sortir le DAG de pause créerait une exécution planifiée, en plus de
    # celle qu'on déclenche à la main
    schedule=None,
    catchup=False,
    doc_md=__doc__,
    max_active_runs=1,
    default_args={"owner": "Alexis Athlani", "retries": 3},
    tags=["OCS GE", "Artificialisation", "Carte nationale"],
)
def create_carroyage_artif_national_vector_tiles():
    bucket_name = Container().bucket_name()

    dbt_build = DbtBuild(select=DBT_MODELS, retries=0)

    @task.python
    def postgis_to_geojson():
        """Exporte les carreaux et les blocs, toutes résolutions empilées, vers GeoJSONSeq."""
        return (
            DomainContainer()
            .sql_to_geojsonseq_on_s3_handler()
            .export_sql_result_to_geojsonseq_on_s3(
                sql=multiline_string_to_single_line(get_export_sql()),
                s3_key=GEOJSON_KEY,
                s3_bucket=bucket_name,
            )
        )

    @task.python
    def geojson_to_pmtiles() -> str:
        """Convertit le GeoJSON en PMTiles avec tippecanoe et l'upload sur S3."""
        path_on_s3 = (
            DomainContainer()
            .geojson_on_s3_to_pmtiles_on_s3_handler()
            .convert_geojson_to_pmtiles_on_s3(
                s3_bucket=bucket_name,
                s3_geojson_key=GEOJSON_KEY,
                s3_pmtiles_key=PMTILES_KEY,
                tippecanoe_options=TIPPECANOE_OPTIONS,
            )
        )
        if path_on_s3 is None:
            raise ValueError(
                "Le carroyage de l'artificialisation ne contient pas assez de données pour générer des tuiles"
            )
        return path_on_s3

    @task.python
    def make_pmtiles_public():
        """Rend le fichier PMTiles accessible publiquement."""
        DomainContainer().s3_handler().set_key_publicly_visible(PMTILES_KEY, bucket_name)

    dbt_build >> postgis_to_geojson() >> geojson_to_pmtiles() >> make_pmtiles_public()


create_carroyage_artif_national_vector_tiles()
