// POST /api/admin-login: checks the username and password and starts a session.
import { attemptLimit, checkLogin, configured, crossSite, field, go, sessionCookie, storedPassword } from './_session.js';

const attempts = attemptLimit();

export async function POST(request) {
  if (crossSite(request)) return new Response('Forbidden', { status: 403 });
  if (!configured()) return go('/admin-portal?error=setup');

  let form;
  try { form = await request.formData(); } catch { return go('/admin-portal?error=login'); }
  if (!attempts.start(request)) return go('/admin-portal?error=wait');

  let stored;
  try { stored = await storedPassword(); } catch (err) {
    console.error('Admin password storage:', err.message);
    attempts.refund(request);
    return go('/admin-portal?error=down');
  }
  if (!await checkLogin(field(form, 'username'), field(form, 'password'), stored)) return go('/admin-portal?error=login');
  attempts.clear(request);
  return go('/admin', sessionCookie(stored));
}
