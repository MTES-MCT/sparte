{#-
    Identifiant d’un carreau ou d’un bloc du carroyage de la carte nationale, selon la
    convention de la grille du Cerema : « <côté>kmN<nord>E<est> », avec le côté et les
    coordonnées du coin sud-ouest en km. « 5kmN2030E4250 » est le bloc de 5 km dont le coin
    sud-ouest est à 2 030 km nord et 4 250 km est ; « 1kmN2030E4252 » est un carreau d’origine.

    Paramètres : expressions SQL du côté et des deux coordonnées, entières.
    `carroyage_national_id_coordinate_km` fait la lecture inverse.
-#}
{% macro carroyage_national_block_id(resolution_km, north_km, east_km) -%}
(({{ resolution_km }}) || 'kmN' || ({{ north_km }}) || 'E' || ({{ east_km }}))::varchar
{%- endmacro %}
