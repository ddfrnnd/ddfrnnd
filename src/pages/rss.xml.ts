import type { APIRoute } from 'astro';
import { siteConfig } from '../data/site';
import { getPublishedPostsByLocale } from '../lib/content';
import { buildRssXml } from '../lib/discovery';
import { uiText } from '../lib/i18n';

export const GET: APIRoute = async () => {
  const posts = await getPublishedPostsByLocale('en');

  const xml = buildRssXml({
    siteUrl: siteConfig.url,
    title: `${siteConfig.name} — Blog`,
    description: uiText.en.blog.pageDescription,
    email: siteConfig.email,
    authorName: siteConfig.name,
    posts: posts.map(({ slug, entry }) => ({
      slug,
      title: entry.data.title,
      summary: entry.data.summary,
      date: entry.data.date,
      tags: entry.data.tags,
    })),
  });

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
