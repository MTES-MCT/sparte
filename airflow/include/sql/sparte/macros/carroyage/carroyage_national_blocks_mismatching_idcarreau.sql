{#-
    Requête des tests de tracé des carroyages de la carte nationale : les carreaux et les blocs
    de `model` qui ne sont pas dessinés là où leur identifiant (`idcarreau`) les place, ou qui
    ne sont pas alignés sur la grille.

    Commune au carroyage de la consommation (`carroyage_national_geom_matches_idcarreau`) et à
    celui de l'artificialisation (`carroyage_artif_national_geom_matches_idcarreau`), qui
    suivent la même convention. Ce que la requête retourne et ses tolérances sont décrits dans
    le premier de ces tests.
-#}
{% macro carroyage_national_blocks_mismatching_idcarreau(model) %}
WITH blocs AS MATERIALIZED (
    -- MATERIALIZED : sans lui, la reprojection est recalculée dans chaque condition
    SELECT
        idcarreau,
        resolution_km * 1000 AS cote_m,
        {{ carroyage_national_id_coordinate_km('idcarreau', 'N') }} * 1000 AS nord_m,
        {{ carroyage_national_id_coordinate_km('idcarreau', 'E') }} * 1000 AS est_m,
        ST_Transform(geom, {{ carroyage_national_srid() }}) AS geom_3035
    FROM
        {{ model }}
)

SELECT
    idcarreau
FROM
    blocs
WHERE
    nord_m % cote_m <> 0
    OR est_m % cote_m <> 0
    OR ABS(ST_XMin(geom_3035) - est_m) > 0.01
    OR ABS(ST_YMin(geom_3035) - nord_m) > 0.01
    OR ABS(ST_XMax(geom_3035) - (est_m + cote_m)) > 0.01
    OR ABS(ST_YMax(geom_3035) - (nord_m + cote_m)) > 0.01
    -- Avec une emprise exacte, la surface du carré garantit que la géométrie la remplit
    OR ABS(ST_Area(geom_3035) - cote_m::bigint * cote_m) > 1
{% endmacro %}
