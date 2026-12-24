import type { APIRoute } from 'astro';
import { buildSiteLlms } from '../lib/seo';

export const GET: APIRoute = async () =>
  new Response(await buildSiteLlms('summary'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
