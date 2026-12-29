export interface SocialLink {
  label: string;
  href: string;
  icon: 'mail' | 'instagram' | 'github' | 'dribbble' | 'linkedin' | 'framer';
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  period: string;
  badge?: string;
  /** Render the Craft Spark personal brand mark inside the tile. */
  useBrandMark?: boolean;
  /** Optional logo image in /public/images/logos/ (e.g. "/images/logos/can-creative.png"). */
  logo?: string;
  /** 'contain' (default, keeps full logo uncropped with padding) or 'cover' (full-bleed square). */
  logoFit?: 'contain' | 'cover';
  /** Tile background color (defaults to '#ffffff' when logo is set, '#141414' for text badge). */
  accent?: string;
}

export const siteConfig = {
  brand: 'ddfrnnd',
  name: 'Dede Fernanda',
  pronouns: 'he/him',
  role: 'Design Engineer',
  location: 'Tegal, Indonesia',
  availability: 'Open to work',
  avatar: '/images/profile-square.webp',
  avatarHighRes: '/images/profile-og.jpg',
  // Drop a PDF at public/resume.pdf and change this to '/resume.pdf' anytime, or keep '/resume' for the built-in printable CV page.
  resumeUrl: '/resume.pdf',
  // Set to your birthday ("YYYY-MM-DD") to show the live age counter, or null to hide it.
  birthDate: "2005-03-22",
  email: 'dedefernanda92@gmail.com',
  url: 'https://ddfrnnd.cv',
  description:
    'Dede Fernanda (ddfrnnd) — Design Engineer in Indonesia crafting clean UI/UX, web and mobile apps, and thoughtful motion.',
  about: [
    'Hey, I’m Nanda.',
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
    { label: 'Mail', href: 'mailto:dedefernanda92@gmail.com', icon: 'mail' },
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
      id: 'can-creative',
      company: 'Can Creative',
      role: 'UI/UX Designer Intern • Semarang, Central Java',
      period: 'Jul – Nov 2026',
      logo: '/images/logos/can-creative.webp',
      accent: '#ffffff',
    },
    {
      id: 'freelance',
      company: 'Freelance',
      role: 'UI/UX & mobile design • Remote',
      period: '2023 – Present',
      useBrandMark: true,
      accent: '#141414',
    },
  ] as ExperienceItem[],
  education: [
    {
      id: 'harkat-negeri',
      company: 'Harkat Negeri University',
      role: 'Informatics Engineering',
      period: '2023 – Present',
      logo: '/images/logos/logo-harkat.webp',
      logoFit: 'cover',
      accent: '#5d1624',
    },
    {
      id: 'sma-n-02-brebes',
      company: 'SMA N 02 Brebes',
      role: 'Natural Sciences',
      period: '2020 – 2023',
      logo: '/images/logos/logo-smanda.webp',
    },
  ] as ExperienceItem[],
};

export const STORAGE_KEYS = {
  theme: 'portfolio-theme',
  locale: 'portfolio-locale',
} as const;

export function getSocialLink(icon: SocialLink['icon']): SocialLink | undefined {
  return siteConfig.socials.find((social) => social.icon === icon);
}
