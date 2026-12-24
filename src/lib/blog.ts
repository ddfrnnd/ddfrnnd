import { getCollection, type CollectionEntry } from 'astro:content';
import { uiText, type Locale } from './i18n';

export type BlogPost = CollectionEntry<'blog'>;

export interface LocalizedBlogPost {
  slug: string;
  entry: BlogPost;
}

export function cleanBlogSlug(rawSlug: string): string {
  return rawSlug.startsWith('id/') ? rawSlug.slice(3) : rawSlug;
}

export async function getPublishedPosts(locale: Locale = 'en'): Promise<BlogPost[]> {
  const localized = await getPublishedPostsByLocale(locale);
  return localized.map((item) => item.entry);
}

/**
 * Returns published blog posts for the requested locale with normalized slugs (without `id/` prefix).
 * For `'id'`, prefers `src/content/blog/id/<slug>.mdx` and falls back to the English post if not translated yet.
 */
export async function getPublishedPostsByLocale(
  locale: Locale = 'en',
): Promise<LocalizedBlogPost[]> {
  const all = await getCollection('blog', ({ data }) => !data.draft);
  const enEntries = all.filter((post) => !post.slug.startsWith('id/'));

  if (locale === 'en') {
    return enEntries
      .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
      .map((entry) => ({ slug: entry.slug, entry }));
  }

  const idMap = new Map<string, BlogPost>();
  for (const post of all) {
    if (post.slug.startsWith('id/')) {
      idMap.set(cleanBlogSlug(post.slug), post);
    }
  }

  const merged: LocalizedBlogPost[] = enEntries.map((enEntry) => {
    const localized = idMap.get(enEntry.slug);
    return { slug: enEntry.slug, entry: localized ?? enEntry };
  });

  for (const [slug, entry] of idMap) {
    if (!enEntries.some((en) => en.slug === slug)) {
      merged.push({ slug, entry });
    }
  }

  return merged.sort((a, b) => b.entry.data.date.getTime() - a.entry.data.date.getTime());
}

export function formatPostDate(date: Date, locale: Locale = 'en'): string {
  return date.toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(date: Date, locale: Locale = 'en'): string {
  return date.toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function estimateReadingTime(body: string, locale: Locale = 'en'): string {
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~[\]()-]/g, ' ');
  const words = plain.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  return uiText[locale].blog.minRead(minutes);
}
