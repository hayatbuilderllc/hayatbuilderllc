// /api/admin-data: the enquiries and bookings behind the admin panel. GET lists them, POST changes one.
import { db } from './_db.js';
import { bad, guarded } from './_guard.js';

export const GET = guarded(() => db('list'));

export const POST = guarded(async request => {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw bad();
  const { action, table, id, status, notes } = await request.json().catch(() => { throw bad(); });
  if (!/^[0-9a-f-]{36}$/.test(id) || !['update', 'remove', 'files'].includes(action)) throw bad();
  if ([status, notes].some(v => v !== undefined && typeof v !== 'string') || (action === 'update' && status === undefined && notes === undefined)) throw bad();
  return db(action, { table, id, status, notes });
});
