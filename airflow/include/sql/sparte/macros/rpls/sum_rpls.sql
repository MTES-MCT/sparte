{#
    Regroupe des lignes RPLS déjà passées par coalesce_rpls (arrondissements de
    Paris, Lyon et Marseille) en une seule commune.

    Le parc s'additionne. Le taux de vacance ne s'additionne pas : c'est la
    moyenne des taux pondérée par le parc, pour que ROUND(total × taux / 100)
    dans rpls_commune retombe sur la somme des logements vacants des
    arrondissements.

    Les valeurs absentes ont déjà été remplacées par 0 dans coalesce_rpls : un
    arrondissement sans taux compte donc pour 0 logement vacant, comme une
    commune sans taux dans rpls_commune. Un parc nul donne un taux de 0.

    Les colonnes gardent l'ordre de coalesce_rpls (tous les totaux, puis tous
    les taux, de 2025 à 2013) car les requêtes sont réunies par UNION.
#}
{% macro sum_rpls() %}
    {%- set years = range(2025, 2012, -1) -%}
    {%- for year in years %}
    sum(total_{{ year }}) as total_{{ year }},
    {%- endfor %}
    {%- for year in years %}
    COALESCE(
        sum(total_{{ year }} * taux_vacants_{{ year }}) / NULLIF(sum(total_{{ year }}), 0),
        0
    ) as taux_vacants_{{ year }}{% if not loop.last %},{% endif %}
    {%- endfor %}
{% endmacro %}
