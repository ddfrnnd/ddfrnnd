import type { StrokeLine } from './drawboard-ink';

export const OWNER_COOKIE_SECURE = '__Host-drawboard';
export const OWNER_COOKIE_LOCAL = 'drawboard-local';
export const MAX_STROKES = 240;
export const MAX_POINTS = 24000;
export const MAX_BODY_BYTES = 262144; // 256 KB
const HEX_64 = /^[a-f0-9]{64}$/;
export const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export interface ValidatedDrawing {
  artist: string;
  paper: 0 | 1 | 2;
  strokes: StrokeLine[];
}

export function validateDrawingPayload(input: unknown): ValidatedDrawing | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;

  const paper = raw.paper;
  if (paper !== 0 && paper !== 1 && paper !== 2) return null;

  const rawArtist = typeof raw.artist === 'string' ? raw.artist.trim() : '';
  const artist = rawArtist.slice(0, 28) || 'Anonymous';

  if (!Array.isArray(raw.strokes) || raw.strokes.length === 0 || raw.strokes.length > MAX_STROKES) {
    return null;
  }

  let totalPoints = 0;
  const strokes: StrokeLine[] = [];

  for (const item of raw.strokes) {
    if (!Array.isArray(item) || item.length < 5 || item.length % 2 === 0) return null;
    const [color, tool, size] = item;
    if (
      typeof color !== 'number' || !Number.isInteger(color) || color < 0 || color > 17 ||
      typeof tool !== 'number' || !Number.isInteger(tool) || tool < 0 || tool > 3 ||
      typeof size !== 'number' || !Number.isFinite(size) || size < 1 || size > 100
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
        Math.max(0, Math.min(1600, Math.round(x))),
        Math.max(0, Math.min(1000, Math.round(y)))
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
    ['sign']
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

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isAdminRequest(request: Request, adminSecret?: string): boolean {
  if (!adminSecret || adminSecret.length < 6) return false;
  const provided = request.headers.get('x-admin-key')?.trim() ?? '';
  if (!provided) return false;
  return timingSafeEqual(provided, adminSecret);
}

export async function sendNewDrawingEmail(
  env: {
    RESEND_API_KEY?: string;
    NOTIFY_EMAIL?: string;
    NOTIFY_FROM?: string;
    SITE_ORIGIN?: string;
  },
  drawing: { id: string; artist: string; createdAt: string }
): Promise<void> {
  const apiKey = env.RESEND_API_KEY?.trim();
  const to = env.NOTIFY_EMAIL?.trim();
  if (!apiKey || !to) return;

  const from = env.NOTIFY_FROM?.trim() || 'Drawboard <onboarding@resend.dev>';
  const origin = env.SITE_ORIGIN?.trim() || 'https://ddfrnnd.cv';
  const galleryUrl = `${origin}/drawboard/gallery`;
  const safeArtist = escapeHtml(drawing.artist);
  const safeDate = escapeHtml(drawing.createdAt);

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
        ID: <code>${escapeHtml(drawing.id)}</code> · <a href="${galleryUrl}?admin" style="color: #737370;">Moderate / delete</a>
      </p>
    </div>
  `.trim();

  try {
    await fetch('https://api.resend.com/emails', {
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
}
