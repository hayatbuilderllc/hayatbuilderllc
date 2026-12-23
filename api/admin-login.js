// POST /api/admin-login: checks the username and password and starts a session.
import { addressHash, db } from './_db.js';
import { attemptLimit, checkLogin, configured, crossSite, field, go, sessionCookie, storedPassword } from './_session.js';

const attempts = attemptLimit();

// The limit every server copy shares. If the database cannot be reached the owner can still sign in, with only the limit above.
const shared = async (action, request) => {
  try { await db(action, { address: addressHash(request) }); return true; }
  catch (err) { if (err.status === 429) return false; console.error(err.message); return true; }
};

export async function POST(request) {
  if (crossSite(request)) return new Response('Forbidden', { status: 403 });
  if (!configured()) return go('/admin-portal?error=setup');

  let form;
  try { form = await request.formData(); } catch { return go('/admin-portal?error=login'); }
  if (!attempts.start(request)) return go('/admin-portal?error=wait');

  if (!await shared('login_start', request)) return go('/admin-portal?error=wait');

  let stored;
  try { stored = await storedPassword(); } catch (err) {
    console.error('Admin password storage:', err.message);
    attempts.refund(request);
    return go('/admin-portal?error=down');
  }
  if (!await checkLogin(field(form, 'username'), field(form, 'password'), stored)) return go('/admin-portal?error=login');
  attempts.clear(request);
  await shared('login_clear', request);
  return go('/admin', sessionCookie(stored));
}
