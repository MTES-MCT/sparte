import { defineConfig } from 'astro/config';

// Astro ne produit que le contenu des pages d'aide (fragments HTML) et l'index de recherche
// Pagefind : Django les affiche dans le gabarit du site (DSFR), cf. config/views/AideView.py.
export default defineConfig({
  base: '/aide',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
