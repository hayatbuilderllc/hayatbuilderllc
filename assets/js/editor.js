/* Website editor in the admin panel. Forms are drawn from the field list in api/_content.json (made from _build/schema.py).
   Changes save by themselves as a draft through /api/admin-content. Nothing reaches the live site until Publish. */
(() => {
  const root = document.querySelector('[data-editor]');
  if (!root) return;
  const { $, $$, esc } = window.HB;
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const clone = v => structuredClone(v);
  let S, V, rev, uid = 0; // S: what the server sent. V: the current value of every field.
  let saving = null, timer = 0, dirty = false, blocked = false, open = null;

  const api = async body => {
    const r = await fetch('/api/admin-content', body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 401) { location.href = '/admin-portal'; throw Object.assign(new Error('signin'), { code: 'signin' }); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || 'failed'), { code: d.error || 'failed', detail: d.detail });
    return d;
  };

  /* ---------- values ---------- */
  const fill = (fields, given = {}) => Object.fromEntries(fields.map(f => [f.key, given[f.key] === undefined ? clone(f.default) : clone(given[f.key])]));
  const allValues = content => ({ ...Object.fromEntries(S.sections.map(s => [s.key, fill(s.fields, content[s.key])])), photos: clone(content.photos || {}) });
  const isUpload = id => Object.hasOwn(V.photos, id);
  const thumb = id => isUpload(id) ? `${S.photoUrl}${id}-${V.photos[id].sizes[0]}.${V.photos[id].ext}` : S.basePhotos[id]?.src || '';
  const altOf = id => isUpload(id) ? V.photos[id].alt : S.basePhotos[id]?.alt || '';

  /* ---------- saving ---------- */
  const status = (text, bad) => { const b = $('[data-ed-state]', root); b.textContent = text; b.classList.toggle('bad', !!bad); };
  const showPending = () => { $('[data-ed-publish]', root).disabled = !S.pending; status(S.pending ? 'Saved. Not live yet.' : 'Everything is live.'); };
  const changed = () => { dirty = true; status('Saving…'); clearTimeout(timer); timer = setTimeout(save, 1000); };
  const save = () => saving = (saving || Promise.resolve()).then(async () => {
    clearTimeout(timer);
    if (!dirty || blocked) return !blocked;
    dirty = false;
    try { const r = await api({ action: 'save', content: V, rev }); rev = r.rev; S.pending = r.pending; if (!dirty) showPending(); return true; }
    catch (e) {
      dirty = true;
      if (e.code === 'conflict') { blocked = true; notice('This website was edited on another phone or computer. Reload to get the newest version. Your last change here was not saved.', 'Reload', () => { dirty = false; location.reload(); }); }
      status(e.code === 'conflict' ? 'Not saved.' : 'Not saved. Check your internet.', true);
      if (e.code !== 'conflict') timer = setTimeout(save, 8000);
      return false;
    }
  });
  addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

  const notice = (text, action, run, kind = '') => {
    const box = $('[data-ed-note]', root); box.innerHTML = '';
    if (!text) return;
    const n = el(`<div class="demo ${kind}"><div></div></div>`); $('div', n).textContent = text;
    if (action) { const b = el('<button class="btn btn-dark" type="button"></button>'); b.textContent = action; b.onclick = run; n.append(b); }
    box.append(n); n.scrollIntoView({ block: 'nearest' });
    return n;
  };
  // A button that needs a second tap, for things that remove or replace something.
  const twice = (b, sure, run) => { const text = b.textContent; b.onclick = () => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = text; run(); return; } b.dataset.sure = 1; b.textContent = sure; setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 5000); }; };

  /* ---------- photos ---------- */
  const toBlob = (img, w, h, type, q) => new Promise((ok, no) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h);
    c.toBlob(b => b ? ok(b) : no(new Error('image')), type, q);
  });
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
  // Makes small copies in the browser. Drawing the photo again also removes hidden details such as where it was taken.
  const upload = async file => {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height)), w = Math.round(img.width * scale), h = Math.round(img.height * scale);
    if (Math.min(w, h) < 200) throw Object.assign(new Error('small'), { code: 'small' });
    const id = 'u_' + [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
    const sizes = [400, 800, 1200].filter(n => n < w); if (sizes.length < 3) sizes.push(Math.min(w, 1200));
    const files = { [`${id}.jpg`]: await toBlob(img, w, h, 'image/jpeg', .82) };
    let ext = 'webp';
    for (const s of sizes) {
      let b = await toBlob(img, s, Math.round(h * s / w), `image/${ext}`, .74);
      if (b.type !== 'image/webp' && ext === 'webp') { ext = 'jpg'; b = await toBlob(img, s, Math.round(h * s / w), 'image/jpeg', .74); }
      files[`${id}-${s}.${ext}`] = b;
    }
    const data = {}; for (const [n, b] of Object.entries(files)) data[n] = await b64(b);
    await api({ action: 'photo', files: data });
    return [id, { alt: '', w, h, ext, sizes }];
  };

  // Opens the photo chooser and gives back the id of the chosen photo.
  const pick = () => new Promise(done => {
    const d = el(`<dialog class="ed-dlg" aria-label="Choose a photo"><div class="ed-top"><b>Choose a photo</b><button class="btn btn-ghost" type="button" data-x>Close</button></div>
      <div class="ed-up"><label class="btn btn-dark" for="ed-file">Add a photo from this device</label><input id="ed-file" type="file" accept="image/*" class="sr"><p data-m class="muted" role="status"></p></div>
      <div class="ed-grid"></div></dialog>`);
    const end = v => { d.close(); d.remove(); done(v); };
    const say = t => { $('[data-m]', d).textContent = t; };
    $('.ed-grid', d).append(...[...Object.keys(V.photos).reverse(), ...Object.keys(S.basePhotos)].map(id => {
      const b = el('<button type="button"><img alt="" loading="lazy"><span></span></button>'); $('img', b).src = thumb(id); $('span', b).textContent = altOf(id) || 'Photo'; b.onclick = () => end(id); return b;
    }));
    $('[data-x]', d).onclick = () => end(null); d.addEventListener('cancel', e => { e.preventDefault(); end(null); });
    $('#ed-file', d).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      e.target.disabled = true; say('Adding your photo…');
      try {
        const [id, info] = await upload(file); V.photos[id] = info; changed();
        $('.ed-grid', d).remove(); say('');
        const form = el(`<form class="ed-new"><img alt=""><div class="f"><label for="ed-alt">What does this photo show?</label><input id="ed-alt" maxlength="200" required placeholder="For example: New concrete driveway in Edison"><p class="hint">Google and blind visitors read this. It is also shown under the photo in the gallery.</p></div><button class="btn btn-dark" type="submit">Use this photo</button></form>`);
        $('img', form).src = thumb(id); $('.ed-up label', d).remove(); d.append(form); $('#ed-alt', form).focus();
        form.onsubmit = ev => { ev.preventDefault(); info.alt = $('#ed-alt', form).value.trim(); changed(); end(id); };
      } catch (err) {
        if (err.code === 'signin') return;
        say(err.code === 'small' ? 'This photo is too small. Choose a bigger one.' : err.code === 'failed' ? 'The photo could not be saved. Check your internet and try again.' : 'This file could not be opened as a photo. Try a JPG or a screenshot of it.');
        e.target.disabled = false; e.target.value = '';
      }
    };
    document.body.append(d); d.showModal();
  });

  /* ---------- fields ---------- */
  const hourName = n => { const h = Math.floor(n), m = n % 1 ? '30' : '00'; return `${h % 12 || 12}:${m} ${h < 12 || h === 24 ? 'AM' : 'PM'}`; };
  const kinds = {
    text: (f, o, id) => `<input id="${id}" type="text" maxlength="${f.max}">`,
    phone: (f, o, id) => `<input id="${id}" type="tel" maxlength="30">`,
    email: (f, o, id) => `<input id="${id}" type="email" maxlength="120" autocapitalize="none">`,
    code: (f, o, id) => `<input id="${id}" type="text" maxlength="${f.max}" autocapitalize="characters">`,
    date: (f, o, id) => `<input id="${id}" type="date">`,
    area: (f, o, id) => `<textarea id="${id}" rows="3" maxlength="${f.max}"></textarea>`,
    lines: (f, o, id) => `<textarea id="${id}" rows="${f.rows || 5}" maxlength="${f.max}"></textarea>`,
    // An object with "5", "4"... as keys would come out lowest first, so numbers are put highest first.
    select: (f, o, id) => { const e = Object.entries(f.options); if (f.key === 'rating') e.sort((a, b) => b[0] - a[0]); return `<select id="${id}">${e.map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select>`; },
  };
  // Draws one field for o[f.key]. touched() runs after every change.
  const draw = (f, o, touched) => {
    const id = `ed-${++uid}`, set = v => { o[f.key] = v; touched(); changed(); };
    if (kinds[f.type]) {
      const box = el(`<div class="f"><label for="${id}">${esc(f.label)}</label>${kinds[f.type](f, o, id)}</div>`), i = $(`#${id}`, box);
      i.value = o[f.key]; i.addEventListener(f.type === 'select' ? 'change' : 'input', () => set(i.value));
      return box;
    }
    if (f.type === 'bool') {
      const box = el(`<label class="ed-check"><input type="checkbox">${esc(f.label)}</label>`), i = $('input', box);
      i.checked = o[f.key]; i.onchange = () => set(i.checked); return box;
    }
    const box = el(`<fieldset class="f ed-set"><legend>${esc(f.label)}</legend></fieldset>`);
    if (f.type === 'multi') box.append(...f.options.map(x => {
      const c = el(`<label class="ed-check"><input type="checkbox">${esc(x)}</label>`), i = $('input', c);
      i.checked = o[f.key].includes(x); i.onchange = () => set(f.options.filter(y => y === x ? i.checked : o[f.key].includes(y))); return c;
    }));
    if (f.type === 'photo') {
      const row = el('<div class="ed-photo"><img alt=""><button class="btn btn-ghost" type="button">Change photo</button></div>'), img = $('img', row);
      const show = () => { img.src = thumb(o[f.key]); }; show();
      $('button', row).onclick = async () => { const v = await pick(); if (!v) return; set(v); show(); box.dispatchEvent(new CustomEvent('photo', { bubbles: true, detail: v })); };
      box.append(row);
    }
    if (f.type === 'photos') {
      const list = el('<div class="ed-shots"></div>'), add = el('<button class="btn btn-ghost" type="button">Add a photo</button>');
      const show = () => { list.replaceChildren(...o[f.key].map((p, i) => {
        const s = el(`<div><img alt="${esc(altOf(p))}"><span><button type="button" aria-label="Move photo ${i + 1} earlier"${i ? '' : ' disabled'}>←</button><button type="button" aria-label="Remove photo ${i + 1}">×</button></span></div>`); $('img', s).src = thumb(p);
        const [back, del] = $$('button', s);
        back.onclick = () => { const a = [...o[f.key]]; a.splice(i - 1, 0, a.splice(i, 1)[0]); set(a); show(); };
        del.onclick = () => { set(o[f.key].filter(x => x !== p)); show(); }; return s;
      })); add.disabled = o[f.key].length >= f.most; };
      add.onclick = async () => { const v = await pick(); if (v && !o[f.key].includes(v)) { set([...o[f.key], v]); show(); } };
      show(); box.append(list, add);
    }
    if (f.type === 'week') Object.keys(f.default).forEach(day => {
      const row = el(`<div class="ed-day"><label class="ed-check"><input type="checkbox"><span>${day[0].toUpperCase() + day.slice(1)}</span></label><span class="ed-hours"></span></div>`), on = $('input', row), hours = $('.ed-hours', row);
      const show = () => {
        const v = o[f.key][day]; on.checked = !!v; hours.innerHTML = v ? '' : '<span class="muted">Closed</span>'; if (!v) return;
        ['Opens', 'Closes'].forEach((t, i) => {
          const s = el(`<select aria-label="${t} on ${day}">${[...Array(49)].map((_, n) => `<option value="${n / 2}">${hourName(n / 2)}</option>`).join('')}</select>`);
          s.value = v[i]; s.onchange = () => { const a = [...o[f.key][day]]; a[i] = Number(s.value); set({ ...o[f.key], [day]: a }); }; hours.append(s);
          if (!i) hours.append(' to ');
        });
      };
      on.onchange = () => { set({ ...o[f.key], [day]: on.checked ? [9, 17] : null }); show(); }; show(); box.append(row);
    });
    if (f.type === 'order') {
      const list = el('<ol class="ed-order"></ol>');
      const show = () => list.replaceChildren(...o[f.key].map((x, i) => {
        const name = esc(f.options[x.id]), li = el(`<li class="${x.show ? '' : 'off'}"><label class="ed-check"><input type="checkbox"><span>${name}</span></label><span class="ed-move"><button type="button" aria-label="Move ${name} up"${i ? '' : ' disabled'}>↑</button><button type="button" aria-label="Move ${name} down"${i < o[f.key].length - 1 ? '' : ' disabled'}>↓</button></span></li>`);
        const c = $('input', li), [up, down] = $$('button', li); c.checked = x.show;
        c.onchange = () => { set(o[f.key].map(y => y === x ? { ...x, show: c.checked } : y)); show(); $$('input', list)[i].focus(); };
        const move = to => { const a = [...o[f.key]]; a.splice(to, 0, a.splice(i, 1)[0]); set(a); show(); const b = $$('li', list)[to]; ($(`button:nth-child(${to < i ? 1 : 2}):not(:disabled)`, b) || $('button:not(:disabled)', b)).focus(); };
        up.onclick = () => move(i - 1); down.onclick = () => move(i + 1); return li;
      }));
      show(); box.append(list);
    }
    if (f.type === 'list') {
      const list = el('<div class="ed-list"></div>'), cap = f.item[0].toUpperCase() + f.item.slice(1);
      const show = opened => {
        list.replaceChildren(...o[f.key].map((it, i) => {
          const d = el('<details class="ed-item"><summary><span></span></summary><div class="ed-body"></div></details>'), body = $('.ed-body', d);
          const name = () => { $('summary span', d).textContent = (it[f.title || f.fields[0].key] || `New ${f.item}`) + (it.show === false ? ' (hidden)' : ''); }; name();
          const build = () => {
            if (body.childElementCount) return;
            body.append(...f.fields.map(g => draw(g, it, () => { name(); touched(); })));
            // A new gallery photo starts with its own description.
            body.addEventListener('photo', e => { if ('caption' in it && e.target.closest('.ed-item') === d) { it.caption = altOf(e.detail); $('input[type=text]', body).value = it.caption; name(); changed(); } });
            if (f.fixed) return;
            const row = el('<div class="row ed-acts"><button class="btn btn-ghost" type="button">Move up</button><button class="btn btn-ghost" type="button">Move down</button></div>'), [up, down] = $$('button', row);
            up.disabled = !i; down.disabled = i === o[f.key].length - 1;
            const move = to => { const a = [...o[f.key]]; a.splice(to, 0, a.splice(i, 1)[0]); set(a); show(it); };
            up.onclick = () => move(i - 1); down.onclick = () => move(i + 1);
            if (!(f.keep && f.default.some(x => x.slug === it.slug))) { const del = el('<button class="btn btn-ghost" type="button">Delete</button>'); twice(del, 'Tap again to delete', () => { set(o[f.key].filter(x => x !== it)); show(); }); row.append(del); }
            body.append(row);
          };
          d.addEventListener('toggle', () => { if (d.open) build(); }); if (it === opened) { build(); d.open = true; }
          return d;
        }));
        if (opened) { const d = $('details[open]', list); d.scrollIntoView({ block: 'start' }); $('summary', d).focus({ preventScroll: true }); }
        if (add) add.disabled = o[f.key].length >= f.most;
      };
      let add = null;
      if (!f.fixed) {
        add = el(`<button class="btn btn-dark" type="button">Add ${/^[aeiou]/.test(f.item) ? 'an' : 'a'} ${esc(f.item)}</button>`); if (f.item === 'closed days') add.textContent = 'Add closed days';
        add.onclick = () => { const it = { ...(f.slug ? { slug: '' } : {}), ...fill(f.fields) }; if ('date' in it) it.date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); set([...o[f.key], it]); show(it); };
      }
      show(); box.append(list); if (add) box.append(add);
      if (!o[f.key].length && !f.fixed) list.append(el(`<p class="muted">Nothing here yet.</p>`));
    }
    return box;
  };

  /* ---------- screens ---------- */
  const view = () => $('[data-ed-view]', root);
  const menu = () => {
    open = null; view().innerHTML = '';
    const list = el('<div class="ed-menu"></div>');
    list.append(...S.sections.map(s => {
      const b = el('<button type="button"><b></b><small></small></button>'); $('b', b).textContent = s.title; $('small', b).textContent = s.help; b.onclick = () => section(s); return b;
    }));
    view().append(list, versions(), ...(S.test ? [] : [setup()]));
  };
  const section = s => {
    open = s; view().innerHTML = '';
    const back = el('<button class="btn btn-ghost ed-back" type="button">← All parts</button>'); back.onclick = () => { menu(); view().scrollIntoView({ block: 'start' }); };
    const p = el('<div class="panel"><h3 tabindex="-1"></h3><p class="muted"></p><div class="ed-form"></div></div>'); $('h3', p).textContent = s.title; $('p', p).textContent = s.help;
    $('.ed-form', p).append(...s.fields.map(f => draw(f, V[s.key], () => {})));
    view().append(back, p); view().scrollIntoView({ block: 'start' }); $('h3', p).focus({ preventScroll: true });
  };
  const when = v => new Date(v).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (New Jersey time)';
  const versions = () => {
    const p = el('<details class="panel ed-old"><summary><h3>Go back to an earlier version</h3></summary><p class="muted">This puts the earlier version in the editor. Look at it with Preview, then press Publish to make it live.</p><ul></ul></details>');
    const row = (text, run) => { const li = el('<li><span></span><button class="btn btn-ghost" type="button">Bring back</button></li>'); $('span', li).textContent = text; twice($('button', li), 'Tap again to replace', run); return li; };
    const bring = async get => {
      try { const c = await get(); V = allValues({ ...c, photos: { ...V.photos, ...c.photos } }); dirty = true; if (await save()) { menu(); notice('The earlier version is in the editor. Check it with Preview, then press Publish.'); } }
      catch (e) { notice('That version could not be opened. Please try again.'); }
    };
    $('ul', p).append(...S.versions.map((v, i) => row(when(v.created_at) + (i ? '' : ', live now'), () => bring(async () => (await api({ action: 'version', id: v.id })).content))), row('The original website, before any changes here', () => bring(async () => ({}))));
    return p;
  };
  const setup = () => {
    const p = el(`<details class="panel ed-old" data-setup><summary><h3>${S.ready ? 'Publishing is connected' : 'Connect publishing (one time)'}</h3></summary>
      <p>Publish needs a private link from Vercel, where your website is hosted. You do this once.</p>
      <ol><li>Open <a href="https://vercel.com/hayatbuildernj-9559/hayatbuilderllc/settings/git" target="_blank" rel="noopener">your Vercel Git settings</a> and sign in if it asks.</li><li>Find <b>Deploy Hooks</b>. Type <b>Website editor</b> as the name and <b>main</b> as the branch, then press <b>Create Hook</b>.</li><li>Press <b>Copy</b> next to the new link, come back here and paste it below.</li></ol>
      <form class="f"><label for="ed-link">Private link from Vercel</label><input id="ed-link" type="password" autocomplete="off" required><p class="hint">Keep this link private. It is stored safely and never shown again.</p><button class="btn btn-dark" type="submit" style="margin-top:12px">Save link</button><p data-m role="status"></p></form></details>`);
    p.open = !S.ready;
    $('form', p).onsubmit = async e => {
      e.preventDefault(); const say = t => { $('[data-m]', p).textContent = t; }; say('Saving…');
      try { await api({ action: 'link', url: $('#ed-link', p).value }); S.ready = true; menu(); notice('Publishing is connected. You can press Publish now.'); }
      catch (err) { say(err.code === 'link' ? 'That is not the Deploy Hook link of this website. Copy the whole link again.' : 'The link could not be saved. Please try again.'); }
    };
    return p;
  };

  /* ---------- preview and publish ---------- */
  const preview = async () => {
    const b = $('[data-ed-preview]', root); b.disabled = true;
    try {
      if (!await save()) return;
      const { token } = await api({ action: 'preview' });
      const d = el(`<dialog class="ed-dlg ed-full" aria-label="Preview"><div class="ed-top"><b>Preview</b><button class="btn btn-dark" type="button">Close preview</button></div><iframe title="Preview of your website"></iframe></dialog>`);
      const end = () => { d.close(); d.remove(); };
      $('button', d).onclick = end; d.addEventListener('cancel', e => { e.preventDefault(); end(); });
      $('iframe', d).src = `/preview/${open ? open.page : ''}?t=${token}`; document.body.append(d); d.showModal();
    } catch (e) { notice('The preview could not be opened. Please try again.'); }
    finally { b.disabled = false; }
  };
  const waitUntilLive = async id => {
    const since = Date.now();
    while (Date.now() - since < 6 * 60e3) {
      await new Promise(r => setTimeout(r, 5000));
      try { if ((await (await fetch(`/content-version.json?${Date.now()}`, { cache: 'no-store' })).json()).version === id) return true; } catch (e) { /* try again */ }
    }
    return false;
  };
  const publish = async () => {
    const b = $('[data-ed-publish]', root);
    if (!S.ready) { menu(); notice('One step is needed before the first publish. Follow the three steps under "Connect publishing" below.'); $('[data-setup]', root).open = true; $('[data-setup]', root).scrollIntoView(); return; }
    b.disabled = true;
    try {
      if (!await save()) { b.disabled = false; return; }
      status('Publishing…');
      const r = await api({ action: 'publish', rev });
      const where = open, before = JSON.stringify(V); rev = r.rev; V = allValues(r.content); S.pending = false; S.versions.unshift(r.version);
      if (before !== JSON.stringify(V) || !where) where ? section(where) : menu(); // publishing tidies spaces and gives new pages their address
      if (!r.building) { showPending(); notice('Published on this test copy. The live website was not changed.'); return; }
      notice('Publishing. Your website will show the changes in about a minute. You can keep this page open or leave.');
      status('Publishing…');
      const ok = await waitUntilLive(r.version.id);
      if (!dirty && !S.pending) showPending();
      if (ok) { const n = notice('Your changes are live.'); n.append(el('<a class="btn btn-dark" href="/" target="_blank" rel="noopener">Open website</a>')); }
      else notice('This is taking longer than usual. Your changes are saved and the website still works as before. Look again in a few minutes, or press Publish again.', 'Publish again', publish);
    } catch (e) {
      if (e.code === 'unfinished') notice('Not published yet. Please fix this first: ' + e.detail.join('. ') + '.');
      else if (e.code === 'conflict') notice('This website was edited on another phone or computer. Reload to get the newest version.', 'Reload', () => location.reload());
      else if (e.code === 'hook') { rev = e.detail.rev; notice('Your changes are saved, but Vercel did not start the update. Try again, or connect publishing again with a new link.', 'Try again', publish); }
      else notice('Publishing did not work. Nothing on the live website changed. Please try again.');
      showPending(); S.pending = true; b.disabled = false; status('Not live yet.', true);
    }
  };

  /* ---------- start ---------- */
  const start = async () => {
    const load = $('[data-ed-load]', root); load.textContent = 'Loading the editor…';
    try {
      S = await api(); V = allValues(S.content); rev = S.rev;
      load.remove();
      root.append(el('<div data-ed-note role="status"></div>'), el('<div data-ed-view></div>'),
        el('<div class="ed-bar"><span data-ed-state role="status"></span><button class="btn btn-ghost" type="button" data-ed-preview>Preview</button><button class="btn btn-gold" type="button" data-ed-publish>Publish</button></div>'));
      $('[data-ed-preview]', root).onclick = preview; $('[data-ed-publish]', root).onclick = publish;
      if (S.test) notice('This is a test copy of the website. Publishing here does not change the live website.');
      menu(); showPending();
    } catch (e) {
      if (e.code === 'password') { load.textContent = 'Change your password first. Then you can edit the website here.'; return; }
      load.textContent = 'The editor could not be loaded. Check your internet connection. ';
      const b = el('<button class="btn btn-dark" type="button">Try again</button>'); b.onclick = start; load.append(b);
    }
  };
  start();
})();
