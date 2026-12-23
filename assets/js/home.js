/* Home page: Blueprint-to-Reality scroll story (plain JS, scroll-linked) and the lazy 3D house explorer (Three.js). */
(() => {
  const { $, $$, reduce, R } = window.HB || { $: s => document.querySelector(s), $$: s => [...document.querySelectorAll(s)] };
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const THREE_SRC = R + 'assets/js/vendor/three-r128.min.js'; // self-hosted, so the page runs no third-party code

  /* ================= Blueprint to Reality ================= */
  const sec = $('#blueprint'), stage = $('#b2r-stage');
  if (sec && stage) {
    const steps = $$('#b2r-steps li'), tag = $('#b2r-tag'), photo = $('.photo', stage);
    let cur = -1;
    const setStep = i => {
      if (i === cur) return; cur = i;
      steps.forEach((s, k) => { s.classList.toggle('on', k <= i); s.classList.toggle('cur', k === i); });
      tag.textContent = i >= 5 ? 'Completed Hayat Builder project' : 'Conceptual model';
    };
    if (reduce || !('IntersectionObserver' in window)) { sec.classList.add('static'); photo.style.opacity = 1; setStep(5); }
    else {
      // Each part animates over its own slice [from, to] of the scroll.
      const parts = [];
      const add = (sel, from, to, stagger, fn, init) => $$(sel, stage).forEach((el, i, all) => {
        const len = (to - from) - stagger * (all.length - 1), a = from + stagger * i;
        init && init(el); parts.push({ a, b: a + len, f: v => fn(el, v), v: -1 });
      });
      const grow = (el, v) => { el.style.transform = `scaleY(${v})`; };
      const base = el => { el.style.transformBox = 'fill-box'; el.style.transformOrigin = '50% 100%'; };
      const fadeIn = (el, v) => { el.style.opacity = v; };
      add('#b-lines .s', 0, .24, .03, (el, v) => { el.style.strokeDashoffset = 1 - v; }, el => { el.setAttribute('pathLength', 1); el.style.vectorEffect = 'none'; el.style.strokeDasharray = 1; });
      add('#b-lines text', .1, .2, 0, fadeIn);
      add('#b-found rect', .24, .36, .03, grow, base);
      add('#b-walls rect', .34, .5, .05, grow, base);
      add('#b-roof > *', .46, .66, .015, (el, v) => { el.style.opacity = v; el.style.transform = `translateY(${(v - 1) * 70}px)`; });
      add('#b-win > *', .6, .74, .005, fadeIn);
      add('#b-site > *', .7, .78, 0, fadeIn);
      add('#b-lines', .72, .8, 0, (el, v) => { el.style.opacity = 1 - v * .75; });
      parts.push({ a: .8, b: .96, v: -1, f: v => { photo.style.opacity = v ? 1 : 0; photo.style.clipPath = `inset(0 ${100 - v * 100}% 0 0)`; } });
      const marks = [0, .24, .36, .5, .7, .88];
      const render = p => {
        parts.forEach(o => { const v = Math.min(1, Math.max(0, (p - o.a) / (o.b - o.a))); if (v !== o.v) { o.v = v; o.f(v); } });
        let i = 0; marks.forEach((m, k) => { if (p >= m) i = k; }); setStep(i);
      };
      let shown = 0, raf = 0, near = false;
      // on phones the drawing starts while the section is still scrolling in, so the frame is never empty
      const target = () => { const lead = innerWidth <= 900 ? innerHeight * .55 : 0, r = sec.getBoundingClientRect(); return Math.min(1, Math.max(0, (lead - r.top) / Math.max(1, r.height - innerHeight + lead))); };
      const loop = () => {
        const t = target(); shown += (t - shown) * .16;
        if (Math.abs(t - shown) < .0008) shown = t;
        render(shown); raf = near && shown !== t ? requestAnimationFrame(loop) : 0;
      };
      const kick = () => { if (near && !raf) raf = requestAnimationFrame(loop); };
      new IntersectionObserver(es => { near = es[0].isIntersecting; if (!near) { shown = target(); render(shown); } kick(); }).observe(sec);
      addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick);
      render(0);
    }
  }

  /* ================= 3D house explorer ================= */
  const vp = $('#x3d-vp'), btn = $('#x3d-load'), side = $('#x3d-side'), list = $('#x3d-list');
  if (!vp) return;
  const HS = [
    { n: 'New house construction', p: [2, 5.2, 4.1], url: 'services/new-house-construction', d: 'Custom residential construction and the development of new homes, from foundation to finished exterior.' },
    { n: 'House extensions', p: [3, 3.9, -7.1], url: 'services/extensions', d: 'Expand existing residential and commercial properties with space that ties into the original structure.' },
    { n: 'Roofing & structure', p: [2, 9.2, 0], url: 'services/new-house-construction', d: 'Framing, roof structure and structural elements are part of our new home and addition work.' },
    { n: 'Concrete driveways', p: [-5, .3, 9.5], url: 'services/concrete-driveways', d: 'Durable concrete driveways, including stamped and decorative finishes where available.' },
    { n: 'Sidewalks', p: [3.6, .3, 9], url: 'services/sidewalk-installation', d: 'Safe and functional concrete walkways for residential and commercial properties.' },
    { n: 'Renovations & additions', p: [-5, 4.1, 3.6], url: 'services/renovations-additions', d: 'Property improvements, structural additions and renovations.' },
  ];
  let active = -1, select = () => {};
  const showInfo = i => {
    active = i; const h = HS[i];
    side.innerHTML = `<p class="kicker" style="margin:0">Marker ${i + 1} of ${HS.length}</p><h3>${h.n}</h3><p style="color:rgba(246,242,233,.8)">${h.d}</p>
      <div class="row"><a class="btn btn-gold" href="${R}${h.url}">Discover service <span class="ar" aria-hidden="true">→</span></a><a class="btn btn-line" href="${R}free-estimate">Request an estimate</a></div>
      <div class="chips" id="x3d-list" style="margin-top:10px"></div>`;
    renderList(); $$('.hs', vp).forEach((b, k) => b.setAttribute('aria-pressed', k === i)); select(i);
  };
  const renderList = () => {
    const l = $('#x3d-list'); if (!l) return;
    l.innerHTML = HS.map((h, i) => `<button class="chip" type="button" aria-pressed="${i === active}" data-i="${i}">${i + 1}. ${h.n}</button>`).join('');
    l.onclick = e => { const b = e.target.closest('[data-i]'); if (b) showInfo(+b.dataset.i); };
  };
  renderList();

  btn && btn.addEventListener('click', () => {
    btn.disabled = true; btn.firstChild.textContent = 'Loading 3D model… ';
    load(THREE_SRC).then(start).catch(() => { btn.disabled = false; btn.firstChild.textContent = '3D could not load. Try again '; });
  });

  function start() {
    const T = window.THREE;
    $('.poster', vp).remove();
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    vp.prepend(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D model of a house. Drag to rotate, use the plus and minus buttons to zoom.');
    renderer.domElement.setAttribute('role', 'img');
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(38, 4 / 3, .1, 200);
    scene.add(new T.HemisphereLight(0xfff8ee, 0x24392f, .75));
    const sun = new T.DirectionalLight(0xffffff, .95); sun.position.set(14, 22, 16); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 }); scene.add(sun);
    const M = c => new T.MeshStandardMaterial({ color: c, roughness: .88, metalness: .02 });
    const mats = { ground: M(0x3d5a48), stone: M(0x8e8a80), wall: M(0xeeece5), roof: M(0x2a2f31), win: new T.MeshStandardMaterial({ color: 0x1b2627, roughness: .25, metalness: .4 }), conc: M(0xb9b6ad), ext: M(0xe3e9df) };
    const box = (w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
    const gable = (w, h, len, m, x, y, z, rotY = 0) => {
      const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
      const g = new T.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2);
      const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = rotY; o.castShadow = o.receiveShadow = true; scene.add(o); return o;
    };
    box(46, .2, 46, mats.ground, 0, -.1, 0);
    box(15.4, .7, 9.4, mats.stone, -.3, .35, 0);                // foundation / stone base
    box(9.6, 5.6, 8.6, mats.wall, 2.2, 3.5, 0);                 // main two-story body
    box(4.8, 3.2, 7.6, mats.wall, -5.2, 2.3, .4);               // garage wing
    gable(9.4, 3, 10.4, mats.roof, 2.2, 6.3, 0, Math.PI / 2);   // main roof (ridge along z)
    gable(8.4, 2.4, 5.4, mats.roof, -5.2, 3.9, .4, Math.PI / 2 * 0 + Math.PI / 2);
    gable(4.6, 2.2, 1.2, mats.wall, 0, 6.3, 4.7);               // front gables
    gable(4.6, 2.2, 1.2, mats.wall, 4.4, 6.3, 4.7);
    gable(5.2, 2.5, 1.4, mats.roof, 0, 6.25, 4.75); gable(5.2, 2.5, 1.4, mats.roof, 4.4, 6.25, 4.75);
    box(5.4, 3.2, 4.2, mats.ext, 3, 2.3, -6.3);                 // rear extension
    gable(6, 1.8, 4.6, mats.roof, 3, 3.9, -6.3);
    // windows & doors on the front (z = 4.31)
    [[-.6, 5.3, 1.6, 1.3], [1, 5.3, 1, 1.3], [3.6, 5.3, 1.2, 1.3], [5.2, 5.3, 1.2, 1.3], [-.6, 2.6, 1.6, 1.6], [4.6, 2.6, 2.4, 1.6], [2.1, 2.3, 1, 2.4]].forEach(([x, y, w, h]) => box(w, h, .1, mats.win, x, y, 4.33));
    box(3.4, 2.4, .1, mats.win, -5.2, 1.9, 4.23);               // garage door
    box(.9, .9, .1, mats.win, 0, 7.3, 5.36); box(.9, .9, .1, mats.win, 4.4, 7.3, 5.36);
    box(4.2, .06, 11, mats.conc, -5.2, .03, 9.6);               // driveway
    box(1.5, .06, 4.6, mats.conc, 2.1, .03, 6.6);               // front walk
    box(46, .07, 1.8, mats.conc, 0, .035, 13.4);                // public sidewalk
    [0, 1, 2].forEach(i => box(2.2 - i * .4, .25, .5, mats.stone, 2.1, .12 + i * .25, 4.9 - i * .45)); // steps

    // hotspots (HTML buttons positioned from 3D points)
    const pts = HS.map(h => new T.Vector3(...h.p));
    HS.forEach((h, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hs'; b.textContent = i + 1; b.setAttribute('aria-label', `${i + 1}: ${h.n}`); b.setAttribute('aria-pressed', 'false'); b.onclick = () => showInfo(i); vp.append(b); });
    const hsEls = $$('.hs', vp);

    // camera orbit, render on demand
    let th = .65, ph = 1.08, rad = innerWidth < 700 ? 50 : 36, home = rad, tgt = new T.Vector3(0, 3, 1.5), goal = null;
    const resize = () => { const w = vp.clientWidth, h = vp.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(); };
    function draw() {
      cam.position.set(tgt.x + rad * Math.sin(ph) * Math.sin(th), tgt.y + rad * Math.cos(ph), tgt.z + rad * Math.sin(ph) * Math.cos(th));
      cam.lookAt(tgt); renderer.render(scene, cam);
      const w = vp.clientWidth, h = vp.clientHeight;
      pts.forEach((p, i) => { const v = p.clone().project(cam); hsEls[i].style.left = ((v.x + 1) / 2 * w) + 'px'; hsEls[i].style.top = ((1 - v.y) / 2 * h) + 'px'; hsEls[i].style.display = v.z < 1 ? '' : 'none'; });
    }
    let raf = 0; const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (goal) { th += (goal.th - th) * .12; ph += (goal.ph - ph) * .12; rad += (goal.rad - rad) * .12; if (Math.abs(goal.th - th) + Math.abs(goal.rad - rad) < .01) goal = null; else req(); } draw(); }); };
    const clamp = () => { ph = Math.min(1.45, Math.max(.35, ph)); rad = Math.min(60, Math.max(16, rad)); };
    // drag to turn; two fingers to zoom. On touch screens an up or down swipe still scrolls the page (touch-action: pan-y).
    const pt = new Map(); let gap = 0;
    const spread = () => { const [a, b] = [...pt.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    vp.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); vp.setPointerCapture(e.pointerId); goal = null; if (pt.size === 2) gap = spread(); });
    vp.addEventListener('pointermove', e => {
      const o = pt.get(e.pointerId); if (!o) return;
      const n = { x: e.clientX, y: e.clientY }; pt.set(e.pointerId, n);
      if (pt.size === 2) { const g = spread(); if (g) rad *= gap / g; gap = g; }
      else { th -= (n.x - o.x) * .008; if (e.pointerType !== 'touch') ph -= (n.y - o.y) * .006; }
      clamp(); req();
    });
    ['pointerup', 'pointercancel'].forEach(t => vp.addEventListener(t, e => pt.delete(e.pointerId)));
    vp.addEventListener('wheel', e => { e.preventDefault(); rad += e.deltaY * .02; clamp(); req(); }, { passive: false });
    vp.tabIndex = 0;
    vp.addEventListener('keydown', e => { const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (k) { e.preventDefault(); th += k[0]; ph += k[1]; clamp(); req(); } });
    const ctl = document.createElement('div'); ctl.className = 'ctl';
    ctl.innerHTML = '<button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button><button type="button" aria-label="Reset view">⟲</button>';
    vp.append(ctl);
    const [zi, zo, rs] = $$('button', ctl);
    zi.onclick = () => { goal = { th, ph, rad: Math.max(16, rad - 6) }; req(); };
    zo.onclick = () => { goal = { th, ph, rad: Math.min(60, rad + 6) }; req(); };
    rs.onclick = () => { goal = { th: .65, ph: 1.08, rad: home }; req(); };
    select = i => { const p = pts[i]; let a = Math.atan2(p.x - tgt.x, p.z - tgt.z); while (a - th > Math.PI) a -= 2 * Math.PI; while (th - a > Math.PI) a += 2 * Math.PI; goal = { th: a, ph: HS[i].p[1] > 8 ? .7 : 1.1, rad: 30 }; req(); };
    new ResizeObserver(resize).observe(vp); resize();
    showInfo(0);
  }
})();
