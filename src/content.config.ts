import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      excerpt: z.string().optional(),
      draft: z.boolean().default(false),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      heroImage: image().optional(),
      cover: z.string().startsWith('/').optional(),
      permalink: z
        .string()
        .regex(/^[\w-]+$/)
        .optional(),
      featured: z.boolean().default(false),
      categories: z.array(z.string().min(1)).default([]),
      tags: z.array(z.string().min(1)).default([]),
    }),
});

export const collections = { blog };
