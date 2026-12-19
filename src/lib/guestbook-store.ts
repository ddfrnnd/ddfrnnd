import type { SketchEntry } from './drawboard-ink';

const STORAGE_KEY = 'ddfrnnd-guestbook-v1';

// Seeded editorial doodles so the guestbook strip feels welcoming right away.
// Later, swap loadSketches / addSketch / removeSketch to fetch('/api/drawings') + Cloudflare R2.
const SEED_SKETCHES: SketchEntry[] = [
  {
    id: 'seed-wave',
    artist: 'ddfrnnd',
    createdAt: '2026-01-12',
    paper: 2,
    strokes: [
      [14, 2, 46, 220, 620, 480, 440, 760, 640, 1080, 420, 1380, 560],
      [0, 0, 12, 340, 360, 340, 260, 420, 260, 420, 360],
      [0, 0, 12, 520, 310, 620, 310],
      [0, 0, 12, 700, 260, 700, 360, 790, 360],
      [0, 0, 12, 860, 260, 860, 360, 940, 360],
      [0, 0, 12, 1020, 310, 1070, 260, 1130, 310, 1070, 360, 1020, 310],
      [4, 1, 18, 1220, 240, 1220, 330],
      [4, 1, 18, 1220, 368],
    ],
  },
  {
    id: 'seed-star',
    artist: 'Nanda',
    createdAt: '2026-01-18',
    paper: 0,
    strokes: [
      [8, 2, 52, 560, 520, 780, 260, 990, 520, 780, 760, 560, 520],
      [0, 0, 10, 780, 190, 850, 420, 1090, 420, 895, 560, 965, 790, 780, 650, 595, 790, 665, 560, 470, 420, 710, 420, 780, 190],
      [14, 0, 10, 290, 320, 315, 290, 340, 320],
      [14, 0, 10, 1230, 680, 1260, 645, 1290, 680],
    ],
  },
  {
    id: 'seed-flower',
    artist: 'Raka',
    createdAt: '2026-01-24',
    paper: 1,
    strokes: [
      [10, 1, 18, 800, 840, 790, 650, 805, 480],
      [10, 1, 16, 795, 680, 670, 610, 745, 705],
      [10, 1, 16, 800, 640, 930, 580, 845, 675],
      [17, 1, 22, 800, 310, 870, 370, 800, 440, 730, 370, 800, 310],
      [17, 1, 22, 680, 430, 760, 470, 690, 520, 640, 465, 680, 430],
      [17, 1, 22, 920, 430, 960, 475, 895, 525, 845, 470, 920, 430],
      [7, 1, 34, 800, 455],
    ],
  },
  {
    id: 'seed-cube',
    artist: 'Sora',
    createdAt: '2026-02-02',
    paper: 2,
    strokes: [
      [13, 2, 48, 520, 360, 800, 220, 1080, 360, 800, 500, 520, 360],
      [0, 0, 11, 520, 360, 800, 220, 1080, 360, 1080, 680, 800, 820, 520, 680, 520, 360],
      [0, 0, 11, 520, 360, 800, 500, 1080, 360],
      [0, 0, 11, 800, 500, 800, 820],
    ],
  },
];

export function loadSketches(): SketchEntry[] {
  if (typeof window === 'undefined') return SEED_SKETCHES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_SKETCHES;
    const saved = JSON.parse(raw) as SketchEntry[];
    if (!Array.isArray(saved)) return SEED_SKETCHES;
    return [...saved, ...SEED_SKETCHES];
  } catch {
    return SEED_SKETCHES;
  }
}

export function saveSketch(entry: Omit<SketchEntry, 'id' | 'createdAt' | 'mine'>): SketchEntry {
  const created: SketchEntry = {
    ...entry,
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString().slice(0, 10),
    mine: true,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as SketchEntry[]) : [];
    const next = [created, ...(Array.isArray(existing) ? existing : [])].slice(0, 50);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return created;
}

export function deleteSketch(id: string): SketchEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as SketchEntry[]) : [];
    const next = (Array.isArray(existing) ? existing : []).filter((s) => s.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return loadSketches();
}
