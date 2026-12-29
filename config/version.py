"""Version du site affichée dans l'administration."""

import requests
from django.conf import settings
from django.core.cache import cache

TAGS_URL = "https://api.github.com/repos/MTES-MCT/sparte/git/matching-refs/tags/v"
# La release est publiée après le déploiement : son numéro apparaît au plus tard une heure après
CACHE_SECONDS = 60 * 60


def get_version() -> str:
    """Numéro de la release déployée (« v12.7 »), sinon début du commit déployé."""
    commit = settings.DEPLOYED_COMMIT
    if not commit:
        return "(version inconnue)"
    return cache.get_or_set(f"version:{commit}", lambda: _get_release_tag(commit) or commit[:9], CACHE_SECONDS)


def _get_release_tag(commit: str) -> str | None:
    try:
        response = requests.get(TAGS_URL, timeout=2)
        response.raise_for_status()
        tags = {tag["object"]["sha"]: tag["ref"].removeprefix("refs/tags/") for tag in response.json()}
    except requests.RequestException:
        return None
    return tags.get(commit)
