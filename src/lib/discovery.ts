export type Locale = 'en' | 'id';

export const DEFAULT_LOCALE: Locale = 'en';

export function getLocaleFromPath(pathname: string): Locale {
  return pathname === '/id' || pathname.startsWith('/id/') ? 'id' : 'en';
}

export function stripLocalePrefix(pathname: string): string {
  if (pathname === '/id' || pathname === '/id/') return '/';
  if (pathname.startsWith('/id/')) return pathname.slice(3) || '/';
  return pathname || '/';
}

/**
 * Localize an internal path for the given locale while leaving external URLs,
 * mailto links, and static asset paths (like /resume.pdf) untouched.
 */
export function localizePath(path: string, locale: Locale): string {
  if (!path) return locale === 'id' ? '/id' : '/';
  if (/^(https?:|mailto:|tel:|#)/i.test(path)) return path;
  if (/\.[a-z0-9]+$/i.test(path.split(/[?#]/)[0] ?? '')) return path;

  const hashIdx = path.indexOf('#');
  const queryIdx = path.indexOf('?');
  const splitIdx =
    hashIdx === -1 ? queryIdx : queryIdx === -1 ? hashIdx : Math.min(hashIdx, queryIdx);

  const rawPathname = splitIdx === -1 ? path : path.slice(0, splitIdx);
  const suffix = splitIdx === -1 ? '' : path.slice(splitIdx);

  const base = stripLocalePrefix(rawPathname || '/');
  const normalizedBase = base.length > 1 && base.endsWith('/') ? base.slice(0, -1) : base;

  if (locale === 'en') {
    return `${normalizedBase}${suffix}`;
  }

  if (normalizedBase === '/') {
    return `/id${suffix}`;
  }

  return `/id${normalizedBase}${suffix}`;
}

export function switchLocalePath(pathname: string, target: Locale): string {
  return localizePath(stripLocalePrefix(pathname), target);
}

/**
 * Overlays locale-specific text overrides onto canonical site records by stable `id`,
 * preserving structural fields (`logo`, `accent`, `useBrandMark`, ordering) in one place.
 */
export function overlayLocalizedItems<T extends { id: string }>(
  base: readonly T[],
  overrides: Readonly<Record<string, Partial<Omit<T, 'id'>>>>,
): T[] {
  return base.map((item) => {
    const patch = overrides[item.id];
    return patch ? { ...item, ...patch } : item;
  });
}

export function resolveAbsoluteUrl(siteUrl: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const url = new URL(path, siteUrl);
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

export interface SiteRouteSpec {
  id: 'home' | 'projects' | 'blog' | 'resume' | 'drawboard' | 'drawboard-gallery';
  basePath: string;
  changefreq: 'weekly' | 'monthly' | 'yearly';
  priority: string;
  tracksLatestPost?: boolean;
  enLabel: string;
  idLabel: string;
  llmsSummary: string;
}

export const SITE_ROUTES: readonly SiteRouteSpec[] = [
  {
    id: 'home',
    basePath: '/',
    changefreq: 'weekly',
    priority: '1.0',
    tracksLatestPost: true,
    enLabel: 'Home (EN)',
    idLabel: 'Beranda (ID)',
    llmsSummary: 'Profile, featured projects, experience, education, writing, and guestbook',
  },
  {
    id: 'projects',
    basePath: '/projects',
    changefreq: 'monthly',
    priority: '0.9',
    enLabel: 'Projects (EN)',
    idLabel: 'Proyek (ID)',
    llmsSummary: 'All case studies with category filtering',
  },
  {
    id: 'blog',
    basePath: '/blog',
    changefreq: 'weekly',
    priority: '0.9',
    tracksLatestPost: true,
    enLabel: 'Blog (EN)',
    idLabel: 'Blog (ID)',
    llmsSummary: 'Articles on design engineering, UI/UX, and frontend craft',
  },
  {
    id: 'resume',
    basePath: '/resume',
    changefreq: 'monthly',
    priority: '0.7',
    enLabel: 'Resume (EN)',
    idLabel: 'Resume (ID)',
    llmsSummary: 'Web version of resume',
  },
  {
    id: 'drawboard',
    basePath: '/drawboard',
    changefreq: 'monthly',
    priority: '0.5',
    enLabel: 'Drawboard (EN)',
    idLabel: 'Drawboard (ID)',
    llmsSummary: 'Interactive visitor sketch guestbook',
  },
  {
    id: 'drawboard-gallery',
    basePath: '/drawboard/gallery',
    changefreq: 'weekly',
    priority: '0.5',
    enLabel: 'Sketch Gallery (EN)',
    idLabel: 'Galeri Sketsa (ID)',
    llmsSummary: 'Gallery of visitor drawings',
  },
];

export interface DiscoveryProjectRecord {
  slug: string;
  title: string;
  summary: string;
  category: string;
  year: string;
  role: string;
  client?: string;
  duration?: string;
  tools: readonly string[];
  liveUrl?: string;
  repoUrl?: string;
  body?: string;
}

export interface DiscoveryPostRecord {
  slug: string;
  title: string;
  summary: string;
  date: Date;
  tags: readonly string[];
  body?: string;
}

export interface DiscoveryFaqItem {
  question: string;
  answer: string;
}

export interface DiscoveryTimelineItem {
  company: string;
  role: string;
  period: string;
}

export interface DiscoverySocialItem {
  label: string;
  href: string;
}

export function buildSitemapXml(input: {
  siteUrl: string;
  projects: readonly Pick<DiscoveryProjectRecord, 'slug'>[];
  posts: readonly Pick<DiscoveryPostRecord, 'slug' | 'date'>[];
  routes?: readonly SiteRouteSpec[];
}): string {
  const { siteUrl, projects, posts, routes = SITE_ROUTES } = input;
  const latestPostDate = posts[0]?.date.toISOString().split('T')[0];

  const baseEntries = [
    ...routes.map((route) => ({
      basePath: route.basePath,
      lastmod: route.tracksLatestPost ? latestPostDate : undefined,
      changefreq: route.changefreq,
      priority: route.priority,
    })),
    ...projects.map(({ slug }) => ({
      basePath: `/projects/${slug}`,
      lastmod: undefined,
      changefreq: 'monthly' as const,
      priority: '0.8',
    })),
    ...posts.map(({ slug, date }) => ({
      basePath: `/blog/${slug}`,
      lastmod: date.toISOString().split('T')[0],
      changefreq: 'monthly' as const,
      priority: '0.8',
    })),
  ];

  const urls: string[] = [];

  for (const entry of baseEntries) {
    const enLoc = resolveAbsoluteUrl(siteUrl, localizePath(entry.basePath, 'en'));
    const idLoc = resolveAbsoluteUrl(siteUrl, localizePath(entry.basePath, 'id'));

    const alternates = [
      `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enLoc)}" />`,
      `    <xhtml:link rel="alternate" hreflang="id" href="${escapeXml(idLoc)}" />`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(enLoc)}" />`,
    ];

    for (const loc of [enLoc, idLoc]) {
      const parts = [
        `    <loc>${escapeXml(loc)}</loc>`,
        ...alternates,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : null,
        entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : null,
        entry.priority ? `    <priority>${entry.priority}</priority>` : null,
      ].filter(Boolean);
      urls.push(`  <url>\n${parts.join('\n')}\n  </url>`);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

export function buildRssXml(input: {
  siteUrl: string;
  title: string;
  description: string;
  email: string;
  authorName: string;
  posts: readonly DiscoveryPostRecord[];
  locale?: Locale;
  fallbackDate?: Date;
}): string {
  const {
    siteUrl,
    title,
    description,
    email,
    authorName,
    posts,
    locale = 'en',
    fallbackDate = new Date(),
  } = input;

  const feedUrl = resolveAbsoluteUrl(siteUrl, '/rss.xml');
  const blogUrl = resolveAbsoluteUrl(siteUrl, localizePath('/blog', locale));
  const lastBuildDate = (posts[0]?.date ?? fallbackDate).toUTCString();

  const items = posts
    .map((post) => {
      const postUrl = resolveAbsoluteUrl(siteUrl, localizePath(`/blog/${post.slug}`, locale));
      const categories = post.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n');

      return [
        '    <item>',
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(postUrl)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>`,
        `      <description>${escapeXml(post.summary)}</description>`,
        `      <pubDate>${escapeXml(post.date.toUTCString())}</pubDate>`,
        `      <author>${escapeXml(`${email} (${authorName})`)}</author>`,
        categories || null,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(blogUrl)}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    `    <language>${locale}</language>`,
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

export interface LlmsDocumentInput {
  mode: 'summary' | 'full';
  siteUrl: string;
  name: string;
  brand: string;
  nickname: string;
  pronouns: string;
  role: string;
  location: string;
  availability: string;
  description: string;
  about: readonly string[];
  email: string;
  resumeUrl: string;
  disciplines: readonly string[];
  stack: readonly string[];
  experience: readonly DiscoveryTimelineItem[];
  education: readonly DiscoveryTimelineItem[];
  socials: readonly DiscoverySocialItem[];
  projects: readonly DiscoveryProjectRecord[];
  posts: readonly DiscoveryPostRecord[];
  faqEn: readonly DiscoveryFaqItem[];
  faqId: readonly DiscoveryFaqItem[];
  routes?: readonly SiteRouteSpec[];
}

export function buildLlmsDocument(input: LlmsDocumentInput): string {
  const {
    mode,
    siteUrl,
    name,
    brand,
    nickname,
    pronouns,
    role,
    location,
    availability,
    description,
    about,
    email,
    resumeUrl,
    disciplines,
    stack,
    experience,
    education,
    socials,
    projects,
    posts,
    faqEn,
    faqId,
    routes = SITE_ROUTES,
  } = input;

  const abs = (path: string) => resolveAbsoluteUrl(siteUrl, path);
  const httpSocials = socials.filter((s) => s.href.startsWith('http'));
  const experienceLines = experience.map((item) => `- ${item.company} — ${item.role} (${item.period})`);
  const educationLines = education.map((edu) => `- ${edu.company} — ${edu.role} (${edu.period})`);

  if (mode === 'summary') {
    const projectLines = projects.map(
      (p) =>
        `- [${p.title}](${abs(localizePath(`/projects/${p.slug}`, 'en'))}) ([ID](${abs(localizePath(`/projects/${p.slug}`, 'id'))})): ${p.summary} (${p.category}, ${p.year}, ${p.tools.join(', ')})`,
    );

    const postLines = posts.map(
      (post) =>
        `- [${post.title}](${abs(localizePath(`/blog/${post.slug}`, 'en'))}) ([ID](${abs(localizePath(`/blog/${post.slug}`, 'id'))})): ${post.summary} (${post.date.toISOString().split('T')[0]})`,
    );

    const pageLines = [
      ...routes.map(
        (route) =>
          `- [${route.enLabel}](${abs(localizePath(route.basePath, 'en'))}) / [${route.idLabel}](${abs(localizePath(route.basePath, 'id'))}): ${route.llmsSummary}`,
      ),
      `- [RSS Feed](${abs('/rss.xml')}): Syndication feed for blog posts`,
    ];

    const faqEnLines = faqEn.flatMap((item) => [`### ${item.question}`, '', item.answer, '']);
    const faqIdLines = faqId.flatMap((item) => [`### ${item.question}`, '', item.answer, '']);

    return [
      `# ${name} (${brand})`,
      '',
      `> ${description}`,
      '',
      `Also known as **${nickname}**. ${name} is a ${role} based in ${location}. Status: ${availability}. Available in English (${abs('/')}) and Bahasa Indonesia (${abs('/id')}).`,
      '',
      `- Website (EN): ${abs('/')}`,
      `- Website (ID): ${abs('/id')}`,
      `- Email: ${email}`,
      `- Resume PDF: ${abs(resumeUrl)}`,
      `- Disciplines: ${disciplines.join(', ')}`,
      `- Tools & Stack: ${stack.join(', ')}`,
      '',
      '## Experience',
      '',
      ...experienceLines,
      '',
      '## Education',
      '',
      ...educationLines,
      '',
      '## Selected Projects',
      '',
      ...projectLines,
      '',
      '## Writing',
      '',
      ...(postLines.length > 0 ? postLines : ['- No published blog posts yet.']),
      '',
      '## Pages',
      '',
      ...pageLines,
      '',
      '## Profiles',
      '',
      ...httpSocials.map((s) => `- [${s.label}](${s.href})`),
      '',
      '## Frequently Asked Questions (English)',
      '',
      ...faqEnLines,
      '## Pertanyaan Umum (Bahasa Indonesia)',
      '',
      ...faqIdLines,
      '## Full Context',
      '',
      `- [llms-full.txt](${abs('/llms-full.txt')}): Complete markdown content of all project case studies and published blog posts`,
      '',
    ].join('\n');
  }

  const lines: string[] = [
    `# ${name} (${brand}) — Full Portfolio Context`,
    '',
    `> ${description}`,
    '',
    '## Profile',
    '',
    `- Name: ${name}`,
    `- Handle: ${brand}`,
    `- Nickname: ${nickname}`,
    `- Pronouns: ${pronouns}`,
    `- Role: ${role}`,
    `- Location: ${location}`,
    `- Availability: ${availability}`,
    `- Languages: English (${abs('/')}), Bahasa Indonesia (${abs('/id')})`,
    `- Email: ${email}`,
    `- Website: ${abs('/')}`,
    `- Resume: ${abs(resumeUrl)}`,
    `- Disciplines: ${disciplines.join(', ')}`,
    `- Tools & Stack: ${stack.join(', ')}`,
    '',
    '### About',
    '',
    about.join(' '),
    '',
    '### Experience',
    '',
    ...experienceLines,
    '',
    '### Education',
    '',
    ...educationLines,
    '',
    '### Social Profiles',
    '',
    ...httpSocials.map((s) => `- ${s.label}: ${s.href}`),
    '',
    '### Frequently Asked Questions (EN)',
    '',
    ...faqEn.flatMap((item) => [`**${item.question}**`, item.answer, '']),
    '### Pertanyaan Umum (ID)',
    '',
    ...faqId.flatMap((item) => [`**${item.question}**`, item.answer, '']),
    '---',
    '',
    '## Project Case Studies (English)',
    '',
  ];

  for (const project of projects) {
    lines.push(`### ${project.title}`);
    lines.push('');
    lines.push(`- URL (EN): ${abs(localizePath(`/projects/${project.slug}`, 'en'))}`);
    lines.push(`- URL (ID): ${abs(localizePath(`/projects/${project.slug}`, 'id'))}`);
    lines.push(`- Summary: ${project.summary}`);
    lines.push(`- Category: ${project.category}`);
    lines.push(`- Year: ${project.year}`);
    lines.push(`- Role: ${project.role}`);
    if (project.client) lines.push(`- Client: ${project.client}`);
    if (project.duration) lines.push(`- Duration: ${project.duration}`);
    lines.push(`- Tools: ${project.tools.join(', ')}`);
    if (project.liveUrl) lines.push(`- Live URL: ${project.liveUrl}`);
    if (project.repoUrl) lines.push(`- Repository: ${project.repoUrl}`);
    lines.push('');
    lines.push((project.body ?? '').trim());
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  lines.push('## Published Blog Posts (English)');
  lines.push('');

  for (const post of posts) {
    lines.push(`### ${post.title}`);
    lines.push('');
    lines.push(`- URL (EN): ${abs(localizePath(`/blog/${post.slug}`, 'en'))}`);
    lines.push(`- URL (ID): ${abs(localizePath(`/blog/${post.slug}`, 'id'))}`);
    lines.push(`- Published: ${post.date.toISOString().split('T')[0]}`);
    lines.push(`- Summary: ${post.summary}`);
    if (post.tags.length > 0) lines.push(`- Tags: ${post.tags.join(', ')}`);
    lines.push('');
    lines.push((post.body ?? '').trim());
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}
