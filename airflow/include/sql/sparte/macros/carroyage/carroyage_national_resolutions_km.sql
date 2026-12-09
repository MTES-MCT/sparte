{#-
    Résolutions empilées dans le carroyage de la carte nationale : le côté, en km, des carreaux
    (1 : ceux d'origine) et des blocs qui les regroupent. Une seule définition pour les modèles
    des tuiles de la consommation (`for_vector_tiles_carroyage_national`) et de
    l'artificialisation (`for_vector_tiles_carroyage_artif_national` et son complément des
    DROM), et pour leurs tests.

    Chaque résolution doit recevoir une plage de zooms dans `include/carroyage_national.py`
    (`ZOOMS_BY_RESOLUTION_KM`), que lisent les DAG des deux carroyages : un test pytest compare
    les deux listes.
-#}
{% macro carroyage_national_resolutions_km() %}
    {{ return([1, 2, 5]) }}
{% endmacro %}
