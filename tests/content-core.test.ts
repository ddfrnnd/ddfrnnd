import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  cleanLocaleSlug,
  countWords,
  estimateReadingMinutes,
  pairAdjacentEntries,
  resolveLocalizedEntries,
} from '../src/lib/content-core.ts';

interface FakeEntry {
  slug: string;
  order: number;
  label: string;
}

const byOrderAsc = (a: FakeEntry, b: FakeEntry) => a.order - b.order;

describe('cleanLocaleSlug', () => {
  it('strips leading id/ prefix only', () => {
    assert.equal(cleanLocaleSlug('id/preddiee'), 'preddiee');
    assert.equal(cleanLocaleSlug('preddiee'), 'preddiee');
    assert.equal(cleanLocaleSlug('projects/id/demo'), 'projects/id/demo');
  });
});

describe('resolveLocalizedEntries', () => {
  const sample: FakeEntry[] = [
    { slug: 'beta', order: 2, label: 'Beta EN' },
    { slug: 'alpha', order: 1, label: 'Alpha EN' },
    { slug: 'id/alpha', order: 1, label: 'Alpha ID' },
    { slug: 'id/gamma', order: 3, label: 'Gamma ID-only' },
  ];

  it('returns sorted English entries without id/ entries', () => {
    const resolved = resolveLocalizedEntries(sample, 'en', byOrderAsc);
    assert.deepEqual(
      resolved.map((x) => [x.slug, x.entry.label]),
      [
        ['alpha', 'Alpha EN'],
        ['beta', 'Beta EN'],
      ],
    );
  });

  it('prefers Indonesian translation, falls back to English, and keeps ID-only entries', () => {
    const resolved = resolveLocalizedEntries(sample, 'id', byOrderAsc);
    assert.deepEqual(
      resolved.map((x) => [x.slug, x.entry.label]),
      [
        ['alpha', 'Alpha ID'],
        ['beta', 'Beta EN'],
        ['gamma', 'Gamma ID-only'],
      ],
    );
  });

  it('sorts Indonesian results using the translated entry sort key', () => {
    const reordered: FakeEntry[] = [
      { slug: 'first', order: 1, label: 'First EN' },
      { slug: 'second', order: 2, label: 'Second EN' },
      { slug: 'id/first', order: 5, label: 'First ID moved last' },
    ];
    const resolved = resolveLocalizedEntries(reordered, 'id', byOrderAsc);
    assert.deepEqual(
      resolved.map((x) => x.slug),
      ['second', 'first'],
    );
  });
});

describe('pairAdjacentEntries', () => {
  it('pairs prev/next accurately for 0, 1, and many items', () => {
    assert.deepEqual(pairAdjacentEntries([]), []);
    assert.deepEqual(pairAdjacentEntries(['only']), [
      { item: 'only', prev: null, next: null },
    ]);
    assert.deepEqual(pairAdjacentEntries(['a', 'b', 'c']), [
      { item: 'a', prev: null, next: 'b' },
      { item: 'b', prev: 'a', next: 'c' },
      { item: 'c', prev: 'b', next: null },
    ]);
  });
});

describe('countWords & estimateReadingMinutes', () => {
  it('strips fenced code blocks, HTML tags, and markdown punctuation', () => {
    const md = [
      '# Hello **world**',
      '<figure><img src="a.png" /></figure>',
      '```ts',
      'const ignored = 123; // not counted',
      '```',
      'Four clean prose words.',
    ].join('\n');
    assert.equal(countWords(md), 6);
  });

  it('returns at least 1 minute and rounds at 200 wpm', () => {
    assert.equal(estimateReadingMinutes('short'), 1);
    const words450 = Array.from({ length: 450 }, () => 'word').join(' ');
    assert.equal(estimateReadingMinutes(words450), 2);
    const words550 = Array.from({ length: 550 }, () => 'word').join(' ');
    assert.equal(estimateReadingMinutes(words550), 3);
  });
});
