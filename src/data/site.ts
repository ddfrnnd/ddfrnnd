export interface SocialLink {
  label: string;
  href: string;
  icon: 'mail' | 'instagram' | 'github' | 'dribbble' | 'linkedin' | 'framer';
}

export interface ExperienceItem {
  company: string;
  role: string;
  period: string;
  badge: string;
  accent?: string;
}

export const siteConfig = {
  brand: 'ddfrnnd',
  name: 'Dede Fernanda',
  pronouns: 'he/him',
  role: 'Designer & Builder',
  location: 'Brebes, Indonesia',
  availability: 'Open to work',
  avatar: '/images/profile-square.jpg',
  // Drop a PDF at public/resume.pdf and change this to '/resume.pdf' anytime, or keep '/resume' for the built-in printable CV page.
  resumeUrl: '/resume',
  // Set to your birthday ("YYYY-MM-DD") to show the live age counter, or null to hide it.
  birthDate: null as string | null,
  email: 'ddfrnnda@gmail.com',
  url: 'https://ddfrnnd.cv',
  description: 'Dede Fernanda, Designer & Builder in Brebes, Indonesia. Open to work.',
  about: [
    'Hey, I’m Dede.',
    'I design apps and websites, and lately I’ve been building them myself too.',
    'Still figuring things out, shipping as I go.',
    'I care about clean interfaces, thoughtful motion, and how software feels to use.',
  ],
  hireTitle: 'Have a role in mind?',
  hireCopy: 'I’m open to design engineering roles, product design, and freelance projects.',
  closingTitle: 'Let’s talk about what I could bring to your team.',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/ddfrnnd_/', icon: 'instagram' },
    { label: 'Dribbble', href: 'https://dribbble.com/ddfrnnd', icon: 'dribbble' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ddfrnnd', icon: 'linkedin' },
    { label: 'GitHub', href: 'https://github.com/ddfrnnd', icon: 'github' },
    { label: 'Mail', href: 'mailto:ddfrnnda@gmail.com', icon: 'mail' },
  ] satisfies SocialLink[],
  disciplines: [
    'UI/UX Design',
    'Web Design',
    'Mobile App Design',
    'Design Systems',
    'Frontend Engineering',
    'Prototyping',
  ],
  stack: [
    'Figma',
    'Framer',
    'Astro',
    'Next.js',
    'React',
    'TypeScript',
    'Tailwind CSS',
    'Flutter',
    'Dart',
    'Python',
    'Unity',
    'Git',
  ],
  experience: [
    {
      company: 'Independent',
      role: 'Designer & developer • Remote',
      period: '2025 – Present',
      badge: 'DF',
      accent: '#141414',
    },
    {
      company: 'Freelance',
      role: 'UI/UX & mobile design • Remote',
      period: '2023 – Present',
      badge: 'UX',
      accent: '#283655',
    },
  ] satisfies ExperienceItem[],
  education: [
    {
      company: 'Harkat Negeri University',
      role: 'Informatics Engineering • Brebes',
      period: 'Undergraduate',
      badge: 'HN',
      accent: '#7a1f2b',
    },
    {
      company: 'SMA N 02 Brebes',
      role: 'Natural Sciences • Brebes',
      period: 'High School',
      badge: 'S2',
      accent: '#334155',
    },
  ] satisfies ExperienceItem[],
};
