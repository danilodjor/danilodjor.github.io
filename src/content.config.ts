import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    kind: z.enum(['note', 'post']).optional(),
    description: z.string().default(''),
    pubDate: z.coerce.date(),
    updatedDate: z.preprocess(value => value === '' || value === null ? undefined : value, z.coerce.date().optional()),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

const resourceUrl = z.string().url().regex(/^https?:\/\//i);
const optionalUrl = resourceUrl.or(z.literal('')).optional();
const papers = defineCollection({
  loader: glob({ base: './src/content/papers', pattern: '*.json' }),
  schema: z.object({
    title: z.string().min(1),
    category: z.string().min(1),
    section: z.enum(['conferences', 'workshops', 'talks', 'other']).default('other'),
    year: z.coerce.string().regex(/^\d{4}$/),
    description: z.string(),
    authors: z.array(z.string()).default([]),
    abstract: z.string().optional(),
    bibtex: z.string().optional(),
    resources: z.object({ project: optionalUrl, github: optionalUrl, arxiv: optionalUrl }).optional(),
    teaser: z.string().optional(),
    teaserAlt: z.string().optional(),
    links: z.array(z.object({ label: z.string(), url: resourceUrl })).default([]),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog, papers };
