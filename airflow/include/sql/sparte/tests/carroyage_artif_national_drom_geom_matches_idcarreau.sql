/*
    Chaque carreau ou bloc d'outre-mer du carroyage de l'artificialisation est dessiné là où
    son identifiant le place, et aligné sur la grille de son territoire : c'est, pour les DROM,
    la règle de `carroyage_artif_national_geom_matches_idcarreau`. Le test
    `carroyage_artif_national_drom_blocks_match_cells` compare les valeurs et la forme des
    carrés, pas leur emplacement : des carrés décalés, intervertis ou posés dans le cartouche
    d'une autre région y passeraient.

    L'identifiant « <côté>km<projection>E<est>N<nord> », suivi de « -cartouche » pour la copie
    déplacée, donne le carré attendu dans la projection du territoire. Le test retourne les
    carreaux et les blocs :
    - dont l'identifiant ne suit pas cette forme, ou dit un autre côté ou un autre placement
      que leurs colonnes ;
    - dont le coin n'est pas un multiple du côté ;
    - à leur position réelle, dont l'emprise s'écarte de plus d'un centimètre du carré attendu,
      dans la projection du territoire ;
    - dans leur cartouche, dont l'emprise s'écarte de plus d'un mètre du carré attendu déplacé
      par le placement de leur région (`national_map_drom_placement`), en EPSG:3857 ;
    - dont la région n'a pas de placement.
*/

WITH blocs AS MATERIALIZED (
    -- MATERIALIZED : sans lui, l'identifiant est redécoupé dans chaque condition
    SELECT
        tuiles.idcarreau,
        tuiles.resolution_km,
        tuiles.placement,
        tuiles.geom,
        tuiles."{{ var('REGION') }}"[1] AS region_code,
        parties[1]::int AS cote_km,
        parties[2]::int AS srid,
        parties[3]::int AS est_km,
        parties[4]::int AS nord_km,
        parties[5] AS suffixe
    FROM
        {{ ref('for_vector_tiles_carroyage_artif_national_drom') }} AS tuiles
    LEFT JOIN LATERAL
        regexp_match(tuiles.idcarreau, '^(\d+)km(\d+)E(-?\d+)N(-?\d+)(-cartouche)?$') AS parties
        ON TRUE
),

attendus AS (
    SELECT
        blocs.*,
        ST_MakeEnvelope(
            blocs.est_km * 1000,
            blocs.nord_km * 1000,
            (blocs.est_km + blocs.cote_km) * 1000,
            (blocs.nord_km + blocs.cote_km) * 1000,
            blocs.srid
        ) AS envelope,
        placement.region_code AS placement_region_code,
        placement.scale_factor,
        placement.x_offset,
        placement.y_offset
    FROM
        blocs
    LEFT JOIN
        {{ ref('national_map_drom_placement') }} AS placement
        ON placement.region_code = blocs.region_code
),

compares AS (
    SELECT
        attendus.idcarreau,
        attendus.resolution_km,
        attendus.placement,
        attendus.cote_km,
        attendus.est_km,
        attendus.nord_km,
        attendus.suffixe,
        attendus.placement_region_code,
        CASE
            WHEN attendus.placement = 'reel' THEN attendus.envelope
            ELSE {{ national_map_apply_drom_placement('ST_Transform(attendus.envelope, 3857)', 'attendus') }}
        END AS carre_attendu,
        CASE
            WHEN attendus.placement = 'reel' THEN ST_Transform(attendus.geom, attendus.srid)
            ELSE ST_Transform(attendus.geom, 3857)
        END AS carre_trace,
        -- Un centimètre dans la projection du territoire, un mètre après le déplacement
        CASE WHEN attendus.placement = 'reel' THEN 0.01 ELSE 1 END AS tolerance_m
    FROM
        attendus
)

SELECT
    idcarreau
FROM
    compares
WHERE
    cote_km IS NULL
    OR cote_km <> resolution_km
    OR (placement = 'cartouche') IS DISTINCT FROM (suffixe IS NOT NULL)
    OR est_km % cote_km <> 0
    OR nord_km % cote_km <> 0
    OR placement_region_code IS NULL
    OR ABS(ST_XMin(carre_trace) - ST_XMin(carre_attendu)) > tolerance_m
    OR ABS(ST_YMin(carre_trace) - ST_YMin(carre_attendu)) > tolerance_m
    OR ABS(ST_XMax(carre_trace) - ST_XMax(carre_attendu)) > tolerance_m
    OR ABS(ST_YMax(carre_trace) - ST_YMax(carre_attendu)) > tolerance_m
