import { getSocialLink, siteConfig } from '../data/site';
import {
  countWords,
  getProjectsByLocale,
  getPublishedPostsByLocale,
  type LocalizedBlogPost,
  type LocalizedProject,
} from './content';
import { buildLlmsDocument, escapeXml, resolveAbsoluteUrl } from './discovery';
import { getSiteContent, localizePath, uiText, type Locale } from './i18n';

export { escapeXml };

export const PERSON_ID = `${siteConfig.url}/#person`;
export const WEBSITE_ID = `${siteConfig.url}/#website`;
export const PROFILE_IMAGE_ID = `${siteConfig.url}/#profile-image`;
export const DEFAULT_OG_IMAGE = siteConfig.avatarHighRes;

export interface BreadcrumbItem {
  name: string;
  href: string;
}

export function absoluteUrl(path: string): string {
  return resolveAbsoluteUrl(siteConfig.url, path);
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildProfileImageSchema() {
  const url = absoluteUrl(siteConfig.avatarHighRes);
  return {
    '@type': 'ImageObject',
    '@id': PROFILE_IMAGE_ID,
    url,
    contentUrl: url,
    width: 800,
    height: 800,
    caption: siteConfig.name,
  };
}

export function buildPersonSchema(locale: Locale = 'en') {
  const content = getSiteContent(locale);
  const sameAs = siteConfig.socials
    .filter((s) => s.href.startsWith('http'))
    .map((s) => s.href);

  const city = content.location.split(',')[0]?.trim() || content.location;

  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: siteConfig.name,
    alternateName: [siteConfig.brand, 'Nanda'],
    jobTitle: content.role,
    description: content.description,
    url: `${siteConfig.url}/`,
    image: { '@id': PROFILE_IMAGE_ID },
    email: `mailto:${siteConfig.email}`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: city,
      addressRegion: 'Central Java',
      addressCountry: 'ID',
    },
    sameAs,
    knowsLanguage: ['Indonesian', 'English'],
    knowsAbout: Array.from(new Set([...content.disciplines, ...siteConfig.stack])),
    hasOccupation: {
      '@type': 'Occupation',
      name: content.role,
      skills: content.disciplines.join(', '),
      occupationLocation: {
        '@type': 'Country',
        name: 'Indonesia',
      },
    },
    worksFor: content.experience
      .filter((item) => item.id !== 'freelance')
      .map((item) => ({
        '@type': 'Organization',
        name: item.company,
      })),
    alumniOf: content.education.map((edu) => ({
      '@type': 'EducationalOrganization',
      name: edu.company,
    })),
  };
}

export function buildWebSiteSchema(locale: Locale = 'en') {
  const content = getSiteContent(locale);
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: `${siteConfig.url}/`,
    name: `${siteConfig.name} (${siteConfig.brand})`,
    alternateName: siteConfig.brand,
    description: content.description,
    inLanguage: ['en', 'id'],
    publisher: { '@id': PERSON_ID },
  };
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.href),
    })),
  };
}

export function buildGraph(extraNodes: Record<string, unknown>[] = [], locale: Locale = 'en') {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildWebSiteSchema(locale),
      buildProfileImageSchema(),
      buildPersonSchema(locale),
      ...extraNodes,
    ],
  };
}

export function buildHomeSchema(
  projects: LocalizedProject[] = [],
  posts: LocalizedBlogPost[] = [],
  locale: Locale = 'en',
) {
  const content = getSiteContent(locale);
  const homeUrl = absoluteUrl(localizePath('/', locale));

  const hasPart: Record<string, unknown>[] = [
    ...projects.map(({ slug, entry }) => {
      const url = absoluteUrl(localizePath(`/projects/${slug}`, locale));
      return {
        '@type': 'CreativeWork',
        '@id': `${url}#work`,
        name: entry.data.title,
        description: entry.data.summary,
        url,
        inLanguage: locale,
        author: { '@id': PERSON_ID },
      };
    }),
    ...posts.map(({ slug, entry }) => {
      const url = absoluteUrl(localizePath(`/blog/${slug}`, locale));
      return {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: entry.data.title,
        description: entry.data.summary,
        datePublished: entry.data.date.toISOString(),
        url,
        inLanguage: locale,
        author: { '@id': PERSON_ID },
      };
    }),
  ];

  return buildGraph(
    [
      {
        '@type': 'ProfilePage',
        '@id': `${homeUrl}#profile`,
        url: homeUrl,
        name: `${siteConfig.name} — ${content.role}`,
        description: content.description,
        isPartOf: { '@id': WEBSITE_ID },
        mainEntity: { '@id': PERSON_ID },
        primaryImageOfPage: { '@id': PROFILE_IMAGE_ID },
        image: { '@id': PROFILE_IMAGE_ID },
        ...(hasPart.length > 0 ? { hasPart } : {}),
        inLanguage: locale,
      },
    ],
    locale,
  );
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export function buildProfileFaq(
  projects: LocalizedProject[],
  posts: LocalizedBlogPost[],
  locale: Locale = 'en',
): FaqEntry[] {
  const projectSummary = projects
    .map(({ entry }) => `${entry.data.title} (${entry.data.category}, ${entry.data.year})`)
    .join(', ');

  const latestPost = posts[0];
  const linkedinUrl = getSocialLink('linkedin')?.href ?? '';
  const githubUrl = getSocialLink('github')?.href ?? '';
  const socialContactSuffix =
    linkedinUrl && githubUrl ? `LinkedIn (${linkedinUrl}) and GitHub (${githubUrl})` : siteConfig.url;
  const socialContactSuffixId =
    linkedinUrl && githubUrl ? `LinkedIn (${linkedinUrl}) dan GitHub (${githubUrl})` : siteConfig.url;

  if (locale === 'id') {
    const content = getSiteContent('id');
    const university = content.education[0]?.company ?? 'Universitas Harkat Negeri';
    return [
      {
        question: `Siapa ${siteConfig.name} (${siteConfig.brand})?`,
        answer: `${siteConfig.name} — dikenal juga sebagai ${siteConfig.brand} atau Nanda — adalah ${content.role} berbasis di ${content.location} yang menempuh studi Teknik Informatika di ${university}. Ia merancang dan membangun aplikasi web, aplikasi mobile, dan design system.`,
      },
      {
        question: `Apa spesialisasi dan teknologi yang digunakan ${siteConfig.name}?`,
        answer: `Fokus utamanya meliputi ${content.disciplines.join(', ')}. Alat dan teknologi utamanya antara lain ${siteConfig.stack.join(', ')}.`,
      },
      {
        question: `Proyek apa saja yang pernah dibuat ${siteConfig.name}?`,
        answer: `Beberapa karya pilihannya adalah ${projectSummary}. Studi kasus lengkap tersedia di ${absoluteUrl(localizePath('/projects', 'id'))}.`,
      },
      ...(latestPost
        ? [
            {
              question: `Apa yang ditulis ${siteConfig.name} di blognya?`,
              answer: `Ia menulis soal design engineering, UI/UX, dan alur kerja desain berbantuan AI di ${absoluteUrl(localizePath('/blog', 'id'))} — termasuk "${latestPost.entry.data.title}" (${absoluteUrl(localizePath(`/blog/${latestPost.slug}`, 'id'))}).`,
            },
          ]
        : []),
      {
        question: `Apakah ${siteConfig.name} tersedia untuk proyek dan bagaimana cara menghubunginya?`,
        answer: `Status: ${content.availability} untuk peran design engineering, product design, serta proyek freelance web maupun mobile. Hubungi lewat email ${siteConfig.email}, lihat CV di ${absoluteUrl(siteConfig.resumeUrl)}, atau terhubung di ${socialContactSuffixId}.`,
      },
    ];
  }

  const universityEn = siteConfig.education[0]?.company ?? 'Harkat Negeri University';
  return [
    {
      question: `Who is ${siteConfig.name} (${siteConfig.brand})?`,
      answer: `${siteConfig.name} — also known as ${siteConfig.brand} or Nanda — is a ${siteConfig.role} based in ${siteConfig.location} studying Informatics Engineering at ${universityEn}. He designs and builds web applications, mobile apps, and design systems.`,
    },
    {
      question: `What does ${siteConfig.name} specialize in?`,
      answer: `His core disciplines are ${siteConfig.disciplines.join(', ')}. His primary tools and stack include ${siteConfig.stack.join(', ')}.`,
    },
    {
      question: `What projects has ${siteConfig.name} built?`,
      answer: `Selected works include ${projectSummary}. Full case studies are available at ${absoluteUrl(localizePath('/projects', 'en'))}.`,
    },
    ...(latestPost
      ? [
          {
            question: `What does ${siteConfig.name} write about?`,
            answer: `He writes about design engineering, UI/UX craft, and AI-assisted design workflows at ${absoluteUrl(localizePath('/blog', 'en'))} — including "${latestPost.entry.data.title}" (${absoluteUrl(localizePath(`/blog/${latestPost.slug}`, 'en'))}).`,
          },
        ]
      : []),
    {
      question: `Is ${siteConfig.name} available for work, and how can you contact him?`,
      answer: `Status: ${siteConfig.availability} for design engineering roles, product design, and freelance web or mobile projects. Contact him via email at ${siteConfig.email}, view his resume at ${absoluteUrl(siteConfig.resumeUrl)}, or connect via ${socialContactSuffix}.`,
    },
  ];
}

export function buildResumeSchema(locale: Locale = 'en') {
  const path = localizePath('/resume', locale);
  const url = absoluteUrl(path);
  const t = uiText[locale];
  const homeLabel = t.nav.home;

  return buildGraph(
    [
      {
        '@type': 'ProfilePage',
        '@id': `${url}#webpage`,
        url,
        name: `${t.resume.pageTitle} — ${siteConfig.name}`,
        description: t.resume.pageDescription,
        isPartOf: { '@id': WEBSITE_ID },
        mainEntity: { '@id': PERSON_ID },
        primaryImageOfPage: { '@id': PROFILE_IMAGE_ID },
        image: { '@id': PROFILE_IMAGE_ID },
        inLanguage: locale,
      },
      buildBreadcrumbSchema([
        { name: homeLabel, href: localizePath('/', locale) },
        { name: t.resume.pageTitle, href: path },
      ]),
    ],
    locale,
  );
}

export function buildCollectionSchema(opts: {
  path: string;
  name: string;
  description: string;
  breadcrumbName: string;
  locale?: Locale;
  items: { name: string; href: string; description?: string }[];
}) {
  const locale = opts.locale ?? 'en';
  const localizedPath = localizePath(opts.path, locale);
  const url = absoluteUrl(localizedPath);
  const homeLabel = uiText[locale].nav.home;

  return buildGraph(
    [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#webpage`,
        url,
        name: opts.name,
        description: opts.description,
        isPartOf: { '@id': WEBSITE_ID },
        about: { '@id': PERSON_ID },
        inLanguage: locale,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: opts.items.map((item, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: item.name,
            url: absoluteUrl(item.href),
            ...(item.description ? { description: item.description } : {}),
          })),
        },
      },
      buildBreadcrumbSchema([
        { name: homeLabel, href: localizePath('/', locale) },
        { name: opts.breadcrumbName, href: localizedPath },
      ]),
    ],
    locale,
  );
}

export function buildProjectSchema(project: LocalizedProject, locale: Locale = 'en') {
  const { slug, entry } = project;
  const path = localizePath(`/projects/${slug}`, locale);
  const url = absoluteUrl(path);
  const homeLabel = uiText[locale].nav.home;
  const projectsLabel = uiText[locale].projects.pageTitle;
  const sameAs = [entry.data.liveUrl, entry.data.repoUrl].filter(
    (value): value is string => Boolean(value),
  );

  return buildGraph(
    [
      {
        '@type': 'CreativeWork',
        '@id': `${url}#work`,
        url,
        name: entry.data.title,
        headline: entry.data.title,
        description: entry.data.summary,
        genre: entry.data.category,
        dateCreated: entry.data.year,
        author: { '@id': PERSON_ID },
        creator: { '@id': PERSON_ID },
        publisher: { '@id': PERSON_ID },
        isPartOf: { '@id': WEBSITE_ID },
        mainEntityOfPage: url,
        inLanguage: locale,
        keywords: [entry.data.category, ...entry.data.tools].join(', '),
        ...(entry.data.coverImage ? { image: absoluteUrl(entry.data.coverImage) } : {}),
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      buildBreadcrumbSchema([
        { name: homeLabel, href: localizePath('/', locale) },
        { name: projectsLabel, href: localizePath('/projects', locale) },
        { name: entry.data.title, href: path },
      ]),
    ],
    locale,
  );
}

export function buildBlogPostingSchema(post: LocalizedBlogPost, locale: Locale = 'en') {
  const { slug, entry } = post;
  const path = localizePath(`/blog/${slug}`, locale);
  const url = absoluteUrl(path);
  const isoDate = entry.data.date.toISOString();
  const homeLabel = uiText[locale].nav.home;
  const blogLabel = uiText[locale].blog.pageTitle;

  return buildGraph(
    [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        url,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': url,
        },
        headline: entry.data.title,
        description: entry.data.summary,
        datePublished: isoDate,
        dateModified: isoDate,
        author: { '@id': PERSON_ID },
        publisher: { '@id': PERSON_ID },
        isPartOf: { '@id': WEBSITE_ID },
        inLanguage: locale,
        wordCount: countWords(entry.body),
        image: absoluteUrl(entry.data.coverImage ?? DEFAULT_OG_IMAGE),
        ...(entry.data.tags.length > 0 ? { keywords: entry.data.tags.join(', ') } : {}),
      },
      buildBreadcrumbSchema([
        { name: homeLabel, href: localizePath('/', locale) },
        { name: blogLabel, href: localizePath('/blog', locale) },
        { name: entry.data.title, href: path },
      ]),
    ],
    locale,
  );
}

export async function buildSiteLlms(mode: 'summary' | 'full'): Promise<string> {
  const [projectsEn, projectsId, postsEn, postsId] = await Promise.all([
    getProjectsByLocale('en'),
    getProjectsByLocale('id'),
    getPublishedPostsByLocale('en'),
    getPublishedPostsByLocale('id'),
  ]);

  return buildLlmsDocument({
    mode,
    siteUrl: siteConfig.url,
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
    projects: projectsEn.map(({ slug, entry }) => ({
      slug,
      title: entry.data.title,
      summary: entry.data.summary,
      category: entry.data.category,
      year: entry.data.year,
      role: entry.data.role,
      client: entry.data.client,
      duration: entry.data.duration,
      tools: entry.data.tools,
      liveUrl: entry.data.liveUrl,
      repoUrl: entry.data.repoUrl,
      ...(mode === 'full' ? { body: entry.body } : {}),
    })),
    posts: postsEn.map(({ slug, entry }) => ({
      slug,
      title: entry.data.title,
      summary: entry.data.summary,
      date: entry.data.date,
      tags: entry.data.tags,
      ...(mode === 'full' ? { body: entry.body } : {}),
    })),
    faqEn: buildProfileFaq(projectsEn, postsEn, 'en'),
    faqId: buildProfileFaq(projectsId, postsId, 'id'),
  });
}
