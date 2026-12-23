/* Client login, client dashboard and admin dashboard.
   With Supabase configured (HB_CONFIG.supabaseUrl + supabaseAnonKey) these use real auth and
   row-level-security protected data. Without it they are clearly labelled previews with sample data. */
(() => {
  const { $, $$, esc, C, R } = window.HB;
  const live = !!(C.supabaseUrl && C.supabaseAnonKey);
  const SB_SRC = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  let sb = null;
  const client = () => sb ? Promise.resolve(sb) : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = SB_SRC;
    s.onload = () => { sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey); ok(sb); }; s.onerror = no; document.head.append(s);
  });
  const STATUSES = ['New enquiry', 'Contacted', 'Consultation scheduled', 'Estimate in progress', 'Estimate sent', 'Approved', 'Project in progress', 'Completed', 'Closed'];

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
      if (!live) { out.innerHTML = '<div class="status bad" role="alert">Sign-in is not available yet because the client portal has not been connected. Please call (732) 642-9879 for project updates.</div>'; return; }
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
    $$('[data-goto]').forEach(b => b.addEventListener('click', () => { show(b.dataset.goto); $('#p-cur').focus(); }));

    // Result of a password change (api/admin-password.js sends the browser back with ?password=...).
    const result = new URLSearchParams(location.search).get('password');
    const text = {
      changed: 'Your password is changed. Use the new one next time you sign in.',
      wrong: 'The current password is not right. Nothing was changed.',
      short: 'The new password needs at least 10 characters. Nothing was changed.',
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

    // Filled from the database once it is connected (see the end of this block).
    let leads = [];
    const body = $('[data-leads]'), q = $('[data-lsearch]'), fsel = $('[data-lfilter]'), lout = $('[data-lout]');
    fsel.innerHTML += STATUSES.map(s => `<option>${s}</option>`).join('');
    const draw = () => {
      const s = q.value.trim().toLowerCase(), f = fsel.value;
      const rows = leads.filter(l => (!f || l.status === f) && (!s || [l.ref, l.name, l.service].join(' ').toLowerCase().includes(s)));
      body.innerHTML = rows.map(l => `<tr><td>${esc(l.ref)}</td><td>${esc(l.name)}</td><td>${esc(l.service)}</td><td>${esc(l.date)}</td><td><label class="sr" for="st-${esc(l.ref)}">Status for ${esc(l.ref)}</label><select id="st-${esc(l.ref)}" data-ref="${esc(l.ref)}" style="min-height:40px">${STATUSES.map(x => `<option${x === l.status ? ' selected' : ''}>${x}</option>`).join('')}</select></td></tr>`).join('') || `<tr><td colspan="5">${leads.length ? 'No leads match these filters.' : 'No leads yet.'}</td></tr>`;
      const k = $('[data-kpis]'), by = s => leads.filter(l => l.status === s).length;
      k.innerHTML = [['Total leads', leads.length], ['New enquiries', by('New enquiry')], ['Estimates sent', by('Estimate sent')], ['Approved', by('Approved')]].map(([a, b]) => `<div class="kpi"><small>${a}</small><b>${b}</b></div>`).join('');
      const max = Math.max(1, ...STATUSES.map(by));
      $('[data-pipeline]').innerHTML = !leads.length ? '<p class="muted">No leads yet.</p>' : STATUSES.map(s => `<div style="display:grid;grid-template-columns:minmax(0,190px) minmax(0,1fr) 30px;gap:10px;align-items:center;margin:6px 0;font-size:.9rem"><span>${s}</span><div class="pbar"><i style="width:${by(s) / max * 100}%"></i></div><b>${by(s)}</b></div>`).join('');
    };
    body.addEventListener('change', async e => {
      const sel = e.target.closest('[data-ref]'); if (!sel) return;
      const l = leads.find(x => x.ref === sel.dataset.ref); l.status = sel.value; draw();
      if (live) { const c = await client(); const { error } = await c.from('estimate_requests').update({ status: sel.value }).eq('reference', l.ref); lout.textContent = error ? 'Could not save the status. Try again.' : `Saved: ${l.ref} is now ${sel.value}.`; }
    });
    q.addEventListener('input', draw); fsel.addEventListener('change', draw);
    $('[data-export]').addEventListener('click', e => {
      if (!leads.length) { lout.textContent = 'There are no leads to copy yet.'; return; }
      const csv = ['Reference,Name,Service,Received,Status', ...leads.map(l => [l.ref, l.name, l.service, l.date, l.status].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
      navigator.clipboard?.writeText(csv).then(() => { e.target.textContent = 'CSV copied'; }, () => { lout.textContent = 'Copying is blocked in this browser.'; });
    });
    if (live) (async () => {
      const c = await client(); const { data: { session } } = await c.auth.getSession();
      if (!session) { location.href = R + 'client-login'; return; }
      const { data, error } = await c.from('estimate_requests').select('reference,name,service,created_at,status').order('created_at', { ascending: false }).limit(500);
      if (error) { lout.textContent = 'You do not have access to leads.'; return; }
      $('[data-demo]').hidden = true;
      leads = data.map(r => ({ ref: r.reference, name: r.name, service: r.service, date: new Date(r.created_at).toLocaleDateString('en-US', { timeZone: 'America/New_York' }), status: r.status }));
      draw();
    })();
    draw();
  }
})();
