import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_ARTIST_LENGTH,
  MAX_COLOR_INDEX,
  MAX_STROKES,
} from '../src/lib/drawboard-ink.ts';
import {
  COOLDOWN_MS,
  buildOwnerCookieHeader,
  createDrawing,
  createInMemoryDrawingStore,
  createResendNotifier,
  deleteDrawing,
  getOwnerCookie,
  isAdminConfigured,
  isAdminRequest,
  listDrawings,
  validateDrawingPayload,
} from '../src/lib/drawings-server.ts';

const validPayload = {
  artist: '  Nanda  ',
  paper: 1 as const,
  strokes: [[0, 0, 12, 100, 200, 300, 400]],
};

describe('validateDrawingPayload', () => {
  it('sanitizes artist length, rounds size, and clamps coordinates to canvas bounds', () => {
    const longArtist = 'A'.repeat(MAX_ARTIST_LENGTH + 15);
    const out = validateDrawingPayload({
      artist: `  ${longArtist}  `,
      paper: 0,
      strokes: [[MAX_COLOR_INDEX, 3, 12.6, -50, 99999, 25.4, 40.7]],
    });
    assert.ok(out);
    assert.equal(out.artist.length, MAX_ARTIST_LENGTH);
    assert.deepEqual(out.strokes, [[MAX_COLOR_INDEX, 3, 13, 0, CANVAS_HEIGHT, 25, 41]]);
  });

  it('defaults blank artist to Anonymous and rejects invalid paper/bounds', () => {
    const anon = validateDrawingPayload({ ...validPayload, artist: '   ' });
    assert.equal(anon?.artist, 'Anonymous');
    assert.equal(validateDrawingPayload({ ...validPayload, paper: 9 }), null);
    assert.equal(validateDrawingPayload({ ...validPayload, strokes: [] }), null);
    assert.equal(
      validateDrawingPayload({ ...validPayload, strokes: [[MAX_COLOR_INDEX + 1, 0, 10, 10, 10]] }),
      null,
    );
    assert.equal(
      validateDrawingPayload({ ...validPayload, strokes: [[0, 4, 10, 10, 10]] }),
      null,
    );
    assert.equal(
      validateDrawingPayload({ ...validPayload, strokes: [[0, 0, 101, 10, 10]] }),
      null,
    );
    const tooMany = Array.from({ length: MAX_STROKES + 1 }, () => [0, 0, 5, 10, 10]);
    assert.equal(validateDrawingPayload({ ...validPayload, strokes: tooMany }), null);
    assert.equal(
      validateDrawingPayload({ ...validPayload, strokes: [[0, 0, 10, CANVAS_WIDTH + 50, 10]] })?.strokes[0]?.[3],
      CANVAS_WIDTH,
    );
  });
});

describe('admin auth & owner cookies', () => {
  it('enforces minimum admin secret length and matches x-admin-key safely', () => {
    assert.equal(isAdminConfigured('short'), false);
    assert.equal(isAdminConfigured('secret-123'), true);

    const goodReq = new Request('https://ddfrnnd.cv/api/drawings', {
      headers: { 'x-admin-key': 'secret-123' },
    });
    const badReq = new Request('https://ddfrnnd.cv/api/drawings', {
      headers: { 'x-admin-key': 'wrong-key!' },
    });
    assert.equal(isAdminRequest(goodReq, 'secret-123'), true);
    assert.equal(isAdminRequest(badReq, 'secret-123'), false);
    assert.equal(isAdminRequest(goodReq, 'short'), false);
  });

  it('parses and formats secure vs local owner cookies', () => {
    const hex64 = 'a'.repeat(64);
    const secureHeader = buildOwnerCookieHeader(hex64, true);
    assert.match(secureHeader, /^__Host-drawboard=a{64};/);
    assert.match(secureHeader, /; Secure$/);

    const req = new Request('https://ddfrnnd.cv/api/drawings', {
      headers: { cookie: `other=1; __Host-drawboard=${hex64}` },
    });
    assert.equal(getOwnerCookie(req, true), hex64);
    assert.equal(getOwnerCookie(req, false), null);
  });
});

describe('createDrawing, listDrawings, deleteDrawing with in-memory store', () => {
  it('creates a sketch, enforces 1.5s cooldown, notifies once, and scopes deletion to owner or admin', async () => {
    const store = createInMemoryDrawingStore();
    const notifications: { id: string; artist: string }[] = [];
    let nowMs = Date.parse('2026-12-24T10:00:00.000Z');

    const created = await createDrawing(store, validPayload, {
      existingOwnerSecret: null,
      now: () => nowMs,
      notify: async (n) => {
        notifications.push({ id: n.id, artist: n.artist });
      },
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.entry.artist, 'Nanda');
    assert.equal(notifications.length, 1);

    // Immediate retry inside cooldown must fail with 429
    nowMs += COOLDOWN_MS - 100;
    const throttled = await createDrawing(store, validPayload, {
      existingOwnerSecret: created.ownerSecret,
      now: () => nowMs,
    });
    assert.deepEqual(throttled, {
      ok: false,
      status: 429,
      error: 'Please wait a moment before posting again.',
    });

    // Listing reflects ownership vs stranger vs admin
    const asOwner = await listDrawings(store, { ownerSecret: created.ownerSecret, isAdmin: false });
    assert.equal(asOwner.length, 1);
    assert.equal(asOwner[0]?.mine, true);
    assert.equal(asOwner[0]?.canDelete, true);

    const asStranger = await listDrawings(store, { ownerSecret: 'b'.repeat(64), isAdmin: false });
    assert.equal(asStranger[0]?.mine, false);
    assert.equal(asStranger[0]?.canDelete, false);

    // Stranger cannot delete (403)
    const forbidden = await deleteDrawing(store, {
      id: created.entry.id,
      ownerSecret: 'b'.repeat(64),
      isAdmin: false,
    });
    assert.equal(forbidden.ok, false);
    if (!forbidden.ok) assert.equal(forbidden.status, 403);

    // Invalid UUID returns 400
    const badId = await deleteDrawing(store, {
      id: 'not-a-uuid',
      ownerSecret: created.ownerSecret,
      isAdmin: true,
    });
    assert.equal(badId.ok, false);
    if (!badId.ok) assert.equal(badId.status, 400);

    // Admin can delete any sketch (204), and second delete returns 404
    const deleted = await deleteDrawing(store, {
      id: created.entry.id,
      ownerSecret: null,
      isAdmin: true,
    });
    assert.equal(deleted.ok, true);

    const missing = await deleteDrawing(store, {
      id: created.entry.id,
      ownerSecret: created.ownerSecret,
      isAdmin: true,
    });
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.status, 404);
  });

  it('sends Resend notification with escaped HTML and default siteConfig.url origin', async () => {
    let sentBody = '';
    const notifier = createResendNotifier(
      { RESEND_API_KEY: 're_test', NOTIFY_EMAIL: 'owner@example.com' },
      (async (_url, init) => {
        sentBody = String(init?.body ?? '');
        return new Response('{}', { status: 200 });
      }) as typeof fetch,
    );

    await notifier({ id: 'id-1', artist: '<script>x</script>', createdAt: '2026-12-24' });
    const parsed = JSON.parse(sentBody) as { html: string; to: string[] };
    assert.deepEqual(parsed.to, ['owner@example.com']);
    assert.match(parsed.html, /&lt;script&gt;x&lt;\/script&gt;/);
    assert.match(parsed.html, /https:\/\/ddfrnnd\.cv\/drawboard\/gallery\?admin/);
  });
});
