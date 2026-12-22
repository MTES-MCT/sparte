// Rubriques des pages de l'aide, d'après le menu (navigation.json).

/** Pages du menu par adresse (/aide/…/), avec leurs groupes parents : rubrique, puis sous-rubrique. */
export function indexer(elements, parents = [], index = new Map()) {
  for (const element of elements) {
    if (element.items) indexer(element.items, [...parents, element], index);
    else index.set(`/aide/${element.slug}/`, { libelle: element.label, parents });
  }
  return index;
}

/** « Rubrique › Sous-rubrique » d'une page, sur les tuiles et dans les résultats de recherche. */
export function rubrique(pages, href) {
  return pages.get(href)?.parents.map((groupe) => groupe.label).join(' › ') ?? '';
}
