from unittest.mock import patch

from dags.ingest_gpu_scot import LAYER_NAME
from include.gpu_export import get_latest_gpu_export_file

FEED = """<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <link href="https://example.com/export/schema_1.perimetre_scot.gpkg"/>
    <content>md5-perimetre-scot</content>
  </entry>
  <entry>
    <link href="https://example.com/export/schema_1.scot.gpkg"/>
    <content>md5-scot</content>
  </entry>
</feed>"""


@patch("include.gpu_export.requests.get")
def test_selects_scot_layer_and_not_perimetre_scot(mock_get):
    mock_get.return_value.content = FEED

    export_file = get_latest_gpu_export_file(LAYER_NAME)

    assert export_file.url == "https://example.com/export/schema_1.scot.gpkg"
    assert export_file.md5 == "md5-scot"
