/*
    Les tuiles du carroyage de l'artificialisation de la carte nationale disent, à chaque
    résolution, ce que disent les carreaux de 1 km : la densité d'un carreau ou d'un bloc est
    la somme des flux de ses carreaux (`artif_flux_carroyage_commune`), toutes communes
    confondues, divisée par sa surface entière.

    Le test recalcule chaque carreau ou bloc attendu à chaque résolution de
    `carroyage_national_resolutions_km()`, en additionnant les flux sans passer par les
    communes, et le compare au modèle. Il retourne :
    - ceux dont la densité artificialisée, désartificialisée ou nette, sur la durée entre les
      deux millésimes ou en rythme annuel, s'écarte de plus de 0,5 m² par
      km², l'arrondi à l'entier (plus un millième, pour les erreurs de virgule flottante). Un
      carreau ou un bloc absent du modèle y est comparé à zéro : il n'est en défaut que si
      l'un de ses flux atteint le seuil d'arrondi. Une résolution que le modèle ne produirait
      pas y figure donc presque en entier : ses zooms seraient vides sur la carte ;
    - ceux du modèle qui ne regroupent aucun carreau de 1 km ;
    - ceux dont la résolution ou la liste des départements, des régions ou des EPCI diffère :
      la carte retient les carreaux d'un territoire d'après ces listes.
*/

{%- set resolutions_km = carroyage_national_resolutions_km() %}

WITH attendus AS (
    SELECT
        {{ carroyage_national_block_id(
            'resolutions.resolution_km',
            'carreaux.north_km - carreaux.north_km % resolutions.resolution_km',
            'carreaux.east_km - carreaux.east_km % resolutions.resolution_km'
        ) }} AS idcarreau,
        resolutions.resolution_km,
        SUM(carreaux.flux_artif) / (resolutions.resolution_km * resolutions.resolution_km) AS artif,
        SUM(carreaux.flux_desartif) / (resolutions.resolution_km * resolutions.resolution_km) AS desartif,
        SUM(carreaux.flux_artif / (carreaux.year_new - carreaux.year_old)) / (resolutions.resolution_km * resolutions.resolution_km) AS artif_annuel,
        SUM(carreaux.flux_desartif / (carreaux.year_new - carreaux.year_old)) / (resolutions.resolution_km * resolutions.resolution_km) AS desartif_annuel,
        SUM((carreaux.flux_artif - carreaux.flux_desartif) / (carreaux.year_new - carreaux.year_old)) / (resolutions.resolution_km * resolutions.resolution_km) AS artif_net_annuel,
        ARRAY_AGG(DISTINCT carreaux.departement ORDER BY carreaux.departement) AS departement_codes,
        ARRAY_AGG(DISTINCT commune.region ORDER BY commune.region) AS region_codes,
        ARRAY_AGG(DISTINCT commune.epci ORDER BY commune.epci) FILTER (WHERE commune.epci IS NOT NULL) AS epci_codes
    FROM
        {{ ref('artif_flux_carroyage_commune') }} AS carreaux
    -- Les communes ne servent qu'aux régions et aux EPCI : les flux sont additionnés sans elles
    INNER JOIN
        {{ ref('commune') }} AS commune
        ON commune.code = carreaux.commune_code
    CROSS JOIN
        (VALUES {% for resolution_km in resolutions_km %}({{ resolution_km }}){{ ", " if not loop.last }}{% endfor %}) AS resolutions (resolution_km)
    GROUP BY
        1,
        2
)

SELECT
    COALESCE(attendus.idcarreau, calcules.idcarreau) AS idcarreau,
    CASE
        WHEN attendus.idcarreau IS NULL THEN 'sans carreau de 1 km'
        WHEN calcules.idcarreau IS NULL THEN 'absent du modèle'
        WHEN calcules.resolution_km <> attendus.resolution_km THEN 'résolution différente'
        WHEN calcules."{{ var('DEPARTEMENT') }}" <> attendus.departement_codes THEN 'départements différents'
        WHEN
            calcules."{{ var('REGION') }}" IS DISTINCT FROM attendus.region_codes
            OR calcules."{{ var('EPCI') }}" IS DISTINCT FROM attendus.epci_codes
            THEN 'régions ou EPCI différents'
        ELSE 'densité différente'
    END AS ecart,
    attendus.artif AS artif_attendu,
    calcules.artif AS artif_calcule,
    attendus.desartif AS desartif_attendu,
    calcules.desartif AS desartif_calcule,
    attendus.artif_annuel AS artif_annuel_attendu,
    calcules.artif_annuel AS artif_annuel_calcule,
    attendus.desartif_annuel AS desartif_annuel_attendu,
    calcules.desartif_annuel AS desartif_annuel_calcule,
    attendus.artif_net_annuel AS artif_net_annuel_attendu,
    calcules.artif_net_annuel AS artif_net_annuel_calcule
FROM
    attendus
FULL JOIN
    {{ ref('for_vector_tiles_carroyage_artif_national') }} AS calcules
    ON calcules.idcarreau = attendus.idcarreau
WHERE
    attendus.idcarreau IS NULL
    OR ABS(COALESCE(calcules.artif, 0) - attendus.artif) > 0.501
    OR ABS(COALESCE(calcules.desartif, 0) - attendus.desartif) > 0.501
    OR ABS(COALESCE(calcules.artif_annuel, 0) - attendus.artif_annuel) > 0.501
    OR ABS(COALESCE(calcules.desartif_annuel, 0) - attendus.desartif_annuel) > 0.501
    OR ABS(COALESCE(calcules.artif_net_annuel, 0) - attendus.artif_net_annuel) > 0.501
    OR calcules.resolution_km <> attendus.resolution_km
    OR calcules."{{ var('DEPARTEMENT') }}" <> attendus.departement_codes
    -- Seulement pour ceux que le modèle a gardés : un carreau dont les densités s'arrondissent
    -- à zéro n'y figure pas, et n'a donc pas de listes à comparer
    OR (
        calcules.idcarreau IS NOT NULL
        AND (
            calcules."{{ var('REGION') }}" IS DISTINCT FROM attendus.region_codes
            OR calcules."{{ var('EPCI') }}" IS DISTINCT FROM attendus.epci_codes
        )
    )
