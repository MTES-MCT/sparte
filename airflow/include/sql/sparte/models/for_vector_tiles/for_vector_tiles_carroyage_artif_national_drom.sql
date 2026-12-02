{{
    config(
        materialized="table",
    )
}}

{#-
    Carroyage de l’artificialisation des DROM pour les tuiles de la carte nationale : le
    complément de `for_vector_tiles_carroyage_artif_national`, qui ne couvre que la métropole.
    Le DAG `create_carroyage_artif_national_vector_tiles` écrit les deux modèles dans le même
    fichier, `carroyage_artif_national.pmtiles` : ils ont les mêmes colonnes, dans le même ordre.

    Mêmes grandeurs et mêmes résolutions empilées que la métropole (voir ce modèle) : les
    carreaux de 1 km, et des blocs de 2 km puis 5 km servis aux petits zooms, qui portent des
    m² par km² et des m² par km² et par an. Seule la grille diffère : celle de la métropole,
    en EPSG:3035, ne couvre que l’Europe ; celle des DROM est tracée dans la projection
    d’origine de chaque territoire (voir `artif_flux_carroyage_drom_commune`).

    Chaque carreau ou bloc figure deux fois, départagé par `placement`, comme les mailles
    d’outre-mer des sols artificialisés (`for_vector_tiles_sols_artificialises_national`) :
    - `reel` : à sa position réelle, pour la carte d’une région ou d’un territoire d’outre-mer ;
    - `cartouche` : déplacé près de l’Hexagone, là où le fond de la France entière place sa
      région (`national_map_drom_placement`).
    Les carreaux de la métropole n’ont pas cet attribut.
-#}

{%- set resolutions_km = carroyage_national_resolutions_km() %}

WITH carreaux AS MATERIALIZED (
    -- Une ligne par commune et par carreau de 1 km, avec les territoires de la commune
    SELECT
        carreaux_commune.srid,
        carreaux_commune.x_km,
        carreaux_commune.y_km,
        carreaux_commune.flux_artif,
        carreaux_commune.flux_desartif,
        -- Rythme annuel : le flux divisé par la durée entre les deux millésimes de la commune
        carreaux_commune.flux_artif / (carreaux_commune.year_new - carreaux_commune.year_old) AS flux_artif_annuel,
        carreaux_commune.flux_desartif / (carreaux_commune.year_new - carreaux_commune.year_old) AS flux_desartif_annuel,
        carreaux_commune.departement,
        commune.region,
        commune.epci
    FROM
        {{ ref('artif_flux_carroyage_drom_commune') }} AS carreaux_commune
    INNER JOIN
        {{ ref('commune') }} AS commune
        ON commune.code = carreaux_commune.commune_code
),

carreaux_par_resolution AS (
    -- Chaque carreau est rattaché, pour chaque résolution, au bloc qui le contient : les blocs
    -- sont alignés sur la grille de 1 km, et ceux de 1 km sont les carreaux eux-mêmes.
    -- `bloc_x` et `bloc_y` comptent en blocs, et non en km.
    SELECT
        resolutions.resolution_km,
        FLOOR(carreaux.x_km::numeric / resolutions.resolution_km)::int AS bloc_x,
        FLOOR(carreaux.y_km::numeric / resolutions.resolution_km)::int AS bloc_y,
        carreaux.*
    FROM
        carreaux
    CROSS JOIN
        (VALUES {% for resolution_km in resolutions_km %}({{ resolution_km }}){{ ", " if not loop.last }}{% endfor %}) AS resolutions (resolution_km)
),

blocs AS (
    SELECT
        srid,
        resolution_km,
        bloc_x,
        bloc_y,
        -- Densités en m² par km², arrondies à l'entier, et les mêmes en rythme annuel : voir
        -- le modèle de la métropole
        NULLIF(ROUND(SUM(flux_artif)::numeric / (resolution_km * resolution_km)), 0)::int AS artif,
        NULLIF(ROUND(SUM(flux_desartif)::numeric / (resolution_km * resolution_km)), 0)::int AS desartif,
        NULLIF(ROUND(SUM(flux_artif_annuel)::numeric / (resolution_km * resolution_km)), 0)::int AS artif_annuel,
        NULLIF(ROUND(SUM(flux_desartif_annuel)::numeric / (resolution_km * resolution_km)), 0)::int AS desartif_annuel,
        -- Rythme annuel net, l'artificialisation moins la désartificialisation : négatif là où la
        -- seconde l'emporte. C'est la grandeur que la carte dessine ; elle est calculée ici, sur
        -- les flux non arrondis, et non par la carte à partir des deux rythmes arrondis.
        NULLIF(ROUND((SUM(flux_artif_annuel) - SUM(flux_desartif_annuel))::numeric / (resolution_km * resolution_km)), 0)::int AS artif_net_annuel,
        ARRAY_AGG(DISTINCT region ORDER BY region) AS region_codes,
        ARRAY_AGG(DISTINCT departement ORDER BY departement) AS departement_codes,
        ARRAY_AGG(DISTINCT epci ORDER BY epci) FILTER (WHERE epci IS NOT NULL) AS epci_codes
    FROM
        carreaux_par_resolution
    GROUP BY
        srid,
        resolution_km,
        bloc_x,
        bloc_y
),

blocs_traces AS (
    -- Carré du bloc dans la projection de son territoire, et placement de sa région. Un bloc
    -- d'outre-mer n'a qu'une région : la Guadeloupe et la Martinique partagent une projection,
    -- mais sont bien trop éloignées pour partager un bloc de 5 km
    SELECT
        blocs.*,
        -- « 2km32620E640N1790 » : le bloc de 2 km dont le coin sud-ouest est à 640 km est et
        -- 1 790 km nord dans la projection 32620
        (
            blocs.resolution_km || 'km' || blocs.srid
            || 'E' || blocs.bloc_x * blocs.resolution_km
            || 'N' || blocs.bloc_y * blocs.resolution_km
        )::varchar AS idcarreau,
        {{ carroyage_artif_block_envelope('blocs.bloc_x', 'blocs.bloc_y', 'blocs.resolution_km * 1000', 'blocs.srid') }} AS envelope,
        placement.scale_factor,
        placement.x_offset,
        placement.y_offset
    FROM
        blocs
    INNER JOIN
        {{ ref('national_map_drom_placement') }} AS placement
        ON placement.region_code = blocs.region_codes[1]
    WHERE
        blocs.artif IS NOT NULL
        OR blocs.desartif IS NOT NULL
)

-- Position réelle
SELECT
    idcarreau,
    resolution_km,
    artif,
    desartif,
    artif_annuel,
    desartif_annuel,
    artif_net_annuel,
    'reel'::varchar AS placement,
    -- Les quatre coins suffisent : entre deux coins, le bord tracé s'écarte de moins d'un
    -- mètre du bord exact de la grille
    ST_Transform(envelope, 4326) AS geom,
    region_codes AS "{{ var('REGION') }}",
    departement_codes AS "{{ var('DEPARTEMENT') }}",
    epci_codes AS "{{ var('EPCI') }}"
FROM
    blocs_traces
UNION ALL
-- Les mêmes, déplacés près de l'Hexagone
SELECT
    (idcarreau || '-cartouche')::varchar AS idcarreau,
    resolution_km,
    artif,
    desartif,
    artif_annuel,
    desartif_annuel,
    artif_net_annuel,
    'cartouche'::varchar AS placement,
    ST_Transform(
        {{ national_map_apply_drom_placement('ST_Transform(envelope, 3857)', 'blocs_traces') }},
        4326
    ) AS geom,
    region_codes AS "{{ var('REGION') }}",
    departement_codes AS "{{ var('DEPARTEMENT') }}",
    epci_codes AS "{{ var('EPCI') }}"
FROM
    blocs_traces
