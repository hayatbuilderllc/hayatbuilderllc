// /api/admin-sheet: "Google Sheets" in the admin panel. GET says whether a sheet is connected and gives the script to paste.
// POST connects a sheet or brings it up to date.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { db } from './_db.js';
import { bad, guarded } from './_guard.js';
import { ask, connection, saveConnection, sync } from './_sheet.js';

const SCRIPT = readFileSync(new URL('./_lead-sheet.gs', import.meta.url), 'utf8');
const LINK = /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/;
const refused = code => Object.assign(new Error(code), { status: 422, code });
const answer = a => ({ sheet: a.url, total: a.total, latest: a.latest, contacted: a.contacted });

const actions = {
  async connect({ url }) {
    const old = await connection();
    url = String(url ?? old?.url).trim(); // without a link: make the sheet again, after it was deleted
    if (!old || !LINK.test(url)) throw refused('link');
    const found = await ask({ url, key: old.key }, { connect: true });
    if (old.id !== found.id) await db('sheet_reset');
    const link = { key: old.key, url, sheet: found.url, id: found.id };
    await saveConnection(link);
    return answer(await sync(link));
  },
  async sync() {
    const link = await connection();
    if (!link?.url) throw refused('setup');
    return answer(await sync(link));
  },
};

export const GET = guarded(async () => {
  let link = await connection();
  if (!link) await saveConnection(link = { key: randomBytes(32).toString('hex') });
  return { connected: !!link.url, sheet: link.sheet || null, script: SCRIPT.replace('__KEY__', link.key) };
});

export const POST = guarded(async request => {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw bad();
  const body = await request.json().catch(() => { throw bad(); });
  if (!body || !Object.hasOwn(actions, body.action)) throw bad();
  return actions[body.action](body);
});
