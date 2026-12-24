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
    `- Languages: English (${siteConfig.url}/), Bahasa Indonesia (${absoluteUrl('/id')})`,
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
    '### Frequently Asked Questions (EN)',
    '',
    ...buildProfileFaq(projectsEn, postsEn, 'en').flatMap((item) => [`**${item.question}**`, item.answer, '']),
    '### Pertanyaan Umum (ID)',
    '',
    ...buildProfileFaq(projectsId, postsId, 'id').flatMap((item) => [`**${item.question}**`, item.answer, '']),
    '---',
    '',
    '## Project Case Studies (English)',
    '',
  ];

  for (const { slug, entry: project } of projectsEn) {
    lines.push(`### ${project.data.title}`);
    lines.push('');
    lines.push(`- URL (EN): ${absoluteUrl(`/projects/${slug}`)}`);
    lines.push(`- URL (ID): ${absoluteUrl(`/id/projects/${slug}`)}`);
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

  lines.push('## Published Blog Posts (English)');
  lines.push('');

  for (const { slug, entry: post } of postsEn) {
    lines.push(`### ${post.data.title}`);
    lines.push('');
    lines.push(`- URL (EN): ${absoluteUrl(`/blog/${slug}`)}`);
    lines.push(`- URL (ID): ${absoluteUrl(`/id/blog/${slug}`)}`);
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
