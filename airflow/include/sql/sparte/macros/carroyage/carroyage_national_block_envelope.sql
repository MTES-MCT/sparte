{#-
    Carré d’un carreau ou d’un bloc du carroyage de la carte nationale, dans la projection de
    la grille (`carroyage_national_srid`).

    Paramètres : expressions SQL des coordonnées nord et est de son coin sud-ouest et de son
    côté, en km (les nombres que porte son identifiant, voir `carroyage_national_block_id`).

    Une seule définition pour le carroyage de la consommation (`carroyage_national_blocs`) et
    pour celui de l’artificialisation (`artif_flux_carroyage_commune`, qui découpe les objets
    par ce carré, et `for_vector_tiles_carroyage_artif_national`, qui le trace) : les deux
    cartes dessinent exactement le même maillage.
-#}
{% macro carroyage_national_block_envelope(north_km, east_km, resolution_km) -%}
ST_MakeEnvelope(
    ({{ east_km }}) * 1000,
    ({{ north_km }}) * 1000,
    (({{ east_km }}) + ({{ resolution_km }})) * 1000,
    (({{ north_km }}) + ({{ resolution_km }})) * 1000,
    {{ carroyage_national_srid() }}
)
{%- endmacro %}
