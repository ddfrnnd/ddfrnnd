import type { APIRoute } from 'astro';
import { siteConfig } from '../data/site';
import { getProjectsByLocale, getPublishedPostsByLocale } from '../lib/content';
import { buildSitemapXml } from '../lib/discovery';

export const GET: APIRoute = async () => {
  const projects = await getProjectsByLocale('en');
  const posts = await getPublishedPostsByLocale('en');

  const xml = buildSitemapXml({
    siteUrl: siteConfig.url,
    projects: projects.map(({ slug }) => ({ slug })),
    posts: posts.map(({ slug, entry }) => ({ slug, date: entry.data.date })),
  });

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
