/*
Ce test vérifie que chaque carreau ou bloc du carroyage de l'artificialisation de la carte
nationale est dessiné là où son identifiant le place, et aligné sur la grille : dans
EPSG:3035, le carré de côté `resolution_km` dont le coin sud-ouest a les coordonnées nord et
est de l'identifiant, multiples du côté.

C'est ce qui garantit que cette carte et celle de la consommation dessinent le même maillage :
`carroyage_national_geom_matches_idcarreau` applique la même requête, avec les mêmes
tolérances, au carroyage de la consommation, dont les identifiants sont ceux du Cerema
(`carroyage_national_1km_cells_match_origin_geom`).

Le test retourne les carreaux et les blocs mal placés, mal dimensionnés ou mal alignés.
*/

{{ carroyage_national_blocks_mismatching_idcarreau(ref('for_vector_tiles_carroyage_artif_national')) }}
