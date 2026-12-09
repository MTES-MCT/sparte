"""
Découpage par zoom et options tippecanoe des carroyages de la carte nationale, communs aux
DAG qui en produisent des tuiles : `create_carroyage_national_vector_tiles` (consommation
d'espaces) et `create_carroyage_artif_national_vector_tiles` (artificialisation).

Les deux cartes dessinent le même maillage, la grille de 1 km du Cerema et ses blocs de 2 km
et 5 km (macro dbt `carroyage_national_resolutions_km`) : elles doivent aussi changer de
résolution aux mêmes zooms, pour que l'on passe de l'une à l'autre sans que les carreaux
changent de taille. D'où une seule définition, ici, et non dans l'un des deux DAG : un DAG
qui en importe un autre le fait enregistrer une seconde fois par Airflow, sous son fichier.
"""

from include import vector_tiles
from include.vector_tiles import get_zoom_bounds

# Attributs des modèles dbt `for_vector_tiles_carroyage_*national*` : le côté du carreau ou du
# bloc, que le filtre par zoom lit, et son identifiant, écarté des tuiles
RESOLUTION_ATTRIBUTE = "resolution_km"
IDENTIFIER_ATTRIBUTE = "idcarreau"

# Plage de zooms de tuiles (premier, dernier) servie par chaque résolution des modèles dbt
# (côté du bloc en km). Les résolutions doivent être celles de la macro dbt
# `carroyage_national_resolutions_km` : un test pytest compare les deux listes.
#
# MapLibre affiche les tuiles du zoom z entre les zooms de carte z et z + 1, où un pixel
# couvre, à la latitude de la France (46,5° N), de 53 880 / 2^z mètres à la moitié. Côté
# d'une maille à l'écran selon le zoom de tuile :
#
#   zoom   1 km partout      résolution retenue
#   3      0,15 à 0,3 px     5 km : 0,7 à 1,5 px
#   4      0,3 à 0,6 px      5 km : 1,5 à 3 px
#   5      0,6 à 1,2 px      5 km : 3 à 6 px
#   6      1,2 à 2,4 px      2 km : 2,4 à 4,8 px
#   7      2,4 à 4,8 px      1 km : 2,4 à 4,8 px
#   8      4,8 à 9,5 px      1 km : 4,8 à 9,5 px (et davantage au-delà, en surzoom)
#
# À partir du zoom 5, chaque zoom reçoit la résolution la plus fine dont la maille fait au
# moins 2,4 px : en dessous, le détail ne se voit pas et ne fait qu'alourdir les tuiles. Aux
# zooms 3 et 4 les blocs de 5 km suffisent : pour la consommation, tout le pays tient en
# 21 775 blocs (255 233 carreaux de 1 km), qu'une vue France entière charge tous.
# Le zoom 8 est le dernier. Au-delà, pour la consommation, la carte nationale affiche un
# territoire et lit le fichier complet des diagnostics ; l'artificialisation n'a pas d'autre
# fichier, et les tuiles du zoom 8 y sont agrandies.
ZOOMS_BY_RESOLUTION_KM: dict[int, tuple[int, int]] = {
    5: (3, 5),
    2: (6, 6),
    1: (7, 8),
}


def get_resolution_by_zoom_filter(zooms_by_resolution_km: dict[int, tuple[int, int]]) -> str:
    """Filtre tippecanoe qui ne garde, dans les tuiles de chaque zoom, que les entités de la résolution prévue."""
    return vector_tiles.get_resolution_by_zoom_filter(RESOLUTION_ATTRIBUTE, zooms_by_resolution_km)


def get_tippecanoe_options(zooms_by_resolution_km: dict[int, tuple[int, int]]) -> list[str]:
    """
    Options tippecanoe d'un carroyage multi-résolution, pour les plages de zooms données.

    Elles ne nomment pas la couche : sans `--layer`, tippecanoe lui donne le nom du fichier
    qu'il lit, sans l'extension.
    """
    first_zoom, last_zoom = get_zoom_bounds(zooms_by_resolution_km)
    return [
        "--read-parallel",
        "--force",
        # Des carrés jointifs, d'un pixel ou moins aux plus petits zooms : on ne veut ni les
        # simplifier ni les supprimer
        "--no-simplification-of-shared-nodes",
        "--no-tiny-polygon-reduction",
        "--no-line-simplification",
        "--no-feature-limit",
        "--no-tile-size-limit",
        f"-Z{first_zoom}",
        f"-z{last_zoom}",
        f"--feature-filter={get_resolution_by_zoom_filter(zooms_by_resolution_km)}",
        # L'identifiant ne sert pas à la carte, et une chaîne unique par entité se compresse
        # mal : sans lui les tuiles pèsent 14 à 27 % de moins selon le zoom
        f"--exclude={IDENTIFIER_ATTRIBUTE}",
    ]
