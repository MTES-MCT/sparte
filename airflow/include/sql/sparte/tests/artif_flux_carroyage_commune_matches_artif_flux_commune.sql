/*
    La répartition des objets de différence OCS GE entre les carreaux conserve les flux de
    chaque commune : la carte carroyée de l'artificialisation de la carte nationale dit la même
    chose que les diagnostics.

    Pour chaque commune de métropole, le test compare la somme de ses carreaux
    (`artif_flux_carroyage_commune`) aux flux d'artificialisation et de désartificialisation
    de `artif_flux_commune`, ainsi que les années des deux millésimes.

    Tolérance : 1 m², l'unité des tuiles (m² par km²). Les deux tables partent des mêmes
    surfaces d'objets : seuls les séparent l'arrondi à 0,0001 m² de chaque couple de couverture
    et d'usage dans la table de référence, et les erreurs de virgule flottante de la
    répartition au prorata. Le plus grand écart mesuré sur les 34 746 communes de métropole
    est de 0,0006 m² (1er décembre 2026) ; un objet versé deux fois, oublié ou mal réparti
    s'écarte de sa surface entière.

    Le test retourne les communes dont l'un des deux flux s'écarte davantage ou dont les
    années diffèrent, celles qui ont un flux dans les diagnostics mais aucun carreau, et celles
    qui ont des carreaux sans figurer dans la table de référence.
*/

WITH attendues AS (
    -- Métropole seulement : la grille ne couvre pas les DROM. Toutes les communes des
    -- départements couverts par l'OCS GE y figurent, à zéro quand rien n'y a changé.
    SELECT
        flux.commune_code,
        flux.year_old,
        flux.year_new,
        flux.flux_artif,
        flux.flux_desartif
    FROM
        {{ ref('artif_flux_commune') }} AS flux
    INNER JOIN
        {{ ref('commune') }} AS commune
        ON commune.code = flux.commune_code
    WHERE
        commune.srid_source = 2154
),

calculees AS (
    SELECT
        commune_code,
        MIN(year_old) AS year_old,
        MAX(year_old) AS year_old_max,
        MIN(year_new) AS year_new,
        MAX(year_new) AS year_new_max,
        SUM(flux_artif) AS flux_artif,
        SUM(flux_desartif) AS flux_desartif
    FROM
        {{ ref('artif_flux_carroyage_commune') }}
    GROUP BY
        commune_code
)

SELECT
    COALESCE(attendues.commune_code, calculees.commune_code) AS commune_code,
    CASE
        WHEN attendues.commune_code IS NULL THEN 'carreaux sans flux de référence'
        WHEN calculees.commune_code IS NULL THEN 'commune sans carreau'
        WHEN
            calculees.year_old <> attendues.year_old
            OR calculees.year_old_max <> attendues.year_old
            OR calculees.year_new <> attendues.year_new
            OR calculees.year_new_max <> attendues.year_new
            THEN 'millésimes différents'
        ELSE 'flux différent'
    END AS ecart,
    attendues.flux_artif AS flux_artif_attendu,
    calculees.flux_artif AS flux_artif_calcule,
    attendues.flux_desartif AS flux_desartif_attendu,
    calculees.flux_desartif AS flux_desartif_calcule
FROM
    attendues
FULL JOIN
    calculees
    ON calculees.commune_code = attendues.commune_code
WHERE
    attendues.commune_code IS NULL
    -- Une commune où rien n'a changé n'a pas de carreau : ses flux nuls sont comparés à zéro
    OR ABS(COALESCE(calculees.flux_artif, 0) - attendues.flux_artif) > 1
    OR ABS(COALESCE(calculees.flux_desartif, 0) - attendues.flux_desartif) > 1
    OR calculees.year_old <> attendues.year_old
    OR calculees.year_old_max <> attendues.year_old
    OR calculees.year_new <> attendues.year_new
    OR calculees.year_new_max <> attendues.year_new
