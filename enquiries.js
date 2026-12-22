// Vercel serverless function: POST /api/enquiries
// Receives estimate, booking and contact forms, stores them in Supabase, uploads files to a
// private bucket and sends email through Resend. Set HB_CONFIG.formEndpoint = "/api/enquiries".
// Secrets come from Vercel environment variables (see .env.example). NOT YET TESTED against live services.

const MAX_FILES = 5, MAX_BYTES = 10 * 1024 * 1024;
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const hits = new Map(); // best-effort per-instance rate limit; use Vercel KV/Upstash for a shared limit

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const clean = (v, max = 5000) => String(v ?? '').trim().slice(0, max);
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

async function sb(path, init = {}) {
  const r = await fetch(`${process.env.SUPABASE_URL}${path}`, {
    ...init,
    headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, ...(init.headers || {}) },
  });
  if (!r.ok) throw Object.assign(new Error(`Supabase ${r.status}`), { status: r.status, body: await r.text() });
  return r;
}

async function mail(to, subject, text) {
  if (!process.env.RESEND_API_KEY) return;
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
}

export async function POST(request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  const now = Date.now(), w = (hits.get(ip) || []).filter(t => now - t < 10 * 60e3);
  if (w.length >= 5) return json(429, { error: 'Too many requests. Please call (732) 642-9879.' });
  hits.set(ip, [...w, now]);

  let fd;
  try { fd = await request.formData(); } catch { return json(400, { error: 'Invalid form data' }); }
  if (fd.get('company_website')) return json(200, { ok: true }); // honeypot

  const kind = clean(fd.get('kind'), 60), reference = clean(fd.get('reference'), 40);
  if (!/^HB-(EST|BKG|MSG)-\d{6}-[0-9A-Z]{3}$/.test(reference)) return json(400, { error: 'Invalid reference' });
  const name = clean(fd.get('name'), 200), phone = clean(fd.get('phone'), 40), email = clean(fd.get('email'), 200);
  if (!name || phone.replace(/\D/g, '').length < 10) return json(422, { error: 'Name and phone are required' });
  if (email && !isEmail(email)) return json(422, { error: 'Invalid email' });
  const ip_hash = await sha256(ip + (process.env.SUPABASE_URL || ''));

  try {
    if (kind === 'Estimate request') {
      const files = fd.getAll('files').filter(f => typeof f === 'object');
      if (files.length > MAX_FILES) return json(413, { error: 'Too many files' });
      const paths = [];
      for (const f of files) {
        if (!TYPES.has(f.type) || f.size > MAX_BYTES) return json(415, { error: `File not allowed: ${f.name}` });
        const path = `estimates/${reference}/${crypto.randomUUID()}-${f.name.replace(/[^\w.-]/g, '_').slice(-80)}`;
        await sb(`/storage/v1/object/private-uploads/${path}`, { method: 'POST', headers: { 'content-type': f.type }, body: f });
        paths.push(path);
      }
      await sb('/rest/v1/estimate_requests', { method: 'POST', headers: { 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({
        reference, service: clean(fd.get('service'), 100), property_type: clean(fd.get('property'), 40), location: clean(fd.get('location'), 300),
        zip: clean(fd.get('zip_code'), 5) || null, size: clean(fd.get('project_size'), 200), budget_preference: clean(fd.get('budget_preference'), 60),
        timeline: clean(fd.get('timeline'), 60), details: clean(fd.get('requirements'), 10000), name, phone, email, file_paths: paths, consent: true, ip_hash,
      }) });
    } else if (kind === 'Consultation request') {
      const date = clean(fd.get('date'), 10), minutes = +fd.get('minutes');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(minutes >= 0 && minutes < 1440)) return json(422, { error: 'Invalid time' });
      // Convert New York wall time to UTC (handles DST by probing the offset).
      const guess = new Date(`${date}T00:00:00Z`); guess.setUTCMinutes(minutes);
      const ny = new Date(guess.toLocaleString('en-US', { timeZone: 'America/New_York' }));
      const starts = new Date(guess.getTime() + (guess.getTime() - ny.getTime()));
      const ends = new Date(starts.getTime() + 60 * 60e3);
      await sb('/rest/v1/appointments', { method: 'POST', headers: { 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({
        reference, consultation_type: clean(fd.get('type'), 40), starts_at: starts.toISOString(), ends_at: ends.toISOString(),
        name, phone, email, zip: clean(fd.get('zip'), 5) || null, details: clean(fd.get('details')),
      }) });
    } else {
      await sb('/rest/v1/customer_enquiries', { method: 'POST', headers: { 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({
        reference, name, phone, email: email || null, service: clean(fd.get('service'), 100), message: clean(fd.get('message')), consent: true, ip_hash,
      }) });
    }
  } catch (e) {
    console.error('store failed', reference, e.status); // no personal data in logs
    return json(502, { error: 'Could not save your request' });
  }

  const lines = [...fd.entries()].filter(([k, v]) => typeof v === 'string' && !['company_website', 'consent'].includes(k)).map(([k, v]) => `${k}: ${clean(v, 2000)}`).join('\n');
  await Promise.allSettled([
    mail(process.env.COMPANY_NOTIFY_EMAIL, `${kind} ${reference}`, lines),
    email && mail(email, `We received your request (${reference})`, `Hello ${name},\n\nThank you for contacting Hayat Builder LLC. We have received your ${kind.toLowerCase()} and will be in touch.\nYour reference is ${reference}.\n\nAny estimate is non-binding and subject to a professional assessment.\n\nHayat Builder LLC\n(732) 642-9879`),
  ]);
  return json(200, { ok: true, reference });
}
