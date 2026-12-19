import type { APIRoute } from 'astro';
import { isAdminRequest } from '../../lib/drawings-server';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const adminSecret = locals.runtime?.env?.ADMIN_SECRET;
  if (!adminSecret || adminSecret.length < 6) {
    return new Response(JSON.stringify({ ok: false, error: 'ADMIN_SECRET not configured.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const ok = isAdminRequest(request, adminSecret);
  return new Response(JSON.stringify({ ok }), {
    status: ok ? 200 : 401,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
