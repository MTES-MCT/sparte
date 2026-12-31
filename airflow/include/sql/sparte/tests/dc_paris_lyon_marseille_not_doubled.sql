{#
    Paris, Lyon et Marseille figurent dans le dossier complet à la fois comme commune entière et
    par arrondissement. La commune agrégée doit reprendre la ligne de la commune entière, sans y
    ajouter ses arrondissements : sinon tous ses effectifs sont doublés.
    Renvoie les communes dont la population agrégée diffère de celle du dossier complet.
#}
SELECT
    land.land_id,
    land.population_22 AS population_agregee,
    source.population_22 AS population_dossier_complet
FROM {{ ref('for_app_dc_population') }} AS land
INNER JOIN {{ ref('dc_population') }} AS source ON source.codgeo = land.land_id
WHERE land.land_type = '{{ var("COMMUNE") }}'
    AND land.land_id IN ('75056', '69123', '13055')
    AND land.population_22 IS DISTINCT FROM source.population_22
