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

  /* ---- header: hide on scroll down, show on scroll up ---- */
  const hdr = $('#hdr');
  if (hdr && !reduce) {
    let last = scrollY, tick = false;
    const check = () => {
      const y = scrollY, busy = hdr.querySelector('[aria-expanded="true"]') || hdr.matches(':hover, :focus-within') || document.body.classList.contains('lock');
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

  /* ---- under construction / finished slider ---- */
  $$('[data-cmp]').forEach(c => {
    const r = $('input', c), set = v => c.style.setProperty('--x', v + '%');
    let raf = 0, touched = false;
    const stop = () => { touched = true; cancelAnimationFrame(raf); };
    r.addEventListener('input', () => { stop(); set(r.value); });
    r.addEventListener('pointerdown', stop); r.addEventListener('keydown', stop);
    if (reduce || !('IntersectionObserver' in window)) return;
    // one sweep when it first comes into view, to show that it moves
    set(88); r.value = 88;
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return;
      io.disconnect(); if (touched) return;
      const t0 = performance.now(), D = 1900;
      const step = t => {
        const p = Math.min(1, Math.max(0, (t - t0) / D)), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
        const v = 88 - 50 * e; set(v); r.value = v;
        if (p < 1 && !touched) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: .45 });
    io.observe(c);
  });

  /* ---- service row: position marker on phones ---- */
  $$('.svcs.swipe').forEach(row => {
    const hint = row.nextElementSibling; if (!hint) return;
    row.addEventListener('scroll', () => hint.style.setProperty('--sx', row.scrollLeft / Math.max(1, row.scrollWidth - row.clientWidth)), { passive: true });
  });

  /* ---- floating buttons step aside while a form is on a small screen ---- */
  const forms = $$('form');
  let formIn = false;
  if (forms.length && 'IntersectionObserver' in window) {
    const seen = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
      formIn = seen.size > 0; document.body.classList.toggle('form-on', formIn); upd();
    }, { rootMargin: '-10% 0px -10% 0px' });
    forms.forEach(f => io.observe(f));
  }

  /* ---- phone action bar (call, WhatsApp, questions, estimate). Steps aside for forms. ---- */
  const skip = /(free-estimate|book-consultation|client-|admin)/.test(location.pathname);
  const call = $('.hdr .call'), ask = $('.helper-btn'), helper = $('#helper');
  let upd = () => {};
  if (!skip && call) {
    const R = window.HB_ROOT || '', num = (window.HB_CONFIG || {}).whatsapp;
    const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const bar = document.createElement('div');
    bar.className = 'mbar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Quick actions');
    bar.innerHTML = `<a href="${call.getAttribute('href')}" data-track="phone_click">${$('svg', call).outerHTML}Call</a>
      <a class="w" href="https://wa.me/${num}?text=${encodeURIComponent('Hello Hayat Builder, I would like to talk about a project.')}" target="_blank" rel="noopener" data-track="whatsapp_click">${ic('<path d="M3.5 20.5l1.3-4.3a8.5 8.5 0 1 1 3.2 3.1z"/><path d="M9.2 8c-1 2.6 3.9 7.7 6.800 6.700l.4-1.800-2-1-1 1c-1-.5-1.900-1.400-2.300-2.300l1-1-.9-2z"/>')}WhatsApp</a>
      <button type="button" aria-controls="helper">${ic('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>')}Questions</button>
      <a class="e" href="${$('#quote') ? '#quote' : R + 'free-estimate'}">Free Estimate</a>`;
    document.body.appendChild(bar); document.body.classList.add('has-bar');
    $('button', bar).addEventListener('click', e => { e.stopPropagation(); ask.click(); });
    upd = () => { bar.classList.toggle('show', !formIn); document.body.classList.toggle('mbar-on', !formIn); };
    upd();
  }
  /* tap outside the quick answers sheet to close it */
  if (helper && ask) document.addEventListener('click', e => { if (helper.classList.contains('open') && !helper.contains(e.target) && !ask.contains(e.target)) $('header button', helper).click(); });

  /* ---- small toast for copy actions ---- */
  const toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast);
  let tt;
  document.addEventListener('copy', () => { toast.textContent = 'Copied to clipboard'; toast.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('show'), 1800); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !/copy/i.test(b.textContent)) return;
    toast.textContent = 'Copied'; toast.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('show'), 1800);
  });
})();
