// Contrôle du site construit (dist/), lancé à la fin de « npm run build » : le build échoue si
// une page a une section ou une rubrique vide, un lien interne cassé, une image sans texte
// alternatif, un lien à l'intitulé non explicite (« cliquez ici ») ou un lien symbolique.
import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const navigation = JSON.parse(readFileSync(new URL('../src/content/navigation.json', import.meta.url), 'utf-8'));
const erreurs = [];
const erreur = (page, message) => erreurs.push(`${page} : ${message}`);

// Liens symboliques : Django sert dist/ tel quel (django.views.static.serve suit les liens), un lien
// pourrait y exposer un fichier hors du dossier ; public/ est copié dans dist/ par Astro
function liensSymboliques(dossier) {
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    const infos = lstatSync(chemin);
    if (infos.isSymbolicLink()) erreur(relative(join(DIST, '..'), chemin), 'lien symbolique interdit');
    else if (infos.isDirectory()) liensSymboliques(chemin);
  }
}
for (const dossier of [DIST, new URL('../public/', import.meta.url).pathname]) liensSymboliques(dossier);
if (erreurs.length) {
  console.error(`Contrôle du centre d'aide : ${erreurs.length} lien(s) symbolique(s)\n- ${erreurs.join('\n- ')}`);
  process.exit(1);
}

function pages(dossier = DIST) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return nom === 'pagefind' ? [] : pages(chemin);
    return nom === 'index.html' ? [chemin] : [];
  });
}

/** Texte d'un fragment HTML, sans ses balises (le contrôle ne produit pas de HTML). */
function texteDe(html) {
  let texte = '';
  let dansBalise = false;
  for (const caractere of html) {
    if (caractere === '<') dansBalise = true;
    else if (caractere === '>') dansBalise = false;
    else if (!dansBalise) texte += caractere;
  }
  return texte.trim();
}
const sansBalises = (html) => texteDe(html).replace(/&nbsp;|\s/g, '');
const decoder = (texte) => decodeURIComponent(texte.replaceAll('&amp;', '&'));

/** Adresse /aide/… d'une page ou d'un fichier, et ancre éventuelle : la cible existe-t-elle ? */
function cibleExiste(href) {
  const [chemin, ancre] = decoder(href).split('#');
  const fichier = join(DIST, chemin.replace(/^\/aide\/?/, ''));
  const page = chemin.endsWith('/') ? join(fichier, 'index.html') : fichier;
  if (!existsSync(page) || statSync(page).isDirectory()) return false;
  return !ancre || readFileSync(page, 'utf-8').includes(`id="${ancre}"`);
}

/** Identifiant donné par Astro à un titre, comme le calcule Django (config/views/AideView.py, ancre). */
const ancre = (titre) => titre.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_\- ]/gu, '').replaceAll(' ', '-');

for (const fichier of pages()) {
  const page = `/aide/${relative(DIST, fichier).replace(/index\.html$/, '')}`;
  const html = readFileSync(fichier, 'utf-8');
  const article = html.slice(html.indexOf('<article'), html.lastIndexOf('</article>'));
  if (!article) {
    erreur(page, 'pas de contenu <article>');
    continue;
  }

  // Sections vides : rien entre un titre et le titre suivant de même niveau ou de niveau supérieur
  // (le titre d'une tuile fait partie de son contenu)
  const titres = [...article.matchAll(/<h([1-6])((?![^>]*fr-tile__title)[^>]*)>(.*?)<\/h\1>/gs)].map((m) => ({
    niveau: Number(m[1]), debut: m.index, fin: m.index + m[0].length, texte: texteDe(m[3]),
  }));
  titres.forEach((titre, rang) => {
    if (titre.niveau === 1) return;
    const suivant = titres.slice(rang + 1).find((autre) => autre.niveau <= titre.niveau);
    const section = article.slice(titre.fin, suivant ? suivant.debut : article.length);
    const contenu = section.replace(/<h([1-6])((?![^>]*fr-tile__title)[^>]*)>.*?<\/h\1>/gs, '');
    if (!sansBalises(contenu) && !/<(img|table)\b/.test(contenu)) erreur(page, `section vide « ${titre.texte} »`);
  });
  for (const vide of article.matchAll(/<(li|p|a|h[2-6])\b[^>]*>(\s|&nbsp;)*<\/\1>/g)) erreur(page, `élément vide ${vide[0]}`);

  // Images : un texte alternatif, non vide pour les captures (médias légendés ou non)
  for (const [image] of article.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="/.test(image)) erreur(page, `image sans texte alternatif ${image}`);
    else if (/fr-responsive-img/.test(image) && /\salt=""/.test(image)) erreur(page, `capture au texte alternatif vide ${image}`);
  }

  // Liens : intitulé explicite, cible interne existante
  for (const [, intitule] of article.matchAll(/<a\b[^>]*>(.*?)<\/a>/gs)) {
    const texte = texteDe(intitule).toLowerCase();
    if (/^(ici|cliquez ici|cliquer ici|cliquer-ici|en cliquant ici|lien|ce lien|en savoir plus)$/.test(texte)) {
      erreur(page, `lien à l'intitulé non explicite « ${texte} »`);
    }
  }
  for (const [, href] of article.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    if (/^\/(?!aide\/)/.test(href) || href.startsWith('./') || href.startsWith('../')) erreur(page, `lien relatif hors de l'aide ${href}`);
    else if (href.startsWith('/aide/') && !cibleExiste(href)) erreur(page, `lien interne cassé ${href}`);
    else if (/aide\.mondiagartif\.beta\.gouv\.fr/.test(href)) erreur(page, `lien vers l'ancien centre d'aide ${href}`);
  }
}

// Menu : chaque page existe, chaque rubrique a des articles, chaque article est dans le menu
// Images : chacune est utilisée par une page
const html = pages().map((fichier) => readFileSync(fichier, 'utf-8')).join('');
for (const dossier of ['articles', 'pictogrammes']) {
  for (const image of readdirSync(join(DIST, 'images', dossier))) {
    if (!html.includes(`/aide/images/${dossier}/${image}`)) erreur(`images/${dossier}`, `image inutilisée ${image}`);
  }
}

const articlesDuMenu = new Set();

/** Rubrique du menu : elle a des articles et, pour une sous-rubrique, sa section dans la page de sa rubrique. */
function controlerRubrique(element, elements, parents) {
  const chemin = [...parents, element.label].join(' › ');
  const articles = JSON.stringify(element.items).match(/"slug":"article\//g) ?? [];
  if (!articles.length) erreur('navigation.json', `rubrique sans article « ${chemin} »`);
  controlerMenu(element.items, [...parents, element.label]);
  // Une sous-rubrique a sa section dans la page de sa rubrique (fil d'Ariane de Django)
  const vue = parents.length === 1 && elements.find((item) => item.slug?.startsWith('category/'));
  if (vue && !cibleExiste(`/aide/${vue.slug}/#${encodeURIComponent(ancre(element.label))}`)) {
    erreur('navigation.json', `aucune section « ${element.label} » dans /aide/${vue.slug}/`);
  }
}

/** Page du menu : elle existe ; un article est noté comme présent dans le menu. */
function controlerPage(element) {
  if (!cibleExiste(`/aide/${element.slug}/`)) erreur('navigation.json', `page absente /aide/${element.slug}/`);
  if (element.slug.startsWith('article/')) articlesDuMenu.add(element.slug);
}

function controlerMenu(elements, parents = []) {
  for (const element of elements) {
    if (element.items) controlerRubrique(element, elements, parents);
    else controlerPage(element);
  }
}
controlerMenu(navigation);
for (const dossier of readdirSync(join(DIST, 'article'))) {
  if (!articlesDuMenu.has(`article/${dossier}`)) erreur('navigation.json', `article absent du menu : article/${dossier}`);
}

if (erreurs.length) {
  console.error(`Contrôle du centre d'aide : ${erreurs.length} problème(s)\n- ${erreurs.join('\n- ')}`);
  process.exit(1);
}
console.log(`Contrôle du centre d'aide : ${pages().length} pages, aucun problème.`);
