{{
    config(
        materialized="table",
        indexes=[
            {"columns": ["commune_code"], "type": "btree"},
            {"columns": ["srid", "x_km", "y_km"], "type": "btree"},
        ],
    )
}}

{#-
    Surface artificialisée et surface désartificialisée entre les deux millésimes OCS GE de
    chaque département d’outre-mer, dans chaque carreau de 1 km × 1 km, commune par commune.

    C’est le pendant, pour les DROM, de `artif_flux_carroyage_commune` : la carte carroyée de
    l’artificialisation de la carte nationale couvre ainsi la France entière. Le modèle
    `for_vector_tiles_carroyage_artif_national_drom` regroupe ces carreaux en blocs pour les
    tuiles.

    La grille de la métropole (EPSG:3035, celle du carroyage de la consommation d’espaces) ne
    couvre que l’Europe. Celle des DROM est donc tracée dans la projection d’origine de chaque
    territoire (`srid` : une projection UTM, commune à la Guadeloupe et à la Martinique, propre
    à chacun des autres DROM), comme le carroyage des sols
    artificialisés (`artif_carroyage_commune`) : le carreau (`x_km`, `y_km`) est le carré de
    1 km dont le coin sud-ouest a ces coordonnées, en km.

    Une ligne par commune et par carreau, et non par carreau : la somme d’une commune se
    compare ainsi aux flux des diagnostics (test
    `artif_flux_carroyage_drom_commune_matches_artif_flux_commune`), et les territoires d’un
    carreau (région, département, EPCI) se déduisent de ses communes.

    Répartition : un objet contenu dans un seul carreau y verse sa surface officielle
    (`surface`) ; un objet à cheval sur plusieurs carreaux est découpé par le carré de chacun.
    Les objets sont déjà dans la projection de la grille : leur aire y est leur surface
    officielle, et aucun n’est invalide (vérifié le 1er décembre 2026 sur les 29 613 objets des
    cinq DROM). Le découpage est une intersection exacte (ST_Intersection), pour la raison
    donnée dans `artif_carroyage_commune`.
-#}

{%- set cell_size_m = 1000 %}

WITH morceaux AS MATERIALIZED (
    SELECT
        difference.commune_code,
        difference.departement,
        difference.year_old,
        difference.year_new,
        difference.srid_source AS srid,
        colonnes.x_km,
        lignes.y_km,
        difference.new_is_artificial,
        difference.new_not_artificial,
        CASE
            WHEN emprise.x_km_min = emprise.x_km_max AND emprise.y_km_min = emprise.y_km_max
                THEN difference.surface
            ELSE
                ST_Area(
                    ST_Intersection(
                        difference.geom,
                        {{ carroyage_artif_block_envelope('colonnes.x_km', 'lignes.y_km', cell_size_m, 'difference.srid_source') }}
                    )
                )
        END AS surface
    FROM
        {{ ref('difference_commune_artif') }} AS difference
    -- Emprise de l'objet, en nombre de carreaux
    CROSS JOIN LATERAL (
        SELECT
            FLOOR(ST_XMin(difference.geom) / {{ cell_size_m }})::int AS x_km_min,
            FLOOR(ST_XMax(difference.geom) / {{ cell_size_m }})::int AS x_km_max,
            FLOOR(ST_YMin(difference.geom) / {{ cell_size_m }})::int AS y_km_min,
            FLOOR(ST_YMax(difference.geom) / {{ cell_size_m }})::int AS y_km_max
    ) AS emprise
    CROSS JOIN LATERAL
        generate_series(emprise.x_km_min, emprise.x_km_max) AS colonnes (x_km)
    CROSS JOIN LATERAL
        generate_series(emprise.y_km_min, emprise.y_km_max) AS lignes (y_km)
    WHERE
        -- Tout ce qui n'est pas en Lambert-93 : les DROM
        difference.srid_source <> 2154
        -- Le découpage des objets par commune laisse quelques points et quelques lignes, sans surface
        AND difference.surface > 0
)

SELECT
    commune_code,
    departement,
    year_old,
    year_new,
    srid,
    x_km,
    y_km,
    COALESCE(SUM(surface) FILTER (WHERE new_is_artificial), 0) AS flux_artif,
    COALESCE(SUM(surface) FILTER (WHERE new_not_artificial), 0) AS flux_desartif
FROM
    morceaux
GROUP BY
    commune_code,
    departement,
    year_old,
    year_new,
    srid,
    x_km,
    y_km
-- L'emprise d'un objet en biais recoupe des carreaux qu'il ne touche pas
HAVING
    SUM(surface) > 0
