/* Estimate builder, consultation booking and quick contact.
   Submitting opens WhatsApp to HB_CONFIG.whatsapp with the details already written. The visitor
   still presses send there, so the page never claims a WhatsApp message was delivered.
   The same request is also saved through HB_CONFIG.formEndpoint, in the background: if that fails,
   WhatsApp still works and nothing gets in the visitor's way. */
(() => {
  const { $, $$, esc, C, R, zipStatus } = window.HB;
  const MAX_FILES = 5, MAX_MB = 10, TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

  const ref = prefix => {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const rnd = (crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.random() * 1e9) % 46656;
    return `${prefix}-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${rnd.toString(36).toUpperCase().padStart(3, '0')}`;
  };
  const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const isPhone = v => v.replace(/\D/g, '').length >= 10;
  const spam = form => $('.hp', form)?.value;

  /* Saves the request. keepalive lets it finish even when WhatsApp takes over the screen.
     Returns 'saved', 'taken' (the time was just booked) or 'failed'; files are how many reached storage. */
  async function store(kind, reference, fields, files) {
    const body = JSON.stringify({ kind, reference, ...fields, files: files.map(f => ({ name: f.name, type: f.type, size: f.size })) });
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = await fetch(C.formEndpoint, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } });
        if (r.status === 409) return { state: 'taken' };
        if (r.ok) {
          const { uploads = [] } = await r.json();
          const sent = await Promise.all(files.map(async (f, i) => {
            try { return !!uploads[i] && (await fetch(uploads[i], { method: 'PUT', body: f, headers: { 'content-type': f.type } })).ok; } catch (e) { return false; }
          }));
          return { state: 'saved', files: sent.filter(Boolean).length };
        }
        if (r.status < 500) break; // refused, so asking again will not help
      } catch (e) {}
      if (attempt < 3) await new Promise(ok => setTimeout(ok, attempt * 1200));
    }
    return { state: 'failed' };
  }

  /* Shared submit: opens WhatsApp with the details written, and saves the request at the same time. */
  async function submit({ kind, reference, fields, files = [], out, summary, onSaved }) {
    const text = `*${kind}*\nRef: ${reference}\n\n${summary}${files.length ? `\n\nI have ${files.length} photo(s) or plan(s) to share.` : ''}`;
    const wa = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(text)}`;
    const saving = C.formEndpoint ? store(kind, reference, fields, files) : null;
    // Must run inside the click, or browsers block the new tab. If it is blocked anyway, use this tab.
    window.HB.track('whatsapp_open', { form: kind });
    const w = window.open(wa, '_blank');
    if (w) { try { w.opener = null; } catch (e) {} } else location.href = wa;
    // The visitor has to press send in WhatsApp, so do not claim it was delivered.
    const subject = encodeURIComponent(`${kind} ${reference}`);
    const body = encodeURIComponent(summary + (files.length ? `\n\nI have ${files.length} file(s) to share and will attach them to this email.` : ''));
    out.innerHTML = `<div class="status" role="status"><p><b>One last step: press send in WhatsApp.</b> We opened a chat with Hayat Builder and wrote your details for you. Your reference is <b>${esc(reference)}</b>.</p>
      <p data-saved>${files.length ? (saving ? 'Uploading your files. Please keep this page open.' : 'WhatsApp links cannot carry files, so please attach your photos or plans in the chat.') : ''}</p>
      <div class="row"><a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">Open WhatsApp again</a><a class="btn btn-ghost" href="mailto:info@hayatbuilderllc.com?subject=${subject}&body=${body}">Send by email instead</a><button class="btn btn-ghost" type="button" data-copy>Copy details</button></div>
      <p class="muted" style="margin:12px 0 0;font-size:.88rem">No WhatsApp? Call (732) 642-9879.</p></div>`;
    $('[data-copy]', out).onclick = e => navigator.clipboard?.writeText(text).then(() => e.target.textContent = 'Copied', () => e.target.textContent = 'Copy not allowed here');
    if (!saving) return;
    const { state, files: sent } = await saving, note = $('[data-saved]', out);
    if (state === 'saved') { window.HB.track('generate_lead', { form: kind }); onSaved && onSaved(); }
    if (!note) return;
    if (state === 'taken') note.innerHTML = '<b>That time was just taken.</b> Please choose another time, or ask for one in the chat.';
    else if (state === 'saved') note.textContent = 'Hayat Builder has also received a copy of your request.' + (!files.length ? '' : sent === files.length ? ` Your ${files.length === 1 ? 'file is' : `${files.length} files are`} included.` : ' Some files did not upload, so please attach them in the chat.');
    else note.textContent = files.length ? 'Your files could not be uploaded, so please attach them in the chat.' : '';
  }
  window.HB.submit = submit;

  const setErr = (el, msg) => {
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    let e = el.parentElement.querySelector('.err');
    if (!e) { e = document.createElement('p'); e.className = 'err'; e.id = el.id + '-err'; el.insertAdjacentElement('afterend', e); el.setAttribute('aria-describedby', e.id); }
    e.textContent = msg || '';
    return !msg;
  };
  const checkField = el => {
    const v = el.value.trim();
    if (el.required && !v) return setErr(el, 'This field is required.');
    if (el.type === 'email' && v && !isEmail(v)) return setErr(el, 'Enter a valid email address, like name@example.com.');
    if (el.type === 'tel' && v && !isPhone(v)) return setErr(el, 'Enter a phone number with at least 10 digits.');
    if (el.name === 'zip' && v) {
      const zip = v.replace(/^(\d{5})[\s-]*\d{4}$/, '$1'), st = zipStatus(zip); // autofill may add the +4 part
      if (zip !== el.value) el.value = zip;
      if (st === 'format') return setErr(el, 'Enter a 5-digit ZIP code.');
      if (st === 'invalid') return setErr(el, `We can't find ZIP code ${zip}. Check the five digits.`);
    }
    if (el.minLength > 0 && v && v.length < el.minLength) return setErr(el, `Please add a little more detail (at least ${el.minLength} characters).`);
    return setErr(el, '');
  };
  // validate on blur, clear on input
  $$('form input:not([type=radio]):not([type=checkbox]):not([type=file]):not(.hp), form textarea, form select').forEach(el => {
    el.addEventListener('blur', () => { if (el.value) checkField(el); });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') checkField(el); });
  });

  /* ================= Estimate wizard ================= */
  const wz = $('[data-wizard]');
  if (wz) {
    const steps = $$('.step', wz).filter(s => !s.hasAttribute('data-done')), done = $('[data-done]', wz);
    const back = $('[data-back]', wz), next = $('[data-next]', wz), barI = $('.bar i', wz);
    let i = 0, files = [];
    const KEY = 'hb_estimate_draft';
    // restore draft (not files) and preselect service from URL
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      Object.entries(d).forEach(([k, v]) => { const els = $$(`[name="${k}"]`, wz); els.forEach(el => { if (el.type === 'radio') el.checked = el.value === v; else if (el.type !== 'file' && el.type !== 'checkbox') el.value = v; }); });
    } catch (e) {}
    const want = new URLSearchParams(location.search).get('service');
    if (want) { const r = $(`input[data-slug="${CSS.escape(want)}"]`, wz); if (r) r.checked = true; }
    const save = () => { try { const o = {}; new FormData(wz).forEach((v, k) => { if (typeof v === 'string' && !['consent', 'company_website'].includes(k)) o[k] = v; }); localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
    wz.addEventListener('change', save); wz.addEventListener('input', save);

    const show = (n, init) => {
      i = n; steps.forEach((s, k) => s.classList.toggle('on', k === i));
      $('[data-sn]', wz).textContent = i + 1; $('[data-st]', wz).textContent = steps[i].dataset.title;
      barI.style.setProperty('--p', (i + 1) / steps.length); wz.querySelector('.bar').style.setProperty('--p', (i + 1) / steps.length);
      barI.style.transform = `scaleX(${(i + 1) / steps.length})`;
      back.style.visibility = i ? 'visible' : 'hidden';
      next.innerHTML = i === steps.length - 1 ? 'Send on WhatsApp <span class="ar" aria-hidden="true">→</span>' : 'Next <span class="ar" aria-hidden="true">→</span>';
      if (i === steps.length - 1) review();
      if (!init) { const h = $('h2', steps[i]); h.tabIndex = -1; h.focus({ preventScroll: true }); wz.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    };
    const valid = () => {
      const s = steps[i], err = $('[data-err]', s); err.textContent = '';
      const radios = $$('input[type=radio][required]', s);
      if (radios.length && !radios.some(r => r.checked) && !$$('input[type=radio]', s).some(r => r.checked)) { err.textContent = 'Please choose one option to continue.'; return false; }
      let ok = true;
      $$('input:not([type=radio]):not([type=checkbox]):not([type=file]):not(.hp), textarea', s).forEach(el => { if (!checkField(el)) ok = false; });
      const zip = $('[name=zip]', s);
      if (ok && zip && zipStatus(zip.value) === 'outside' && zip.dataset.warned !== zip.value) { zip.dataset.warned = zip.value; err.textContent = `${zip.value} is outside New Jersey, the area Hayat Builder serves. Correct it, or press Next again if you still want to ask.`; zip.focus(); return false; }
      const cb = $('input[type=checkbox][required]', s);
      if (cb && !cb.checked) { err.textContent = 'Please agree to the Privacy Policy so we can respond to your request.'; ok = false; }
      if (!ok) $('[aria-invalid=true]', s)?.focus();
      return ok;
    };
    const val = n => { const el = $$(`[name="${n}"]`, wz); const r = el.find(e => e.type === 'radio' && e.checked); return r ? r.value : (el[0] && el[0].type !== 'radio' ? el[0].value.trim() : ''); };
    const rows = () => [['Service', val('service')], ['Property', val('property')], ['Location', val('location')], ['ZIP code', val('zip')], ['Project size', [val('size'), val('area')].filter(Boolean).join(', ')], ['Budget preference', val('budget')], ['Timeline', val('timeline')], ['Files', files.map(f => f.name).join(', ') || 'None'], ['Requirements', val('details')], ['Name', val('name')], ['Phone', val('phone')], ['Email', val('email')]];
    const review = () => { $('[data-review]', wz).innerHTML = rows().map(([k, v]) => `<dt>${k}</dt><dd>${esc(v || '—')}</dd>`).join(''); };

    // files
    const fin = $('#e-files'), fl = $('[data-files]');
    const drawFiles = () => { fl.innerHTML = files.map((f, k) => `<li><span>${esc(f.name)} (${(f.size / 1048576).toFixed(1)} MB)</span><button type="button" data-rm="${k}" aria-label="Remove ${esc(f.name)}">Remove</button></li>`).join(''); };
    fin.addEventListener('change', () => {
      const err = $('[data-err]', fin.closest('.step')); const msgs = [];
      [...fin.files].forEach(f => {
        if (!TYPES.includes(f.type)) msgs.push(`${f.name}: only JPG, PNG, WebP or PDF files are accepted.`);
        else if (f.size > MAX_MB * 1048576) msgs.push(`${f.name} is larger than ${MAX_MB} MB.`);
        else if (files.length >= MAX_FILES) msgs.push(`You can add up to ${MAX_FILES} files.`);
        else files.push(f);
      });
      err.textContent = [...new Set(msgs)].join(' '); fin.value = ''; drawFiles();
    });
    fl.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { files.splice(+b.dataset.rm, 1); drawFiles(); } });

    back.addEventListener('click', () => i && show(i - 1));
    next.addEventListener('click', async () => {
      if (!valid()) return;
      if (i < steps.length - 1) return show(i + 1);
      if (spam(wz)) return;
      const reference = ref('HB-EST');
      const summary = rows().map(([k, v]) => `${k}: ${v || '-'}`).join('\n') + '\n\nBudget is a client preference, not a quote.';
      steps.forEach(s => s.classList.remove('on')); done.classList.add('on');
      wz.querySelector('.nav').hidden = true;
      done.innerHTML = `<h2 class="h3">Request reference</h2><p>Please keep this reference: <span class="ref">${reference}</span></p><div data-out></div>`;
      done.focus();
      const fields = { service: val('service'), property: val('property'), location: val('location'), zip: val('zip'), size: [val('size'), val('area')].filter(Boolean).join(', '), budget: val('budget'), timeline: val('timeline'), details: val('details'), name: val('name'), phone: val('phone'), email: val('email'), consent: true };
      await submit({ kind: 'Estimate request', reference, fields, files, out: $('[data-out]', done), summary, onSaved: () => { try { localStorage.removeItem(KEY); } catch (e) {} } });
    });
    // tapping a choice moves on by itself; keyboard users still press Next
    wz.addEventListener('click', e => {
      const o = e.target.closest('.opt input'); if (!o || !e.detail || !matchMedia('(pointer: coarse)').matches) return;
      const from = i; if ($('.f', steps[i])) return; // this step has more to fill in
      setTimeout(() => { if (i === from && o.checked) next.click(); }, 320);
    });
    show(0, true);
  }

  /* ================= Booking ================= */
  const bk = $('[data-booking]');
  if (bk) {
    const { TZ, slotMinutes, hoursOn, closedFor, first, last, slots: slotsOn, open: isOpen, moment } = window.HB_HOURS(C.consultationHours);
    // Times with a confirmed appointment. Without them the calendar still works: Hayat Builder confirms every time anyway.
    let taken = [];
    const isTaken = (d, t) => { const from = +moment(d, t), to = from + slotMinutes * 60e3; return taken.some(([a, b]) => from < b && to > a); };
    if (C.formEndpoint) fetch(C.formEndpoint).then(r => r.ok ? r.json() : { taken: [] }).then(d => {
      taken = d.taken.map(x => x.map(v => +new Date(v)));
      if (picked && slot != null && isTaken(picked, slot)) slot = null;
      if (taken.length) { drawCal(); drawSlots(); }
    }).catch(() => {});
    let view = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1)), picked = null, slot = null;
    const fmtDay = d => d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const fmtTime = m => { const h = Math.floor(m / 60), mm = m % 60; return `${(h % 12) || 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
    const cal = $('[data-cal]'), days = $('.days', cal), slots = $('.slots', bk);
    const lt = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (lt && lt !== TZ) $('[data-localtz]').textContent = `Your device is set to ${lt}; please convert if needed.`;
    const drawCal = () => {
      $('[data-mt]', cal).textContent = view.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
      const y = view.getUTCFullYear(), m = view.getUTCMonth(), start = new Date(Date.UTC(y, m, 1)).getUTCDay(), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const shut = [];
      let h = '<span></span>'.repeat(start);
      for (let d = 1; d <= n; d++) {
        const dt = new Date(Date.UTC(y, m, d)), inRange = dt >= first && dt <= last, why = inRange && hoursOn(dt) ? closedFor(dt) : '';
        const full = isOpen(dt) && slotsOn(dt).every(t => isTaken(dt, t)), ok = isOpen(dt) && !full;
        if (why) shut.push(`${dt.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })} (${why})`);
        h += `<button type="button" data-d="${dt.toISOString().slice(0, 10)}" ${ok ? '' : 'disabled'} aria-pressed="${!!(picked && +picked === +dt)}" aria-label="${fmtDay(dt)}${ok ? '' : esc(why && why !== 'unavailable' ? `, closed: ${why}` : ', unavailable')}">${d}</button>`;
      }
      days.innerHTML = h;
      $('[data-closed]', cal).textContent = shut.length ? `No appointments: ${shut.join(', ')}.` : '';
      $('[data-m="-1"]', cal).disabled = view <= new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1));
      $('[data-m="1"]', cal).disabled = new Date(Date.UTC(y, m + 1, 1)) > last;
    };
    const drawSlots = () => {
      if (!picked) { slots.innerHTML = ''; return; }
      $('[data-sel]', bk).textContent = fmtDay(picked);
      let h = '';
      slotsOn(picked).forEach(t => { const gone = isTaken(picked, t); h += `<button type="button" data-t="${t}" ${gone ? 'disabled' : ''} aria-pressed="${slot === t}">${fmtTime(t)} ET${gone ? ' (booked)' : ''}</button>`; });
      slots.innerHTML = h;
    };
    $$('[data-m]', cal).forEach(b => b.addEventListener('click', () => { view.setUTCMonth(view.getUTCMonth() + +b.dataset.m); drawCal(); if (b.disabled) $('[data-m]:not(:disabled)', cal)?.focus(); }));
    days.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b || b.disabled) return; picked = new Date(b.dataset.d + 'T00:00:00Z'); slot = null; drawCal(); drawSlots(); slots.querySelector('button')?.focus(); });
    slots.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; slot = +b.dataset.t; drawSlots(); slots.querySelector(`[data-t="${slot}"]`).focus(); });
    drawCal();
    bk.addEventListener('submit', async e => {
      e.preventDefault();
      const out = $('[data-out]', bk); out.innerHTML = '';
      let ok = true; const problems = [];
      const type = $('input[name=ctype]:checked', bk);
      if (!type) problems.push('choose a consultation type');
      if (!picked || slot == null) problems.push('choose a date and time');
      $$('input:not([type=radio]):not([type=checkbox]):not(.hp), textarea', bk).forEach(el => { if (!checkField(el)) ok = false; });
      if (!$('#b-consent').checked) problems.push('agree to the Privacy Policy');
      if (!ok) problems.push('complete the highlighted fields');
      if (problems.length) { out.innerHTML = `<div class="status bad" role="alert">Please ${problems.join(', ')}.</div>`; return; }
      if (spam(bk)) return;
      const reference = ref('HB-BKG');
      const when = `${fmtDay(picked)} at ${fmtTime(slot)} Eastern Time`;
      const f = n => $(`[name=${n}]`, bk).value.trim();
      const fields = { type: type.value, date: picked.toISOString().slice(0, 10), minutes: slot, consent: true, name: f('name'), phone: f('phone'), email: f('email'), zip: f('zip'), details: f('details') };
      const summary = `Consultation request (time to be confirmed)\nType: ${type.value}\nPreferred time: ${when}\nName: ${fields.name}\nPhone: ${fields.phone}\nEmail: ${fields.email}\nZIP: ${fields.zip || '-'}\nDetails: ${fields.details || '-'}`;
      await submit({ kind: 'Consultation request', reference, fields, out, summary });
    });
  }

  /* ================= Quick contact ================= */
  const qf = $('[data-quick]');
  if (qf) qf.addEventListener('submit', async e => {
    e.preventDefault();
    const out = $('[data-out]', qf), consent = $('[name=consent]', qf); let ok = true;
    out.innerHTML = '';
    $$('input:not([type=checkbox]):not(.hp), textarea, select', qf).forEach(el => { if (!checkField(el)) ok = false; });
    if (!ok) { $('[aria-invalid=true]', qf).focus(); return; }
    if (consent && !consent.checked) { out.innerHTML = '<div class="status bad" role="alert">Please agree to the Privacy Policy so we can reply.</div>'; consent.focus(); return; }
    if (spam(qf)) return;
    const labels = { name: 'Name', phone: 'Phone', email: 'Email', service: 'Service', location: 'Town', message: 'Project details' };
    const fields = {};
    Object.keys(labels).forEach(n => { const el = $(`[name=${n}]`, qf); if (el) fields[n] = el.value.trim(); });
    if (consent) fields.consent = true;
    const reference = ref('HB-MSG');
    const summary = Object.entries(fields).filter(([k, v]) => v && labels[k]).map(([k, v]) => `${labels[k]}: ${v}`).join('\n');
    await submit({ kind: qf.dataset.kind || 'Website enquiry', reference, fields, out, summary });
  });
})();
