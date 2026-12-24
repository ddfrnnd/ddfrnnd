import type { APIRoute } from 'astro';
import { getPublishedPostsByLocale } from '../lib/blog';
import { getProjectsByLocale } from '../lib/content';
import { localizePath } from '../lib/i18n';
import { absoluteUrl, escapeXml } from '../lib/seo';

interface BilingualSitemapEntry {
  basePath: string;
  lastmod?: string;
  changefreq?: 'weekly' | 'monthly' | 'yearly';
  priority?: string;
}

export const GET: APIRoute = async () => {
  const projects = await getProjectsByLocale('en');
  const posts = await getPublishedPostsByLocale('en');

  const latestPostDate = posts[0]?.entry.data.date.toISOString().split('T')[0];

  const baseEntries: BilingualSitemapEntry[] = [
    { basePath: '/', lastmod: latestPostDate, changefreq: 'weekly', priority: '1.0' },
    { basePath: '/projects', changefreq: 'monthly', priority: '0.9' },
    { basePath: '/blog', lastmod: latestPostDate, changefreq: 'weekly', priority: '0.9' },
    { basePath: '/resume', changefreq: 'monthly', priority: '0.7' },
    { basePath: '/drawboard', changefreq: 'monthly', priority: '0.5' },
    { basePath: '/drawboard/gallery', changefreq: 'weekly', priority: '0.5' },
    ...projects.map(({ slug }) => ({
      basePath: `/projects/${slug}`,
      changefreq: 'monthly' as const,
      priority: '0.8',
    })),
    ...posts.map(({ slug, entry }) => ({
      basePath: `/blog/${slug}`,
      lastmod: entry.data.date.toISOString().split('T')[0],
      changefreq: 'monthly' as const,
      priority: '0.8',
    })),
  ];

  const urls: string[] = [];

  for (const entry of baseEntries) {
    const enLoc = absoluteUrl(localizePath(entry.basePath, 'en'));
    const idLoc = absoluteUrl(localizePath(entry.basePath, 'id'));

    const alternates = [
      `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enLoc)}" />`,
      `    <xhtml:link rel="alternate" hreflang="id" href="${escapeXml(idLoc)}" />`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(enLoc)}" />`,
    ];

    for (const loc of [enLoc, idLoc]) {
      const parts = [
        `    <loc>${escapeXml(loc)}</loc>`,
        ...alternates,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : null,
        entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : null,
        entry.priority ? `    <priority>${entry.priority}</priority>` : null,
      ].filter(Boolean);
      urls.push(`  <url>\n${parts.join('\n')}\n  </url>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
