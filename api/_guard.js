// Shared by the admin panel's data endpoints: only a signed-in owner who has changed the starting password gets through.
import { json } from './_db.js';
import { configured, crossSite, signedIn, storedPassword } from './_session.js';

// The starting password is easy to guess, so customer details and publishing stay locked until it has been changed.
const refuse = async request => {
  if (crossSite(request)) return json(403, { error: 'forbidden' });
  if (!configured()) return json(401, { error: 'signin' });
  const stored = await storedPassword();
  if (!signedIn(request, stored)) return json(401, { error: 'signin' });
  if (!stored) return json(403, { error: 'password' });
};
export const guarded = run => async request => {
  try { return await refuse(request) || json(200, await run(request)); }
  catch (err) {
    if (err.status && err.status < 500) return json(err.status, { error: err.code, detail: err.detail });
    console.error('Admin data:', err.message);
    return json(502, { error: 'failed' });
  }
};
export const bad = () => Object.assign(new Error('Invalid request'), { status: 400, code: 'invalid' });
