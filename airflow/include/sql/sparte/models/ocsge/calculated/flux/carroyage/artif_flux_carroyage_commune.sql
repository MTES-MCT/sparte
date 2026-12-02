{{
    config(
        materialized="table",
        indexes=[
            {"columns": ["commune_code"], "type": "btree"},
            {"columns": ["north_km", "east_km"], "type": "btree"},
        ],
    )
}}

{#-
    Surface artificialisée et surface désartificialisée entre les deux millésimes OCS GE de
    chaque département, dans chaque carreau de 1 km × 1 km, commune par commune.

    C’est la base de la carte carroyée de l’artificialisation de la carte nationale, que le
    modèle `for_vector_tiles_carroyage_artif_national` regroupe en blocs pour les tuiles.

    La grille est celle du carroyage de la consommation d’espaces (Cerema), pour que les deux
    cartes se superposent carreau pour carreau : des carreaux de 1 km dans la projection
    EPSG:3035 (`carroyage_national_srid`). Le carreau (`north_km`, `east_km`) est le carré dont
    le coin sud-ouest a ces coordonnées, en km : celui que le Cerema nomme
    « 1kmN<north_km>E<east_km> » (voir `carroyage_national_block_id`).

    La grille se déduit des coordonnées des objets, et non d’une jointure sur les carreaux du
    Cerema : celui-ci ne livre que les carreaux où de l’espace a été consommé, alors qu’un sol
    peut être artificialisé, et plus encore désartificialisé, là où la consommation est nulle.

    Métropole seulement (Hexagone et Corse) : la projection de la grille ne couvre que
    l’Europe, et le carroyage de la consommation n’existe pas dans les DROM. Les objets de
    métropole sont ceux dont la projection d’origine est le Lambert-93 (`srid_source`).

    Une ligne par commune et par carreau, et non par carreau : la somme d’une commune se
    compare ainsi aux flux des diagnostics (test
    `artif_flux_carroyage_commune_matches_artif_flux_commune`), et les territoires d’un
    carreau (région, département, EPCI) se déduisent de ses communes.

    Répartition : la surface d’un objet reste sa surface officielle, celle des diagnostics
    (colonne `surface`, mesurée en Lambert-93). Un objet contenu dans un seul carreau, soit
    neuf objets sur dix, l’y verse telle quelle. Un objet à cheval sur plusieurs carreaux la
    répartit au prorata de son aire dans chacun, les aires étant mesurées dans la projection
    de la grille. La somme des carreaux d’un objet redonne ainsi sa surface officielle, alors
    que son aire en EPSG:3035 s’en écarte (de 0,04 % sur l’ensemble de la métropole : le
    Lambert-93 ne conserve pas les surfaces).

    Le découpage est une intersection exacte (ST_Intersection), et non ST_ClipByBox2D, qui
    ajoute ou retire un carreau entier sur certains polygones troués (voir
    `artif_carroyage_commune`). Elle exige des polygones valides, et la reprojection en rend
    quelques-uns invalides, en croisant deux bords presque confondus (185 objets sur 458 028
    au 1er décembre 2026, 0,04 % des surfaces) : ils sont réparés avant d’être découpés, sans
    quoi GEOS arrête la requête (TopologyException). Leur surface officielle n’en est pas
    modifiée, seule leur répartition entre carreaux en dépend.

    Comme dans `artif_carroyage_commune`, la table des objets n’est lue qu’une fois et
    `morceaux` est MATERIALIZED, pour que le découpage soit réparti entre plusieurs
    processus. Le calcul est léger, une douzaine de secondes pour toute la métropole : les
    objets de différence y sont soixante-dix fois moins nombreux que ceux d’un millésime
    entier (458 000 contre 32,8 millions au 1er décembre 2026).
-#}

{%- set grid_srid = carroyage_national_srid() %}

WITH morceaux AS MATERIALIZED (
    SELECT
        difference.commune_code,
        difference.departement,
        difference.year_old,
        difference.year_new,
        lignes.north_km,
        colonnes.east_km,
        difference.new_is_artificial,
        difference.new_not_artificial,
        CASE
            WHEN emprise.east_km_min = emprise.east_km_max AND emprise.north_km_min = emprise.north_km_max
                THEN difference.surface
            ELSE
                difference.surface
                * ST_Area(
                    ST_Intersection(
                        repare.geom,
                        {{ carroyage_national_block_envelope('lignes.north_km', 'colonnes.east_km', 1) }}
                    )
                )
                / ST_Area(repare.geom)
        END AS surface
    FROM
        {{ ref('difference_commune_artif') }} AS difference
    -- L'objet dans la projection de la grille
    CROSS JOIN LATERAL (
        SELECT ST_Transform(difference.geom, {{ grid_srid }}) AS geom
    ) AS projete
    -- Le même, réparé si la reprojection l'a rendu invalide. Seuls ses polygones sont gardés :
    -- la réparation peut laisser des lignes, sans surface. PostgreSQL ne calcule cette
    -- expression que là où elle est lue, donc pour les seuls objets à découper.
    CROSS JOIN LATERAL (
        SELECT ST_CollectionExtract(ST_MakeValid(projete.geom), 3) AS geom
    ) AS repare
    -- Emprise de l'objet, en nombre de carreaux
    CROSS JOIN LATERAL (
        SELECT
            FLOOR(ST_XMin(projete.geom) / 1000)::int AS east_km_min,
            FLOOR(ST_XMax(projete.geom) / 1000)::int AS east_km_max,
            FLOOR(ST_YMin(projete.geom) / 1000)::int AS north_km_min,
            FLOOR(ST_YMax(projete.geom) / 1000)::int AS north_km_max
    ) AS emprise
    CROSS JOIN LATERAL
        generate_series(emprise.east_km_min, emprise.east_km_max) AS colonnes (east_km)
    CROSS JOIN LATERAL
        generate_series(emprise.north_km_min, emprise.north_km_max) AS lignes (north_km)
    WHERE
        difference.srid_source = 2154
        -- Le découpage des objets par commune laisse quelques points et quelques lignes,
        -- sans surface (246 sur 458 274) : ils n'ont rien à répartir, et diviseraient par zéro
        AND difference.surface > 0
)

SELECT
    commune_code,
    departement,
    year_old,
    year_new,
    north_km,
    east_km,
    COALESCE(SUM(surface) FILTER (WHERE new_is_artificial), 0) AS flux_artif,
    COALESCE(SUM(surface) FILTER (WHERE new_not_artificial), 0) AS flux_desartif
FROM
    morceaux
GROUP BY
    commune_code,
    departement,
    year_old,
    year_new,
    north_km,
    east_km
-- L'emprise d'un objet en biais recoupe des carreaux qu'il ne touche pas
HAVING
    SUM(surface) > 0
