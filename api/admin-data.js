// /api/admin-data: the enquiries and bookings behind the admin panel. GET lists them, POST changes one.
import { db, json } from './_db.js';
import { configured, crossSite, signedIn, storedPassword } from './_session.js';

// The starting password is easy to guess, so customer details stay locked until it has been changed.
const refuse = async request => {
  if (crossSite(request)) return json(403, { error: 'forbidden' });
  if (!configured()) return json(401, { error: 'signin' });
  const stored = await storedPassword();
  if (!signedIn(request, stored)) return json(401, { error: 'signin' });
  if (!stored) return json(403, { error: 'password' });
};
const guarded = run => async request => {
  try { return await refuse(request) || json(200, await run(request)); }
  catch (err) {
    if (err.status && err.status < 500) return json(err.status, { error: err.code });
    console.error('Admin data:', err.message);
    return json(502, { error: 'failed' });
  }
};
const bad = () => Object.assign(new Error('Invalid request'), { status: 400, code: 'invalid' });

export const GET = guarded(() => db('list'));

export const POST = guarded(async request => {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw bad();
  const { action, table, id, status, notes } = await request.json().catch(() => { throw bad(); });
  if (!/^[0-9a-f-]{36}$/.test(id) || !['update', 'remove', 'files'].includes(action)) throw bad();
  if ([status, notes].some(v => v !== undefined && typeof v !== 'string') || (action === 'update' && status === undefined && notes === undefined)) throw bad();
  return db(action, { table, id, status, notes });
});
