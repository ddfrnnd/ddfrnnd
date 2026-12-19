import { defineCollection, z } from 'astro:content';

const projects = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    category: z.string().default('Web Design'),
    client: z.string().optional(),
    duration: z.string().optional(),
    year: z.string(),
    role: z.string(),
    tools: z.array(z.string()),
    liveUrl: z.string().url().optional(),
    repoUrl: z.string().url().optional(),
    featured: z.boolean().default(true),
    order: z.number().default(10),
    accent: z.string().default('#3d4fa8'),
    visual: z.enum(['shader-studio', 'mobile-flow', 'motion-kit', 'editorial-web']).default('editorial-web'),
    /** Cover image path in /public (e.g. "/images/heal.png"). */
    coverImage: z.string().optional(),
    /** Optional looping video URL (MP4/WebM or Cloudflare R2) for motion graphic or interactive UI projects. */
    coverVideo: z.string().optional(),
  }),
});

export const collections = { projects };
