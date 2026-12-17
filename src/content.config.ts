import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * One MDX file per AF project (series AF-P = products, AF-S = internal systems).
 * While `placeholder` is true the card links to the contact form and no case page is built.
 */
const proyectos = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/proyectos' }),
  schema: ({ image }) => z.object({
    code: z.string(),
    title: z.string(),
    status: z.enum(['en producción', 'clasificado', 'en desarrollo', 'publicado', 'hardware reborn']),
    /** Who it was built for (shown on the card and the case page) */
    client: z.string().optional(),
    /** Where it runs, for the case page's spec sheet */
    env: z.string().optional(),
    /** Illustration in the case page header */
    visual: z.enum(['kiosk', 'ai', 'ledger']).optional(),
    /** Real image for the case header and the card (src/assets/…); used when there is no illustration */
    cover: image().optional(),
    coverAlt: z.string().optional(),
    /** Three plain-language lines under the header: the problem, what was done, the result */
    brief: z.tuple([z.string(), z.string(), z.string()]).optional(),
    year: z.string().optional(),
    stack: z.array(z.string()).default([]),
    summary: z.string().optional(),
    /** Grid columns on desktop (of 3) */
    span: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
    size: z.enum(['tall', 'short']).default('tall'),
    placeholder: z.boolean().default(true),
    /** true = left out of the whole site (cards, services, terminal, case page, sitemap): e.g. before a launch */
    hidden: z.boolean().default(false),
    order: z.number(),
    demo: z.url().optional(),
    repo: z.url().optional(),
  }),
});

export const collections = { proyectos };
