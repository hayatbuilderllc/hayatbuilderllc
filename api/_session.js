// Shared by the admin endpoints. Files starting with "_" are not exposed as endpoints.
// Set in Vercel environment variables: ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_SESSION_SECRET.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = '__Host-hb_admin';
const HOURS = 8;
const ATTRS = 'Path=/; HttpOnly; Secure; SameSite=Lax';

const digest = s => createHash('sha256').update(String(s)).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

export const configured = () => {
  const { ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_SESSION_SECRET } = process.env;
  return !!(ADMIN_USERNAME && ADMIN_PASSWORD && ADMIN_SESSION_SECRET?.length >= 32);
};

// The credentials are part of the key, so changing them signs everyone out.
const sign = expires => createHmac('sha256', process.env.ADMIN_SESSION_SECRET)
  .update(JSON.stringify([expires, process.env.ADMIN_USERNAME, process.env.ADMIN_PASSWORD])).digest('hex');

export const checkLogin = (username, password) => {
  const u = same(username.trim().toLowerCase(), process.env.ADMIN_USERNAME.trim().toLowerCase());
  const p = same(password, process.env.ADMIN_PASSWORD);
  return u && p;
};

export const sessionCookie = () => {
  const expires = String(Date.now() + HOURS * 3600e3);
  return `${COOKIE}=${expires}.${sign(expires)}; Max-Age=${HOURS * 3600}; ${ATTRS}`;
};
export const clearCookie = () => `${COOKIE}=; Max-Age=0; ${ATTRS}`;

export const signedIn = request => {
  if (!configured()) return false;
  const value = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const [expires, mac, extra] = (value || '').split('.');
  if (!/^\d+$/.test(expires) || !mac || extra !== undefined) return false;
  return same(mac, sign(expires)) && Number(expires) > Date.now();
};

export const crossSite = request => request.headers.get('sec-fetch-site') === 'cross-site';

export const go = (location, cookie) => {
  const headers = new Headers({ location, 'cache-control': 'private, no-store' });
  if (cookie) headers.set('set-cookie', cookie);
  return new Response(null, { status: 303, headers });
};
