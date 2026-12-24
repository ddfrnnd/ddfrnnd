import { getCollection, type CollectionEntry } from 'astro:content';
import type { Locale } from './i18n';

export type ProjectEntry = CollectionEntry<'projects'>;

export interface LocalizedProject {
  slug: string;
  entry: ProjectEntry;
}

export function cleanProjectSlug(rawSlug: string): string {
  return rawSlug.startsWith('id/') ? rawSlug.slice(3) : rawSlug;
}

/**
 * Returns projects for the requested locale with normalized slugs (without `id/` prefix).
 * For `'id'`, prefers `src/content/projects/id/<slug>.mdx` and falls back to the English entry
 * so newly added projects never break `/id/projects`.
 */
export async function getProjectsByLocale(locale: Locale = 'en'): Promise<LocalizedProject[]> {
  const all = await getCollection('projects');
  const enEntries = all.filter((item) => !item.slug.startsWith('id/'));

  if (locale === 'en') {
    return enEntries
      .sort((a, b) => a.data.order - b.data.order)
      .map((entry) => ({ slug: entry.slug, entry }));
  }

  const idMap = new Map<string, ProjectEntry>();
  for (const item of all) {
    if (item.slug.startsWith('id/')) {
      idMap.set(cleanProjectSlug(item.slug), item);
    }
  }

  const merged: LocalizedProject[] = enEntries.map((enEntry) => {
    const localized = idMap.get(enEntry.slug);
    return { slug: enEntry.slug, entry: localized ?? enEntry };
  });

  // Include any ID-only projects if they ever exist
  for (const [slug, entry] of idMap) {
    if (!enEntries.some((en) => en.slug === slug)) {
      merged.push({ slug, entry });
    }
  }

  return merged.sort((a, b) => a.entry.data.order - b.entry.data.order);
}
