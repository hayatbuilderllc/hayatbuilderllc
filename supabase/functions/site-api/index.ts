// The only door to the database: enquiries, bookings and the website editor's content. Called by the website's server functions (api/_db.js), never by a browser.
// Every call must carry SITE_API_KEY, whose SHA-256 is stored in site_keys, so verify_jwt is off for this function.
const URL_ = Deno.env.get('SUPABASE_URL')!;
const KEY = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const BUCKET = 'enquiry-files';
const TABLES = ['enquiries', 'bookings'];
const PER_ADDRESS = 5, PER_DAY = 300; // new requests: per visitor in 10 minutes, and in total per day
const SIGN_INS = 5, SIGN_IN_WINDOW = 15 * 60e3; // wrong admin passwords per address

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
class Refused extends Error { constructor(public status: number, public code: string) { super(code); } }

const call = async (path: string, init: RequestInit & { headers?: Record<string, string> } = {}) => {
  const r = await fetch(URL_ + path, { ...init, headers: { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { authorization: `Bearer ${KEY}` }), 'content-type': 'application/json', ...init.headers } });
  const text = await r.text();
  if (!r.ok) {
    let code = ''; try { code = JSON.parse(text).code; } catch { /* not JSON */ }
    throw Object.assign(new Error(`${init.method || 'GET'} ${path.split('?')[0]}: ${r.status} ${code}`), { code });
  }
  return { data: text ? JSON.parse(text) : null, count: Number(r.headers.get('content-range')?.split('/')[1] || 0) };
};
const q = encodeURIComponent;
const count = async (table: string, filter: string) =>
  (await call(`/rest/v1/${table}?select=id&limit=1&${filter}`, { headers: { prefer: 'count=exact' } })).count;
const everything = async (table: string, environment: string) => {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await call(`/rest/v1/${table}?select=*&environment=eq.${q(environment)}&order=created_at.desc,id&limit=1000&offset=${from}`);
    rows.push(...data.map(({ ip_hash: _, ...row }: Record<string, unknown>) => row));
    if (data.length < 1000) return rows;
  }
};
const both = async (environment: string) => {
  const [enquiries, bookings] = await Promise.all(TABLES.map(t => everything(t, environment)));
  return { enquiries, bookings };
};

const actions: Record<string, (b: any, environment: string) => Promise<unknown>> = {
  async submit({ table, row, files = [] }, environment) {
    const existing = async () => (await call(`/rest/v1/${table}?reference=eq.${q(row.reference)}&select=phone,environment`)).data[0];
    const same = (r: any) => r && r.phone === row.phone && r.environment === environment;
    if (same(await existing())) return { ok: true, uploads: [] }; // the browser sent the same request twice

    const since = (ms: number) => q(new Date(Date.now() - ms).toISOString());
    const recent = await Promise.all(TABLES.flatMap(t => [
      count(t, `environment=eq.${q(environment)}&ip_hash=eq.${q(row.ip_hash)}&created_at=gte.${since(10 * 60e3)}`),
      count(t, `environment=eq.${q(environment)}&created_at=gte.${since(24 * 3600e3)}`)]));
    if (recent[0] + recent[2] >= PER_ADDRESS || recent[1] + recent[3] >= PER_DAY) throw new Refused(429, 'busy');

    if (table === 'bookings') {
      const taken = await count('bookings', `environment=eq.${q(environment)}&status=eq.Confirmed&starts_at=lt.${q(row.ends_at)}&ends_at=gt.${q(row.starts_at)}`);
      if (taken) throw new Refused(409, 'taken');
    }
    const stored = files.slice(0, 5).map((f: any) => ({ name: String(f.name).slice(0, 200), type: f.type,
      path: `${environment}/${row.reference}/${crypto.randomUUID()}.${({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' } as any)[f.type]}` }));
    await call(`/rest/v1/${table}`, { method: 'POST', headers: { prefer: 'return=minimal' },
      body: JSON.stringify({ ...row, environment, ...(table === 'enquiries' ? { files: stored } : {}) }) });
    // One-time links, so the browser can put each file straight into private storage.
    const uploads = await Promise.all(stored.map(async (f: any) => {
      try { return URL_ + '/storage/v1' + (await call(`/storage/v1/object/upload/sign/${BUCKET}/${f.path}`, { method: 'POST', body: '{}' })).data.url; }
      catch (e) { console.error((e as Error).message); return null; }
    }));
    return { ok: true, uploads };
  },

  async taken(_, environment) {
    const { data } = await call(`/rest/v1/bookings?select=starts_at,ends_at&environment=eq.${q(environment)}&status=eq.Confirmed&ends_at=gte.${q(new Date().toISOString())}&order=starts_at&limit=1000`);
    return { taken: data.map((r: any) => [r.starts_at, r.ends_at]) };
  },

  list: (_, environment) => both(environment),

  async update({ table, id, status, notes }, environment) {
    const patch = { ...(status === undefined ? {} : { status }), ...(notes === undefined ? {} : { notes }) };
    try {
      const save = async (filter: string, body: object) =>
        (await call(`/rest/v1/${table}?id=eq.${q(id)}&environment=eq.${q(environment)}${filter}`, { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify(body) })).data.length;
      // A new status also has to reach the Google Sheet, if this row is already in it.
      const saved = (status !== undefined && await save('&sheet_state=eq.synced', { ...patch, sheet_state: 'changed' })) || await save('', patch);
      if (!saved) throw new Refused(404, 'missing');
      return { ok: true };
    } catch (e) {
      if ((e as any).code === '23P01') throw new Refused(409, 'taken'); // two confirmed bookings may not overlap
      if ((e as any).code === '23514') throw new Refused(422, 'invalid');
      throw e;
    }
  },

  async files({ id }, environment) {
    const row = (await call(`/rest/v1/enquiries?id=eq.${q(id)}&environment=eq.${q(environment)}&select=files`)).data[0];
    if (!row) throw new Refused(404, 'missing');
    if (!row.files.length) return { files: [] };
    const { data } = await call(`/storage/v1/object/sign/${BUCKET}`, { method: 'POST', body: JSON.stringify({ expiresIn: 600, paths: row.files.map((f: any) => f.path) }) });
    return { files: row.files.map((f: any, i: number) => ({ name: f.name, url: data[i]?.signedURL ? `${URL_}/storage/v1${data[i].signedURL}` : null })) };
  },

  // ----- Google Sheet (api/_sheet.js) -----
  // sent: rows that are now in the sheet, unless they changed meanwhile. contacted: statuses the owner changed in the sheet.
  async sheet_done({ sent = [], contacted = [] }, environment) {
    const patch = (table: string, filter: string, body: object) =>
      call(`/rest/v1/${table}?environment=eq.${q(environment)}&${filter}`, { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify(body) });
    for (const r of sent) if (TABLES.includes(r.table)) await patch(r.table, `id=eq.${q(r.id)}&updated_at=eq.${q(r.updated_at)}`, { sheet_state: 'synced' });
    for (const r of contacted) await patch('enquiries', `id=eq.${q(r.id)}&status=eq.${q(r.from)}&sheet_state=eq.synced`, { status: r.to });
    return { ok: true };
  },

  // A different sheet was connected, so every row has to be sent again.
  async sheet_reset(_, environment) {
    for (const t of TABLES) await call(`/rest/v1/${t}?environment=eq.${q(environment)}&sheet_state=in.(changed,synced)`, { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: '{"sheet_state":"new"}' });
    return { ok: true };
  },

  // ----- admin sign-in limit (api/admin-login.js) -----
  // The attempt is stored before it is counted, so a burst of parallel requests cannot slip past.
  async login_start({ address }, environment) {
    if (!/^[0-9a-f]{64}$/.test(address)) throw new Refused(400, 'invalid');
    const ago = (ms: number) => q(new Date(Date.now() - ms).toISOString());
    await call(`/rest/v1/login_attempts?created_at=lt.${ago(24 * 3600e3)}`, { method: 'DELETE' });
    const { data: [mine] } = await call('/rest/v1/login_attempts', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify({ environment, address_hash: address }) });
    if (await count('login_attempts', `environment=eq.${q(environment)}&address_hash=eq.${address}&created_at=gte.${ago(SIGN_IN_WINDOW)}`) > SIGN_INS) {
      await call(`/rest/v1/login_attempts?id=eq.${mine.id}`, { method: 'DELETE' }); // a refused try does not make the wait longer
      throw new Refused(429, 'wait');
    }
    return { ok: true };
  },

  async login_clear({ address }, environment) {
    if (!/^[0-9a-f]{64}$/.test(address)) throw new Refused(400, 'invalid');
    await call(`/rest/v1/login_attempts?environment=eq.${q(environment)}&address_hash=eq.${address}`, { method: 'DELETE' });
    return { ok: true };
  },

  // ----- website editor: one draft and a history of published versions for each environment -----
  async content_state(_, environment) {
    const where = `environment=eq.${q(environment)}`;
    const [draft, versions] = await Promise.all([
      call(`/rest/v1/site_drafts?${where}&select=content,rev,updated_at`), call(`/rest/v1/site_versions?${where}&select=id,created_at&order=created_at.desc&limit=30`)]);
    return { draft: draft.data[0] || null, versions: versions.data };
  },

  // The version the public website is built from.
  async content_live(_, environment) {
    const row = (await call(`/rest/v1/site_versions?environment=eq.${q(environment)}&select=id,content&order=created_at.desc&limit=1`)).data[0];
    return row || { id: null, content: null };
  },

  async content_hours(_, environment) {
    const row = (await call(`/rest/v1/site_versions?environment=eq.${q(environment)}&select=hours:content->hours&order=created_at.desc&limit=1`)).data[0];
    return { hours: row?.hours || null };
  },

  async content_version({ id }, environment) {
    const row = (await call(`/rest/v1/site_versions?environment=eq.${q(environment)}&id=eq.${q(id)}&select=content`)).data[0];
    if (!row) throw new Refused(404, 'missing');
    return row;
  },

  // rev is the draft the browser started from: saving over a newer one from another phone or computer is refused.
  async content_save({ content, rev }, environment) {
    if (!rev) {
      try { await call('/rest/v1/site_drafts', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ environment, content, rev: 1 }) }); }
      catch (e) { if ((e as any).code === '23505') throw new Refused(409, 'conflict'); throw e; }
      return { rev: 1 };
    }
    const { data } = await call(`/rest/v1/site_drafts?environment=eq.${q(environment)}&rev=eq.${Number(rev)}`, { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify({ content, rev: Number(rev) + 1 }) });
    if (!data.length) throw new Refused(409, 'conflict');
    return { rev: data[0].rev };
  },

  async content_publish({ content }, environment) {
    const { data } = await call('/rest/v1/site_versions', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify({ environment, content }) });
    return { id: data[0].id, created_at: data[0].created_at };
  },

  // One-time links for the files of one new photo.
  async photo_links({ names }) {
    if (!Array.isArray(names) || names.length > 6 || !names.every(n => /^u_[0-9a-f]{16}(-\d{2,4}\.(webp|jpg)|\.jpg)$/.test(n))) throw new Refused(400, 'invalid');
    return { links: await Promise.all(names.map(async n => URL_ + '/storage/v1' + (await call(`/storage/v1/object/upload/sign/site-photos/${n}`, { method: 'POST', body: '{}' })).data.url)) };
  },

  async remove({ table, id }, environment) {
    const where = `/rest/v1/${table}?id=eq.${q(id)}&environment=eq.${q(environment)}`;
    const row = (await call(`${where}&select=*`)).data[0];
    if (!row) return { ok: true };
    if (row.files?.length) await call(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: JSON.stringify({ prefixes: row.files.map((f: any) => f.path) }) });
    await call(where, { method: 'DELETE' });
    return { ok: true };
  },
};

Deno.serve(async req => {
  try {
    if (req.method !== 'POST') return reply(405, { error: 'method' });
    const given = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(req.headers.get('x-site-key') || ''));
    const hash = [...new Uint8Array(given)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (!(await call(`/rest/v1/site_keys?hash=eq.${hash}&select=hash`)).data.length) return reply(401, { error: 'key' });

    const body = await req.json();
    const run = Object.hasOwn(actions, body.action) && actions[body.action];
    if (!run || !['production', 'preview', 'development'].includes(body.environment)) return reply(400, { error: 'action' });
    if (['submit', 'update', 'remove'].includes(body.action) && !TABLES.includes(body.table)) return reply(400, { error: 'table' });
    return reply(200, await run(body, body.environment));
  } catch (e) {
    if (e instanceof Refused) return reply(e.status, { error: e.code });
    console.error((e as Error).message); // never log customer details
    return reply(500, { error: 'failed' });
  }
});
