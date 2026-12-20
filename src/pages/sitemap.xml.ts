import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getPublishedPosts } from '../lib/blog';
import { absoluteUrl, escapeXml } from '../lib/seo';

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: 'weekly' | 'monthly' | 'yearly';
  priority?: string;
}

export const GET: APIRoute = async () => {
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const posts = await getPublishedPosts();

  const latestPostDate = posts[0]?.data.date.toISOString().split('T')[0];

  const entries: SitemapEntry[] = [
    { loc: absoluteUrl('/'), lastmod: latestPostDate, changefreq: 'weekly', priority: '1.0' },
    { loc: absoluteUrl('/projects'), changefreq: 'monthly', priority: '0.9' },
    { loc: absoluteUrl('/blog'), lastmod: latestPostDate, changefreq: 'weekly', priority: '0.9' },
    { loc: absoluteUrl('/resume'), changefreq: 'monthly', priority: '0.7' },
    { loc: absoluteUrl('/drawboard'), changefreq: 'monthly', priority: '0.5' },
    { loc: absoluteUrl('/drawboard/gallery'), changefreq: 'weekly', priority: '0.5' },
    ...projects.map((project) => ({
      loc: absoluteUrl(`/projects/${project.slug}`),
      changefreq: 'monthly' as const,
      priority: '0.8',
    })),
    ...posts.map((post) => ({
      loc: absoluteUrl(`/blog/${post.slug}`),
      lastmod: post.data.date.toISOString().split('T')[0],
      changefreq: 'monthly' as const,
      priority: '0.8',
    })),
  ];

  const body = entries
    .map((entry) => {
      const parts = [
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : null,
        entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : null,
        entry.priority ? `    <priority>${entry.priority}</priority>` : null,
      ].filter(Boolean);
      return `  <url>\n${parts.join('\n')}\n  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
