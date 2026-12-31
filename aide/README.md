# Aide Mon Diag Artif

Contenu du centre d'aide, servi par Django sous `/aide/` dans le gabarit du site (DSFR).

Astro transforme les fichiers Markdown en pages HTML (`dist/<page>/index.html`) et Pagefind
construit l'index de recherche (`dist/pagefind/`). Django (`config/views/AideView.py`) reprend
le contenu de chaque page, l'affiche avec l'en-tete, le pied de page, un menu lateral construit
depuis `dist/navigation.json` et une barre de recherche.

Construire le contenu depuis la racine du depot : `npm run build:aide`. Le build est lance au
deploiement Scalingo (script `scalingo-postbuild`) et verifie en CI (job `build-aide`).

Le build se termine par `scripts/verifier.mjs`, qui le fait échouer si une page a une section
vide (titre sans contenu avant le titre suivant), une puce ou un paragraphe vide, un lien
interne cassé, un lien vers l'ancien centre d'aide Crisp, une image sans texte alternatif ou un
lien à l'intitulé non explicite (« cliquez ici »), si une rubrique du menu n'a aucun article,
si un article manque au menu ou si une image de `public/images/` n'est utilisée nulle part.
Les liens vers d'autres sites ne sont pas vérifiés au build.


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
- le pictogramme et la description d'une rubrique sont les champs `pictogramme` et
  `description` de `navigation.json` (pictogramme : fichier de `public/images/pictogrammes/`,
  repris du DSFR) ; la description est reprise sur la tuile de l'accueil et en chapeau de la
  page de la rubrique ;
- un paragraphe commençant par ℹ️ ou 💡 devient une mise en exergue ;
- une capture seule dans son paragraphe devient un média DSFR, légendé par son titre Markdown :
  `![Ce que montre la capture](/aide/images/articles/capture.png "Image 1 : légende")` ; le
  texte alternatif décrit la capture, il ne répète pas la légende ;
- une image au texte alternatif vide est décorative (logos) : elle reste petite, dans le texte ;
- une infographie chargée de texte est suivie de sa version texte, dans un
  `<details class="aide-version-texte">` (HTML dans le Markdown) ;
- les tableaux prennent la structure DSFR ;
- les niveaux de titres ne sautent pas, les liens vers d'autres sites s'ouvrent dans un
  nouvel onglet et l'intitulé d'un lien vers un PDF le précise.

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
Les images peuvent etre placees dans `public/images/articles/` puis referencees par
`![Description](/aide/images/articles/mon-image.png)`. Les captures sont des PNG d'au plus
1 200 px de large, réduits à une palette de 256 couleurs.

