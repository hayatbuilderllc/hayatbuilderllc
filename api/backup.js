// GET /api/backup: run once a day by Vercel (crons in vercel.json). Copies every live enquiry and booking, and the published website
// content, to the private
// Blob store and keeps the last 14 copies. The free Supabase plan has no backups of its own and pauses a project after
// about a week without use, which this daily visit also prevents. Uploaded photos are not copied.
// It also sends the Google Sheet any lead that could not reach it earlier.
import { timingSafeEqual } from 'node:crypto';
import { del, list, put } from '@vercel/blob';
import { db, environment, json } from './_db.js';
import { syncLater } from './_sheet.js';

const KEEP = 14;

export async function GET(request) {
  const given = Buffer.from(request.headers.get('authorization') || ''), wanted = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  if (!process.env.CRON_SECRET || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return json(401, { error: 'Unauthorized' });
  const data = { ...await db('list'), website: await db('content_live') }, folder = `backups/${environment}/`;
  await put(`${folder}${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
  const { blobs } = await list({ prefix: folder });
  const old = blobs.sort((a, b) => b.pathname.localeCompare(a.pathname)).slice(KEEP);
  if (old.length) await del(old.map(b => b.url));
  syncLater();
  return json(200, { ok: true, enquiries: data.enquiries.length, bookings: data.bookings.length });
}
