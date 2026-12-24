export type ContentLocale = 'en' | 'id';

export interface SluggableEntry {
  slug: string;
}

export interface LocalizedEntry<T extends SluggableEntry> {
  slug: string;
  entry: T;
}

export interface AdjacentPair<T> {
  item: T;
  prev: T | null;
  next: T | null;
}

const ID_PREFIX = 'id/';

export function cleanLocaleSlug(rawSlug: string): string {
  return rawSlug.startsWith(ID_PREFIX) ? rawSlug.slice(ID_PREFIX.length) : rawSlug;
}

/**
 * Resolves entries for a requested locale with normalized slugs (without `id/` prefix).
 * For `'id'`, prefers `id/<slug>` entries, falls back to English when untranslated,
 * and still preserves any ID-only entries that lack an English counterpart.
 */
export function resolveLocalizedEntries<T extends SluggableEntry>(
  entries: readonly T[],
  locale: ContentLocale,
  compare: (a: T, b: T) => number,
): LocalizedEntry<T>[] {
  const enEntries = entries.filter((item) => !item.slug.startsWith(ID_PREFIX));

  if (locale === 'en') {
    return [...enEntries].sort(compare).map((entry) => ({ slug: entry.slug, entry }));
  }

  const idMap = new Map<string, T>();
  for (const item of entries) {
    if (item.slug.startsWith(ID_PREFIX)) {
      idMap.set(cleanLocaleSlug(item.slug), item);
    }
  }

  const merged: LocalizedEntry<T>[] = enEntries.map((enEntry) => ({
    slug: enEntry.slug,
    entry: idMap.get(enEntry.slug) ?? enEntry,
  }));

  const enSlugs = new Set(enEntries.map((en) => en.slug));
  for (const [slug, entry] of idMap) {
    if (!enSlugs.has(slug)) {
      merged.push({ slug, entry });
    }
  }

  return merged.sort((a, b) => compare(a.entry, b.entry));
}

export function pairAdjacentEntries<T>(items: readonly T[]): AdjacentPair<T>[] {
  return items.map((item, idx) => ({
    item,
    prev: idx > 0 ? items[idx - 1] : null,
    next: idx < items.length - 1 ? items[idx + 1] : null,
  }));
}

export function countWords(markdown: string): number {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~[\]()-]/g, ' ');
  return plain.trim().split(/\s+/).filter(Boolean).length;
}

export function estimateReadingMinutes(markdown: string, wordsPerMinute = 200): number {
  return Math.max(1, Math.round(countWords(markdown) / wordsPerMinute));
}
