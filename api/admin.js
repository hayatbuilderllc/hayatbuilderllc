// GET /admin (see the rewrite in vercel.json): the admin page, only with a valid session.
import { readFileSync } from 'node:fs';
import { go, signedIn } from './_session.js';

const page = readFileSync(new URL('./_admin.html', import.meta.url), 'utf8');

export function GET(request) {
  if (!signedIn(request)) return go('/admin-portal');
  return new Response(page, { headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex, nofollow',
  } });
}
