{#-
    Projection du carroyage de la carte nationale : EPSG:3035 (ETRS89-LAEA), celle de la
    grille de 1 km du Cerema, où les carreaux sont carrés et où leurs identifiants donnent
    des coordonnées en km. Elle ne couvre que l’Europe : la grille s’arrête à l’Hexagone et
    à la Corse.

    Une seule définition pour le tracé des carreaux (`carroyage_national_block_envelope`) et
    pour les modèles qui y projettent des objets avant de les répartir entre les carreaux
    (`artif_flux_carroyage_commune`).
-#}
{% macro carroyage_national_srid() %}
    {{ return(3035) }}
{% endmacro %}
