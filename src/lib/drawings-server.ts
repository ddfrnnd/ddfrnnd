import { siteConfig } from '../data/site.ts';
import { escapeXml } from './discovery.ts';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_ARTIST_LENGTH,
  MAX_BRUSH_SIZE,
  MAX_COLOR_INDEX,
  MAX_POINTS,
  MAX_STROKES,
  MAX_TOOL_INDEX,
  MIN_BRUSH_SIZE,
  type SketchEntry,
  type StrokeLine,
} from './drawboard-ink.ts';

export { MAX_POINTS, MAX_STROKES };

export const OWNER_COOKIE_SECURE = '__Host-drawboard';
export const OWNER_COOKIE_LOCAL = 'drawboard-local';
export const MAX_BODY_BYTES = 262144; // 256 KB
export const COOLDOWN_MS = 1500;
export const LIST_LIMIT = 60;
const MIN_ADMIN_SECRET_LENGTH = 6;
const HEX_64 = /^[a-f0-9]{64}$/;
export const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export interface ValidatedDrawing {
  artist: string;
  paper: 0 | 1 | 2;
  strokes: StrokeLine[];
}

export interface StoredDrawingRow {
  id: string;
  artist: string;
  paper: number;
  strokes: string;
  owner_hash: string;
  created_at: string;
}

export interface DrawingStore {
  list(limit: number): Promise<StoredDrawingRow[]>;
  latestCreatedAt(): Promise<string | null>;
  insert(row: StoredDrawingRow): Promise<void>;
  findOwner(id: string): Promise<{ id: string; owner_hash: string } | null>;
  remove(id: string): Promise<void>;
}

export interface DrawingNotification {
  id: string;
  artist: string;
  createdAt: string;
}

export type DrawingNotifier = (drawing: DrawingNotification) => Promise<void>;

export type DrawingOperationError = {
  ok: false;
  status: number;
  error: string;
};

export function noStoreJson(
  data: unknown,
  status = 200,
  extraHeaders?: HeadersInit,
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function validateDrawingPayload(input: unknown): ValidatedDrawing | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;

  const paper = raw.paper;
  if (paper !== 0 && paper !== 1 && paper !== 2) return null;

  const rawArtist = typeof raw.artist === 'string' ? raw.artist.trim() : '';
  const artist = rawArtist.slice(0, MAX_ARTIST_LENGTH) || 'Anonymous';

  if (!Array.isArray(raw.strokes) || raw.strokes.length === 0 || raw.strokes.length > MAX_STROKES) {
    return null;
  }

  let totalPoints = 0;
  const strokes: StrokeLine[] = [];

  for (const item of raw.strokes) {
    if (!Array.isArray(item) || item.length < 5 || item.length % 2 === 0) return null;
    const [color, tool, size] = item;
    if (
      typeof color !== 'number' || !Number.isInteger(color) || color < 0 || color > MAX_COLOR_INDEX ||
      typeof tool !== 'number' || !Number.isInteger(tool) || tool < 0 || tool > MAX_TOOL_INDEX ||
      typeof size !== 'number' || !Number.isFinite(size) || size < MIN_BRUSH_SIZE || size > MAX_BRUSH_SIZE
    ) {
      return null;
    }

    const ptCount = (item.length - 3) / 2;
    totalPoints += ptCount;
    if (totalPoints > MAX_POINTS) return null;

    const clean: StrokeLine = [color, tool, Math.round(size)];
    for (let i = 3; i < item.length; i += 2) {
      const x = item[i];
      const y = item[i + 1];
      if (
        typeof x !== 'number' || typeof y !== 'number' ||
        !Number.isFinite(x) || !Number.isFinite(y)
      ) {
        return null;
      }
      clean.push(
        Math.max(0, Math.min(CANVAS_WIDTH, Math.round(x))),
        Math.max(0, Math.min(CANVAS_HEIGHT, Math.round(y))),
      );
    }
    strokes.push(clean);
  }

  return { artist, paper, strokes };
}

function toHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function generateOwnerSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes.buffer);
}

export async function computeOwnerHash(secret: string, drawingId: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(drawingId));
  return toHex(sig);
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function getOwnerCookie(request: Request, isHttps: boolean): string | null {
  const name = isHttps ? OWNER_COOKIE_SECURE : OWNER_COOKIE_LOCAL;
  const header = request.headers.get('cookie') || '';
  const parts = header.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      const value = trimmed.slice(name.length + 1);
      return HEX_64.test(value) ? value : null;
    }
  }
  return null;
}

export function buildOwnerCookieHeader(secret: string, isHttps: boolean): string {
  const name = isHttps ? OWNER_COOKIE_SECURE : OWNER_COOKIE_LOCAL;
  return `${name}=${secret}; Path=/; HttpOnly; SameSite=Strict; Max-Age=34560000${isHttps ? '; Secure' : ''}`;
}

export function isAdminConfigured(adminSecret?: string): adminSecret is string {
  return Boolean(adminSecret && adminSecret.length >= MIN_ADMIN_SECRET_LENGTH);
}

export function isAdminRequest(request: Request, adminSecret?: string): boolean {
  if (!isAdminConfigured(adminSecret)) return false;
  const provided = request.headers.get('x-admin-key')?.trim() ?? '';
  if (!provided) return false;
  return timingSafeEqual(provided, adminSecret);
}

export interface D1LikeDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      first<T = Record<string, unknown>>(): Promise<T | null>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
    all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    first<T = Record<string, unknown>>(): Promise<T | null>;
  };
}

export function createD1DrawingStore(db: D1LikeDatabase): DrawingStore {
  return {
    async list(limit) {
      const { results } = await db
        .prepare(
          'SELECT id, artist, paper, strokes, owner_hash, created_at FROM drawings ORDER BY created_at DESC LIMIT ?',
        )
        .bind(limit)
        .all<StoredDrawingRow>();
      return results ?? [];
    },
    async latestCreatedAt() {
      const row = await db
        .prepare('SELECT created_at FROM drawings ORDER BY created_at DESC LIMIT 1')
        .first<{ created_at: string }>();
      return row?.created_at ?? null;
    },
    async insert(row) {
      await db
        .prepare(
          'INSERT INTO drawings (id, artist, paper, strokes, owner_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .bind(row.id, row.artist, row.paper, row.strokes, row.owner_hash, row.created_at)
        .run();
    },
    async findOwner(id) {
      return db
        .prepare('SELECT id, owner_hash FROM drawings WHERE id = ?')
        .bind(id)
        .first<{ id: string; owner_hash: string }>();
    },
    async remove(id) {
      await db.prepare('DELETE FROM drawings WHERE id = ?').bind(id).run();
    },
  };
}

export function createInMemoryDrawingStore(seed: StoredDrawingRow[] = []): DrawingStore {
  const rows = [...seed];
  return {
    async list(limit) {
      return [...rows]
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        .slice(0, limit);
    },
    async latestCreatedAt() {
      if (rows.length === 0) return null;
      const sorted = [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      return sorted[0]?.created_at ?? null;
    },
    async insert(row) {
      rows.push({ ...row });
    },
    async findOwner(id) {
      const found = rows.find((row) => row.id === id);
      return found ? { id: found.id, owner_hash: found.owner_hash } : null;
    },
    async remove(id) {
      const idx = rows.findIndex((row) => row.id === id);
      if (idx !== -1) rows.splice(idx, 1);
    },
  };
}

export async function listDrawings(
  store: DrawingStore,
  opts: { ownerSecret: string | null; isAdmin: boolean; limit?: number },
): Promise<SketchEntry[]> {
  const rows = await store.list(opts.limit ?? LIST_LIMIT);
  return Promise.all(
    rows.map(async (row) => {
      let mine = false;
      if (opts.ownerSecret && row.owner_hash) {
        const expected = await computeOwnerHash(opts.ownerSecret, row.id);
        mine = timingSafeEqual(expected, row.owner_hash);
      }
      let strokes: StrokeLine[] = [];
      try {
        strokes = JSON.parse(row.strokes);
      } catch {}

      return {
        id: row.id,
        artist: row.artist,
        paper: row.paper === 0 || row.paper === 1 || row.paper === 2 ? row.paper : 2,
        strokes,
        createdAt: row.created_at.slice(0, 10),
        mine,
        canDelete: mine || opts.isAdmin,
      };
    }),
  );
}

export async function createDrawing(
  store: DrawingStore,
  input: unknown,
  opts: {
    existingOwnerSecret: string | null;
    now?: () => number;
    notify?: DrawingNotifier;
    schedule?: (task: Promise<void>) => void;
  },
): Promise<
  | { ok: true; entry: SketchEntry; ownerSecret: string }
  | DrawingOperationError
> {
  const validated = validateDrawingPayload(input);
  if (!validated) {
    return { ok: false, status: 400, error: 'Invalid drawing data.' };
  }

  const nowMs = (opts.now ?? Date.now)();
  const latest = await store.latestCreatedAt();
  if (latest && nowMs - Date.parse(latest) < COOLDOWN_MS) {
    return { ok: false, status: 429, error: 'Please wait a moment before posting again.' };
  }

  const id = crypto.randomUUID();
  const createdAt = new Date(nowMs).toISOString();
  const ownerSecret = opts.existingOwnerSecret ?? generateOwnerSecret();
  const ownerHash = await computeOwnerHash(ownerSecret, id);

  await store.insert({
    id,
    artist: validated.artist,
    paper: validated.paper,
    strokes: JSON.stringify(validated.strokes),
    owner_hash: ownerHash,
    created_at: createdAt,
  });

  if (opts.notify) {
    const emailTask = opts.notify({
      id,
      artist: validated.artist,
      createdAt: createdAt.slice(0, 10),
    });
    if (opts.schedule) {
      opts.schedule(emailTask);
    } else {
      await emailTask;
    }
  }

  return {
    ok: true,
    ownerSecret,
    entry: {
      id,
      artist: validated.artist,
      paper: validated.paper,
      strokes: validated.strokes,
      createdAt: createdAt.slice(0, 10),
      mine: true,
      canDelete: true,
    },
  };
}

export async function deleteDrawing(
  store: DrawingStore,
  opts: { id: string; ownerSecret: string | null; isAdmin: boolean },
): Promise<{ ok: true } | DrawingOperationError> {
  if (!UUID_RE.test(opts.id)) {
    return { ok: false, status: 400, error: 'Invalid drawing ID.' };
  }

  const row = await store.findOwner(opts.id);
  if (!row) {
    return { ok: false, status: 404, error: 'Drawing not found.' };
  }

  let isOwner = false;
  if (opts.ownerSecret && row.owner_hash) {
    const expected = await computeOwnerHash(opts.ownerSecret, row.id);
    isOwner = timingSafeEqual(expected, row.owner_hash);
  }

  if (!opts.isAdmin && !isOwner) {
    return { ok: false, status: 403, error: 'You can only delete your own drawing.' };
  }

  await store.remove(opts.id);
  return { ok: true };
}

export function createResendNotifier(
  env: {
    RESEND_API_KEY?: string;
    NOTIFY_EMAIL?: string;
    NOTIFY_FROM?: string;
    SITE_ORIGIN?: string;
  },
  fetchImpl: typeof fetch = fetch,
): DrawingNotifier {
  return async (drawing) => {
    const apiKey = env.RESEND_API_KEY?.trim();
    const to = env.NOTIFY_EMAIL?.trim();
    if (!apiKey || !to) return;

    const from = env.NOTIFY_FROM?.trim() || 'Drawboard <onboarding@resend.dev>';
    const origin = (env.SITE_ORIGIN?.trim() || siteConfig.url).replace(/\/+$/, '');
    const galleryUrl = `${origin}/drawboard/gallery`;
    const safeArtist = escapeXml(drawing.artist);
    const safeDate = escapeXml(drawing.createdAt);

    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #141414; max-width: 480px; line-height: 1.5;">
      <h2 style="margin: 0 0 8px; font-size: 18px; font-weight: 600;">New Drawboard sketch</h2>
      <p style="margin: 0 0 16px; color: #525252; font-size: 14px;">
        <strong>${safeArtist}</strong> just left a drawing on your portfolio (${safeDate}).
      </p>
      <p style="margin: 0 0 16px;">
        <a href="${galleryUrl}" style="display: inline-block; background: #141414; color: #ffffff; text-decoration: none; padding: 9px 16px; border-radius: 999px; font-size: 13px; font-weight: 500;">
          Open Sketch gallery →
        </a>
      </p>
      <p style="margin: 0; color: #737370; font-size: 12px;">
        ID: <code>${escapeXml(drawing.id)}</code> · <a href="${galleryUrl}?admin" style="color: #737370;">Moderate / delete</a>
      </p>
    </div>
  `.trim();

    try {
      await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: `New drawing from ${drawing.artist} · Drawboard`,
          html,
        }),
      });
    } catch (err) {
      console.error('Resend notification failed', err);
    }
  };
}
