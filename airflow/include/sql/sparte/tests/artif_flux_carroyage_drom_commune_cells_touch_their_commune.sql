/*
    Dans le carroyage de l'artificialisation des DROM, chaque carreau d'une commune est bien à
    l'endroit de cette commune, comme en métropole
    (`artif_flux_carroyage_commune_cells_touch_their_commune`) : des carreaux décalés, ou dont
    le nord et l'est seraient intervertis, porteraient les bonnes sommes au mauvais endroit.

    Le test retrace le carré de chaque carreau à partir de ses coordonnées, comme le fait le
    modèle des tuiles, et retourne les lignes dont le carré est à plus d'un mètre de leur
    commune, ou dont la projection n'est pas celle de la commune.
*/

SELECT
    carreaux.commune_code,
    carreaux.srid,
    carreaux.x_km,
    carreaux.y_km
FROM
    {{ ref('artif_flux_carroyage_drom_commune') }} AS carreaux
LEFT JOIN
    {{ ref('commune') }} AS commune
    ON commune.code = carreaux.commune_code
WHERE
    commune.code IS NULL
    OR commune.srid_source <> carreaux.srid
    OR NOT ST_DWithin(
        commune.geom,
        {{ carroyage_artif_block_envelope('carreaux.x_km', 'carreaux.y_km', 1000, 'carreaux.srid') }},
        1
    )
