// Shared by the admin endpoints. Files starting with "_" are not exposed as endpoints.
// Vercel environment variables: ADMIN_USERNAME, ADMIN_PASSWORD (the starting password) and ADMIN_SESSION_SECRET.
// A password changed in the panel is stored as a salted hash in the private Vercel Blob store and replaces the starting one.
import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { get, put } from '@vercel/blob';

const scrypt = promisify(scryptCb);
const COOKIE = '__Host-hb_admin';
const HOURS = 8;
const ATTRS = 'Path=/; HttpOnly; Secure; SameSite=Lax';
// Previews never touch the live password, and each preview branch has its own, so one branch's test cannot lock out another's.
const { VERCEL_ENV: ENV = 'development', VERCEL_GIT_COMMIT_REF: BRANCH = '' } = process.env;
const FILE = `admin/password-${ENV === 'preview' ? `preview-${BRANCH.replace(/[^\w-]/g, '-')}` : ENV}.json`;

const digest = s => createHash('sha256').update(String(s)).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));
const hash = async (password, salt) => (await scrypt(password, salt, 64)).toString('hex');

export const configured = () => {
  const { ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_SESSION_SECRET } = process.env;
  return !!(ADMIN_USERNAME && ADMIN_PASSWORD && ADMIN_SESSION_SECRET?.length >= 32);
};

// The changed password, or null while the starting one is in use. A storage failure throws, and callers must
// refuse access then: falling back to the starting password would bring a replaced password back to life.
export const storedPassword = async () => {
  const file = await get(FILE, { access: 'private', useCache: false });
  if (!file) return null;
  const { salt, hash: value } = JSON.parse(await new Response(file.stream).text());
  if (!salt || !value) throw new Error('The stored admin password is not readable');
  return { salt, hash: value };
};

export const savePassword = async password => {
  const salt = randomBytes(16).toString('hex');
  const stored = { salt, hash: await hash(password, salt) };
  await put(FILE, JSON.stringify(stored), {
    access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true,
  });
  return stored;
};

// Phones often add a space when a password is pasted or suggested, so spaces at the ends never count.
export const field = (form, name) => String(form.get(name) ?? '').trim();

// Easy guesses are refused as a new password: only digits, very few different characters, or the username or starting password inside it.
export const weakPassword = password => {
  const { ADMIN_USERNAME, ADMIN_PASSWORD } = process.env, p = password.toLowerCase();
  return /^\d+$/.test(p) || new Set(p).size < 5 || [ADMIN_USERNAME, ADMIN_PASSWORD].some(v => p.includes(v.trim().toLowerCase()));
};

export const checkPassword = async (password, stored) => stored
  ? same(await hash(password, stored.salt), stored.hash)
  : same(password, process.env.ADMIN_PASSWORD.trim());

export const checkLogin = async (username, password, stored) => {
  const u = same(username.toLowerCase(), process.env.ADMIN_USERNAME.trim().toLowerCase());
  const p = await checkPassword(password, stored);
  return u && p;
};

// The credentials are part of the key, so changing them signs every other browser out.
const sign = (expires, stored) => createHmac('sha256', process.env.ADMIN_SESSION_SECRET)
  .update(JSON.stringify([expires, process.env.ADMIN_USERNAME, stored ? stored.hash : process.env.ADMIN_PASSWORD])).digest('hex');

export const sessionCookie = stored => {
  const expires = String(Date.now() + HOURS * 3600e3);
  return `${COOKIE}=${expires}.${sign(expires, stored)}; Max-Age=${HOURS * 3600}; ${ATTRS}`;
};
export const clearCookie = () => `${COOKIE}=; Max-Age=0; ${ATTRS}`;

export const hasCookie = request => (request.headers.get('cookie') || '').includes(COOKIE + '=');
export const signedIn = (request, stored) => {
  const value = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const [expires, mac, extra] = (value || '').split('.');
  if (!/^\d+$/.test(expires) || !mac || extra !== undefined) return false;
  return same(mac, sign(expires, stored)) && Number(expires) > Date.now();
};

// At most 5 wrong passwords per address in 15 minutes. Counted per server instance; admin-login.js adds a limit all of them share.
// start() counts the attempt before anything waits, so a burst of parallel requests cannot slip past.
export const attemptLimit = (limit = 5, window = 15 * 60e3) => {
  const seen = new Map();
  const address = request => request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  return {
    start(request) {
      const now = Date.now(), ip = address(request);
      for (const [k, times] of seen) if (now - times.at(-1) > window) seen.delete(k);
      const recent = (seen.get(ip) || []).filter(t => now - t < window);
      if (recent.length >= limit) return false;
      seen.set(ip, [...recent, now]);
      return true;
    },
    clear: request => seen.delete(address(request)),
    refund(request) { const times = seen.get(address(request)); if (times?.length > 1) times.pop(); else seen.delete(address(request)); },
  };
};

export const crossSite = request => request.headers.get('sec-fetch-site') === 'cross-site';

export const go = (location, cookie) => {
  const headers = new Headers({ location, 'cache-control': 'private, no-store' });
  if (cookie) headers.set('set-cookie', cookie);
  return new Response(null, { status: 303, headers });
};
