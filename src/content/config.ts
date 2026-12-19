import { defineCollection, z } from 'astro:content';

const optionalUrl = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().url().optional(),
);

const optionalString = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().optional(),
);

const projects = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    category: z.string().default('Web Design'),
    client: optionalString,
    duration: optionalString,
    year: z.string(),
    role: z.string(),
    tools: z.array(z.string()),
    liveUrl: optionalUrl,
    repoUrl: optionalUrl,
    featured: z.boolean().default(true),
    order: z.number().default(10),
    accent: z.string().default('#3d4fa8'),
    visual: z.enum(['shader-studio', 'mobile-flow', 'motion-kit', 'editorial-web']).default('editorial-web'),
    /** Cover image path in /public (e.g. "/images/heal.png"). */
    coverImage: optionalString,
    /** Optional looping video URL (MP4/WebM or Cloudflare R2) for motion graphic or interactive UI projects. */
    coverVideo: optionalString,
  }),
});

const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    coverImage: optionalString,
  }),
});

export const collections = { projects, blog };
