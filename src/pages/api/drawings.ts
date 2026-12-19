import type { APIRoute } from 'astro';
import {
  MAX_BODY_BYTES,
  UUID_RE,
  buildOwnerCookieHeader,
  computeOwnerHash,
  generateOwnerSecret,
  getOwnerCookie,
  isAdminRequest,
  sendNewDrawingEmail,
  timingSafeEqual,
  validateDrawingPayload,
} from '../../lib/drawings-server';

export const prerender = false;

interface DrawingRow {
  id: string;
  artist: string;
  paper: number;
  strokes: string;
  owner_hash: string;
  created_at: string;
}

const json = (data: unknown, status = 200, extraHeaders?: HeadersInit) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });

export const GET: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) {
    return json({ error: 'D1 database binding "DB" is not configured.' }, 503);
  }

  const isHttps = url.protocol === 'https:';
  const ownerSecret = getOwnerCookie(request, isHttps);
  const admin = isAdminRequest(request, env?.ADMIN_SECRET);

  try {
    const { results } = await db
      .prepare(
        'SELECT id, artist, paper, strokes, owner_hash, created_at FROM drawings ORDER BY created_at DESC LIMIT 60'
      )
      .all<DrawingRow>();

    const items = await Promise.all(
      (results ?? []).map(async (row) => {
        let mine = false;
        if (ownerSecret && row.owner_hash) {
          const expected = await computeOwnerHash(ownerSecret, row.id);
          mine = timingSafeEqual(expected, row.owner_hash);
        }
        let strokes: number[][] = [];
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
          canDelete: mine || admin,
        };
      })
    );

    return json(items, 200, {
      'X-Drawboard-Admin': admin ? '1' : '0',
    });
  } catch (err) {
    console.error('Failed to read drawings from D1', err);
    return json({ error: 'Could not load drawings.' }, 503);
  }
};

export const POST: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) {
    return json({ error: 'D1 database binding "DB" is not configured.' }, 503);
  }

  // Optional strict origin check when SITE_ORIGIN is configured in production
  const configuredOrigin = env?.SITE_ORIGIN?.trim().replace(/\/+$/, '');
  const reqOrigin = request.headers.get('origin');
  if (configuredOrigin && reqOrigin && reqOrigin !== configuredOrigin) {
    return json({ error: 'Forbidden origin.' }, 403);
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return json({ error: 'Expected application/json.' }, 415);
  }

  const lengthHeader = Number(request.headers.get('content-length') || '0');
  if (lengthHeader > MAX_BODY_BYTES) {
    return json({ error: 'Drawing payload is too large.' }, 413);
  }

  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }
  if (rawText.length > MAX_BODY_BYTES) {
    return json({ error: 'Drawing payload is too large.' }, 413);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return json({ error: 'Malformed JSON.' }, 400);
  }

  const validated = validateDrawingPayload(parsedBody);
  if (!validated) {
    return json({ error: 'Invalid drawing data.' }, 400);
  }

  try {
    // Simple global cooldown against rapid spam bursts (1.5s)
    const latest = await db
      .prepare('SELECT created_at FROM drawings ORDER BY created_at DESC LIMIT 1')
      .first<{ created_at: string }>();
    if (latest?.created_at && Date.now() - Date.parse(latest.created_at) < 1500) {
      return json({ error: 'Please wait a moment before posting again.' }, 429);
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const isHttps = url.protocol === 'https:';
    const existingSecret = getOwnerCookie(request, isHttps);
    const ownerSecret = existingSecret ?? generateOwnerSecret();
    const ownerHash = await computeOwnerHash(ownerSecret, id);

    await db
      .prepare(
        'INSERT INTO drawings (id, artist, paper, strokes, owner_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(id, validated.artist, validated.paper, JSON.stringify(validated.strokes), ownerHash, createdAt)
      .run();

    // Send email notification asynchronously without slowing down the visitor response
    const emailTask = sendNewDrawingEmail(env, {
      id,
      artist: validated.artist,
      createdAt: createdAt.slice(0, 10),
    });
    if (locals.runtime?.ctx?.waitUntil) {
      locals.runtime.ctx.waitUntil(emailTask);
    } else {
      await emailTask;
    }

    return json(
      {
        id,
        artist: validated.artist,
        paper: validated.paper,
        strokes: validated.strokes,
        createdAt: createdAt.slice(0, 10),
        mine: true,
        canDelete: true,
      },
      201,
      {
        'Set-Cookie': buildOwnerCookieHeader(ownerSecret, isHttps),
      }
    );
  } catch (err) {
    console.error('Failed to save drawing to D1', err);
    return json({ error: 'Could not save drawing.' }, 503);
  }
};

export const DELETE: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) {
    return json({ error: 'D1 database binding "DB" is not configured.' }, 503);
  }

  const id = url.searchParams.get('id') || '';
  if (!UUID_RE.test(id)) {
    return json({ error: 'Invalid drawing ID.' }, 400);
  }

  try {
    const row = await db
      .prepare('SELECT id, owner_hash FROM drawings WHERE id = ?')
      .bind(id)
      .first<{ id: string; owner_hash: string }>();

    if (!row) {
      return json({ error: 'Drawing not found.' }, 404);
    }

    const admin = isAdminRequest(request, env?.ADMIN_SECRET);
    const ownerSecret = getOwnerCookie(request, url.protocol === 'https:');
    let isOwner = false;
    if (ownerSecret && row.owner_hash) {
      const expected = await computeOwnerHash(ownerSecret, row.id);
      isOwner = timingSafeEqual(expected, row.owner_hash);
    }

    if (!admin && !isOwner) {
      return json({ error: 'You can only delete your own drawing.' }, 403);
    }

    await db.prepare('DELETE FROM drawings WHERE id = ?').bind(id).run();
    return new Response(null, { status: 204 });
  } catch (err) {
    console.error('Failed to delete drawing from D1', err);
    return json({ error: 'Could not delete drawing.' }, 503);
  }
};
