/* Hayat Builder LLC — motion & UX layer. No dependencies. Effects are skipped for reduced-motion users. */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  root.classList.add('mo');

  /* ---- images fade in when loaded ---- */
  if (!reduce) {
    $$('img').forEach(img => {
      if (img.complete) return;
      img.classList.add('lz');
      const done = () => img.classList.remove('lz');
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      setTimeout(done, 3000);
    });
  }

  /* ---- smooth page leave ---- */
  if (!reduce) {
    addEventListener('pageshow', e => { if (e.persisted) root.classList.remove('leaving'); });
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return;
      if (u.pathname === location.pathname && u.search === location.search) return;
      e.preventDefault();
      root.classList.add('leaving');
      setTimeout(() => { location.href = u.href; }, 240);
    });
  }

  /* ---- header: hide on scroll down, show on scroll up ---- */
  const hdr = $('#hdr');
  if (hdr && !reduce) {
    let last = scrollY, tick = false;
    const check = () => {
      const y = scrollY, busy = hdr.querySelector('[aria-expanded="true"]') || hdr.matches(':hover, :focus-within') || document.body.style.overflow === 'hidden';
      if (!busy) hdr.classList.toggle('hide', y > last + 4 && y > 420);
      if (y < last - 4 || y < 200) hdr.classList.remove('hide');
      last = y; tick = false;
    };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(check); } }, { passive: true });
  }

  /* ---- card spotlight (pointer position) ---- */
  if (fine && !reduce) {
    $$('.svc, .pcard, .it').forEach(card => {
      const s = document.createElement('i'); s.className = 'spot'; s.setAttribute('aria-hidden', 'true'); card.appendChild(s);
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });

    /* magnetic buttons */
    $$('.btn, .hdr .call').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * .18, y = (e.clientY - r.top - r.height / 2) * .28;
        b.style.translate = `${x}px ${y}px`;
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });

    /* hero image drifts with the pointer */
    const hero = $('[data-parallax]');
    if (hero) {
      const img = $('img', hero);
      hero.addEventListener('pointermove', e => {
        const r = hero.getBoundingClientRect();
        img && img.style.setProperty('--hx', ((e.clientX - r.left) / r.width - .5) * -22);
        img && img.style.setProperty('--hy', ((e.clientY - r.top) / r.height - .5) * -14);
      });
      hero.addEventListener('pointerleave', () => { if (img) { img.style.setProperty('--hx', 0); img.style.setProperty('--hy', 0); } });
    }
  }

  /* ---- button ripple ---- */
  if (!reduce) {
    document.addEventListener('pointerdown', e => {
      const b = e.target.closest('.btn'); if (!b) return;
      const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
      const s = document.createElement('span'); s.className = 'ripple';
      s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      b.appendChild(s); setTimeout(() => s.remove(), 750);
    });
  }

  /* ---- stagger reveals for siblings that have no delay yet ---- */
  $$('.rv').forEach(el => {
    if (el.style.transitionDelay) return;
    const sibs = [...el.parentElement.children].filter(c => c.classList.contains('rv'));
    const i = sibs.indexOf(el);
    if (sibs.length > 1 && i > 0) el.style.transitionDelay = Math.min(i, 6) * 0.08 + 's';
  });

  /* ---- mobile action bar (call + estimate) ---- */
  const skip = /(free-estimate|book-consultation|contact|client-|admin|404)/.test(location.pathname);
  const call = $('.hdr .call');
  if (!skip && call) {
    const R = window.HB_ROOT || '';
    const bar = document.createElement('div');
    bar.className = 'mbar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Quick actions');
    bar.innerHTML = `<a class="c" href="${call.getAttribute('href')}">Call us</a><a class="e" href="${R}free-estimate.html">Get a Free Estimate</a>`;
    document.body.appendChild(bar);
    const ftr = $('.ftr');
    let footerIn = false;
    if (ftr && 'IntersectionObserver' in window) new IntersectionObserver(es => { footerIn = es[0].isIntersecting; upd(); }).observe(ftr);
    const upd = () => {
      const on = scrollY > 360 && !footerIn;
      bar.classList.toggle('show', on); document.body.classList.toggle('mbar-on', on && matchMedia('(max-width:820px)').matches);
    };
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  }

  /* ---- small toast for copy actions ---- */
  const toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast);
  let tt;
  document.addEventListener('copy', () => { toast.textContent = 'Copied to clipboard'; toast.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('show'), 1800); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !/copy/i.test(b.textContent)) return;
    toast.textContent = 'Copied'; toast.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('show'), 1800);
  });
})();
