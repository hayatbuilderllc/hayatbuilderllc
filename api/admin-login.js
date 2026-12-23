// POST /api/admin-login: checks the username and password and starts a session.
import { checkLogin, configured, crossSite, go, sessionCookie } from './_session.js';

const LIMIT = 5, WINDOW = 15 * 60e3;
const failures = new Map(); // per server instance; a firewall rule on this path would add a shared limit

export async function POST(request) {
  if (crossSite(request)) return new Response('Forbidden', { status: 403 });
  if (!configured()) return go('/admin-portal?error=setup');

  let form;
  try { form = await request.formData(); } catch { return go('/admin-portal?error=login'); }

  // Nothing below waits until the attempt is counted, so a burst of parallel requests cannot slip past the limit.
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const now = Date.now();
  for (const [k, times] of failures) if (now - times.at(-1) > WINDOW) failures.delete(k);
  const recent = (failures.get(ip) || []).filter(t => now - t < WINDOW);
  if (recent.length >= LIMIT) return go('/admin-portal?error=wait');

  if (!checkLogin(String(form.get('username') ?? ''), String(form.get('password') ?? ''))) {
    failures.set(ip, [...recent, now]);
    return go('/admin-portal?error=login');
  }
  failures.delete(ip);
  return go('/admin', sessionCookie());
}
