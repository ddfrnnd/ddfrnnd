import type { SketchEntry } from './drawboard-ink';

const STORAGE_KEY = 'ddfrnnd-guestbook-v1';
const REMOTE_CACHE_KEY = 'ddfrnnd-guestbook-remote-cache-v1';
const ADMIN_KEY_STORAGE = 'ddfrnnd-drawboard-admin-key';

let activeAdapter: 'remote' | 'local' = 'local';

export function readCachedSketches(): SketchEntry[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(REMOTE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SketchEntry[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedSketches(entries: SketchEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(REMOTE_CACHE_KEY, JSON.stringify(entries));
  } catch {}
}

// Seeded editorial doodles shown when the remote D1 database is not attached yet (e.g. plain local dev).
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
  {
    id: 'seed-spark',
    artist: 'Dian',
    createdAt: '2026-02-11',
    paper: 0,
    strokes: [
      [15, 2, 44, 420, 500, 800, 500, 1180, 500],
      [0, 1, 14, 800, 180, 830, 450, 1120, 500, 830, 550, 800, 820, 770, 550, 480, 500, 770, 450, 800, 180],
      [6, 1, 22, 420, 300],
      [13, 1, 22, 1180, 700],
    ],
  },
  {
    id: 'seed-smile',
    artist: 'Bima',
    createdAt: '2026-02-19',
    paper: 1,
    strokes: [
      [8, 2, 58, 520, 500, 620, 280, 980, 280, 1080, 500, 980, 740, 620, 740, 520, 500],
      [0, 1, 16, 670, 410],
      [0, 1, 16, 930, 410],
      [0, 0, 14, 630, 570, 730, 660, 870, 660, 970, 570],
    ],
  },
];

export function getSavedAdminKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return sessionStorage.getItem(ADMIN_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setSavedAdminKey(key: string): void {
  try {
    if (key) sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
    else sessionStorage.removeItem(ADMIN_KEY_STORAGE);
  } catch {}
}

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

function saveLocalSketch(entry: Omit<SketchEntry, 'id' | 'createdAt' | 'mine' | 'canDelete'>): SketchEntry {
  const created: SketchEntry = {
    ...entry,
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString().slice(0, 10),
    mine: true,
    canDelete: true,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as SketchEntry[]) : [];
    const next = [created, ...(Array.isArray(existing) ? existing : [])].slice(0, 50);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return created;
}

function deleteLocalSketch(id: string): SketchEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as SketchEntry[]) : [];
    const next = (Array.isArray(existing) ? existing : []).filter((s) => s.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return loadSketches();
}

export async function fetchSketches(
  adminKey = '',
): Promise<{ entries: SketchEntry[]; canModerate: boolean; isAdmin: boolean }> {
  try {
    const res = await fetch('/api/drawings', {
      credentials: 'same-origin',
      headers: adminKey ? { 'X-Admin-Key': adminKey } : undefined,
    });
    if (!res.ok) throw new Error('API unavailable');
    const data = (await res.json()) as SketchEntry[];
    if (!Array.isArray(data)) throw new Error('Invalid payload');
    activeAdapter = 'remote';
    writeCachedSketches(data);
    return {
      entries: data,
      canModerate: true,
      isAdmin: res.headers.get('X-Drawboard-Admin') === '1',
    };
  } catch {
    activeAdapter = 'local';
    return {
      entries: loadSketches(),
      canModerate: false,
      isAdmin: false,
    };
  }
}

export async function postSketch(
  entry: Omit<SketchEntry, 'id' | 'createdAt' | 'mine' | 'canDelete'>
): Promise<SketchEntry> {
  const res = await fetch('/api/drawings', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  });

  if (res.status === 503) {
    // D1 not configured yet — fall back gracefully to local browser storage.
    activeAdapter = 'local';
    return saveLocalSketch(entry);
  }

  if (!res.ok) {
    let msg = 'Couldn’t post drawing. Try again.';
    try {
      const err = (await res.json()) as { error?: string };
      if (err?.error) msg = err.error;
    } catch {}
    throw new Error(msg);
  }

  activeAdapter = 'remote';
  const created = (await res.json()) as SketchEntry;
  const cached = readCachedSketches();
  if (cached) {
    writeCachedSketches([created, ...cached.filter((item) => item.id !== created.id)]);
  }
  return created;
}

export async function removeSketch(id: string, adminKey = ''): Promise<boolean> {
  if (activeAdapter !== 'remote' || id.startsWith('local-')) {
    deleteLocalSketch(id);
    return true;
  }

  const res = await fetch(`/api/drawings?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
    headers: adminKey ? { 'X-Admin-Key': adminKey } : undefined,
  });

  if (res.ok) {
    const cached = readCachedSketches();
    if (cached) {
      writeCachedSketches(cached.filter((item) => item.id !== id));
    }
  }

  return res.ok;
}

export async function verifyAdminKey(key: string): Promise<boolean> {
  try {
    const res = await fetch('/api/admin-check', {
      method: 'POST',
      headers: { 'X-Admin-Key': key },
    });
    return res.ok;
  } catch {
    return false;
  }
}
