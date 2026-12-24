import type { APIRoute } from 'astro';
import { siteConfig } from '../data/site';
import { getPublishedPostsByLocale } from '../lib/content';
import { absoluteUrl, escapeXml } from '../lib/seo';

export const GET: APIRoute = async () => {
  const posts = await getPublishedPostsByLocale('en');
  const feedUrl = absoluteUrl('/rss.xml');
  const lastBuildDate = posts[0]?.entry.data.date.toUTCString() ?? new Date().toUTCString();

  const items = posts
    .map(({ slug, entry: post }) => {
      const postUrl = absoluteUrl(`/blog/${slug}`);
      const categories = post.data.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n');

      return [
        '    <item>',
        `      <title>${escapeXml(post.data.title)}</title>`,
        `      <link>${escapeXml(postUrl)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>`,
        `      <description>${escapeXml(post.data.summary)}</description>`,
        `      <pubDate>${escapeXml(post.data.date.toUTCString())}</pubDate>`,
        `      <author>${escapeXml(`${siteConfig.email} (${siteConfig.name})`)}</author>`,
        categories || null,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(`${siteConfig.name} — Blog`)}</title>`,
    `    <link>${escapeXml(absoluteUrl('/blog'))}</link>`,
    `    <description>${escapeXml(`Notes on design engineering, UI/UX, motion, and building on the web by ${siteConfig.name} (${siteConfig.brand}).`)}</description>`,
    '    <language>en</language>',
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
