/*
    Les deux modèles des tuiles du carroyage de l'artificialisation, la métropole et les DROM,
    ont les mêmes colonnes, dans le même ordre et du même type : le DAG
    `create_carroyage_artif_national_vector_tiles` les exporte bout à bout
    (`SELECT * … UNION ALL SELECT * …`), et PostgreSQL apparie alors les colonnes par position.
    Une colonne ajoutée, déplacée ou d'un autre type dans un seul des deux ferait échouer
    l'export, ou écrirait une colonne sous le nom d'une autre.

    Le test lit les colonnes des deux tables dans le catalogue de l'entrepôt et retourne les
    positions où le nom ou le type diffère, ou qui n'existent que dans l'une des deux.
*/

{%- set metro = ref('for_vector_tiles_carroyage_artif_national') %}
{%- set drom = ref('for_vector_tiles_carroyage_artif_national_drom') %}

WITH metro AS (
    SELECT
        ordinal_position,
        column_name,
        udt_name
    FROM
        information_schema.columns
    WHERE
        table_schema = '{{ metro.schema }}'
        AND table_name = '{{ metro.identifier }}'
),

drom AS (
    SELECT
        ordinal_position,
        column_name,
        udt_name
    FROM
        information_schema.columns
    WHERE
        table_schema = '{{ drom.schema }}'
        AND table_name = '{{ drom.identifier }}'
)

SELECT
    COALESCE(metro.ordinal_position, drom.ordinal_position) AS position,
    metro.column_name AS colonne_metropole,
    metro.udt_name AS type_metropole,
    drom.column_name AS colonne_drom,
    drom.udt_name AS type_drom
FROM
    metro
FULL JOIN
    drom
    ON drom.ordinal_position = metro.ordinal_position
WHERE
    metro.column_name IS DISTINCT FROM drom.column_name
    OR metro.udt_name IS DISTINCT FROM drom.udt_name
