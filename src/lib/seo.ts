import type { CollectionEntry } from 'astro:content';
import { siteConfig } from '../data/site';
import type { BlogPost } from './blog';

export const PERSON_ID = `${siteConfig.url}/#person`;
export const WEBSITE_ID = `${siteConfig.url}/#website`;
export const DEFAULT_OG_IMAGE = siteConfig.avatar;

export interface BreadcrumbItem {
  name: string;
  href: string;
}

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const url = new URL(path, siteConfig.url);
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.slice(0, -1);
  }
  return url.href;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function countWords(markdown: string): number {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~[\]()-]/g, ' ');
  return plain.trim().split(/\s+/).filter(Boolean).length;
}

export function buildPersonSchema() {
  const sameAs = siteConfig.socials
    .filter((s) => s.href.startsWith('http'))
    .map((s) => s.href);

  const city = siteConfig.location.split(',')[0]?.trim() || siteConfig.location;

  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: siteConfig.name,
    alternateName: [siteConfig.brand, 'Nanda'],
    jobTitle: siteConfig.role,
    description: siteConfig.description,
    url: `${siteConfig.url}/`,
    image: absoluteUrl(siteConfig.avatar),
    email: `mailto:${siteConfig.email}`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: city,
      addressRegion: 'Central Java',
      addressCountry: 'ID',
    },
    sameAs,
    knowsLanguage: ['Indonesian', 'English'],
    knowsAbout: Array.from(new Set([...siteConfig.disciplines, ...siteConfig.stack])),
    hasOccupation: {
      '@type': 'Occupation',
      name: siteConfig.role,
      skills: siteConfig.disciplines.join(', '),
      occupationLocation: {
        '@type': 'Country',
        name: 'Indonesia',
      },
    },
    worksFor: siteConfig.experience
      .filter((item) => item.company.toLowerCase() !== 'freelance')
      .map((item) => ({
        '@type': 'Organization',
        name: item.company,
      })),
    alumniOf: siteConfig.education.map((edu) => ({
      '@type': 'EducationalOrganization',
      name: edu.company,
    })),
  };
}

export function buildWebSiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: `${siteConfig.url}/`,
    name: `${siteConfig.name} (${siteConfig.brand})`,
    alternateName: siteConfig.brand,
    description: siteConfig.description,
    inLanguage: 'en',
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

export function buildGraph(extraNodes: Record<string, unknown>[] = []) {
  return {
    '@context': 'https://schema.org',
    '@graph': [buildWebSiteSchema(), buildPersonSchema(), ...extraNodes],
  };
}

export function buildHomeSchema(
  projects: CollectionEntry<'projects'>[] = [],
  posts: BlogPost[] = [],
) {
  const hasPart: Record<string, unknown>[] = [
    ...projects.map((p) => ({
      '@type': 'CreativeWork',
      '@id': `${absoluteUrl(`/projects/${p.slug}`)}#work`,
      name: p.data.title,
      description: p.data.summary,
      url: absoluteUrl(`/projects/${p.slug}`),
      author: { '@id': PERSON_ID },
    })),
    ...posts.map((post) => ({
      '@type': 'BlogPosting',
      '@id': `${absoluteUrl(`/blog/${post.slug}`)}#article`,
      headline: post.data.title,
      description: post.data.summary,
      datePublished: post.data.date.toISOString(),
      url: absoluteUrl(`/blog/${post.slug}`),
      author: { '@id': PERSON_ID },
    })),
  ];

  return buildGraph([
    {
      '@type': 'ProfilePage',
      '@id': `${siteConfig.url}/#profile`,
      url: `${siteConfig.url}/`,
      name: `${siteConfig.name} — ${siteConfig.role}`,
      description: siteConfig.description,
      isPartOf: { '@id': WEBSITE_ID },
      mainEntity: { '@id': PERSON_ID },
      ...(hasPart.length > 0 ? { hasPart } : {}),
      inLanguage: 'en',
    },
  ]);
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export function buildProfileFaq(
  projects: CollectionEntry<'projects'>[],
  posts: BlogPost[],
): FaqEntry[] {
  const projectSummary = projects
    .map((p) => `${p.data.title} (${p.data.category}, ${p.data.year})`)
    .join(', ');

  const latestPost = posts[0];

  return [
    {
      question: `Who is ${siteConfig.name} (${siteConfig.brand})?`,
      answer: `${siteConfig.name} — also known as ${siteConfig.brand} or Nanda — is a ${siteConfig.role} based in ${siteConfig.location} studying Informatics Engineering at Harkat Negeri University. He designs and builds web applications, mobile apps, and design systems.`,
    },
    {
      question: `What does ${siteConfig.name} specialize in?`,
      answer: `His core disciplines are ${siteConfig.disciplines.join(', ')}. His primary tools and stack include ${siteConfig.stack.join(', ')}.`,
    },
    {
      question: `What projects has ${siteConfig.name} built?`,
      answer: `Selected works include ${projectSummary}. Full case studies are available at ${absoluteUrl('/projects')}.`,
    },
    ...(latestPost
      ? [
          {
            question: `What does ${siteConfig.name} write about?`,
            answer: `He writes about design engineering, UI/UX craft, and AI-assisted design workflows at ${absoluteUrl('/blog')} — including "${latestPost.data.title}" (${absoluteUrl(`/blog/${latestPost.slug}`)}).`,
          },
        ]
      : []),
    {
      question: `Is ${siteConfig.name} available for work, and how can you contact him?`,
      answer: `Status: ${siteConfig.availability} for design engineering roles, product design, and freelance web or mobile projects. Contact him via email at ${siteConfig.email}, view his resume at ${absoluteUrl(siteConfig.resumeUrl)}, or connect via LinkedIn (https://www.linkedin.com/in/ddfrnnd) and GitHub (https://github.com/ddfrnnd).`,
    },
  ];
}

export function buildResumeSchema() {
  const url = absoluteUrl('/resume');
  return buildGraph([
    {
      '@type': 'ProfilePage',
      '@id': `${url}#webpage`,
      url,
      name: `Resume — ${siteConfig.name}`,
      description: `Resume and curriculum vitae of ${siteConfig.name}, ${siteConfig.role} based in ${siteConfig.location}.`,
      isPartOf: { '@id': WEBSITE_ID },
      mainEntity: { '@id': PERSON_ID },
      inLanguage: 'en',
    },
    buildBreadcrumbSchema([
      { name: 'Home', href: '/' },
      { name: 'Resume', href: '/resume' },
    ]),
  ]);
}

export function buildCollectionSchema(opts: {
  path: string;
  name: string;
  description: string;
  breadcrumbName: string;
  items: { name: string; href: string; description?: string }[];
}) {
  const url = absoluteUrl(opts.path);
  return buildGraph([
    {
      '@type': 'CollectionPage',
      '@id': `${url}#webpage`,
      url,
      name: opts.name,
      description: opts.description,
      isPartOf: { '@id': WEBSITE_ID },
      about: { '@id': PERSON_ID },
      inLanguage: 'en',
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
      { name: 'Home', href: '/' },
      { name: opts.breadcrumbName, href: opts.path },
    ]),
  ]);
}

export function buildProjectSchema(project: CollectionEntry<'projects'>) {
  const path = `/projects/${project.slug}`;
  const url = absoluteUrl(path);
  const sameAs = [project.data.liveUrl, project.data.repoUrl].filter(
    (value): value is string => Boolean(value),
  );

  return buildGraph([
    {
      '@type': 'CreativeWork',
      '@id': `${url}#work`,
      url,
      name: project.data.title,
      headline: project.data.title,
      description: project.data.summary,
      genre: project.data.category,
      dateCreated: project.data.year,
      author: { '@id': PERSON_ID },
      creator: { '@id': PERSON_ID },
      publisher: { '@id': PERSON_ID },
      isPartOf: { '@id': WEBSITE_ID },
      mainEntityOfPage: url,
      inLanguage: 'en',
      keywords: [project.data.category, ...project.data.tools].join(', '),
      ...(project.data.coverImage ? { image: absoluteUrl(project.data.coverImage) } : {}),
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
    buildBreadcrumbSchema([
      { name: 'Home', href: '/' },
      { name: 'Projects', href: '/projects' },
      { name: project.data.title, href: path },
    ]),
  ]);
}

export function buildBlogPostingSchema(post: BlogPost) {
  const path = `/blog/${post.slug}`;
  const url = absoluteUrl(path);
  const isoDate = post.data.date.toISOString();

  return buildGraph([
    {
      '@type': 'BlogPosting',
      '@id': `${url}#article`,
      url,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': url,
      },
      headline: post.data.title,
      description: post.data.summary,
      datePublished: isoDate,
      dateModified: isoDate,
      author: { '@id': PERSON_ID },
      publisher: { '@id': PERSON_ID },
      isPartOf: { '@id': WEBSITE_ID },
      inLanguage: 'en',
      wordCount: countWords(post.body),
      image: absoluteUrl(post.data.coverImage ?? DEFAULT_OG_IMAGE),
      ...(post.data.tags.length > 0 ? { keywords: post.data.tags.join(', ') } : {}),
    },
    buildBreadcrumbSchema([
      { name: 'Home', href: '/' },
      { name: 'Blog', href: '/blog' },
      { name: post.data.title, href: path },
    ]),
  ]);
}
