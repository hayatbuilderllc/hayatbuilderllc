// The owner's Google Sheet of leads. A small script in their own Google account (api/_lead-sheet.gs) writes the rows, so no Google
// password or key is needed here. The database stays the main store: if the sheet cannot be reached, rows wait there and are sent later.
import { get, put } from '@vercel/blob';
import { waitUntil } from '@vercel/functions';
import { db, environment } from './_db.js';

const FILE = `admin/google-sheet-${environment}.json`; // { key, url, sheet, id }: private, only url of the sheet reaches the signed-in panel

export const connection = async () => {
  const file = await get(FILE, { access: 'private', useCache: false });
  return file ? JSON.parse(await new Response(file.stream).text()) : null;
};
export const saveConnection = value =>
  put(FILE, JSON.stringify(value), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });

const problem = (code, message = code) => Object.assign(new Error(`Google Sheet: ${message}`), { status: 424, code: `sheet-${code}` });

export const ask = async ({ url, key }, data) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...data, key }), signal: AbortSignal.timeout(45e3) })
    .catch(() => { throw problem('offline'); });
  const body = await r.json().catch(() => null); // a Google sign-in or error page, not our script
  if (!body) throw problem('access', `access ${r.status}`);
  if (!body.ok) throw problem(['key', 'missing', 'columns'].includes(body.error) ? body.error : 'failed', `${body.error} ${body.detail || ''}`);
  return body;
};

// What each panel status means in the sheet. A closed or cancelled one leaves the sheet as it is.
const STATUS = {
  enquiries: s => s === 'New enquiry' ? 'Not contacted' : s === 'Closed' ? null : 'Contacted',
  bookings: s => s === 'Requested' ? 'Not contacted' : s === 'Cancelled' ? null : 'Contacted',
};
const time = v => new Date(v).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const lead = (table, r) => {
  const add = r.sheet_state === 'new', status = STATUS[table](r.status);
  if (!add) return { Reference: r.reference, Status: status };
  const details = [
    r.starts_at && `Requested time: ${time(r.starts_at)} ET`, r.location && `Location: ${r.location}`, r.zip && `ZIP code: ${r.zip}`,
    r.property_type && `Property: ${r.property_type}`, r.size && `Size: ${r.size}`, r.budget && `Budget: ${r.budget}`, r.timeline && `Timeline: ${r.timeline}`,
    r.files?.length && `Files: ${r.files.length} (open them in the admin panel)`, r.message && `Message: ${r.message}`,
  ].filter(Boolean).join('\n');
  return {
    add, Date: time(r.created_at), Name: r.name, Phone: r.phone, Status: status || 'Not contacted', Email: r.email, Details: details,
    Service: table === 'bookings' ? r.consultation_type : r.service, Form: table === 'bookings' ? 'Consultation' : r.kind === 'estimate' ? 'Free estimate' : 'Contact message',
    Notes: r.notes, Reference: r.reference,
  };
};

// Sends what the sheet does not have yet, and brings back Contacted / Not contacted if the owner changed it there.
export const sync = async link => {
  const lists = await db('list');
  const rows = Object.keys(STATUS).flatMap(table => lists[table].map(r => ({ table, r })));
  const waiting = rows.filter(({ r }) => ['new', 'changed'].includes(r.sheet_state)).reverse().slice(0, 100); // oldest first
  const answer = await ask(link, { leads: waiting.map(({ table, r }) => lead(table, r)) });
  const contacted = lists.enquiries.filter(r => r.sheet_state === 'synced').flatMap(r => {
    const there = answer.statuses[r.reference];
    if (there === 'Contacted' && r.status === 'New enquiry') return [{ id: r.id, from: r.status, to: 'Contacted' }];
    if (there === 'Not contacted' && r.status === 'Contacted') return [{ id: r.id, from: r.status, to: 'New enquiry' }];
    return [];
  });
  if (waiting.length || contacted.length) await db('sheet_done', { sent: waiting.map(({ table, r }) => ({ table, id: r.id, updated_at: r.updated_at })), contacted });
  return { ...answer, contacted: contacted.length };
};

// After the answer has gone out. A failure is only logged: the rows stay marked and go with the next one.
export const syncLater = () => waitUntil((async () => {
  try { const link = await connection(); if (link?.url) await sync(link); } catch (err) { console.error(err.message); }
})());
