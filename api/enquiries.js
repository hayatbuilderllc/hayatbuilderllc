// POST /api/enquiries: saves an estimate request, message or consultation request from the website's forms.
// GET /api/enquiries: the consultation times that are already confirmed (times only, no names).
// WhatsApp still opens in the browser whatever happens here.
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { db, json } from './_db.js';
import { crossSite } from './_session.js';
import { syncLater } from './_sheet.js';

// The same rules the pages use, so a request is checked against what the visitor was shown.
const site = {};
for (const f of ['hours', 'nj-places']) new Function('window', readFileSync(new URL(`../assets/js/${f}.js`, import.meta.url), 'utf8'))(site);
const DEFAULT_HOURS = JSON.parse(readFileSync(new URL('./_content.json', import.meta.url), 'utf8')).sections.find(s => s.key === 'hours').fields;
const usZips = Buffer.from(site.HB_PLACES.bits, 'base64');
const realZip = v => /^\d{5}$/.test(v) && (v in site.HB_PLACES.zips || !!(usZips[v >> 3] >> (v & 7) & 1));

const FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const KINDS = { EST: 'estimate', MSG: 'message', BKG: 'booking' };
const CONSULTATIONS = ['On-site visit', 'Phone call', 'Video call'];

class Invalid extends Error {}
const need = (ok, message) => { if (!ok) throw new Invalid(message); };

// The hours the owner published in the website editor, on top of the starting ones. Kept for a minute.
let hoursKept = null;
const consultationHours = async () => {
  if (hoursKept?.until > Date.now()) return hoursKept.value;
  const { hours } = await db('content_hours');
  const value = { ...Object.fromEntries(DEFAULT_HOURS.map(f => [f.key, f.default])), ...hours };
  for (const k of ['slotMinutes', 'leadDays', 'horizonDays']) value[k] = Number(value[k]);
  hoursKept = { value, until: Date.now() + 60e3 };
  return value;
};

export function readRequest(input, settings, now = new Date()) {
  need(input && typeof input === 'object' && !Array.isArray(input), 'Invalid request');
  const text = (name, max, required) => {
    const v = input[name] ?? '';
    need(typeof v === 'string' || typeof v === 'number', `Invalid ${name}`);
    const s = String(v).replace(/\u0000/g, '').trim();
    need(s.length <= max, `${name} is too long`);
    need(s || !required, `${name} is required`);
    return s || null;
  };
  const reference = text('reference', 20, true);
  const kind = KINDS[/^HB-(EST|MSG|BKG)-\d{6}-[0-9A-Z]{3}$/.exec(reference)?.[1]];
  need(kind, 'Invalid reference');

  const row = { reference, name: text('name', 200, true), phone: text('phone', 40, true), email: text('email', 200, kind !== 'message'), zip: text('zip', 5, kind === 'estimate') };
  need(row.phone.replace(/\D/g, '').length >= 10, 'Enter a phone number with at least 10 digits');
  need(!row.email || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(row.email), 'Enter a valid email address');
  need(!row.zip || realZip(row.zip), 'That ZIP code does not exist');
  row.consent_at = input.consent === true ? now.toISOString() : null;
  need(row.consent_at || kind === 'message', 'Agree to the Privacy Policy');

  if (kind === 'booking') {
    const day = text('date', 10, true), minutes = Number(input.minutes);
    const date = new Date(`${/^\d{4}-\d{2}-\d{2}$/.test(day) ? day : ''}T00:00:00Z`);
    const hours = site.HB_HOURS(settings, now);
    need(!isNaN(date) && hours.iso(date) === day && hours.open(date) && hours.slots(date).includes(minutes), 'That time is not available');
    const starts = hours.moment(date, minutes);
    row.consultation_type = text('type', 100, true);
    need(CONSULTATIONS.includes(row.consultation_type), 'Invalid consultation type');
    return { table: 'bookings', row: { ...row, message: text('details', 5000), starts_at: starts.toISOString(), ends_at: new Date(+starts + hours.slotMinutes * 60e3).toISOString() } };
  }
  Object.assign(row, { kind, service: text('service', 100, kind === 'estimate'), location: text('location', 300, kind === 'estimate'), message: text(kind === 'estimate' ? 'details' : 'message', 5000) });
  if (kind === 'message') return { table: 'enquiries', row };

  Object.assign(row, { property_type: text('property', 100), size: text('size', 200), budget: text('budget', 100), timeline: text('timeline', 100) });
  const files = input.files ?? [];
  need(Array.isArray(files) && files.length <= 5, 'Up to 5 files');
  need(files.every(f => FILE_TYPES.includes(f?.type) && f.size > 0 && f.size <= 10 * 1024 * 1024), 'JPG, PNG, WebP or PDF files up to 10 MB each');
  return { table: 'enquiries', row, files: files.map(f => ({ name: String(f.name || 'file').slice(0, 200), type: f.type })) };
}

export async function POST(request) {
  if (crossSite(request)) return json(403, { error: 'Forbidden' });
  let input;
  try {
    const raw = await request.text();
    need(raw.length <= 50e3 && request.headers.get('content-type')?.startsWith('application/json'), 'Invalid request');
    input = JSON.parse(raw);
  } catch { return json(400, { error: 'Invalid request' }); }

  try {
    const data = readRequest(input, String(input?.reference).startsWith('HB-BKG') ? await consultationHours() : null);
    // A keyed fingerprint of the address, only for limiting repeated requests. The address itself is not kept.
    const address = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    data.row.ip_hash = createHmac('sha256', process.env.SITE_API_KEY || '').update(address).digest('hex');
    const { uploads } = await db('submit', data);
    syncLater(); // the Google Sheet, after the visitor has the answer
    return json(200, { ok: true, uploads });
  } catch (err) {
    if (err instanceof Invalid) return json(422, { error: err.message });
    if (err.code === 'taken') return json(409, { error: 'That time was just taken' });
    if (err.code === 'busy') return json(429, { error: 'Too many requests. Please call us.' });
    console.error(err.message); // never the visitor's details
    return json(502, { error: 'Could not save your request' });
  }
}

export async function GET() {
  try { return json(200, await db('taken'), { 'cache-control': 'public, max-age=0, s-maxage=30' }); }
  catch (err) { console.error(err.message); return json(200, { taken: [] }); }
}
