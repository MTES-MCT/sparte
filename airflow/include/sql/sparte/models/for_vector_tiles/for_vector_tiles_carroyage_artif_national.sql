{{
    config(
        materialized="table",
    )
}}

{#-
    Carroyage de l’artificialisation pour les tuiles de la carte nationale (fichier
    `carroyage_artif_national.pmtiles`, produit par le DAG
    `create_carroyage_artif_national_vector_tiles`) : la surface artificialisée et la surface
    désartificialisée entre les deux millésimes OCS GE de chaque département, sur le maillage
    du carroyage de la consommation d’espaces.

    Même grille et mêmes résolutions empilées que `for_vector_tiles_carroyage_national` (voir
    ce modèle pour les raisons) : les carreaux de 1 km × 1 km de la grille EPSG:3035 du Cerema,
    et des blocs de 2 km puis 5 km de côté alignés sur elle, servis aux petits zooms. Les deux
    cartes dessinent les mêmes carrés, sous les mêmes identifiants.

    Un aplat de couleur sur un carreau n’a de sens que pour une densité. Chaque ligne porte
    donc ses deux flux ramenés à sa surface : des m² par km², c’est-à-dire exactement ce que
    vaut un carreau de 1 km (m² artificialisés dans 1 km²). Les classes et la légende de la
    carte restent valables à toutes les résolutions. La surface d’un bloc est celle du bloc
    entier, comme pour la consommation : un bloc à cheval sur la mer, sur la frontière ou sur
    un département voisin est dilué d’autant.

    `artif` et `desartif` sont deux flux bruts, tous deux positifs : la carte en déduit
    l’artificialisation nette si elle en a besoin. Un flux nul vaut NULL : tippecanoe n’écrit
    pas les attributs nuls, ce qui allège les tuiles (le front les lit comme des zéros).
    Seuls les carreaux et les blocs où l’un des deux flux atteint 1 m² par km² après arrondi
    sont gardés : les autres ne porteraient aucune valeur.

    Contrairement au carroyage de la consommation, la grille ne vient pas des carreaux livrés
    par le Cerema mais des coordonnées des objets OCS GE (voir `artif_flux_carroyage_commune`) :
    un carreau artificialisé sans consommation existe ici et pas là-bas, et inversement.

    Les millésimes diffèrent d’un département à l’autre : dix couples au 1er décembre 2026,
    de 2016-2019 à 2020-2023, espacés de deux à cinq ans. Les totaux `artif` et `desartif`
    juxtaposent donc des périodes qui n’ont ni les mêmes dates ni la même durée. C’est
    pourquoi la carte dessine un rythme annuel, `artif_net_annuel`, la différence des rythmes
    `artif_annuel` et `desartif_annuel` : le
    flux de chaque commune est divisé par le nombre d’années entre ses deux millésimes, avant
    d’être additionné dans le carreau ou le bloc (un bloc à cheval sur deux départements
    additionne ainsi deux rythmes, et non deux totaux de durées différentes). Les années ne
    sont pas écrites dans les tuiles ; `artif_flux_carroyage_commune` les porte.

    Métropole seulement, comme la grille (voir `carroyage_national_srid`). Les DROM sont dans
    `for_vector_tiles_carroyage_artif_national_drom`, sur une grille tracée dans leur propre
    projection : le DAG écrit les deux modèles dans le même fichier de tuiles, et ils ont donc
    les mêmes colonnes, dans le même ordre. `placement` n’a de valeur que dans les DROM.
-#}

{%- set resolutions_km = carroyage_national_resolutions_km() %}

WITH carreaux AS MATERIALIZED (
    -- Une ligne par commune et par carreau de 1 km, avec les territoires de la commune.
    -- MATERIALIZED : la jointure aux communes est faite une fois, et non pour chaque résolution
    SELECT
        carreaux_commune.north_km,
        carreaux_commune.east_km,
        carreaux_commune.flux_artif,
        carreaux_commune.flux_desartif,
        -- Rythme annuel : le flux divisé par la durée entre les deux millésimes de la commune
        carreaux_commune.flux_artif / (carreaux_commune.year_new - carreaux_commune.year_old) AS flux_artif_annuel,
        carreaux_commune.flux_desartif / (carreaux_commune.year_new - carreaux_commune.year_old) AS flux_desartif_annuel,
        carreaux_commune.departement,
        commune.region,
        commune.epci
    FROM
        {{ ref('artif_flux_carroyage_commune') }} AS carreaux_commune
    INNER JOIN
        {{ ref('commune') }} AS commune
        ON commune.code = carreaux_commune.commune_code
),

carreaux_par_resolution AS (
    -- Chaque carreau est rattaché, pour chaque résolution, au bloc qui le contient. Le coin
    -- sud-ouest du bloc est celui du carreau ramené au multiple inférieur de la résolution :
    -- les blocs sont alignés sur la grille d'origine et ceux de 1 km sont les carreaux eux-mêmes.
    SELECT
        resolutions.resolution_km,
        carreaux.north_km - carreaux.north_km % resolutions.resolution_km AS bloc_north_km,
        carreaux.east_km - carreaux.east_km % resolutions.resolution_km AS bloc_east_km,
        carreaux.*
    FROM
        carreaux
    CROSS JOIN
        (VALUES {% for resolution_km in resolutions_km %}({{ resolution_km }}){{ ", " if not loop.last }}{% endfor %}) AS resolutions (resolution_km)
),

blocs AS (
    SELECT
        resolution_km,
        bloc_north_km,
        bloc_east_km,
        -- Densités en m² par km², arrondies à l'entier : un entier pèse beaucoup moins qu'un
        -- flottant dans une tuile, et 1 m² par km² est très en dessous de la première classe
        NULLIF(ROUND(SUM(flux_artif)::numeric / (resolution_km * resolution_km)), 0)::int AS artif,
        NULLIF(ROUND(SUM(flux_desartif)::numeric / (resolution_km * resolution_km)), 0)::int AS desartif,
        -- Les mêmes, en rythme annuel : m² par km² et par an
        NULLIF(ROUND(SUM(flux_artif_annuel)::numeric / (resolution_km * resolution_km)), 0)::int AS artif_annuel,
        NULLIF(ROUND(SUM(flux_desartif_annuel)::numeric / (resolution_km * resolution_km)), 0)::int AS desartif_annuel,
        -- Rythme annuel net, l'artificialisation moins la désartificialisation : négatif là où la
        -- seconde l'emporte. C'est la grandeur que la carte dessine ; elle est calculée ici, sur
        -- les flux non arrondis, et non par la carte à partir des deux rythmes arrondis.
        NULLIF(ROUND((SUM(flux_artif_annuel) - SUM(flux_desartif_annuel))::numeric / (resolution_km * resolution_km)), 0)::int AS artif_net_annuel,
        -- Territoires recoupés par le bloc : l'union de ceux des communes de ses carreaux.
        -- Quatre communes insulaires n'ont pas d'EPCI : un bloc qui ne recoupe qu'elles n'en
        -- porte aucun (NULL).
        ARRAY_AGG(DISTINCT region ORDER BY region) AS region_codes,
        ARRAY_AGG(DISTINCT departement ORDER BY departement) AS departement_codes,
        ARRAY_AGG(DISTINCT epci ORDER BY epci) FILTER (WHERE epci IS NOT NULL) AS epci_codes
    FROM
        carreaux_par_resolution
    GROUP BY
        resolution_km,
        bloc_north_km,
        bloc_east_km
)

SELECT
    -- Même convention que la grille du Cerema, et mêmes identifiants que le carroyage de la
    -- consommation : « 5kmN2030E4250 » est le bloc de 5 km dont le coin sud-ouest est à
    -- 2 030 km nord et 4 250 km est
    {{ carroyage_national_block_id('resolution_km', 'bloc_north_km', 'bloc_east_km') }} AS idcarreau,
    resolution_km,
    artif,
    desartif,
    artif_annuel,
    desartif_annuel,
    artif_net_annuel,
    -- Les carreaux d'outre-mer figurent à deux endroits, que cette colonne départage ; ceux de
    -- la métropole n'en ont qu'un
    NULL::varchar AS placement,
    -- Les quatre coins suffisent : entre deux coins, le bord tracé s'écarte de moins d'un
    -- mètre du bord exact de la grille
    ST_Transform(
        {{ carroyage_national_block_envelope('bloc_north_km', 'bloc_east_km', 'resolution_km') }},
        4326
    ) AS geom,
    region_codes AS "{{ var('REGION') }}",
    departement_codes AS "{{ var('DEPARTEMENT') }}",
    epci_codes AS "{{ var('EPCI') }}"
FROM
    blocs
WHERE
    artif IS NOT NULL
    OR desartif IS NOT NULL
