import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';
import { presentationDsfr } from './src/plugins/presentation-dsfr.mjs';

// Astro ne produit que le contenu des pages d'aide (fragments HTML) et l'index de recherche
// Pagefind : Django les affiche dans le gabarit du site (DSFR), cf. config/views/AideView.py.
export default defineConfig({
  base: '/aide',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  markdown: { processor: satteri({ hastPlugins: [presentationDsfr] }) },
});
