import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { siteConfig } from '../data/site';
import { getPublishedPosts } from '../lib/blog';
import { absoluteUrl, buildProfileFaq } from '../lib/seo';

export const GET: APIRoute = async () => {
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const posts = await getPublishedPosts();

  const socialLines = siteConfig.socials
    .filter((s) => s.href.startsWith('http'))
    .map((s) => `- [${s.label}](${s.href})`);

  const projectLines = projects.map(
    (p) =>
      `- [${p.data.title}](${absoluteUrl(`/projects/${p.slug}`)}): ${p.data.summary} (${p.data.category}, ${p.data.year}, ${p.data.tools.join(', ')})`,
  );

  const postLines = posts.map(
    (post) =>
      `- [${post.data.title}](${absoluteUrl(`/blog/${post.slug}`)}): ${post.data.summary} (${post.data.date.toISOString().split('T')[0]})`,
  );

  const experienceLines = siteConfig.experience.map(
    (item) => `- ${item.company} — ${item.role} (${item.period})`,
  );

  const educationLines = siteConfig.education.map(
    (edu) => `- ${edu.company} — ${edu.role} (${edu.period})`,
  );

  const faqLines = buildProfileFaq(projects, posts).flatMap((item) => [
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
    `Also known as **Nanda**. ${siteConfig.name} is a ${siteConfig.role} based in ${siteConfig.location}. Status: ${siteConfig.availability}.`,
    '',
    `- Website: ${siteConfig.url}/`,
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
    `- [Home](${absoluteUrl('/')}): Profile, featured projects, experience, education, writing, and guestbook`,
    `- [Projects](${absoluteUrl('/projects')}): All case studies with category filtering`,
    `- [Blog](${absoluteUrl('/blog')}): Articles on design engineering, UI/UX, and frontend craft`,
    `- [Resume](${absoluteUrl('/resume')}): Web version of resume`,
    `- [Drawboard](${absoluteUrl('/drawboard')}): Interactive visitor sketch guestbook`,
    `- [Sketch Gallery](${absoluteUrl('/drawboard/gallery')}): Gallery of visitor drawings`,
    `- [RSS Feed](${absoluteUrl('/rss.xml')}): Syndication feed for blog posts`,
    '',
    '## Profiles',
    '',
    ...socialLines,
    '',
    '## Frequently Asked Questions',
    '',
    ...faqLines,
    '## Full Context',
    '',
    `- [llms-full.txt](${absoluteUrl('/llms-full.txt')}): Complete markdown content of all project case studies and published blog posts`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
