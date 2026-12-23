// Présentation DSFR du contenu de l'aide, appliquée au build par le processeur Markdown
// d'Astro (Sätteri) : les fichiers Markdown ne changent pas, seul le HTML produit est adapté
// aux composants du site (cf. config/views/AideView.py).
import { existsSync, readFileSync } from 'node:fs';
import { indexer, rubrique } from './rubriques.mjs';

const navigation = JSON.parse(readFileSync(new URL('../content/navigation.json', import.meta.url), 'utf-8'));

const h = (tagName, properties = {}, children = []) => ({ type: 'element', tagName, properties, children });
const t = (value) => ({ type: 'text', value });
const estElement = (node, ...balises) => node?.type === 'element' && (!balises.length || balises.includes(node.tagName));
const estVide = (node) => node.type === 'text' && !node.value.trim();
const enfants = (node) => node.children.filter((enfant) => !estVide(enfant));
const texte = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(texte).join(''));

function parcourir(node, visiteur) {
  visiteur(node);
  for (const enfant of node.children ?? []) parcourir(enfant, visiteur);
}

const pages = indexer(navigation);

/** Largeur et hauteur d'une image PNG de public/ (en-tête IHDR), pour réserver sa place à l'affichage. */
function dimensions(src) {
  const fichier = new URL(`../../public/${src.replace(/^\/aide\//, '')}`, import.meta.url);
  if (!src.endsWith('.png') || !existsSync(fichier)) return null;
  const entete = readFileSync(fichier).subarray(16, 24);
  return { width: entete.readUInt32BE(0), height: entete.readUInt32BE(4) };
}

/** Titres sans niveau sauté, sous le h1 de la page : un « #### » qui suit un « ## » devient un h3. */
function niveauxDeTitres(tree) {
  const ouverts = []; // niveaux d'origine des titres englobant la position courante
  parcourir(tree, (node) => {
    const niveau = Number(estElement(node) && /^h([1-6])$/.exec(node.tagName)?.[1]);
    if (!niveau) return;
    while (ouverts.length && ouverts.at(-1) >= niveau) ouverts.pop();
    ouverts.push(niveau);
    node.tagName = `h${Math.min(ouverts.length + 1, 6)}`;
  });
}

/**
 * Les liens vers d'autres sites s'ouvrent dans un nouvel onglet, annoncé dans le titre du lien ;
 * l'intitulé d'un lien vers un PDF le précise, « (PDF) ».
 */
function liensExternes(tree) {
  parcourir(tree, (node) => {
    const href = estElement(node, 'a') && String(node.properties.href ?? '');
    if (!href || !/^https?:\/\//.test(href) || /^https:\/\/mondiagartif\.beta\.gouv\.fr(\/|$)/.test(href)) return;
    if (/\.pdf$/i.test(href.split(/[?#]/)[0])) node.children.push(t(' (PDF)'));
    node.properties.target = '_blank';
    node.properties.rel = ['noopener'];
    node.properties.title = `${texte(node).trim()} - nouvelle fenêtre`;
  });
}

const NOTE = /^\s*[ℹ💡]\uFE0F?\s*:?\s*/u;

/** « ℹ️ … » et « 💡 … » deviennent une mise en exergue DSFR, sans l'emoji. */
function notes(tree) {
  parcourir(tree, (node) => {
    node.children?.forEach((enfant, rang) => {
      const premier = estElement(enfant, 'p') && enfant.children[0];
      if (premier?.type !== 'text' || !NOTE.test(premier.value)) return;
      premier.value = premier.value.replace(NOTE, '');
      if (!premier.value) enfant.children.shift();
      const debut = enfant.children[0];
      if (debut?.type === 'text') debut.value = debut.value.charAt(0).toUpperCase() + debut.value.slice(1);
      node.children[rang] = h('div', { className: ['fr-highlight'] }, [enfant]);
    });
  });
}

/**
 * Une capture seule dans son paragraphe devient un média DSFR. Son titre Markdown,
 * `![description](image.png "Image 1 : légende")`, en devient la légende ; le texte alternatif
 * décrit la capture. Une image au texte alternatif vide est décorative (logos) : elle reste
 * dans le texte, en petit.
 */
function images(tree) {
  parcourir(tree, (node) => {
    if (estElement(node, 'img') && !String(node.properties.alt ?? '')) node.properties.className = ['aide-logo'];
  });
  parcourir(tree, (node) => {
    node.children?.forEach((enfant, rang) => {
      const contenu = estElement(enfant, 'p') && enfants(enfant);
      if (contenu?.length !== 1 || !estElement(contenu[0], 'img') || !contenu[0].properties.alt) return;
      const image = contenu[0];
      const titre = String(image.properties.title ?? '');
      delete image.properties.title;
      const taille = dimensions(String(image.properties.src));
      if (taille) Object.assign(image.properties, taille);
      // Une image en hauteur (infographie) est affichée moins large que le texte
      const portrait = taille && taille.height > taille.width;
      image.properties.className = ['fr-responsive-img', ...(portrait ? ['aide-image-portrait'] : [])];
      image.properties.loading = 'lazy';
      const legende = titre ? [h('figcaption', { className: ['fr-content-media__caption'] }, [t(titre)])] : [];
      const groupe = titre ? { role: 'group', ariaLabel: titre } : {};
      node.children[rang] = h('figure', { className: ['fr-content-media'], ...groupe }, [image, ...legende]);
    });
  });
}

/** Tableau de données dans la structure DSFR (défilement horizontal sur petit écran). */
function tableaux(tree) {
  parcourir(tree, (node) => {
    if (node.properties?.className?.includes('fr-table__content')) return; // tableau déjà enveloppé
    node.children?.forEach((enfant, rang) => {
      if (!estElement(enfant, 'table')) return;
      const enveloppe = (classe, contenu) => h('div', { className: [classe] }, [contenu]);
      node.children[rang] = enveloppe('fr-table',
        enveloppe('fr-table__wrapper', enveloppe('fr-table__container', enveloppe('fr-table__content', enfant))));
    });
  });
}

function pictogramme(nom) {
  const fichier = `/aide/images/pictogrammes/${nom}.svg`;
  const calque = (nomCalque) => h('use', { className: [`fr-artwork-${nomCalque}`], href: `${fichier}#artwork-${nomCalque}` });
  return h('div', { className: ['fr-tile__header'] }, [
    h('div', { className: ['fr-tile__pictogram'] }, [
      h('svg', { ariaHidden: 'true', className: ['fr-artwork'], viewBox: '0 0 80 80', width: '80px', height: '80px' }, [
        calque('decorative'),
        calque('minor'),
        calque('major'),
      ]),
    ]),
  ]);
}

const compterArticles = (groupe) =>
  groupe.items.reduce((total, item) => total + (item.items ? compterArticles(item) : item.slug.startsWith('article/')), 0);

/** Tuile DSFR d'un lien de liste : rubrique avec pictogramme, ou article avec sa rubrique. */
function tuile(lien, accueil) {
  const href = String(lien.properties.href);
  const page = pages.get(href);
  const titre = h('h3', { className: ['fr-tile__title'] }, [h('a', { href }, lien.children)]);
  const groupe = href.startsWith('/aide/category/') && page?.parents[0];
  if (groupe) {
    const nombre = compterArticles(groupe);
    return h('div', { className: ['fr-tile', 'fr-tile--horizontal', 'fr-enlarge-link'] }, [
      h('div', { className: ['fr-tile__body'] }, [
        h('div', { className: ['fr-tile__content'] }, [
          titre,
          h('p', { className: ['fr-tile__desc'] }, [t(groupe.description ?? '')]),
          h('p', { className: ['fr-tile__detail'] }, [t(`${nombre} article${nombre > 1 ? 's' : ''}`)]),
        ]),
      ]),
      ...(groupe.pictogramme ? [pictogramme(groupe.pictogramme)] : []),
    ]);
  }
  const detail = accueil && page ? [h('p', { className: ['fr-tile__detail'] }, [t(rubrique(pages, href))])] : [];
  return h('div', { className: ['fr-tile', 'fr-tile--sm', 'fr-tile--horizontal', 'fr-enlarge-link'] }, [
    h('div', { className: ['fr-tile__body'] }, [h('div', { className: ['fr-tile__content'] }, [titre, ...detail])]),
  ]);
}

const lienSeul = (node) => {
  const contenu = enfants(node);
  return contenu.length === 1 && estElement(contenu[0], 'a') ? contenu[0] : null;
};

/**
 * Accueil et pages de rubrique : une liste de liens internes devient une grille de tuiles,
 * une section faite de seuls liens (« Contact ») devient un encadré avec des boutons.
 */
function sommaire(tree, accueil) {
  const sortie = [];
  const noeuds = tree.children.filter((node) => !estVide(node));
  for (let rang = 0; rang < noeuds.length; rang++) {
    const node = noeuds[rang];
    const liens = estElement(node, 'ul') && enfants(node).map((li) => estElement(li, 'li') && lienSeul(li));
    if (liens?.length && liens.every((lien) => lien && String(lien.properties.href).startsWith('/aide/'))) {
      const categories = liens.every((lien) => String(lien.properties.href).startsWith('/aide/category/'));
      // Trois articles en vedette par ligne sur l'accueil, deux tuiles par ligne ailleurs
      const colonnes = accueil && !categories ? ['fr-col-12', 'fr-col-md-6', 'fr-col-lg-4'] : ['fr-col-12', 'fr-col-md-6'];
      sortie.push(
        h('ul', { className: ['fr-grid-row', 'fr-grid-row--gutters', 'aide-tuiles'] },
          liens.map((lien) => h('li', { className: colonnes }, [tuile(lien, accueil)]))),
      );
      continue;
    }
    const suite = []; // liens seuls dans leur paragraphe, à la suite d'un titre de section
    const suivant = () => noeuds[rang + 1 + suite.length];
    while (estElement(node, 'h2') && estElement(suivant(), 'p') && lienSeul(suivant())) suite.push(lienSeul(suivant()));
    const finDeSection = !suivant() || estElement(suivant(), 'h2');
    if (suite.length && finDeSection) {
      node.properties.className = ['fr-callout__title'];
      const boutons = suite.map((lien, numero) => {
        const mail = String(lien.properties.href).startsWith('mailto:');
        const classes = ['fr-btn', ...(numero ? ['fr-btn--secondary'] : []), ...(mail ? ['fr-icon-mail-line'] : [])];
        return h('li', {}, [h('a', { ...lien.properties, className: classes }, lien.children)]);
      });
      sortie.push(h('div', { className: ['fr-callout', 'aide-contact'] }, [
        node,
        h('ul', { className: ['fr-btns-group', 'fr-btns-group--inline-md', 'fr-btns-group--icon-left'] }, boutons),
      ]));
      rang += suite.length;
      continue;
    }
    sortie.push(node);
  }
  tree.children = sortie;
}

/** Copie modifiable de l'arbre que Sätteri fournit en lecture seule. */
function copier(node) {
  const copie = { type: node.type };
  if ('tagName' in node) copie.tagName = node.tagName;
  if ('value' in node) copie.value = node.value;
  if (node.properties) copie.properties = { ...node.properties };
  if (node.children) copie.children = node.children.map(copier);
  return copie;
}

/** Plugin HAST de Sätteri : l'arbre de chaque page est remplacé par sa version mise en forme. */
export const presentationDsfr = {
  name: 'presentation-dsfr',
  after(root, ctx) {
    const chemin = ctx.fileURL?.pathname ?? '';
    const tree = copier(root);
    niveauxDeTitres(tree);
    liensExternes(tree);
    notes(tree);
    images(tree);
    tableaux(tree);
    if (chemin.endsWith('/docs/index.md')) sommaire(tree, true);
    else if (/\/docs\/category\/[^/]+\.md$/.test(chemin)) sommaire(tree, false);
    ctx.replaceNode(root, tree);
  },
};
