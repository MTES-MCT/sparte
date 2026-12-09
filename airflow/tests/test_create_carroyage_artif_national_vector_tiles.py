"""
Teste les tuiles du carroyage de l'artificialisation de la carte nationale
(dag `create_carroyage_artif_national_vector_tiles`).

La carte superpose ce carroyage à celui de la consommation d'espaces : même grille, mêmes
résolutions, mêmes zooms. Rien ne le garantirait si chaque dag tenait sa propre copie du
découpage : ces tests vérifient que les deux lisent la même définition, côté dbt (macros de la
grille) comme côté tippecanoe (plages de zooms et options).

Le front lit le fichier, sa couche et ses attributs par leur nom : ce contrat est testé ici,
jusque dans les tuiles que tippecanoe écrit avec les options du dag.
"""

import json
import re
import shutil
import subprocess

import dbt_macros
import pytest
import yaml
from dags.create_carroyage_artif_national_vector_tiles import (
    DBT_MODELS,
    GEOJSON_KEY,
    LAYER_NAME,
    PMTILES_KEY,
    TILE_ATTRIBUTES,
    TILES_MODELS,
    TIPPECANOE_OPTIONS,
    create_carroyage_artif_national_vector_tiles,
    get_export_sql,
)
from dags.create_carroyage_national_vector_tiles import (
    TIPPECANOE_OPTIONS as CONSO_TIPPECANOE_OPTIONS,
)
from include.carroyage_national import (
    IDENTIFIER_ATTRIBUTE,
    RESOLUTION_ATTRIBUTE,
    ZOOMS_BY_RESOLUTION_KM,
)
from include.dbt import DBT_PROJECT_DIR
from include.vector_tiles import get_zoom_bounds

CARROYAGE_MACROS_DIR = DBT_PROJECT_DIR / "macros" / "carroyage"
MODELS_DIR = DBT_PROJECT_DIR / "models"
TILES_MODEL_PATH = MODELS_DIR / "for_vector_tiles" / "for_vector_tiles_carroyage_artif_national.sql"
TILES_MODEL_PROPERTIES_PATH = TILES_MODEL_PATH.with_suffix(".yml")
CELLS_MODEL_PATH = MODELS_DIR / "ocsge" / "calculated" / "flux" / "carroyage" / "artif_flux_carroyage_commune.sql"

# Options de tippecanoe qui fusionnent des entités voisines, en écartent quand une tuile
# dépasse une limite, ou choisissent elles-mêmes le dernier zoom
FORBIDDEN_OPTION_PREFIXES = (
    "--coalesce",
    "--cluster",
    "--drop-",
    "--maximum-tile-",
    "--limit-tile-feature-count",
    "--smallest-maximum-zoom-guess",
    "--maximum-zoom=g",
    "-zg",
)

requires_tippecanoe = pytest.mark.skipif(
    shutil.which("tippecanoe") is None or shutil.which("tippecanoe-decode") is None,
    reason="tippecanoe n'est pas installé",
)


def get_tiles_model_columns(properties_path=TILES_MODEL_PROPERTIES_PATH) -> list[str]:
    (model,) = yaml.safe_load(properties_path.read_text())["models"]
    return [column["name"] for column in model["columns"]]


def get_select_columns_by_branch(sql: str) -> list[list[str]]:
    """
    Colonnes de chaque SELECT de premier niveau d'une requête dbt, dans l'ordre : les branches
    de son `UNION ALL` final, ou son seul SELECT final. Les SELECT des expressions de table
    sont indentés, ceux-là ne le sont pas. PostgreSQL nomme les colonnes d'après la première
    branche et les apparie par position : toutes doivent donc suivre le même ordre.
    """
    branches = []
    for match in re.finditer(r"^SELECT$(.*?)^FROM$", sql, flags=re.MULTILINE | re.DOTALL):
        # Sans les commentaires, qu'ils occupent une ligne ou qu'ils en terminent une
        select = "\n".join(line.split("--")[0] for line in match.group(1).splitlines())
        expressions, depth, current = [], 0, ""
        for character in select:
            depth += {"(": 1, ")": -1}.get(character, 0)
            if character == "," and depth == 0:
                expressions.append(current)
                current = ""
            else:
                current += character
        expressions.append(current)
        jinja_names = {"REGION": "REGION", "DEPARTEMENT": "DEPART", "EPCI": "EPCI"}
        columns = []
        for expression in expressions:
            alias = " ".join(expression.split()).rsplit(" AS ", 1)[-1].strip()
            variable = re.fullmatch(r"\"\{\{ var\('(\w+)'\) \}\}\"", alias)
            columns.append(jinja_names[variable.group(1)] if variable else alias)
        branches.append(columns)
    return branches


def test_tileset_file_and_layer_are_the_ones_the_map_reads():
    """Noms du fichier et de sa couche : ils font partie du contrat avec le front."""
    assert PMTILES_KEY == "vector_tiles/carroyage_artif_national.pmtiles"
    assert GEOJSON_KEY == "vector_tiles/carroyage_artif_national.geojson"
    assert LAYER_NAME == "carroyage_artif_national"
    assert f"--layer={LAYER_NAME}" in TIPPECANOE_OPTIONS


def test_tile_attributes_are_the_ones_the_map_reads():
    """Le front lit ces attributs par leur nom, majuscules comprises."""
    assert TILE_ATTRIBUTES == [
        "resolution_km",
        "artif",
        "desartif",
        "artif_annuel",
        "desartif_annuel",
        "artif_net_annuel",
        "placement",
        "REGION",
        "DEPART",
        "EPCI",
    ]


def test_tiles_models_have_the_same_columns_in_the_same_order():
    """
    L'export met bout à bout la métropole et les DROM (`SELECT * … UNION ALL SELECT * …`) : une
    colonne ajoutée, retirée ou déplacée dans un seul des deux modèles ferait échouer l'export,
    ou écrirait une colonne sous le nom d'une autre. L'ordre des colonnes est vérifié dans
    chaque SELECT de premier niveau des deux requêtes et dans leur description ; leurs types,
    que ce test ne voit pas, le sont dans l'entrepôt par le test dbt
    `carroyage_artif_national_models_have_the_same_columns`.
    """
    assert TILES_MODELS == [
        "for_vector_tiles_carroyage_artif_national",
        "for_vector_tiles_carroyage_artif_national_drom",
    ]
    metro_path, drom_path = (MODELS_DIR / "for_vector_tiles" / f"{model}.sql" for model in TILES_MODELS)
    columns = get_tiles_model_columns()
    assert get_tiles_model_columns(drom_path.with_suffix(".yml")) == columns

    # Une branche pour la métropole ; deux pour les DROM, la position réelle puis le cartouche
    assert get_select_columns_by_branch(metro_path.read_text()) == [columns]
    assert get_select_columns_by_branch(drom_path.read_text()) == [columns, columns]


def test_tile_attributes_are_the_columns_of_the_dbt_model_without_its_identifier():
    """
    Chaque colonne du modèle est exportée (`SELECT *`) et écrite dans les tuiles, sauf
    l'identifiant, écarté par tippecanoe : la liste du dag doit suivre celle du modèle.
    """
    assert sorted([*TILE_ATTRIBUTES, "geom"]) == sorted(
        column for column in get_tiles_model_columns() if column != IDENTIFIER_ATTRIBUTE
    )
    assert IDENTIFIER_ATTRIBUTE in get_tiles_model_columns()
    assert RESOLUTION_ATTRIBUTE in TILE_ATTRIBUTES
    assert f"--exclude={IDENTIFIER_ATTRIBUTE}" in TIPPECANOE_OPTIONS


def test_tiles_span_zooms_3_to_8():
    first_zoom, last_zoom = get_zoom_bounds(ZOOMS_BY_RESOLUTION_KM)
    assert (first_zoom, last_zoom) == (3, 8)
    assert f"-Z{first_zoom}" in TIPPECANOE_OPTIONS
    assert f"-z{last_zoom}" in TIPPECANOE_OPTIONS


def test_options_are_those_of_the_consumption_grid_plus_the_layer_name():
    """
    Mêmes zooms par résolution, même filtre et mêmes options que le carroyage de la
    consommation : la carte passe de l'un à l'autre sans que les carreaux changent de taille.
    Seul le nom de la couche s'ajoute, que l'autre dag tire du nom de ses fichiers.
    """
    assert TIPPECANOE_OPTIONS == [*CONSO_TIPPECANOE_OPTIONS, "--layer=carroyage_artif_national"]


def test_dag_serves_exactly_the_resolutions_of_the_dbt_model():
    """
    Une résolution du modèle sans plage de zooms serait calculée et exportée pour rien ; une
    plage de zooms sans résolution dans le modèle laisserait ces zooms vides.
    """
    resolutions_of_dbt_model = dbt_macros.evaluate_dbt_list_macro(
        CARROYAGE_MACROS_DIR, "carroyage_national_resolutions_km"
    )
    assert sorted(ZOOMS_BY_RESOLUTION_KM) == sorted(resolutions_of_dbt_model)


def test_dbt_models_draw_the_grid_of_the_consumption_grid():
    """
    Le « même maillage » tient à ce que les modèles de l'artificialisation et la macro du
    carroyage de la consommation appellent les mêmes macros : résolutions, carré d'un carreau
    (donc projection) et identifiant. Un modèle qui recopierait l'une de ces définitions
    pourrait s'en écarter sans qu'aucun test de données ne compare les deux cartes.
    """
    tiles_model_sql = TILES_MODEL_PATH.read_text()
    cells_model_sql = CELLS_MODEL_PATH.read_text()
    consumption_macro_sql = (CARROYAGE_MACROS_DIR / "carroyage_national_blocs.sql").read_text()
    envelope_macro_sql = (CARROYAGE_MACROS_DIR / "carroyage_national_block_envelope.sql").read_text()

    for sql in (tiles_model_sql, consumption_macro_sql):
        assert "carroyage_national_resolutions_km()" in sql
        assert "carroyage_national_block_envelope(" in sql
        assert "carroyage_national_block_id(" in sql
        assert "ST_MakeEnvelope" not in sql
    # Les objets sont découpés par le carré même que les tuiles tracent, dans sa projection
    assert "carroyage_national_block_envelope(" in cells_model_sql
    assert "carroyage_national_srid()" in cells_model_sql
    assert "ST_MakeEnvelope" not in cells_model_sql
    assert "carroyage_national_srid()" in envelope_macro_sql


@pytest.mark.parametrize("option", TIPPECANOE_OPTIONS)
def test_no_option_merges_or_drops_cells(option):
    assert not option.startswith(FORBIDDEN_OPTION_PREFIXES)


@pytest.mark.parametrize("option", ["--no-feature-limit", "--no-tile-size-limit", "--no-tiny-polygon-reduction"])
def test_options_keeping_every_cell_are_set(option):
    """Sans elles, tippecanoe écarte des entités des tuiles denses : cela ne se voit que sur le pays entier."""
    assert option in TIPPECANOE_OPTIONS


def test_dag_builds_existing_dbt_models():
    """Un modèle renommé côté dbt ferait échouer le dag au premier lancement seulement."""
    model_names = {path.stem for path in MODELS_DIR.rglob("*.sql")}
    assert set(DBT_MODELS) <= model_names
    assert DBT_MODELS == [
        "artif_flux_carroyage_commune",
        "artif_flux_carroyage_drom_commune",
        "for_vector_tiles_carroyage_artif_national",
        "for_vector_tiles_carroyage_artif_national_drom",
    ]
    # Un « + » ferait reconstruire les parents, dont le découpage des objets OCS GE par commune
    assert not any("+" in selector for selector in DBT_MODELS)


def test_export_sql_survives_the_shell_of_the_export_handler():
    """
    Le gestionnaire d'export place la requête entre guillemets doubles dans une commande
    shell : un nom de colonne entre guillemets y perdrait les siens, et PostgreSQL chercherait
    `region` au lieu de `REGION` (échec du premier passage du dag des sols artificialisés, le
    13 novembre 2026).
    """
    sql = get_export_sql()
    assert sql == (
        "SELECT * FROM public_for_vector_tiles.for_vector_tiles_carroyage_artif_national"
        " UNION ALL SELECT * FROM public_for_vector_tiles.for_vector_tiles_carroyage_artif_national_drom"
    )
    for character in ('"', "'", "$", "`", "\\"):
        assert character not in sql


def test_dag_only_runs_when_triggered():
    """
    Le dag écrit dans l'entrepôt et sur S3 : il ne doit tourner que sur demande, pas à sa
    création ni à sa sortie de pause.
    """
    dag = create_carroyage_artif_national_vector_tiles()
    assert dag.timetable.can_be_scheduled is False
    assert [task.task_id for task in dag.topological_sort()] == [
        "dbt_build",
        "postgis_to_geojson",
        "geojson_to_pmtiles",
        "make_pmtiles_public",
    ]
    assert dag.get_task("dbt_build").select == DBT_MODELS


def make_cell(resolution_km: int, artif: int | None, desartif: int | None, placement: str | None = None) -> dict:
    """
    Un carreau ou un bloc vers 46° N, avec les colonnes du modèle dbt telles que l'export les
    écrit. `placement` : `reel` ou `cartouche` pour un carreau d'outre-mer, rien en métropole.
    """
    width, height = resolution_km / 77, resolution_km / 111
    return {
        "type": "Feature",
        "properties": {
            # Exporté avec les autres colonnes, écarté des tuiles par tippecanoe
            IDENTIFIER_ATTRIBUTE: f"{resolution_km}kmN2530E3760",
            RESOLUTION_ATTRIBUTE: resolution_km,
            # Comme l'export du dag : un flux nul est une valeur absente
            "artif": artif,
            "desartif": desartif,
            # Les rythmes annuels : ici une durée de trois ans entre les deux millésimes
            "artif_annuel": None if artif is None else round(artif / 3),
            "desartif_annuel": None if desartif is None else round(desartif / 3),
            # Le rythme net, négatif là où la désartificialisation l'emporte ; nul, il est absent
            "artif_net_annuel": round(((artif or 0) - (desartif or 0)) / 3) or None,
            # `placement` n'a de valeur que dans les DROM
            "placement": placement,
            "REGION": ["84"],
            "DEPART": ["63", "03"],
            "EPCI": ["246300701", "200070407"],
        },
        "geometry": {
            "type": "Polygon",
            "coordinates": [
                [[3, 46], [3 + width, 46], [3 + width, 46 + height], [3, 46 + height], [3, 46]],
            ],
        },
    }


@requires_tippecanoe
def test_tippecanoe_writes_a_single_resolution_per_zoom_with_the_attributes_the_map_reads(tmp_path):
    """Passe les options du dag à tippecanoe et relit les tuiles produites, zoom par zoom."""
    # Nom de fichier quelconque : la couche doit tenir son nom des options, pas du fichier
    geojson_path = tmp_path / "export.geojson"
    pmtiles_path = tmp_path / "export.pmtiles"
    # Une entité par résolution, toutes au même endroit : seul le filtre les départage. Chacune
    # porte sa résolution comme flux artificialisé, et aucune désartificialisation.
    cells = [
        make_cell(resolution_km, artif=1000 + resolution_km, desartif=None) for resolution_km in ZOOMS_BY_RESOLUTION_KM
    ]
    # Même format que l'export du dag : une entité par ligne, précédée du séparateur RS
    geojson_path.write_text("".join(f"\x1e{json.dumps(cell)}\n" for cell in cells))

    subprocess.run(["tippecanoe", "-o", str(pmtiles_path), str(geojson_path), *TIPPECANOE_OPTIONS], check=True)
    decoded = json.loads(
        subprocess.run(["tippecanoe-decode", str(pmtiles_path)], check=True, capture_output=True).stdout
    )

    properties_by_zoom: dict[int, list[dict]] = {}
    for tile in decoded["features"]:
        for layer in tile["features"]:
            assert layer["properties"]["layer"] == LAYER_NAME
            properties_by_zoom.setdefault(tile["properties"]["zoom"], []).extend(
                feature["properties"] for feature in layer["features"]
            )

    expected_resolution_by_zoom = {
        zoom: resolution_km
        for resolution_km, (first_zoom, last_zoom) in ZOOMS_BY_RESOLUTION_KM.items()
        for zoom in range(first_zoom, last_zoom + 1)
    }
    assert sorted(properties_by_zoom) == sorted(expected_resolution_by_zoom)
    for zoom, tile_properties in properties_by_zoom.items():
        resolution_km = expected_resolution_by_zoom[zoom]
        # Une entité proche d'un bord de tuile est écrite dans les deux tuiles voisines
        for properties in tile_properties:
            assert properties[RESOLUTION_ATTRIBUTE] == resolution_km, f"zoom {zoom}"
            assert properties["artif"] == 1000 + resolution_km
            # Un flux nul n'est pas écrit : le front le lit comme un zéro
            assert "desartif" not in properties
            assert "desartif_annuel" not in properties
            # Les listes de territoires sortent sérialisées, comme dans les tuiles du carroyage
            # de la consommation : la carte y cherche un code entre guillemets
            assert properties["REGION"] == '["84"]'
            assert properties["DEPART"] == '["63","03"]'
            assert properties["EPCI"] == '["246300701","200070407"]'
            # L'identifiant est exporté mais n'alourdit pas les tuiles
            assert IDENTIFIER_ATTRIBUTE not in properties
            assert sorted(properties) == sorted(set(TILE_ATTRIBUTES) - {"desartif", "desartif_annuel", "placement"})


@requires_tippecanoe
def test_tippecanoe_writes_the_placement_of_overseas_cells_only(tmp_path):
    """
    Un carreau d'outre-mer figure deux fois, à sa position réelle et dans son cartouche : la
    carte les départage par `placement`, qui doit arriver dans les tuiles. Un carreau de
    métropole n'a pas cet attribut.
    """
    geojson_path = tmp_path / "export.geojson"
    pmtiles_path = tmp_path / "export.pmtiles"
    # Carreaux de 1 km, la résolution des derniers zooms : chacun porte son placement comme flux
    cells = [
        make_cell(1, artif=1, desartif=None),
        make_cell(1, artif=2, desartif=None, placement="reel"),
        make_cell(1, artif=3, desartif=None, placement="cartouche"),
    ]
    geojson_path.write_text("".join(f"\x1e{json.dumps(cell)}\n" for cell in cells))

    subprocess.run(["tippecanoe", "-o", str(pmtiles_path), str(geojson_path), *TIPPECANOE_OPTIONS], check=True)
    decoded = json.loads(
        subprocess.run(["tippecanoe-decode", str(pmtiles_path)], check=True, capture_output=True).stdout
    )

    _, last_zoom = get_zoom_bounds(ZOOMS_BY_RESOLUTION_KM)
    placement_by_artif = {
        feature["properties"]["artif"]: feature["properties"].get("placement")
        for tile in decoded["features"]
        if tile["properties"]["zoom"] == last_zoom
        for layer in tile["features"]
        for feature in layer["features"]
    }
    assert placement_by_artif == {1: None, 2: "reel", 3: "cartouche"}
