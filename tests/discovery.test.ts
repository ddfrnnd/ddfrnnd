import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getSocialLink, siteConfig } from '../src/data/site.ts';
import {
  SITE_ROUTES,
  buildLlmsDocument,
  buildRssXml,
  buildSitemapXml,
  escapeXml,
  getLocaleFromPath,
  localizePath,
  overlayLocalizedItems,
  resolveAbsoluteUrl,
  stripLocalePrefix,
  switchLocalePath,
} from '../src/lib/discovery.ts';

describe('locale path helpers', () => {
  it('detects and strips /id locale prefix cleanly', () => {
    assert.equal(getLocaleFromPath('/'), 'en');
    assert.equal(getLocaleFromPath('/projects'), 'en');
    assert.equal(getLocaleFromPath('/id'), 'id');
    assert.equal(getLocaleFromPath('/id/blog/test'), 'id');
    assert.equal(stripLocalePrefix('/id'), '/');
    assert.equal(stripLocalePrefix('/id/'), '/');
    assert.equal(stripLocalePrefix('/id/projects/heal'), '/projects/heal');
  });

  it('localizes internal paths while leaving assets, hashes, and external URLs untouched', () => {
    assert.equal(localizePath('/', 'id'), '/id');
    assert.equal(localizePath('/projects/', 'id'), '/id/projects');
    assert.equal(localizePath('/id/projects', 'en'), '/projects');
    assert.equal(localizePath('/#about', 'id'), '/id#about');
    assert.equal(localizePath('/resume.pdf', 'id'), '/resume.pdf');
    assert.equal(localizePath('https://example.com/a', 'id'), 'https://example.com/a');
    assert.equal(switchLocalePath('/id/blog/post', 'en'), '/blog/post');
    assert.equal(switchLocalePath('/blog/post', 'id'), '/id/blog/post');
  });
});

describe('overlayLocalizedItems & siteConfig identity', () => {
  it('overlays translated text onto canonical records without duplicating logos or accents', () => {
    const overlaid = overlayLocalizedItems(siteConfig.experience, {
      freelance: { role: 'Desain UI/UX • Remote', period: '2023 – Sekarang' },
    });
    const freelance = overlaid.find((item) => item.id === 'freelance');
    assert.ok(freelance);
    assert.equal(freelance.role, 'Desain UI/UX • Remote');
    assert.equal(freelance.useBrandMark, true);
    assert.equal(freelance.accent, '#141414');
    assert.equal(overlaid[0]?.logo, siteConfig.experience[0]?.logo);
  });

  it('derives GitHub and LinkedIn links from siteConfig.socials', () => {
    assert.match(getSocialLink('github')?.href ?? '', /^https:\/\/github\.com\//);
    assert.match(getSocialLink('linkedin')?.href ?? '', /^https:\/\/www\.linkedin\.com\//);
  });
});

describe('XML escaping & sitemap hreflang parity', () => {
  it('escapes all five XML special characters', () => {
    assert.equal(escapeXml(`A & B <"C"> 'D'`), 'A &amp; B &lt;&quot;C&quot;&gt; &apos;D&apos;');
    assert.equal(resolveAbsoluteUrl('https://ddfrnnd.cv', '/projects/'), 'https://ddfrnnd.cv/projects');
    assert.equal(resolveAbsoluteUrl('https://ddfrnnd.cv', 'https://other.dev/x/'), 'https://other.dev/x/');
  });

  it('emits both EN and ID <url> blocks with symmetric hreflang alternates for every route and entry', () => {
    const xml = buildSitemapXml({
      siteUrl: 'https://ddfrnnd.cv',
      projects: [{ slug: 'preddiee' }],
      posts: [{ slug: 'hello-world', date: new Date('2026-12-20T00:00:00Z') }],
    });

    const expectedBaseCount = SITE_ROUTES.length + 2;
    const urlBlockCount = (xml.match(/<url>/g) ?? []).length;
    assert.equal(urlBlockCount, expectedBaseCount * 2);

    assert.match(xml, /<loc>https:\/\/ddfrnnd\.cv\/projects\/preddiee<\/loc>/);
    assert.match(xml, /<loc>https:\/\/ddfrnnd\.cv\/id\/projects\/preddiee<\/loc>/);
    assert.match(xml, /hreflang="x-default" href="https:\/\/ddfrnnd\.cv\/blog\/hello-world"/);
    assert.match(xml, /<lastmod>2026-12-20<\/lastmod>/);
  });
});

describe('buildRssXml & buildLlmsDocument', () => {
  const samplePosts = [
    {
      slug: 'calm-ui',
      title: 'Calm & Fast <UI>',
      summary: 'Notes on "motion" & craft.',
      date: new Date('2026-12-20T00:00:00Z'),
      tags: ['Design', 'UI/UX'],
      body: 'Body content here.',
    },
  ];

  it('produces valid escaped RSS XML with localized links', () => {
    const xml = buildRssXml({
      siteUrl: 'https://ddfrnnd.cv',
      title: 'Dede Fernanda — Blog',
      description: 'Notes on design & code',
      email: 'dedefernanda92@gmail.com',
      authorName: 'Dede Fernanda',
      posts: samplePosts,
    });
    assert.match(xml, /<title>Calm &amp; Fast &lt;UI&gt;<\/title>/);
    assert.match(xml, /<description>Notes on &quot;motion&quot; &amp; craft\.<\/description>/);
    assert.match(xml, /<link>https:\/\/ddfrnnd\.cv\/blog\/calm-ui<\/link>/);
    assert.match(xml, /<category>Design<\/category>/);
  });

  it('renders both summary and full llms documents from one implementation', () => {
    const baseInput = {
      siteUrl: 'https://ddfrnnd.cv',
      name: siteConfig.name,
      brand: siteConfig.brand,
      nickname: 'Nanda',
      pronouns: siteConfig.pronouns,
      role: siteConfig.role,
      location: siteConfig.location,
      availability: siteConfig.availability,
      description: siteConfig.description,
      about: siteConfig.about,
      email: siteConfig.email,
      resumeUrl: siteConfig.resumeUrl,
      disciplines: siteConfig.disciplines,
      stack: siteConfig.stack,
      experience: siteConfig.experience,
      education: siteConfig.education,
      socials: siteConfig.socials,
      projects: [
        {
          slug: 'preddiee',
          title: 'Preddiee HR',
          summary: 'HRIS suite',
          category: 'Web Design',
          year: '2026',
          role: 'Design & Frontend',
          tools: ['Next.js'],
          body: 'Full project body.',
        },
      ],
      posts: samplePosts,
      faqEn: [{ question: 'Who?', answer: 'Nanda.' }],
      faqId: [{ question: 'Siapa?', answer: 'Nanda.' }],
    };

    const summary = buildLlmsDocument({ ...baseInput, mode: 'summary' });
    const full = buildLlmsDocument({ ...baseInput, mode: 'full' });

    assert.match(summary, /## Pages/);
    assert.match(summary, /llms-full\.txt/);
    assert.doesNotMatch(summary, /Full project body\./);

    assert.match(full, /## Project Case Studies \(English\)/);
    assert.match(full, /Full project body\./);
    assert.match(full, /Body content here\./);
  });
});
