import type { APIRoute } from 'astro';
import {
  MAX_BODY_BYTES,
  buildOwnerCookieHeader,
  createD1DrawingStore,
  createDrawing,
  createResendNotifier,
  deleteDrawing,
  getOwnerCookie,
  isAdminRequest,
  listDrawings,
  noStoreJson,
} from '../../lib/drawings-server';

export const prerender = false;

export const GET: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) {
    return noStoreJson({ error: 'D1 database binding "DB" is not configured.' }, 503);
  }

  const isHttps = url.protocol === 'https:';
  const ownerSecret = getOwnerCookie(request, isHttps);
  const admin = isAdminRequest(request, env?.ADMIN_SECRET);

  try {
    const items = await listDrawings(createD1DrawingStore(db), {
      ownerSecret,
      isAdmin: admin,
    });
    return noStoreJson(items, 200, {
      'X-Drawboard-Admin': admin ? '1' : '0',
    });
  } catch (err) {
    console.error('Failed to read drawings from D1', err);
    return noStoreJson({ error: 'Could not load drawings.' }, 503);
  }
};

export const POST: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) {
    return noStoreJson({ error: 'D1 database binding "DB" is not configured.' }, 503);
  }

  // Optional strict origin check when SITE_ORIGIN is configured in production
  const configuredOrigin = env?.SITE_ORIGIN?.trim().replace(/\/+$/, '');
  const reqOrigin = request.headers.get('origin');
  if (configuredOrigin && reqOrigin && reqOrigin !== configuredOrigin) {
    return noStoreJson({ error: 'Forbidden origin.' }, 403);
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return noStoreJson({ error: 'Expected application/json.' }, 415);
  }

  const lengthHeader = Number(request.headers.get('content-length') || '0');
  if (lengthHeader > MAX_BODY_BYTES) {
    return noStoreJson({ error: 'Drawing payload is too large.' }, 413);
  }

  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return noStoreJson({ error: 'Invalid request body.' }, 400);
  }
  if (rawText.length > MAX_BODY_BYTES) {
    return noStoreJson({ error: 'Drawing payload is too large.' }, 413);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return noStoreJson({ error: 'Malformed JSON.' }, 400);
  }

  const isHttps = url.protocol === 'https:';
  try {
    const result = await createDrawing(createD1DrawingStore(db), parsedBody, {
      existingOwnerSecret: getOwnerCookie(request, isHttps),
      notify: createResendNotifier(env),
      schedule: locals.runtime?.ctx?.waitUntil
        ? (task) => locals.runtime!.ctx!.waitUntil(task)
        : undefined,
    });

    if (!result.ok) {
      return noStoreJson({ error: result.error }, result.status);
    }

    return noStoreJson(result.entry, 201, {
      'Set-Cookie': buildOwnerCookieHeader(result.ownerSecret, isHttps),
    });
  } catch (err) {
    console.error('Failed to save drawing to D1', err);
    return noStoreJson({ error: 'Could not save drawing.' }, 503);
  }
};

export const DELETE: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) {
    return noStoreJson({ error: 'D1 database binding "DB" is not configured.' }, 503);
  }

  try {
    const result = await deleteDrawing(createD1DrawingStore(db), {
      id: url.searchParams.get('id') || '',
      ownerSecret: getOwnerCookie(request, url.protocol === 'https:'),
      isAdmin: isAdminRequest(request, env?.ADMIN_SECRET),
    });

    if (!result.ok) {
      return noStoreJson({ error: result.error }, result.status);
    }

    return new Response(null, { status: 204 });
  } catch (err) {
    console.error('Failed to delete drawing from D1', err);
    return noStoreJson({ error: 'Could not delete drawing.' }, 503);
  }
};
