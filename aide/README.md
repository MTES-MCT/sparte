# Aide Mon Diag Artif

Contenu du centre d'aide, servi par Django sous `/aide/` dans le gabarit du site (DSFR).

Astro transforme les fichiers Markdown en pages HTML (`dist/<page>/index.html`) et Pagefind
construit l'index de recherche (`dist/pagefind/`). Django (`config/views/AideView.py`) reprend
le contenu de chaque page, l'affiche avec l'en-tete, le pied de page, un menu lateral construit
depuis `dist/navigation.json` et une barre de recherche.

Construire le contenu depuis la racine du depot : `npm run build:aide`. Le build est lance au
deploiement Scalingo (script `scalingo-postbuild`) et verifie en CI (job `build-aide`).


## Lancer avec Docker

Depuis la racine du depot :

```sh
docker compose up -d --build aide
```

Le site est accessible sur http://localhost:8890/aide/ via le proxy existant.
Le service ecoute aussi sur le port 6000 :

```sh
curl -I http://localhost:6000/aide/
```


## Organisation du contenu

- `src/content/docs/index.md` : l'accueil ;
- `src/content/docs/category/` : les pages de categories ;
- `src/content/docs/article/` : les articles avec leur URL source en en-tete ;
- `src/content/navigation.json` : la navigation par categories et sous-rubriques.

Les six articles en vedette sont des liens statiques dans `src/content/docs/index.md`.

## Présentation

Le texte des fichiers Markdown est repris tel quel ; `src/plugins/presentation-dsfr.mjs`
(plugin du processeur Markdown d'Astro, Sätteri) l'adapte aux composants DSFR du site :

- sur l'accueil et les pages de rubrique, une liste de liens internes devient une grille de
  tuiles et une section faite de seuls liens (« Contact ») un encadré avec des boutons ;
- le pictogramme d'une rubrique est le champ `pictogramme` de `navigation.json`
  (fichier de `public/images/pictogrammes/`, repris du DSFR) ;
- un paragraphe commençant par ℹ️ ou 💡 devient une mise en exergue, une capture seule
  dans son paragraphe un média légendé (quand son texte alternatif commence par
  « Figure n » ou « Image n ») ;
- les niveaux de titres ne sautent pas, les liens vers d'autres sites s'ouvrent dans un
  nouvel onglet.

Seuls les articles sont indexés par la recherche, avec leur rubrique.

Astro garde en cache le HTML des pages (`node_modules/.astro/data-store.json`) et ne le
reconstruit pas quand seul le plugin change : supprimer ce fichier avant de reconstruire.



## Ajouter ou modifier une page

Modifier un article dans `src/content/docs/article/` ou y creer un fichier `.md`,
avec un en-tete :

```md
---
title: Mon guide
description: Description du guide.
---

## Premiere section

Contenu du guide.
```

Le fichier `article/mon-guide.md` devient `/aide/article/mon-guide/`. Pour une
nouvelle page, ajouter une entree `{ "label": "Mon guide", "slug": "article/mon-guide" }`
dans la rubrique souhaitee de `src/content/navigation.json`.
Les liens internes doivent inclure `/aide/`.
Les images peuvent etre placees dans `public/images/` puis referencees par
`![Description](/aide/images/mon-image.png)`.

