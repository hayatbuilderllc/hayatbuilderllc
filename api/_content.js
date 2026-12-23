// Checks everything saved in the website editor against api/_content.json (made from _build/schema.py).
// Only known fields of the right kind and length are kept, and only where they differ from the starting content.
// Text stays plain text here: _build/build.py escapes all of it when it makes the pages.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

export const { sections, photos: basePhotos } = JSON.parse(readFileSync(new URL('./_content.json', import.meta.url), 'utf8'));
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const PHOTO_ID = /^u_[0-9a-f]{16}$/;

const line = (v, max) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, ' ').slice(0, max);
const realDate = v => /^20\d\d-\d\d-\d\d$/.test(v) && !isNaN(new Date(v)) && new Date(v).toISOString().startsWith(v);
const plainObject = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};

const slugFor = (text, taken) => {
  const base = text.normalize('NFD').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'page';
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
};

// publish: also refuse anything unfinished, and give new pages their address. Drafts may be half done.
export function clean(input, { publish = false } = {}) {
  input = plainObject(input);
  const problems = [];
  const photos = {};
  for (const [id, p] of Object.entries(plainObject(input.photos)).slice(0, 400)) {
    const sizes = Array.isArray(p?.sizes) ? p.sizes : [];
    const whole = n => Number.isInteger(n) && n >= 50 && n <= 4000;
    if (PHOTO_ID.test(id) && whole(p.w) && whole(p.h) && ['webp', 'jpg'].includes(p.ext) && sizes.length && sizes.length <= 4 && sizes.every(whole)) {
      photos[id] = { alt: line(p.alt, 200).trim(), w: p.w, h: p.h, ext: p.ext, sizes };
    }
  }
  const photo = v => typeof v === 'string' && (Object.hasOwn(basePhotos, v) || Object.hasOwn(photos, v));

  const field = (f, v, where) => {
    const text = max => { const s = line(v, max).replace(/\n/g, ' '); return publish ? s.trim() : s; };
    const need = (ok, message) => { if (publish && !ok) problems.push(`${where}: ${message}`); };
    if (v === undefined && f.type !== 'list') v = f.default;
    switch (f.type) {
      case 'text': case 'area': { const s = text(f.max); need(s || !f.need, `"${f.label}" is empty`); return s; }
      case 'lines': return publish ? line(v, f.max).trim() : line(v, f.max);
      case 'bool': return !!v;
      case 'select': return Object.hasOwn(f.options, String(v)) ? String(v) : f.default;
      case 'multi': return f.options.filter(o => Array.isArray(v) && v.includes(o));
      case 'photo': return photo(v) ? v : f.default;
      case 'photos': return Array.isArray(v) ? [...new Set(v.filter(photo))].slice(0, f.most) : [];
      case 'date': { const s = text(10); need(realDate(s) || (!s && !f.need), `choose a date for "${f.label}"`); return realDate(s) ? s : ''; }
      case 'phone': {
        const s = text(30).replace(/[^\d ()+.-]/g, ''), d = s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
        need(d.length === 10, `"${f.label}" needs 10 digits`);
        return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : s;
      }
      case 'email': { const s = text(120).replace(/[^\w.@+-]/g, ''); need(/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(s), `"${f.label}" is not an email address`); return s; }
      case 'code': { const s = text(f.max).replace(/[^\w-]/g, ''); need(s, `"${f.label}" can have only letters and numbers`); return s; }
      case 'order': {
        const ids = Object.keys(f.options), given = (Array.isArray(v) ? v : []).filter(x => ids.includes(x?.id));
        const once = given.filter((x, i) => given.findIndex(y => y.id === x.id) === i).map(x => ({ id: x.id, show: !!x.show }));
        return [...once, ...ids.filter(id => !once.some(x => x.id === id)).map(id => ({ id, show: true }))];
      }
      case 'week': return Object.fromEntries(DAYS.map(d => {
        const h = plainObject(v)[d], ok = Array.isArray(h) && h.length === 2 && h.every(n => typeof n === 'number' && n >= 0 && n <= 24 && n * 2 % 1 === 0);
        if (ok && h[0] >= h[1]) need(false, `closing time must be after opening time on ${d}`);
        return [d, ok ? h : null];
      }));
      case 'list': {
        if (!Array.isArray(v)) return structuredClone(f.default);
        let list = v.slice(0, f.fixed ? f.default.length : f.most).map((it, i) => {
          it = plainObject(it);
          const name = line(it[f.title], 60).trim() || `${f.item} ${i + 1}`;
          const out = Object.fromEntries(f.fields.map(g => [g.key, field(g, it[g.key], `${where}, ${name}`)]));
          return f.slug ? { slug: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(it.slug) && it.slug.length <= 70 ? it.slug : '', ...out } : out;
        });
        if (f.fixed) while (list.length < f.default.length) list.push(structuredClone(f.default[list.length]));
        if (f.slug) {
          const taken = new Set();
          for (const it of list) { if (taken.has(it.slug)) it.slug = ''; else if (it.slug) taken.add(it.slug); }
          if (publish) for (const it of list) if (!it.slug) taken.add(it.slug = slugFor(it[f.title], taken));
        }
        return list;
      }
    }
    throw new Error(`Unknown field type ${f.type}`);
  };

  const content = {};
  for (const s of sections) {
    const given = plainObject(input[s.key]), changed = {};
    for (const f of s.fields) {
      const value = field(f, given[f.key], s.title);
      if (!isDeepStrictEqual(value, f.default)) changed[f.key] = value;
    }
    if (Object.keys(changed).length) content[s.key] = changed;
  }
  if (Object.keys(photos).length) content.photos = photos;
  return { content, problems };
}

// Whether two saved contents make the same website. Photos nobody chose do not count.
export const sameSite = (a, b) => isDeepStrictEqual({ ...a, photos: undefined }, { ...b, photos: undefined });
