/*
    Dans le carroyage de l'artificialisation, chaque carreau d'une commune est bien à l'endroit
    de cette commune. La conservation des surfaces
    (`artif_flux_carroyage_commune_matches_artif_flux_commune`) ne le dit pas : des carreaux
    décalés, ou dont le nord et l'est seraient intervertis, porteraient les bonnes sommes au
    mauvais endroit, et toute la carte serait déplacée.

    Le test retrace le carré de chaque carreau à partir de ses coordonnées, comme le fait le
    modèle des tuiles, et le compare à la limite de la commune, que le modèle n'a pas lue : il
    retourne les lignes dont le carré est à plus d'un mètre de leur commune. La marge couvre
    l'écart entre un bord de carreau tracé droit en EPSG:3035 et le même reprojeté dans la
    projection de la commune.
*/

SELECT
    carreaux.commune_code,
    carreaux.north_km,
    carreaux.east_km
FROM
    {{ ref('artif_flux_carroyage_commune') }} AS carreaux
LEFT JOIN
    {{ ref('commune') }} AS commune
    ON commune.code = carreaux.commune_code
WHERE
    commune.code IS NULL
    OR NOT ST_DWithin(
        commune.geom,
        ST_Transform(
            {{ carroyage_national_block_envelope('carreaux.north_km', 'carreaux.east_km', 1) }},
            commune.srid_source
        ),
        1
    )
