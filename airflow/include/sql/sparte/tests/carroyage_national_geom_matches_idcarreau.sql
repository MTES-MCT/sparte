/*
Ce test vérifie que chaque carreau ou bloc du carroyage de la carte nationale est dessiné là
où son identifiant le place. Dans la projection de la grille (EPSG:3035), sa géométrie doit
être le carré de côté `resolution_km` dont le coin sud-ouest a les coordonnées nord et est de
l'identifiant. Ce coin doit en outre tomber sur un multiple du côté : c'est ce qui aligne les
blocs sur la grille d'origine.

Un contrôle de la seule forme (un carré du bon côté, aligné) ne suffirait pas : des blocs
dessinés ailleurs, nord et est intervertis par exemple, le passeraient.

Les tolérances (1 cm et 1 m²) absorbent l'aller-retour entre EPSG:3035 et EPSG:4326.

Le test retourne les carreaux et les blocs mal placés, mal dimensionnés ou mal alignés. Sa
requête est celle de la macro `carroyage_national_blocks_mismatching_idcarreau`, partagée avec
le carroyage de l'artificialisation.
*/

{{ carroyage_national_blocks_mismatching_idcarreau(ref('for_vector_tiles_carroyage_national')) }}
