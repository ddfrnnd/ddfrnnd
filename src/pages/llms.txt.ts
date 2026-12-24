import type { APIRoute } from 'astro';
import { siteConfig } from '../data/site';
import { getPublishedPostsByLocale } from '../lib/blog';
import { getProjectsByLocale } from '../lib/content';
import { absoluteUrl, buildProfileFaq } from '../lib/seo';

export const GET: APIRoute = async () => {
  const projectsEn = await getProjectsByLocale('en');
  const projectsId = await getProjectsByLocale('id');
  const postsEn = await getPublishedPostsByLocale('en');
  const postsId = await getPublishedPostsByLocale('id');

  const socialLines = siteConfig.socials
    .filter((s) => s.href.startsWith('http'))
    .map((s) => `- [${s.label}](${s.href})`);

  const projectLines = projectsEn.map(
    ({ slug, entry: p }) =>
      `- [${p.data.title}](${absoluteUrl(`/projects/${slug}`)}) ([ID](${absoluteUrl(`/id/projects/${slug}`)})): ${p.data.summary} (${p.data.category}, ${p.data.year}, ${p.data.tools.join(', ')})`,
  );

  const postLines = postsEn.map(
    ({ slug, entry: post }) =>
      `- [${post.data.title}](${absoluteUrl(`/blog/${slug}`)}) ([ID](${absoluteUrl(`/id/blog/${slug}`)})): ${post.data.summary} (${post.data.date.toISOString().split('T')[0]})`,
  );

  const experienceLines = siteConfig.experience.map(
    (item) => `- ${item.company} — ${item.role} (${item.period})`,
  );

  const educationLines = siteConfig.education.map(
    (edu) => `- ${edu.company} — ${edu.role} (${edu.period})`,
  );

  const faqEnLines = buildProfileFaq(projectsEn, postsEn, 'en').flatMap((item) => [
    `### ${item.question}`,
    '',
    item.answer,
    '',
  ]);

  const faqIdLines = buildProfileFaq(projectsId, postsId, 'id').flatMap((item) => [
    `### ${item.question}`,
    '',
    item.answer,
    '',
  ]);

  const lines = [
    `# ${siteConfig.name} (${siteConfig.brand})`,
    '',
    `> ${siteConfig.description}`,
    '',
    `Also known as **Nanda**. ${siteConfig.name} is a ${siteConfig.role} based in ${siteConfig.location}. Status: ${siteConfig.availability}. Available in English (${siteConfig.url}/) and Bahasa Indonesia (${absoluteUrl('/id')}).`,
    '',
    `- Website (EN): ${siteConfig.url}/`,
    `- Website (ID): ${absoluteUrl('/id')}`,
    `- Email: ${siteConfig.email}`,
    `- Resume PDF: ${absoluteUrl(siteConfig.resumeUrl)}`,
    `- Disciplines: ${siteConfig.disciplines.join(', ')}`,
    `- Tools & Stack: ${siteConfig.stack.join(', ')}`,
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
    `- [Home (EN)](${absoluteUrl('/')}) / [Beranda (ID)](${absoluteUrl('/id')}): Profile, featured projects, experience, education, writing, and guestbook`,
    `- [Projects (EN)](${absoluteUrl('/projects')}) / [Proyek (ID)](${absoluteUrl('/id/projects')}): All case studies with category filtering`,
    `- [Blog (EN)](${absoluteUrl('/blog')}) / [Blog (ID)](${absoluteUrl('/id/blog')}): Articles on design engineering, UI/UX, and frontend craft`,
    `- [Resume (EN)](${absoluteUrl('/resume')}) / [Resume (ID)](${absoluteUrl('/id/resume')}): Web version of resume`,
    `- [Drawboard (EN)](${absoluteUrl('/drawboard')}) / [Drawboard (ID)](${absoluteUrl('/id/drawboard')}): Interactive visitor sketch guestbook`,
    `- [Sketch Gallery (EN)](${absoluteUrl('/drawboard/gallery')}) / [Galeri Sketsa (ID)](${absoluteUrl('/id/drawboard/gallery')}): Gallery of visitor drawings`,
    `- [RSS Feed](${absoluteUrl('/rss.xml')}): Syndication feed for blog posts`,
    '',
    '## Profiles',
    '',
    ...socialLines,
    '',
    '## Frequently Asked Questions (English)',
    '',
    ...faqEnLines,
    '## Pertanyaan Umum (Bahasa Indonesia)',
    '',
    ...faqIdLines,
    '## Full Context',
    '',
    `- [llms-full.txt](${absoluteUrl('/llms-full.txt')}): Complete markdown content of all project case studies and published blog posts`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
