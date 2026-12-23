// GET /admin (see the rewrite in vercel.json): the admin page, only with a valid session.
import { readFileSync } from 'node:fs';
import { configured, go, hasCookie, signedIn, storedPassword } from './_session.js';

const page = readFileSync(new URL('./_admin.html', import.meta.url), 'utf8');
const startingPage = page.replace('data-starting hidden', 'data-starting'); // shows the "change your password" notice

export async function GET(request) {
  if (!configured() || !hasCookie(request)) return go('/admin-portal');
  let stored;
  try { stored = await storedPassword(); } catch (err) {
    console.error('Admin password storage:', err.message);
    return go('/admin-portal?error=down');
  }
  if (!signedIn(request, stored)) return go('/admin-portal');
  return new Response(stored ? page : startingPage, { headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex, nofollow',
  } });
}
