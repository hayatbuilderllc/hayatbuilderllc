/* Admin panel, "Google Sheets": connects the owner's private sheet of leads and shows its newest rows (api/admin-sheet.js). */
(() => {
  const { $, esc } = window.HB;
  const root = $('[data-sheet]'), card = $('[data-sheet-card]');
  if (!root) return;
  let S = null;

  const api = async body => {
    const r = await fetch('/api/admin-sheet', body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 401) { location.href = '/admin-portal'; throw new Error('signin'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'failed');
    return d;
  };
  const WHY = {
    link: 'That is not the right link. It starts with https://script.google.com/macros/ and ends with /exec. Copy it again from the "Web app" box.',
    'sheet-access': 'Google did not let the website in. In step 4, "Who has access" must be "Anyone". Deploy again and paste the new link.',
    'sheet-key': 'The script there is not the one from step 1. Copy the script again, replace the old one, deploy again and paste the new link.',
    'sheet-missing': 'The Google Sheet was deleted. You can make a new one with all your leads.',
    'sheet-columns': 'The "Status" or "Reference" title in the first row of the sheet was changed. Type it back, then try again.',
    'sheet-offline': 'Google did not answer. Your leads are safe here and will be sent later.',
  };
  const why = err => WHY[err.message] || 'The sheet could not be reached. Your leads are safe here and will be sent later.';
  const safe = url => /^https:\/\/docs\.google\.com\//.test(url || '') ? esc(url) : '';
  const openButton = () => safe(S.sheet) && `<a class="btn btn-dark" href="${safe(S.sheet)}" target="_blank" rel="noopener">Open Google Sheet</a>`;

  const steps = () => `<ol style="padding-left:20px;display:grid;gap:14px">
     <li>On a computer, sign in to the Google account of Hayat Builder. Then press <button class="btn btn-ghost" type="button" data-copy style="margin:6px 0">Copy the script</button><span data-copied role="status"></span></li>
     <li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">a new Google script</a>. Check the round picture at the top right: it must be the Hayat Builder account. Delete the text you see there, paste the script and press the <b>Save</b> icon.</li>
     <li>Press <b>Deploy</b>, then <b>New deployment</b>. Press the gear icon next to "Select type" and choose <b>Web app</b>.</li>
     <li>Set "Execute as" to <b>Me</b> and "Who has access" to <b>Anyone</b>. Press <b>Deploy</b>, then <b>Authorize access</b>, and choose the Hayat Builder account. If Google says it has not verified this app, press <b>Advanced</b>, then <b>Go to Untitled project</b>, then <b>Allow</b>. The app is this script, in your own account.</li>
     <li>Copy the link under <b>Web app</b> and paste it here.</li></ol>
    <form data-connect style="margin-top:16px;max-width:640px"><div class="f"><label for="sh-link">Web app link</label><input id="sh-link" type="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" required></div>
     <div data-out aria-live="polite"></div><button class="btn btn-dark" type="submit" style="margin-top:12px">Connect</button></form>
    <p class="muted" style="margin:16px 0 0">"Anyone" does not open your sheet to others. The sheet stays private to your account, and the script only answers your website. Do not share the script or the link.</p>`;

  const table = rows => rows.length ? `<table class="tbl stack"><thead><tr><th>Date</th><th>Name</th><th>Phone</th><th>Service</th><th>Status</th></tr></thead><tbody>${rows.map(r =>
    `<tr><td>${esc(r.Date)}</td><td><b>${esc(r.Name)}</b></td><td>${esc(r.Phone)}</td><td>${esc(r.Service)}</td><td><span style="display:inline-block;padding:3px 10px;border-radius:99px;color:var(--ink);background:${r.Status === 'Contacted' ? '#B7E1CD' : '#FCE8B2'}">${esc(r.Status)}</span></td></tr>`).join('')}</tbody></table>`
    : '<p class="muted">No leads yet. The next person who fills in a form on the website will appear here and in your sheet.</p>';

  const draw = () => {
    const title = '<h2 style="font-size:2.4rem">Google Sheets</h2>';
    root.innerHTML = title + (!S.connected
      ? `<div class="panel"><h3>Connect your Google Sheet (one time)</h3><p>Everyone who fills in a form on the website will be saved in your sheet, with their phone number, email and details. You mark each one Contacted or Not contacted.</p>${steps()}</div>`
      : `<div class="panel"><h3>Your sheet is connected</h3><p>Every new website lead is added by itself. Change <b>Contacted</b> or <b>Not contacted</b> in the sheet or here under Enquiries: the other one follows. Notes you write in the sheet stay in the sheet. If you delete a lead here, delete its row in the sheet too.</p>
          <div class="row">${openButton() || ''}<button class="btn btn-ghost" type="button" data-sync>Update now</button></div><div data-state role="status"></div></div>
         <div class="panel"><h3>Newest leads in the sheet</h3><div data-latest>${S.latest ? table(S.latest) : '<p class="muted">Loading…</p>'}</div></div>
         <details class="panel"><summary style="cursor:pointer"><b>Connect a different Google account</b></summary><p style="margin-top:14px">A new sheet will be made there with all your leads. The old sheet stays in the old account.</p>${steps()}</details>`);
    card.hidden = false;
    card.innerHTML = `<h3>Google Sheets</h3><p>${S.connected ? 'Every new website lead is saved in your Google Sheet.' : 'Save every website lead in your own Google Sheet.'}</p><div class="row">${S.connected && openButton() || ''}<button class="btn ${S.connected ? 'btn-ghost' : 'btn-dark'}" type="button" data-to-sheet>${S.connected ? 'See newest leads' : 'Connect Google Sheet'}</button></div>`;
  };

  const updated = d => {
    Object.assign(S, d, { connected: true }); draw();
    if (d.contacted) dispatchEvent(new Event('hb-leads'));
  };
  const sync = async (action = 'sync') => {
    const button = $('[data-sync]', root); button.disabled = true; $('[data-state]', root).textContent = '';
    try { updated(await api({ action })); $('[data-state]', root).innerHTML = '<p class="muted" style="margin:12px 0 0">Up to date.</p>'; }
    catch (err) {
      $('[data-state]', root).innerHTML = `<div class="status bad">${why(err)}${err.message === 'sheet-missing' ? '<button class="btn btn-dark" type="button" data-again style="margin-top:12px;display:flex">Make a new sheet</button>' : ''}</div>`; button.disabled = false;
      if (!S.latest) $('[data-latest]', root).innerHTML = '<p class="muted">Not loaded.</p>';
    }
  };

  card.addEventListener('click', e => { if (e.target.closest('[data-to-sheet]')) { $('[data-tab="sheet"]').click(); scrollTo(0, 0); } });
  root.addEventListener('click', async e => {
    if (e.target.closest('[data-sync]')) sync();
    if (e.target.closest('[data-again]')) sync('connect');
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      const say = $('[data-copied]', copy.parentElement);
      try { await navigator.clipboard.writeText(S.script); say.textContent = ' Copied.'; }
      catch (err) { say.innerHTML = ' Copying is blocked in this browser. Select all of this and copy it:<textarea readonly rows="6" style="width:100%"></textarea>'; $('textarea', say).value = S.script; $('textarea', say).select(); }
    }
  });
  root.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target, out = $('[data-out]', form), button = $('button', form);
    button.disabled = true; out.innerHTML = '<p class="muted" style="margin:10px 0 0">Connecting. This can take half a minute…</p>';
    try { updated(await api({ action: 'connect', url: $('input', form).value })); $('[data-state]', root).innerHTML = '<div class="status">Connected. Open the sheet to see it.</div>'; $('[data-state]', root).scrollIntoView({ block: 'center' }); }
    catch (err) { out.innerHTML = `<div class="status bad">${why(err)}</div>`; button.disabled = false; }
  });

  (async () => {
    try { S = await api(); draw(); if (S.connected) sync(); }
    catch (err) {
      const text = err.message === 'password' ? 'Change your password first. Customer details stay locked until then.' : 'This could not be loaded. Check your internet connection and open the page again.';
      $('.panel', root).textContent = text;
    }
  })();
})();
