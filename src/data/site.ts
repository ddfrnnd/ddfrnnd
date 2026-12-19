export interface SocialLink {
  label: string;
  href: string;
  icon: 'mail' | 'instagram' | 'github' | 'dribbble' | 'linkedin' | 'framer';
}

export interface ExperienceItem {
  company: string;
  role: string;
  location: string;
  period: string;
  badge: string;
  accent?: string;
}

export const siteConfig = {
  brand: 'ddfrnnd',
  name: 'Dede Fernanda',
  pronouns: 'he/him',
  role: 'UI/UX Designer · Web & Android Developer',
  location: 'Central Java, Indonesia',
  availability: 'Available for work',
  avatar: '/images/profile-square.jpg',
  // Set to your exact birthday ("YYYY-MM-DD") or null to hide the live age counter.
  birthDate: "2005-03-22",
  email: 'ddfrnnda@gmail.com',
  url: 'https://ddfrnnd.cv',
  description:
    'UI/UX designer and web & Android developer based in Brebes, Indonesia — crafting intuitive digital experiences that connect people and solve real-world problems.',
  about: [
    'Hey, I’m Dede Fernanda (ddfrnnd).',
    'I design apps and websites, and lately I’ve been learning to build them myself too — still figuring it out, but shipping as I go.',
    'My work spans mobile applications, web platforms, design systems, and interactive 2D/3D experiments that balance functionality with clarity.',
    'My toolkit spans Figma, Framer, Flutter, Dart, Next.js, Astro, Tailwind CSS, Unity, and Python — turning high-fidelity concepts into responsive, production-ready products.',
  ],
  hireTitle: 'Have a role or project in mind?',
  hireCopy:
    'I’m available for UI/UX design, design engineering roles, and freelance web or mobile collaborations.',
  closingTitle: 'Let’s talk about what I could design and build for your team.',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/ddfrnnd_/', icon: 'instagram' },
    { label: 'Dribbble', href: 'https://dribbble.com/ddfrnnd', icon: 'dribbble' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ddfrnnd', icon: 'linkedin' },
    { label: 'GitHub', href: 'https://github.com/ddfrnnd', icon: 'github' },
    { label: 'Framer', href: 'https://ddfrnnda.framer.website/', icon: 'framer' },
    { label: 'Mail', href: 'mailto:ddfrnnda@gmail.com', icon: 'mail' },
  ] satisfies SocialLink[],
  experience: [
    {
      company: 'Independent Studio',
      role: 'Freelance Web Developer & UI/UX Designer',
      location: 'Brebes, Indonesia • Remote',
      period: '2025 – Present',
      badge: 'DF',
      accent: '#141414',
    },
    {
      company: 'Selected Collaborative Projects',
      role: 'Product & Mobile App Designer',
      location: 'Healthcare, EdTech & Commerce',
      period: '2023 – Present',
      badge: 'UX',
      accent: '#283655',
    },
  ] satisfies ExperienceItem[],
  education: [
    {
      company: 'Harkat Negeri University',
      role: 'Bachelor of Informatics Engineering • Software Engineering, HCI & Mobile Systems',
      location: 'Indonesia',
      period: 'Undergraduate',
      badge: 'HN',
      accent: '#7a1f2b',
    },
    {
      company: 'SMA N 02 Brebes',
      role: 'Natural Sciences',
      location: 'Brebes, Indonesia',
      period: 'High School',
      badge: 'S2',
      accent: '#334155',
    },
  ] satisfies ExperienceItem[],
};
