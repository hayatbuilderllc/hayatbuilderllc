/* Consultation hours: which days and times can be requested, from consultationHours in config.js.
   Used by the booking calendar (forms.js) and by the server, which checks every request again (api/enquiries.js). */
window.HB_HOURS = (settings, at = new Date()) => {
  const TZ = 'America/New_York';
  const H = { slotMinutes: 60, leadDays: 1, horizonDays: 60, holidays: [], closedDates: [], ...settings };
  const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const hoursOn = d => (H.week || {})[WEEK[d.getUTCDay()]];
  const iso = d => d.toISOString().slice(0, 10);
  // nth weekday of a month; n = -1 is the last one
  const nth = (y, m, wd, n) => {
    if (n < 0) { const end = new Date(Date.UTC(y, m + 1, 0)); return new Date(Date.UTC(y, m, end.getUTCDate() - (end.getUTCDay() - wd + 7) % 7)); }
    return new Date(Date.UTC(y, m, 1 + (wd - new Date(Date.UTC(y, m, 1)).getUTCDay() + 7) % 7 + (n - 1) * 7));
  };
  const on = (m, d) => y => new Date(Date.UTC(y, m - 1, d));
  const HOLIDAYS = {
    "New Year's Day": on(1, 1), 'Martin Luther King Jr. Day': y => nth(y, 0, 1, 3), "Presidents' Day": y => nth(y, 1, 1, 3),
    'Memorial Day': y => nth(y, 4, 1, -1), 'Juneteenth': on(6, 19), 'Independence Day': on(7, 4), 'Labor Day': y => nth(y, 8, 1, 1),
    'Columbus Day': y => nth(y, 9, 1, 2), 'Veterans Day': on(11, 11), 'Thanksgiving': y => nth(y, 10, 4, 4),
    'Day after Thanksgiving': y => new Date(+nth(y, 10, 4, 4) + 864e5), 'Christmas Eve': on(12, 24), 'Christmas Day': on(12, 25), "New Year's Eve": on(12, 31),
  };
  // reason we are closed on a date, or '' when it is a normal day
  const closedFor = d => {
    const day = iso(d), extra = H.closedDates.find(c => day >= c.from && day <= (c.to || c.from));
    if (extra) return extra.reason || 'unavailable';
    return H.holidays.find(h => HOLIDAYS[h] && iso(HOLIDAYS[h](d.getUTCFullYear())) === day) || '';
  };
  H.holidays.filter(h => !HOLIDAYS[h]).forEach(h => console.warn(`config.js: unknown holiday "${h}"`));
  // the clock in New York at a moment, written as if it were UTC
  const nyClock = d => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23', minute: 'numeric' }).formatToParts(d).map(x => [x.type, x.value]));
    return new Date(Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute));
  };
  const now = nyClock(at), today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const plus = n => { const d = new Date(today); d.setUTCDate(d.getUTCDate() + n); return d; };
  const first = plus(H.leadDays || 0), last = plus(H.horizonDays || 60);
  const slots = d => {
    const [open, close] = hoursOn(d) || [0, 0], out = [];
    for (let t = open * 60; t + H.slotMinutes <= close * 60; t += H.slotMinutes) out.push(t);
    return out;
  };
  const open = d => d >= first && d <= last && !!hoursOn(d) && !closedFor(d);
  // the real moment of a New York time, given a date and the minutes after midnight
  const moment = (d, minutes) => { const guess = new Date(+d + minutes * 60e3); return new Date(+guess + (guess - nyClock(guess))); };
  return { TZ, slotMinutes: H.slotMinutes, hoursOn, closedFor, first, last, slots, open, moment, iso };
};
