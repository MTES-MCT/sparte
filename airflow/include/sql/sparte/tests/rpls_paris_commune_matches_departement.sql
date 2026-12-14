/*
    Paris est à la fois une commune (75056, reconstituée à partir des
    arrondissements dans raw_rpls_commune) et un département (75, publié
    directement par le SDES). Les deux doivent donner le même parc social et,
    à l'arrondi près, le même nombre de logements sociaux vacants.

    L'écart toléré (1 % ou 10 logements) couvre l'arrondi des taux publiés à
    quatre décimales ; une somme des taux des arrondissements au lieu d'une
    moyenne pondérée donne un écart de l'ordre de vingt fois.
*/
SELECT
    commune.year,
    commune.total as total_commune,
    departement.total as total_departement,
    commune.vacants as vacants_commune,
    departement.vacants as vacants_departement
FROM
    {{ ref('rpls_commune') }} as commune
INNER JOIN
    {{ ref('rpls_departement') }} as departement
ON
    departement.year = commune.year
    AND departement.departement_code = '75'
WHERE
    commune.commune_code = '75056'
    AND (
        commune.total != departement.total
        OR abs(commune.vacants - departement.vacants)
            > greatest(10, 0.01 * departement.vacants)
    )
