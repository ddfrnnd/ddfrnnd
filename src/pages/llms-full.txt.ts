import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { siteConfig } from '../data/site';
import { getPublishedPosts } from '../lib/blog';
import { absoluteUrl, buildProfileFaq } from '../lib/seo';

export const GET: APIRoute = async () => {
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const posts = await getPublishedPosts();

  const lines: string[] = [
    `# ${siteConfig.name} (${siteConfig.brand}) — Full Portfolio Context`,
    '',
    `> ${siteConfig.description}`,
    '',
    '## Profile',
    '',
    `- Name: ${siteConfig.name}`,
    `- Handle: ${siteConfig.brand}`,
    `- Nickname: Nanda`,
    `- Pronouns: ${siteConfig.pronouns}`,
    `- Role: ${siteConfig.role}`,
    `- Location: ${siteConfig.location}`,
    `- Availability: ${siteConfig.availability}`,
    `- Email: ${siteConfig.email}`,
    `- Website: ${siteConfig.url}/`,
    `- Resume: ${absoluteUrl(siteConfig.resumeUrl)}`,
    `- Disciplines: ${siteConfig.disciplines.join(', ')}`,
    `- Tools & Stack: ${siteConfig.stack.join(', ')}`,
    '',
    '### About',
    '',
    siteConfig.about.join(' '),
    '',
    '### Experience',
    '',
    ...siteConfig.experience.map((item) => `- ${item.company} — ${item.role} (${item.period})`),
    '',
    '### Education',
    '',
    ...siteConfig.education.map((edu) => `- ${edu.company} — ${edu.role} (${edu.period})`),
    '',
    '### Social Profiles',
    '',
    ...siteConfig.socials
      .filter((s) => s.href.startsWith('http'))
      .map((s) => `- ${s.label}: ${s.href}`),
    '',
    '### Frequently Asked Questions',
    '',
    ...buildProfileFaq(projects, posts).flatMap((item) => [`**${item.question}**`, item.answer, '']),
    '---',
    '',
    '## Project Case Studies',
    '',
  ];

  for (const project of projects) {
    lines.push(`### ${project.data.title}`);
    lines.push('');
    lines.push(`- URL: ${absoluteUrl(`/projects/${project.slug}`)}`);
    lines.push(`- Summary: ${project.data.summary}`);
    lines.push(`- Category: ${project.data.category}`);
    lines.push(`- Year: ${project.data.year}`);
    lines.push(`- Role: ${project.data.role}`);
    if (project.data.client) lines.push(`- Client: ${project.data.client}`);
    if (project.data.duration) lines.push(`- Duration: ${project.data.duration}`);
    lines.push(`- Tools: ${project.data.tools.join(', ')}`);
    if (project.data.liveUrl) lines.push(`- Live URL: ${project.data.liveUrl}`);
    if (project.data.repoUrl) lines.push(`- Repository: ${project.data.repoUrl}`);
    lines.push('');
    lines.push(project.body.trim());
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  lines.push('## Published Blog Posts');
  lines.push('');

  for (const post of posts) {
    lines.push(`### ${post.data.title}`);
    lines.push('');
    lines.push(`- URL: ${absoluteUrl(`/blog/${post.slug}`)}`);
    lines.push(`- Published: ${post.data.date.toISOString().split('T')[0]}`);
    lines.push(`- Summary: ${post.data.summary}`);
    if (post.data.tags.length > 0) lines.push(`- Tags: ${post.data.tags.join(', ')}`);
    lines.push('');
    lines.push(post.body.trim());
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
