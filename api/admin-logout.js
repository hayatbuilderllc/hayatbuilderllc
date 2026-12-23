// POST /api/admin-logout: ends the session in this browser.
import { clearCookie, crossSite, go } from './_session.js';

export function POST(request) {
  if (crossSite(request)) return new Response('Forbidden', { status: 403 });
  return go('/admin-portal?signedout=1', clearCookie());
}
