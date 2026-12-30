import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

export const collections = {
  docs: defineCollection({
    loader: glob({ pattern: '**/*.md', base: './src/content/docs' }),
    schema: z.object({
      title: z.string(),
      description: z.string().optional(),
      // Adresse de l'article d'origine sur l'ancien centre d'aide Crisp
      source: z.string().url().optional(),
    }),
  }),
};
