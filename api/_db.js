// The website's connection to its database: the site-api Edge Function in Supabase (supabase/functions/site-api).
// Vercel environment variables: SUPABASE_URL and SITE_API_KEY. The key never reaches a browser.
import { createHmac } from 'node:crypto';

export const environment = process.env.VERCEL_ENV || 'development'; // preview copies of the site never touch live enquiries

export const db = async (action, data = {}) => {
  const { SUPABASE_URL, SITE_API_KEY } = process.env;
  if (!SUPABASE_URL || !SITE_API_KEY) throw Object.assign(new Error('The database is not configured'), { status: 503, code: 'setup' });
  const r = await fetch(`${SUPABASE_URL}/functions/v1/site-api`, {
    method: 'POST', signal: AbortSignal.timeout(15e3),
    headers: { 'content-type': 'application/json', 'x-site-key': SITE_API_KEY },
    body: JSON.stringify({ ...data, action, environment }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Database: ${action} ${r.status} ${body.error || ''}`), { status: r.status, code: body.error });
  return body;
};

// A keyed fingerprint of the visitor's address, only for limiting repeated requests. The address itself is never stored.
export const addressHash = request => createHmac('sha256', process.env.SITE_API_KEY || '')
  .update(request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown').digest('hex');

export const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store', ...headers } });
