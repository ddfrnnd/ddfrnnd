import type { APIRoute } from 'astro';
import { isAdminConfigured, isAdminRequest, noStoreJson } from '../../lib/drawings-server';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const adminSecret = locals.runtime?.env?.ADMIN_SECRET;
  if (!isAdminConfigured(adminSecret)) {
    return noStoreJson({ ok: false, error: 'ADMIN_SECRET not configured.' }, 503);
  }

  const ok = isAdminRequest(request, adminSecret);
  return noStoreJson({ ok }, ok ? 200 : 401);
};
