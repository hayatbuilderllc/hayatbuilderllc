// POST /api/admin-password: changes the admin password for a signed-in browser and signs every other one out.
import { attemptLimit, checkPassword, configured, crossSite, field, go, savePassword, sessionCookie, signedIn, storedPassword, weakPassword } from './_session.js';

const attempts = attemptLimit();
const back = result => go(`/admin?password=${result}`);

export async function POST(request) {
  if (crossSite(request)) return new Response('Forbidden', { status: 403 });
  if (!configured()) return go('/admin-portal?error=setup');
  try {
    const stored = await storedPassword();
    if (!signedIn(request, stored)) return go('/admin-portal');

    let form;
    try { form = await request.formData(); } catch { return back('failed'); }
    const current = field(form, 'current'), next = field(form, 'new');
    if (next.length < 10 || next.length > 200) return back('short');
    if (next !== field(form, 'repeat')) return back('mismatch');
    if (weakPassword(next)) return back('weak');
    if (!attempts.start(request)) return back('wait');
    if (!await checkPassword(current, stored)) return back('wrong');
    attempts.clear(request);
    if (next === current) return back('same');

    return go('/admin?password=changed', sessionCookie(await savePassword(next)));
  } catch (err) {
    console.error('Admin password change:', err.message);
    return back('failed');
  }
}
