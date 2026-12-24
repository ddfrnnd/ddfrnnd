import { getCollection, type CollectionEntry } from 'astro:content';
import {
  cleanLocaleSlug,
  countWords,
  estimateReadingMinutes,
  pairAdjacentEntries,
  resolveLocalizedEntries,
  type AdjacentPair,
  type LocalizedEntry,
} from './content-core';
import { uiText, type Locale } from './i18n';

export {
  cleanLocaleSlug,
  countWords,
  estimateReadingMinutes,
  pairAdjacentEntries,
  resolveLocalizedEntries,
  type AdjacentPair,
  type LocalizedEntry,
};

export type ProjectEntry = CollectionEntry<'projects'>;
export type BlogPost = CollectionEntry<'blog'>;
export type LocalizedProject = LocalizedEntry<ProjectEntry>;
export type LocalizedBlogPost = LocalizedEntry<BlogPost>;

export async function getProjectsByLocale(locale: Locale = 'en'): Promise<LocalizedProject[]> {
  const all = await getCollection('projects');
  return resolveLocalizedEntries(all, locale, (a, b) => a.data.order - b.data.order);
}

export async function getPublishedPostsByLocale(
  locale: Locale = 'en',
): Promise<LocalizedBlogPost[]> {
  const all = await getCollection('blog', ({ data }) => !data.draft);
  return resolveLocalizedEntries(
    all,
    locale,
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );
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
  return uiText[locale].blog.minRead(estimateReadingMinutes(body));
}
