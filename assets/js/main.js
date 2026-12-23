/* Hayat Builder — shared interactions. Plain JS, no build step.
   Content is fully readable without this file; it only adds behaviour. */
(() => {
  const C = window.HB_CONFIG || {};
  const R = window.HB_ROOT || '';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.HB = { $, $$, esc, reduce, C, R };

  /* ---------- header, progress, back to top ---------- */
  const hdr = $('#hdr'), bar = $('.progress'), top = $('.totop');
  let tick = false;
  const onScroll = () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    hdr && hdr.classList.toggle('solid', y > 40);
    bar && (bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`);
    top && top.classList.toggle('show', y > 800);
    const par = $('[data-parallax] img');
    if (par && !reduce && y < innerHeight) par.style.translate = `0 ${y * 0.12}px`;
    tick = false;
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
  top && top.addEventListener('click', () => { scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); $('#main')?.focus?.(); });
  $$('[data-year]').forEach(e => e.textContent = new Date().getFullYear());

  /* ---------- mega menu ---------- */
  const mmBtn = $('.mm-btn'), mega = $('#mega');
  if (mmBtn && mega) {
    let t;
    const set = open => { mega.classList.toggle('open', open); mmBtn.setAttribute('aria-expanded', open); };
    mmBtn.addEventListener('click', () => set(mmBtn.getAttribute('aria-expanded') !== 'true'));
    [mmBtn, mega].forEach(el => {
      el.addEventListener('mouseenter', () => { clearTimeout(t); if (matchMedia('(hover:hover)').matches) set(true); });
      el.addEventListener('mouseleave', () => { t = setTimeout(() => set(false), 220); });
    });
    mega.addEventListener('focusout', e => { if (!mega.contains(e.relatedTarget) && e.relatedTarget !== mmBtn) set(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && mega.classList.contains('open')) { set(false); mmBtn.focus(); } });
    document.addEventListener('click', e => { if (!mega.contains(e.target) && !mmBtn.contains(e.target)) set(false); });
  }

  /* ---------- mobile menu with focus trap ---------- */
  const burger = $('.burger'), mnav = $('#mnav');
  if (burger && mnav) {
    const close = $('.close', mnav);
    const set = open => {
      if (open) mnav.classList.add('seen'); mnav.classList.toggle('open', open); burger.setAttribute('aria-expanded', open);
      document.body.classList.toggle('lock', open);
      if (open) setTimeout(() => close.focus(), 50); else burger.focus();
    };
    burger.addEventListener('click', () => set(true));
    close.addEventListener('click', () => set(false));
    mnav.addEventListener('click', e => { if (e.target.closest('a')) set(false); }); // also covers links to the page you are on
    mnav.addEventListener('keydown', e => {
      if (e.key === 'Escape') set(false);
      if (e.key !== 'Tab') return;
      const f = $$('a,button,summary', mnav).filter(x => x.offsetParent);
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    });
  }

  /* ---------- reveal on scroll ---------- */
  const revealIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }) : null;
  $$('.rv,.clip,.ic.draw').forEach(el => revealIO ? revealIO.observe(el) : el.classList.add('in'));

  /* ---------- process progress + house stages ---------- */
  $$('.proc').forEach(proc => {
    const steps = $$('.st', proc), line = $('.line', proc);
    const house = proc.parentElement.querySelector('[data-house]');
    const parts = house ? $$('.p', house) : [];
    const update = () => {
      const r = proc.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.7 - r.top) / (r.height + innerHeight * 0.2)));
      proc.style.setProperty('--p', p.toFixed(3));
      const n = Math.round(p * steps.length);
      steps.forEach((s, i) => s.classList.toggle('on', i < n));
      parts.forEach(pt => pt.classList.toggle('on', +pt.dataset.s < n));
    };
    if (reduce) { proc.style.setProperty('--p', 1); steps.forEach(s => s.classList.add('on')); parts.forEach(p => p.classList.add('on')); return; }
    addEventListener('scroll', () => requestAnimationFrame(update), { passive: true }); update();
  });

  /* ---------- gallery: filter, search, lightbox ---------- */
  const gal = $('[data-gallery]');
  if (gal) {
    const items = $$('.it', gal), empty = $('[data-gempty]'), count = $('[data-gcount]');
    let f = 'all', q = '';
    const apply = () => {
      let n = 0;
      items.forEach(it => {
        const ok = (f === 'all' || it.dataset.tags.split('|').includes(f)) && (!q || it.dataset.cap.toLowerCase().includes(q));
        it.classList.toggle('hide', !ok); if (ok) n++;
      });
      // phone grid: a wide photo, then two pairs; a photo left on its own is wide too
      items.filter(it => !it.classList.contains('hide')).forEach((it, i) => it.classList.toggle('wide', i % 5 === 0 || (i === n - 1 && i % 5 % 2 === 1)));
      if (empty) empty.hidden = n > 0;
      if (count) count.textContent = `${n} photo${n === 1 ? '' : 's'} shown`;
    };
    $$('.chip[data-f]').forEach(c => c.addEventListener('click', () => {
      $$('.chip[data-f]').forEach(x => x.setAttribute('aria-pressed', x === c)); f = c.dataset.f; apply();
    }));
    $('[data-gsearch]')?.addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); apply(); });

    const lb = document.createElement('div');
    lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photo viewer');
    lb.innerHTML = '<span class="count"></span><button class="x" type="button" aria-label="Close viewer">×</button><button class="pv" type="button" aria-label="Previous photo">←</button><button class="nx" type="button" aria-label="Next photo">→</button><figure><img alt=""><figcaption></figcaption></figure>';
    document.body.append(lb);
    const img = $('img', lb), cap = $('figcaption', lb), cnt = $('.count', lb);
    let list = [], idx = 0, opener = null;
    const show = i => {
      idx = (i + list.length) % list.length; const it = list[idx];
      img.classList.remove('zoom'); img.src = it.dataset.full; img.alt = it.dataset.cap; cap.textContent = it.dataset.cap;
      cnt.textContent = `${idx + 1} / ${list.length}`;
    };
    const open = it => { opener = it; list = items.filter(x => !x.classList.contains('hide')); lb.classList.add('open'); document.body.classList.add('lock'); show(list.indexOf(it)); $('.x', lb).focus(); };
    const close = () => { lb.classList.remove('open'); document.body.classList.remove('lock'); opener?.focus(); };
    items.forEach(it => it.addEventListener('click', () => open(it)));
    $('.x', lb).onclick = close; $('.pv', lb).onclick = () => show(idx - 1); $('.nx', lb).onclick = () => show(idx + 1);
    img.addEventListener('click', () => img.classList.toggle('zoom'));
    lb.addEventListener('keydown', e => {
      if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1);
      if (e.key === 'Tab') { const b = $$('button', lb); if (e.shiftKey && document.activeElement === b[0]) { e.preventDefault(); b.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === b.at(-1)) { e.preventDefault(); b[0].focus(); } }
    });
    let sx = null;
    lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); sx = null; });
    apply();
  }

  /* ---------- before / after (only from config, never invented) ---------- */
  const slot = $('[data-compare-slot]');
  if (slot && (C.beforeAfter || []).length) {
    slot.innerHTML = C.beforeAfter.map((b, i) => `<figure style="margin:0 0 24px"><div class="cmp" style="--x:50%">
      <img src="${R + esc(b.before)}" alt="Before: ${esc(b.alt || b.title)}"><img class="after" src="${R + esc(b.after)}" alt="After: ${esc(b.alt || b.title)}">
      <span class="lbl b">Before</span><span class="lbl a">After</span><span class="handle" aria-hidden="true"></span>
      <input type="range" min="0" max="100" value="50" aria-label="Compare before and after for ${esc(b.title)}" id="cmp${i}"></div>
      <figcaption class="muted" style="margin-top:8px">${esc(b.title)} <button class="link" type="button" data-fs style="background:none;border:0;border-bottom:1px solid var(--gold);cursor:pointer;color:inherit">Full screen</button></figcaption></figure>`).join('');
    $$('.cmp', slot).forEach(c => { const r = $('input', c); r.addEventListener('input', () => c.style.setProperty('--x', r.value + '%')); });
    $$('[data-fs]', slot).forEach(b => b.addEventListener('click', () => { const c = b.closest('figure').querySelector('.cmp'); c.requestFullscreen?.().catch(() => {}); }));
  }

  /* ---------- testimonials (only genuine, from config) ---------- */
  const tw = $('[data-testimonials]');
  if (tw && (C.testimonials || []).length) {
    tw.className = 'posts';
    tw.innerHTML = C.testimonials.map(t => `<blockquote class="post" style="margin:0">${t.rating ? `<span class="meta" aria-label="${+t.rating} out of 5">${'★'.repeat(+t.rating)}</span>` : ''}<p style="font:500 1.35rem/1.4 var(--serif);color:var(--ink)">“${esc(t.text)}”</p><footer><b>${esc(t.name)}</b>${t.location ? ', ' + esc(t.location) : ''}${t.project ? `<br><small class="muted">${esc(t.project)}</small>` : ''}</footer></blockquote>`).join('');
  }

  /* ---------- ZIP codes and towns (data: nj-places.js, loaded only on pages that need it) ---------- */
  // 'format' not five digits, 'invalid' no such ZIP code, 'nj' New Jersey, 'outside' real but another state
  window.HB.zipStatus = v => {
    if (!/^\d{5}$/.test(v)) return 'format';
    const P = window.HB_PLACES;
    if (!P) return /^0[78]/.test(v) ? 'nj' : /^00[0-4]/.test(v) ? 'invalid' : 'outside';
    if (P.zips[v]) return 'nj';
    if (!P.bin) P.bin = atob(P.bits);
    return P.bin.charCodeAt(v >> 3) >> (v & 7) & 1 ? 'outside' : 'invalid';
  };
  const SHORT = { n: 'north', s: 'south', e: 'east', w: 'west', mt: 'mount', ft: 'fort', pt: 'point', st: 'saint', hts: 'heights', hgts: 'heights', pk: 'park', lk: 'lake', bch: 'beach', hbr: 'harbor', harbour: 'harbor', jct: 'junction', sq: 'square', twp: 'township', boro: 'borough' };
  const townKey = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/ (nj|new jersey)( usa?)?$/, '').split(' ').map(w => SHORT[w] || w).join(' ');
  const plain = k => k.replace(/^(city|township|borough|town|village) of /, '').replace(/ (township|borough|city|town|village)$/, '');
  const distance = (a, b) => { // edits between two words, a swapped pair counting as one
    const d = [...Array(a.length + 1)].map((_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  };
  // { name, counties } for a real New Jersey town, or { near } with the closest spelling
  const findTown = text => {
    const P = window.HB_PLACES, key = townKey(text);
    if (!P || !key) return {};
    const names = Object.keys(P.towns), hit = names.find(n => townKey(n) === key) || names.find(n => plain(townKey(n)) === plain(key));
    const county = P.counties.find(c => `${c} county`.toLowerCase() === key);
    if (county) return { county };
    if (hit) return { name: hit, counties: P.towns[hit].map(i => P.counties[i]) };
    let near = '', best = key.length > 7 ? 3 : 2;
    names.forEach(n => { const k = townKey(n); if (Math.abs(k.length - key.length) < best) { const d = distance(key, k); if (d < best) { best = d; near = n; } } });
    return { near };
  };

  /* ---------- service area check: is this a real New Jersey town or ZIP code? ---------- */
  const af = $('[data-area]');
  if (af) addEventListener('DOMContentLoaded', () => { if (window.HB_PLACES) $('#area-towns').innerHTML = Object.keys(window.HB_PLACES.towns).map(n => `<option value="${esc(n)}">`).join(''); });
  if (af) af.addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#area-q'), v = q.value.trim(), out = $('[data-area-out]');
    const say = (html, bad) => { out.hidden = false; out.classList.toggle('bad', !!bad); out.innerHTML = html; q.setAttribute('aria-invalid', !!bad); if (bad) q.focus(); };
    const cta = `<a href="${R}free-estimate">Request a free estimate</a> and we'll confirm availability for your exact location.`;
    if (!v) return say('Enter a town or ZIP code.', true);
    if (/^[\d\s-]+$/.test(v)) {
      const zip = v.replace(/^(\d{5})[\s-]*\d{4}$/, '$1'), st = window.HB.zipStatus(zip), city = window.HB_PLACES?.zips[zip];
      if (st === 'nj') return say(`<b>Yes, ${esc(zip)}${city ? ` (${esc(city)})` : ''} is in New Jersey,</b> where Hayat Builder works. ${cta}`);
      if (st === 'outside') return say(`<b>${esc(zip)} is outside New Jersey.</b> Hayat Builder serves New Jersey. If your project is in New Jersey, check the ZIP code or enter the town.`, true);
      return say(st === 'format' ? 'A ZIP code has 5 digits, like 07001.' : `<b>We can't find ZIP code ${esc(zip)}.</b> Check the five digits, or enter your town.`, true);
    }
    if (!window.HB_PLACES) return say(`Hayat Builder serves New Jersey. If ${esc(v)} is in New Jersey, ${cta.replace('Request', 'request')}`);
    const t = findTown(v);
    if (t.county) return say(`<b>Yes, ${esc(t.county)} County is in New Jersey,</b> where Hayat Builder works. ${cta}`);
    if (t.name) return say(`<b>Yes, ${esc(t.name)} is in New Jersey</b> (${esc(t.counties.join(', '))} ${t.counties.length > 1 ? 'counties' : 'County'}), where Hayat Builder works. ${cta}`);
    say(`<b>We don't recognise "${esc(v)}" as a New Jersey town.</b> ${t.near ? `Did you mean ${esc(t.near)}? Check the spelling` : 'Check the spelling'}, or enter your 5-digit ZIP code. If you're sure it's right, <a href="${R}contact">contact us</a> and we'll check for you.`, true);
  });

  /* ---------- quick answers helper (pre-written, not AI) ---------- */
  const hb = $('.helper-btn'), hp = $('#helper');
  if (hb && hp) {
    const log = $('.log', hp), qs = $('.qs', hp);
    const QA = [
      ['What services do you offer?', `New house construction, extensions, concrete driveways, sidewalk installation, and renovations & additions, for residential and commercial properties. <a href="${R}services">See all services</a>.`],
      ['Do you give free estimates?', `Yes, estimates are free and no-obligation. <a href="${R}free-estimate">Start the estimate builder</a> or call <a href="tel:+17326429879">(732) 642-9879</a>.`],
      ['How much will my project cost?', `Every project is different, so we don't publish prices. Request a free estimate and the team will assess your project. Any estimate is non-binding until a professional assessment.`],
      ['Where do you work?', `Hayat Builder serves New Jersey. <a href="${R}service-areas">Check your location</a>.`],
      ['Are you licensed and insured?', 'Yes. Hayat Builder LLC is licensed and insured and displays NJ License #13VH13817900.'],
      ['Can I book a consultation?', `Yes. <a href="${R}book-consultation">Request a consultation time</a> (Eastern Time). The team confirms every appointment.`],
      ['Structural or engineering question', 'Structural questions need a qualified professional to look at your property. Please call (732) 642-9879 or request a consultation; we can\'t give structural advice here.'],
      ['Talk to a person', 'Call <a href="tel:+17326429879">(732) 642-9879</a> or email <a href="mailto:info@hayatbuilderllc.com">info@hayatbuilderllc.com</a>.'],
    ];
    const say = (h, me) => { const d = document.createElement('div'); d.className = 'msg' + (me ? ' me' : ''); if (me) d.textContent = h; else d.innerHTML = h; log.append(d); log.scrollTop = log.scrollHeight; };
    qs.innerHTML = QA.map((q, i) => `<button type="button" data-q="${i}">${esc(q[0])}</button>`).join('');
    qs.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; const [q, a] = QA[+b.dataset.q]; say(q, true); say(a); });
    say('Hello! Choose a question below for a quick answer, or call (732) 642-9879 to talk to the team.');
    const set = o => { hp.classList.toggle('open', o); hb.setAttribute('aria-expanded', o); if (o) $('button', qs).focus(); };
    hb.addEventListener('click', () => set(!hp.classList.contains('open')));
    $('header button', hp).addEventListener('click', () => { set(false); hb.focus(); });
    hp.addEventListener('keydown', e => { if (e.key === 'Escape') { set(false); hb.focus(); } });
  }

  /* ---------- analytics: consent first, genuine events only ---------- */
  window.dataLayer = window.dataLayer || [];
  window.HB.track = (event, data = {}) => { window.dataLayer.push({ event, ...data }); if (window.gtag) window.gtag('event', event, data); if (window.fbq && event === 'generate_lead') window.fbq('track', 'Lead'); };
  document.addEventListener('click', e => { const a = e.target.closest('[data-track]'); if (a) window.HB.track(a.dataset.track, { page: location.pathname }); });
  const hasAnalytics = C.gaId || C.gtmId || C.metaPixelId;
  if (hasAnalytics) {
    let consent = null; try { consent = localStorage.getItem('hb_consent'); } catch (e) {}
    const load = () => {
      if (C.gtmId) { const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(C.gtmId); window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' }); document.head.append(s); }
      if (C.gaId) { const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.gaId); document.head.append(s); window.gtag = function () { window.dataLayer.push(arguments); }; window.gtag('js', new Date()); window.gtag('config', C.gaId); }
    };
    if (consent === 'yes') load();
    else if (consent !== 'no') {
      const b = document.createElement('div');
      b.className = 'notice'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Cookie consent');
      b.style.cssText = 'position:fixed;right:18px;bottom:80px;z-index:95;max-width:380px;background:var(--paper);box-shadow:var(--shadow)';
      b.innerHTML = `<b>Analytics cookies</b>We use analytics to understand how the site is used. <a href="${R}privacy-policy">Privacy Policy</a><div class="row" style="margin-top:10px"><button class="btn btn-dark" type="button" data-c="yes">Accept</button><button class="btn btn-ghost" type="button" data-c="no">Decline</button></div>`;
      document.body.append(b);
      b.addEventListener('click', e => { const c = e.target.dataset.c; if (!c) return; try { localStorage.setItem('hb_consent', c); } catch (er) {} if (c === 'yes') load(); b.remove(); });
    }
  }
})();
