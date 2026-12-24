import { siteConfig, type ExperienceItem } from '../data/site';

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

export interface LocalizedSiteContent {
  role: string;
  location: string;
  availability: string;
  description: string;
  about: string[];
  hireTitle: string;
  hireCopy: string;
  closingTitle: string;
  resumeSummary: string;
  disciplines: string[];
  experience: ExperienceItem[];
  education: ExperienceItem[];
}

export function getSiteContent(locale: Locale): LocalizedSiteContent {
  if (locale === 'en') {
    return {
      role: siteConfig.role,
      location: siteConfig.location,
      availability: siteConfig.availability,
      description: siteConfig.description,
      about: siteConfig.about,
      hireTitle: siteConfig.hireTitle,
      hireCopy: siteConfig.hireCopy,
      closingTitle: siteConfig.closingTitle,
      resumeSummary:
        'Designer and builder focused on web products, mobile apps, and clean design systems. I enjoy taking ideas from early wireframes in Figma to fast, production-ready interfaces.',
      disciplines: siteConfig.disciplines,
      experience: siteConfig.experience,
      education: siteConfig.education,
    };
  }

  return {
    role: 'Design Engineer',
    location: 'Tegal, Indonesia',
    availability: 'Tersedia untuk proyek',
    description:
      'Dede Fernanda (ddfrnnd) — Design Engineer di Indonesia yang merancang dan membangun UI/UX bersih, aplikasi web & mobile, serta motion yang rapi.',
    about: [
      'Halo, saya Nanda.',
      'Saya merancang aplikasi dan website, dan belakangan juga ikut membangunnya langsung lewat kode.',
      'Masih terus belajar, sambil terus merilis karya.',
      'Saya peduli pada antarmuka yang bersih, gerak yang terukur, dan rasa nyaman saat produk dipakai.',
    ],
    hireTitle: 'Ada peran atau proyek?',
    hireCopy: 'Saya terbuka untuk peran design engineering, product design, dan kolaborasi freelance.',
    closingTitle: 'Mari diskusikan apa yang bisa saya bantu bangun untuk tim Anda.',
    resumeSummary:
      'Desainer sekaligus pengembang yang fokus pada produk web, aplikasi mobile, dan design system yang rapi. Terbiasa membawa ide dari wireframe awal di Figma sampai antarmuka produksi yang cepat.',
    disciplines: [
      'Desain UI/UX',
      'Desain Web',
      'Desain Aplikasi Mobile',
      'Design Systems',
      'Frontend Engineering',
      'Prototyping',
    ],
    experience: [
      {
        company: 'Can Creative',
        role: 'Magang UI/UX Designer • Semarang, Jawa Tengah',
        period: 'Jul – Nov 2026',
        logo: '/images/logos/can-creative.webp',
        accent: '#ffffff',
      },
      {
        company: 'Freelance',
        role: 'Desain UI/UX & aplikasi mobile • Remote',
        period: '2023 – Sekarang',
        useBrandMark: true,
        accent: '#141414',
      },
    ],
    education: [
      {
        company: 'Universitas Harkat Negeri',
        role: 'Teknik Informatika',
        period: '2023 – Sekarang',
        logo: '/images/logos/logo-harkat.webp',
        accent: '#7a1f2b',
      },
      {
        company: 'SMA N 02 Brebes',
        role: 'IPA',
        period: '2020 – 2023',
        logo: '/images/logos/logo-smanda.webp',
      },
    ],
  };
}

export const uiText = {
  en: {
    nav: {
      about: 'About',
      projects: 'Projects',
      experience: 'Experience',
      blog: 'Blog',
      search: 'Search',
      openMenu: 'Open menu',
      darkTheme: 'Dark theme',
      lightTheme: 'Light theme',
      languageLabel: 'Language',
      mainNavLabel: 'Main',
    },
    search: {
      title: 'Search',
      close: 'Close',
      placeholder: 'Search the portfolio',
      noResults: 'No results',
      entries: {
        about: 'About',
        contact: 'Contact',
        projects: 'Projects',
        blog: 'Blog',
        experience: 'Experience',
        education: 'Education',
        resume: 'Resume',
        drawboard: 'Drawboard',
        caseStudySuffix: 'Case study',
        blogSuffix: 'Blog',
        allProjects: 'All projects',
        leaveDrawing: 'Leave a drawing',
        sketchGallery: 'Sketch gallery',
      },
    },
    footer: {
      backToTop: 'Back to top',
    },
    hero: {
      profileLabel: 'Profile',
      aboutHeading: 'About',
      contactHeading: 'Contact',
      hireMe: 'Hire me',
      requestCall: 'Request a call',
      notNow: 'Not now',
      copyEmail: 'Copy email address',
      copied: 'Copied',
      pressCtrlC: 'Press Ctrl+C',
      resume: 'Resume',
      yearsUnit: 'yrs',
    },
    home: {
      projects: 'Projects',
      viewAll: 'View all',
      experience: 'Experience',
      education: 'Education',
      writing: 'Writing',
    },
    projects: {
      pageTitle: 'Projects',
      pageDescription: `Selected UI/UX design, web development, mobile app, and 2D game case studies by ${siteConfig.name} (${siteConfig.brand}).`,
      backHome: 'Back home',
      intro: 'Apps, websites, games, and motion studies I’ve designed and built.',
      allFilter: 'All',
      filterAria: 'Filter projects by category',
      caseStudy: 'Case study',
      readAria: (title: string) => `Read the ${title} case study`,
      allProjects: 'All projects',
      visitLive: 'Visit live',
      viewGithub: 'View GitHub',
    },
    blog: {
      pageTitle: 'Blog',
      pageDescription: `Notes on design engineering, UI/UX, motion, and building on the web by ${siteConfig.name} (${siteConfig.brand}).`,
      backHome: 'Back home',
      intro: 'Short notes on design, frontend builds, motion, and things I learn along the way.',
      allFilter: 'All',
      filterAria: 'Filter posts by tag',
      postsAria: 'Blog posts',
      empty: 'No posts published yet. Check back soon.',
      emptyFilter: 'No posts match that tag yet.',
      allPosts: 'All posts',
      tagsAria: 'Tags',
      previous: 'Previous',
      next: 'Next',
      adjacentAria: 'Adjacent posts',
      minRead: (minutes: number) => `${minutes} min read`,
    },
    resume: {
      pageTitle: 'Resume',
      pageDescription: `Resume and curriculum vitae of ${siteConfig.name} (${siteConfig.brand}), ${siteConfig.role} based in ${siteConfig.location}.`,
      backHome: 'Back home',
      printPdf: 'Print / Save PDF',
      summary: 'Summary',
      experience: 'Experience',
      selectedProjects: 'Selected Projects',
      education: 'Education',
      disciplines: 'Disciplines',
      stack: 'Tools & Stack',
    },
    guestbook: {
      heading: 'Drawboard',
      drawOne: 'Draw one',
      viewGallery: 'View gallery',
      openSketch: (artist: string) => `Open sketch · ${artist}`,
      emptyStrip: 'No drawings yet. Be the first!',
      emptyGrid: 'No drawings yet. Leave the first one!',
      pauseGallery: 'Pause gallery',
      playGallery: 'Play gallery',
      adminActive: 'Admin moderation active — Delete button is unlocked on all drawings.',
      exitAdmin: 'Exit admin',
      adminPlaceholder: 'Admin password',
      unlock: 'Unlock',
      cancel: 'Cancel',
      wrongPassword: 'Wrong admin password.',
      deleteFailed: 'Couldn’t delete this drawing. Try again.',
      previewAria: 'Drawing preview',
      delete: 'Delete',
      close: 'Close',
      deleting: 'Deleting…',
      confirmDelete: 'Delete this drawing? This can’t be undone.',
    },
    drawboard: {
      pageTitle: `Drawboard · ${siteConfig.name}`,
      pageDescription: `Interactive visitor sketch guestbook on ${siteConfig.name}'s (${siteConfig.brand}) portfolio. Draw and leave a note.`,
      galleryTitle: `Sketch gallery · ${siteConfig.name}`,
      galleryDescription: `Visitor sketches and drawings left on ${siteConfig.name}'s (${siteConfig.brand}) interactive Drawboard guestbook.`,
      galleryBackHome: 'Home',
      galleryDrawCta: 'Draw something',
      galleryHeadingPrefix: 'Sketch',
      galleryHeadingAccent: 'gallery',
      galleryIntro: 'Sketches left by visitors. Click any drawing to inspect full size.',
      gallery: 'Gallery',
      switchLight: 'Switch to light theme',
      switchDark: 'Switch to dark theme',
      exit: 'Exit drawboard',
      surfaceAria: 'Drawing surface',
      paper: 'Paper',
      white: 'White',
      cream: 'Cream',
      tools: 'Drawing tools',
      toggleTools: 'Toggle drawing tools',
      downloadPng: 'Download PNG',
      fullscreen: 'Fullscreen',
      exitFullscreen: 'Exit fullscreen',
      padAria: 'Draw with a mouse, pen or finger',
      undo: 'Undo',
      redo: 'Redo',
      clear: 'Clear',
      pen: 'Pen',
      marker: 'Marker',
      highlighter: 'Highlighter',
      eraser: 'Eraser',
      brushSize: 'Brush size',
      inkColor: 'Ink color',
      backToTools: 'Back to tools',
      size: 'Size',
      drawingFull: 'Drawing full. Undo a stroke or post your sketch.',
      choosePen: 'Choose a pen to start drawing.',
      exportFailed: 'Couldn’t export PNG. Try again.',
      posting: 'Posting…',
      saveFailed: 'Couldn’t save sketch. Please try again.',
      namePlaceholder: 'Your name (optional)',
      postButton: 'Post drawing',
      anonymous: 'Anonymous',
    },
  },
  id: {
    nav: {
      about: 'Tentang',
      projects: 'Proyek',
      experience: 'Pengalaman',
      blog: 'Blog',
      search: 'Cari',
      openMenu: 'Buka menu',
      darkTheme: 'Tema gelap',
      lightTheme: 'Tema terang',
      languageLabel: 'Bahasa',
      mainNavLabel: 'Navigasi utama',
    },
    search: {
      title: 'Cari',
      close: 'Tutup',
      placeholder: 'Cari di portofolio',
      noResults: 'Tidak ditemukan',
      entries: {
        about: 'Tentang',
        contact: 'Kontak',
        projects: 'Proyek',
        blog: 'Blog',
        experience: 'Pengalaman',
        education: 'Pendidikan',
        resume: 'Resume / CV',
        drawboard: 'Drawboard',
        caseStudySuffix: 'Studi kasus',
        blogSuffix: 'Blog',
        allProjects: 'Semua proyek',
        leaveDrawing: 'Buat sketsa',
        sketchGallery: 'Galeri sketsa',
      },
    },
    footer: {
      backToTop: 'Ke atas',
    },
    hero: {
      profileLabel: 'Profil',
      aboutHeading: 'Tentang',
      contactHeading: 'Kontak',
      hireMe: 'Hubungi saya',
      requestCall: 'Jadwalkan obrolan',
      notNow: 'Nanti dulu',
      copyEmail: 'Salin alamat email',
      copied: 'Tersalin',
      pressCtrlC: 'Tekan Ctrl+C',
      resume: 'CV',
      yearsUnit: 'thn',
    },
    home: {
      projects: 'Proyek',
      viewAll: 'Lihat semua',
      experience: 'Pengalaman',
      education: 'Pendidikan',
      writing: 'Tulisan',
    },
    projects: {
      pageTitle: 'Proyek',
      pageDescription: `Kumpulan studi kasus desain UI/UX, pengembangan web, aplikasi mobile, dan game 2D oleh ${siteConfig.name} (${siteConfig.brand}).`,
      backHome: 'Kembali ke beranda',
      intro: 'Aplikasi, website, game, dan eksplorasi antarmuka yang saya rancang dan bangun.',
      allFilter: 'Semua',
      filterAria: 'Filter proyek berdasarkan kategori',
      caseStudy: 'Studi kasus',
      readAria: (title: string) => `Baca studi kasus ${title}`,
      allProjects: 'Semua proyek',
      visitLive: 'Lihat situs',
      viewGithub: 'Lihat GitHub',
    },
    blog: {
      pageTitle: 'Blog',
      pageDescription: `Catatan seputar design engineering, UI/UX, motion, dan pengembangan web oleh ${siteConfig.name} (${siteConfig.brand}).`,
      backHome: 'Kembali ke beranda',
      intro: 'Catatan singkat soal desain, frontend, gerak antarmuka, dan hal-hal yang saya pelajari.',
      allFilter: 'Semua',
      filterAria: 'Filter tulisan berdasarkan tag',
      postsAria: 'Daftar tulisan blog',
      empty: 'Belum ada tulisan yang terbit. Cek lagi nanti.',
      emptyFilter: 'Belum ada tulisan dengan tag tersebut.',
      allPosts: 'Semua tulisan',
      tagsAria: 'Tag',
      previous: 'Sebelumnya',
      next: 'Berikutnya',
      adjacentAria: 'Tulisan lainnya',
      minRead: (minutes: number) => `${minutes} mnt baca`,
    },
    resume: {
      pageTitle: 'Resume',
      pageDescription: `Resume dan CV ${siteConfig.name} (${siteConfig.brand}), ${siteConfig.role} berbasis di ${siteConfig.location}.`,
      backHome: 'Kembali ke beranda',
      printPdf: 'Cetak / Simpan PDF',
      summary: 'Ringkasan',
      experience: 'Pengalaman',
      selectedProjects: 'Proyek Pilihan',
      education: 'Pendidikan',
      disciplines: 'Keahlian',
      stack: 'Alat & Teknologi',
    },
    guestbook: {
      heading: 'Drawboard',
      drawOne: 'Gambar sesuatu',
      viewGallery: 'Lihat galeri',
      openSketch: (artist: string) => `Buka sketsa · ${artist}`,
      emptyStrip: 'Belum ada gambar. Jadi yang pertama!',
      emptyGrid: 'Belum ada gambar. Tinggalkan sketsa pertama!',
      pauseGallery: 'Jeda galeri',
      playGallery: 'Putar galeri',
      adminActive: 'Mode moderasi admin aktif — tombol Hapus terbuka untuk semua gambar.',
      exitAdmin: 'Keluar admin',
      adminPlaceholder: 'Kata sandi admin',
      unlock: 'Buka',
      cancel: 'Batal',
      wrongPassword: 'Kata sandi admin salah.',
      deleteFailed: 'Gagal menghapus gambar. Coba lagi.',
      previewAria: 'Pratinjau gambar',
      delete: 'Hapus',
      close: 'Tutup',
      deleting: 'Menghapus…',
      confirmDelete: 'Hapus gambar ini? Tindakan ini tidak bisa dibatalkan.',
    },
    drawboard: {
      pageTitle: `Drawboard · ${siteConfig.name}`,
      pageDescription: `Buku tamu sketsa interaktif di portofolio ${siteConfig.name} (${siteConfig.brand}). Gambar dan tinggalkan jejak Anda.`,
      galleryTitle: `Galeri sketsa · ${siteConfig.name}`,
      galleryDescription: `Kumpulan sketsa pengunjung yang ditinggalkan di Drawboard portofolio ${siteConfig.name} (${siteConfig.brand}).`,
      galleryBackHome: 'Beranda',
      galleryDrawCta: 'Gambar sesuatu',
      galleryHeadingPrefix: 'Galeri',
      galleryHeadingAccent: 'sketsa',
      galleryIntro: 'Sketsa dari para pengunjung. Klik gambar mana saja untuk melihat ukuran penuh.',
      gallery: 'Galeri',
      switchLight: 'Ganti ke tema terang',
      switchDark: 'Ganti ke tema gelap',
      exit: 'Keluar dari drawboard',
      surfaceAria: 'Pilihan kertas',
      paper: 'Garis',
      white: 'Putih',
      cream: 'Krem',
      tools: 'Alat gambar',
      toggleTools: 'Tampilkan / sembunyikan alat gambar',
      downloadPng: 'Unduh PNG',
      fullscreen: 'Layar penuh',
      exitFullscreen: 'Keluar layar penuh',
      padAria: 'Gambar dengan mouse, stylus, atau jari',
      undo: 'Urungkan',
      redo: 'Ulangi',
      clear: 'Bersihkan',
      pen: 'Pena',
      marker: 'Spidol',
      highlighter: 'Stabilo',
      eraser: 'Penghapus',
      brushSize: 'Ukuran kuas',
      inkColor: 'Warna tinta',
      backToTools: 'Kembali ke alat',
      size: 'Ukuran',
      drawingFull: 'Kanvas penuh. Urungkan goresan atau kirim sketsa Anda.',
      choosePen: 'Pilih pena dulu untuk mulai menggambar.',
      exportFailed: 'Gagal mengekspor PNG. Coba lagi.',
      posting: 'Mengirim…',
      saveFailed: 'Gagal menyimpan sketsa. Silakan coba lagi.',
      namePlaceholder: 'Nama Anda (opsional)',
      postButton: 'Kirim gambar',
      anonymous: 'Anonim',
    },
  },
} as const;
