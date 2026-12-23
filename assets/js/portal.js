/* Client login, client dashboard and admin panel.
   The client portal is not built yet: without HB_CONFIG.supabaseUrl it is a labelled preview.
   The admin panel reads and changes enquiries and bookings through /api/admin-data, after sign-in. */
(() => {
  const { $, $$, esc, C, R } = window.HB;
  const live = !!(C.supabaseUrl && C.supabaseAnonKey);
  const SB_SRC = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  let sb = null;
  const client = () => sb ? Promise.resolve(sb) : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = SB_SRC;
    s.onload = () => { sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey); ok(sb); }; s.onerror = no; document.head.append(s);
  });

  /* ---------- show password ---------- */
  $$('[data-showpw]').forEach(box => box.addEventListener('change', () => {
    $$('input[autocomplete$="password"]', box.form).forEach(i => { i.type = box.checked ? 'text' : 'password'; });
  }));

  /* ---------- login ---------- */
  const lf = $('[data-login]');
  if (lf) {
    const out = $('[data-out]', lf);
    if (live) $('[data-auth-off]').hidden = true;
    lf.addEventListener('submit', async e => {
      e.preventDefault();
      const email = $('#l-email').value.trim(), pass = $('#l-pass').value;
      if (!email || !pass) { out.innerHTML = '<div class="status bad" role="alert">Enter your email and password.</div>'; return; }
      if (!live) { out.innerHTML = `<div class="status bad" role="alert">Sign-in is not available yet because the client portal has not been connected. Please call ${C.phone} for project updates.</div>`; return; }
      out.innerHTML = '<div class="status">Signing in…</div>';
      try {
        const c = await client(); const { error } = await c.auth.signInWithPassword({ email, password: pass });
        if (error) throw error;
        const { data: prof } = await c.from('profiles').select('role').single();
        location.href = R + (prof && ['admin', 'staff'].includes(prof.role) ? 'admin' : 'client-dashboard');
      } catch (err) { out.innerHTML = '<div class="status bad" role="alert">That email and password combination did not work. Check them and try again, or reset your password.</div>'; }
    });
    $('[data-reset]').addEventListener('click', async () => {
      const email = $('#l-email').value.trim();
      if (!live) { out.innerHTML = '<div class="status bad" role="alert">Password reset will work once the client portal is connected.</div>'; return; }
      if (!email) { out.innerHTML = '<div class="status bad" role="alert">Enter your email above first.</div>'; $('#l-email').focus(); return; }
      const c = await client(); await c.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/client-login' });
      out.innerHTML = '<div class="status">If an account exists for that email, a reset link is on its way.</div>';
    });
  }

  /* ---------- client dashboard ---------- */
  const portal = $('[data-portal]');
  if (portal) {
    $('[data-signout]').addEventListener('click', async () => { if (live) { const c = await client(); await c.auth.signOut(); } location.href = R + 'client-login'; });
    $$('[data-demo-form]').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); $('[data-out]', f).innerHTML = '<div class="status bad">This is a preview. Messages are not sent.</div>'; }));
    if (live) (async () => {
      const c = await client(); const { data: { session } } = await c.auth.getSession();
      if (!session) { location.href = R + 'client-login'; return; }
      $('[data-demo]').hidden = true;
      // RLS returns only projects this client is a member of.
      const { data: prof } = await c.from('profiles').select('full_name').single();
      const { data: projects } = await c.from('projects').select('id,title,stage,progress').limit(1);
      if (prof) $('[data-cname]').textContent = prof.full_name || 'there';
      const p = projects && projects[0];
      if (p) { $('[data-pname]').textContent = p.title; $('[data-pstage]').textContent = p.stage; $('[data-ppct]').textContent = p.progress + '%'; $('[data-pbar]').style.width = p.progress + '%'; }
      else portal.innerHTML = '<div class="panel"><h3>No project yet</h3><p>Your project will appear here once Hayat Builder links it to your account.</p></div>';
    })();
  }

  /* ---------- admin ---------- */
  const tabs = $$('[data-tab]');
  if (tabs.length) {
    const show = id => { tabs.forEach(t => t.classList.toggle('cur', t.dataset.tab === id)); $$('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== id); };
    tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.tab)));
    $$('[data-goto]').forEach(b => b.addEventListener('click', () => { show(b.dataset.goto); if (b.dataset.goto === 'password') $('#p-cur').focus(); }));

    // Result of a password change (api/admin-password.js sends the browser back with ?password=...).
    const result = new URLSearchParams(location.search).get('password');
    const text = {
      changed: 'Your password is changed. Use the new one next time you sign in.',
      wrong: 'The current password is not right. Nothing was changed.',
      short: 'The new password needs at least 10 characters. Nothing was changed.',
      weak: 'That password is too easy to guess. Mix letters and numbers, and leave out your username and the old password. Nothing was changed.',
      mismatch: 'The two new passwords are different. Nothing was changed.',
      same: 'The new password is the same as the current one. Choose a different one.',
      wait: 'Too many attempts. Wait 15 minutes, then try again.',
      failed: 'The password could not be saved. Nothing was changed. Please try again.',
    }[result];
    if (text) {
      show('password');
      $('[data-pwmsg]').innerHTML = `<div class="status${result === 'changed' ? '' : ' bad'}" style="margin-top:0">${text}</div>`;
      history.replaceState(null, '', location.pathname);
    }

    /* ----- enquiries and bookings ----- */
    const api = async body => {
      const r = await fetch('/api/admin-data', body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status === 401) { location.href = '/admin-portal'; throw new Error('signin'); }
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'failed');
      return d;
    };
    const at = (v, o) => new Date(v).toLocaleString('en-US', { timeZone: 'America/New_York', ...o });
    const day = v => at(v, { month: 'short', day: 'numeric', year: 'numeric' });
    const time = v => at(v, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
    const phone = v => { const d = v.replace(/\D/g, ''); return d.length === 10 ? '1' + d : d; };
    const kinds = { estimate: 'Estimate request', message: 'Message' };

    // One searchable list. Each row opens to show everything the customer sent.
    const board = ({ key, table, statuses, columns, details, exported }) => {
      const root = $(`[data-board="${key}"]`), body = $('[data-rows]', root), q = $('[data-q]', root), filter = $('[data-filter]', root), say = t => { $('[data-say]', root).textContent = t; };
      let rows = [], open = null, ready = false;
      filter.innerHTML += statuses.map(s => `<option>${s}</option>`).join('');
      const more = r => `<tr data-more><td colspan="${columns.length + 3}">
        <div class="row" style="margin-bottom:14px"><a class="btn btn-dark" href="tel:+${phone(r.phone)}">Call</a><a class="btn btn-wa" href="https://wa.me/${phone(r.phone)}" target="_blank" rel="noopener">WhatsApp</a>${r.email ? `<a class="btn btn-ghost" href="mailto:${esc(encodeURIComponent(r.email))}">Email</a>` : ''}</div>
        <dl class="review">${[['Reference', r.reference], ['Phone', r.phone], ['Email', r.email], ...details(r), ['Received', time(r.created_at)]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(v)}</dd>`).join('')}</dl>
        ${r.files?.length ? '<div data-files class="muted" style="margin-top:14px">Loading files…</div>' : ''}
        <div class="f" style="margin-top:16px"><label for="n-${r.id}">Your notes (customers never see these)</label><textarea id="n-${r.id}" data-notes rows="3" maxlength="5000">${esc(r.notes)}</textarea></div>
        <div class="row" style="margin-top:12px"><button class="btn btn-dark" type="button" data-save>Save notes</button><button class="btn btn-ghost" type="button" data-remove>Delete</button></div></td></tr>`;
      const draw = () => {
        const s = q.value.trim().toLowerCase(), f = filter.value;
        const seen = rows.filter(r => (!f || r.status === f) && (!s || [r.reference, r.name, r.phone, r.email, r.service, r.consultation_type].join(' ').toLowerCase().includes(s)));
        body.innerHTML = seen.map(r => `<tr data-id="${r.id}"><td><b>${esc(r.name)}</b></td>${columns.map(c => `<td>${esc(c(r))}</td>`).join('')}<td><label class="sr" for="s-${r.id}">Status for ${esc(r.name)}</label><select id="s-${r.id}" data-status style="min-height:44px">${statuses.map(x => `<option${x === r.status ? ' selected' : ''}>${x}</option>`).join('')}</select></td><td><button class="btn btn-ghost" type="button" data-open aria-expanded="${r.id === open}">${r.id === open ? 'Close' : 'Open'}</button></td></tr>${r.id === open ? more(r) : ''}`).join('')
          || `<tr><td colspan="${columns.length + 3}">${!ready ? 'Not loaded.' : rows.length ? 'Nothing matches this search.' : 'Nothing here yet.'}</td></tr>`;
      };
      const showFiles = async r => {
        try {
          const { files } = await api({ action: 'files', id: r.id }), box = open === r.id && $('[data-files]', body);
          if (box) box.innerHTML = '<b>Files:</b> ' + files.map(f => f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a>` : `${esc(f.name)} (did not arrive)`).join(', ');
        } catch (e) { const box = open === r.id && $('[data-files]', body); if (box) box.textContent = 'The files could not be loaded. Close and open this again.'; }
      };
      const rowOf = el => { const tr = el.closest('tr'); return rows.find(r => r.id === (tr.dataset.id || tr.previousElementSibling.dataset.id)); };
      body.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b) return;
        const r = rowOf(b);
        if (b.matches('[data-open]')) {
          open = open === r.id ? null : r.id; draw(); $(`[data-id="${r.id}"] [data-open]`, body).focus();
          if (open && r.files?.length) showFiles(r);
        } else if (b.matches('[data-save]')) {
          const notes = $('[data-notes]', body).value; b.disabled = true;
          try { await api({ action: 'update', table, id: r.id, notes }); r.notes = notes; say(`Notes saved for ${r.name}.`); } catch (err) { say('The notes could not be saved. Try again.'); }
          b.disabled = false;
        } else if (b.matches('[data-remove]')) {
          if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete for good'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Delete'; }, 5000); return; }
          b.disabled = true;
          try { await api({ action: 'remove', table, id: r.id }); rows = rows.filter(x => x !== r); open = null; draw(); overview(); say(`${r.name} was deleted.`); } catch (err) { b.disabled = false; say('This could not be deleted. Try again.'); }
        }
      });
      body.addEventListener('change', async e => {
        const sel = e.target.closest('[data-status]'); if (!sel) return;
        const r = rowOf(sel), status = sel.value; sel.disabled = true;
        try { await api({ action: 'update', table, id: r.id, status }); r.status = status; say(`Saved: ${r.name} is now ${status}.`); overview(); }
        catch (err) { sel.value = r.status; say(err.message === 'taken' ? 'You already have a confirmed booking at that time, so this one was not confirmed.' : 'The status could not be saved. Try again.'); }
        sel.disabled = false;
      });
      q.addEventListener('input', draw); filter.addEventListener('change', draw);
      $('[data-export]', root).addEventListener('click', e => {
        if (!rows.length) return say('There is nothing to copy yet.');
        // A leading = + - @ would run as a formula in Excel, so it is made plain text.
        const cell = v => `"${String(v ?? '').replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`;
        const csv = [exported.map(([h]) => cell(h)), ...rows.map(r => exported.map(([, get]) => cell(get(r))))].map(l => l.join(',')).join('\n');
        navigator.clipboard?.writeText(csv).then(() => say('Copied. You can paste it into Excel or Google Sheets.'), () => say('Copying is blocked in this browser.'));
      });
      draw();
      return { load(list) { rows = list; ready = true; draw(); }, count: s => rows.filter(r => !s || r.status === s).length };
    };

    const STATUSES = ['New enquiry', 'Contacted', 'Consultation scheduled', 'Estimate in progress', 'Estimate sent', 'Approved', 'Project in progress', 'Completed', 'Closed'];
    const common = [['Reference', r => r.reference], ['Name', r => r.name], ['Phone', r => r.phone], ['Email', r => r.email]];
    const leads = board({ key: 'leads', table: 'enquiries', statuses: STATUSES, columns: [r => r.service || kinds[r.kind], r => day(r.created_at)],
      details: r => [['Type', kinds[r.kind]], ['Service', r.service], ['Property', r.property_type], ['Location', r.location], ['ZIP code', r.zip], ['Project size', r.size], ['Budget', r.budget], ['Timeline', r.timeline], ['Message', r.message]],
      exported: [...common, ['Type', r => kinds[r.kind]], ['Service', r => r.service], ['Location', r => r.location], ['ZIP', r => r.zip], ['Budget', r => r.budget], ['Message', r => r.message], ['Received', r => day(r.created_at)], ['Status', r => r.status], ['Notes', r => r.notes]] });
    const bookings = board({ key: 'bookings', table: 'bookings', statuses: ['Requested', 'Confirmed', 'Completed', 'Cancelled'], columns: [r => r.consultation_type, r => time(r.starts_at)],
      details: r => [['Type', r.consultation_type], ['Requested time', time(r.starts_at)], ['ZIP code', r.zip], ['Details', r.message]],
      exported: [...common, ['Type', r => r.consultation_type], ['Time', r => time(r.starts_at)], ['ZIP', r => r.zip], ['Details', r => r.message], ['Received', r => day(r.created_at)], ['Status', r => r.status], ['Notes', r => r.notes]] });

    const overview = () => {
      $('[data-kpis]').innerHTML = [['All enquiries', leads.count()], ['New enquiries', leads.count('New enquiry')], ['Estimates sent', leads.count('Estimate sent')], ['Bookings to confirm', bookings.count('Requested')]].map(([a, b]) => `<div class="kpi"><small>${a}</small><b>${b}</b></div>`).join('');
      const max = Math.max(1, ...STATUSES.map(leads.count));
      $('[data-pipeline]').innerHTML = !leads.count() ? '<p class="muted">No enquiries yet.</p>' : STATUSES.map(s => `<div style="display:grid;grid-template-columns:minmax(0,190px) minmax(0,1fr) 30px;gap:10px;align-items:center;margin:6px 0;font-size:.9rem"><span>${s}</span><div class="pbar"><i style="width:${leads.count(s) / max * 100}%"></i></div><b>${leads.count(s)}</b></div>`).join('');
    };
    const notice = $('[data-demo]');
    const load = async () => {
      notice.hidden = false; notice.textContent = 'Loading your enquiries…';
      try { const d = await api(); leads.load(d.enquiries); bookings.load(d.bookings); overview(); notice.hidden = true; }
      catch (err) {
        if (err.message === 'password') { notice.hidden = true; return; } // the page already asks for a new password
        notice.innerHTML = '<b>Your enquiries could not be loaded.</b> Check your internet connection. <button class="btn btn-dark" type="button" style="margin-top:10px;display:flex">Try again</button>';
        $('button', notice).onclick = load;
      }
    };
    load();
    addEventListener('hb-leads', load); // the Google Sheet changed a status (sheet.js)
  }
})();
