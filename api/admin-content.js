// /api/admin-content: the website editor in the admin panel. GET opens it; POST saves, previews, publishes or brings back a version.
// Publishing stores a version in the database, then asks Vercel to rebuild the site from it (_build/build.py).
import { createHmac } from 'node:crypto';
import { get, put } from '@vercel/blob';
import { basePhotos, clean, PHOTO_ID, sameSite, sections } from './_content.js';
import { db, environment } from './_db.js';
import { bad, guarded } from './_guard.js';

const production = environment === 'production';
const LINK_FILE = `admin/publish-link-${environment}.json`; // the Vercel Deploy Hook: private, never sent to a browser
const LINK = /^https:\/\/api\.vercel\.com\/v1\/integrations\/deploy\/(prj_[A-Za-z0-9]+)\/[A-Za-z0-9_-]+$/;

const refused = (status, code, detail) => Object.assign(new Error(code), { status, code, detail });
const publishLink = async () => {
  const file = await get(LINK_FILE, { access: 'private', useCache: false });
  return file ? JSON.parse(await new Response(file.stream).text()).url : null;
};
const finished = input => {
  const { content, problems } = clean(input, { publish: true });
  if (problems.length) throw refused(422, 'unfinished', problems.slice(0, 5));
  return content;
};

const actions = {
  async save({ content, rev }) {
    const { content: draft } = clean(content);
    const saved = await db('content_save', { content: draft, rev: Number(rev) || 0 });
    const live = await db('content_live');
    return { rev: saved.rev, pending: !sameSite(draft, live.content || {}) };
  },

  async publish({ rev }) {
    const link = production ? await publishLink() : null;
    if (production && !link) throw refused(409, 'setup');
    const { draft } = await db('content_state');
    if (!draft || draft.rev !== rev) throw refused(409, 'conflict');
    const content = finished(draft.content);
    const saved = await db('content_save', { content, rev }); // the draft keeps the page addresses made just now
    const version = await db('content_publish', { content });
    if (link) {
      const r = await fetch(link, { method: 'POST', signal: AbortSignal.timeout(15e3) }).catch(() => null);
      if (!r?.ok) { console.error('Deploy hook:', r?.status); throw refused(424, 'hook', { rev: saved.rev }); }
    }
    return { rev: saved.rev, content, version, building: !!link };
  },

  async version({ id }) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw bad();
    return db('content_version', { id });
  },

  // A link to the saved draft that works for one hour (api/site_preview.py checks it).
  async preview() {
    const until = Date.now() + 3600e3;
    return { token: `${until}.${createHmac('sha256', process.env.ADMIN_SESSION_SECRET).update(`preview:${environment}:${until}`).digest('hex')}` };
  },

  async link({ url }) {
    const [, project] = LINK.exec(String(url).trim()) || [];
    if (!project || (process.env.VERCEL_PROJECT_ID && project !== process.env.VERCEL_PROJECT_ID)) throw refused(422, 'link');
    await put(LINK_FILE, JSON.stringify({ url: String(url).trim() }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
    return { ok: true };
  },

  // One photo, already made small by the browser. Each file is checked before it is stored.
  async photo({ files }) {
    if (!files || typeof files !== 'object') throw bad();
    const names = Object.keys(files), id = names[0]?.slice(0, 18);
    if (!PHOTO_ID.test(id) || names.length < 2 || names.length > 5 || !names.every(n => n === `${id}.jpg` || (n.startsWith(`${id}-`) && /^-\d{2,4}\.(webp|jpg)$/.test(n.slice(18))))) throw bad();
    const data = names.map(n => {
      const b = Buffer.from(String(files[n]), 'base64');
      const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, webp = b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP';
      if (b.length > 3e6 || !(n.endsWith('.jpg') ? jpeg : webp)) throw bad();
      return b;
    });
    const { links } = await db('photo_links', { names });
    await Promise.all(links.map(async (url, i) => {
      const r = await fetch(url, { method: 'PUT', headers: { 'content-type': names[i].endsWith('.jpg') ? 'image/jpeg' : 'image/webp', 'cache-control': 'max-age=31536000' }, body: data[i], signal: AbortSignal.timeout(30e3) });
      if (!r.ok) throw new Error(`Photo storage ${r.status}`);
    }));
    return { ok: true };
  },
};

export const GET = guarded(async () => {
  const [{ draft, versions }, live, link] = await Promise.all([db('content_state'), db('content_live'), production ? publishLink() : null]);
  // A photo taken off the site in the code, or a new field, is put right here.
  const content = clean(draft?.content || {}).content;
  return {
    sections, basePhotos, content, rev: draft?.rev || 0, savedAt: draft?.updated_at || null, pending: !sameSite(content, clean(live.content || {}).content),
    versions, ready: !production || !!link, test: !production, photoUrl: `${process.env.SUPABASE_URL}/storage/v1/object/public/site-photos/`,
  };
});

export const POST = guarded(async request => {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw bad();
  const body = await request.json().catch(() => { throw bad(); });
  if (!body || !Object.hasOwn(actions, body.action)) throw bad();
  return actions[body.action](body);
});
