/* Home page: Blueprint-to-Reality scroll story (plain JS, scroll-linked) and the lazy 3D house explorer (Three.js). */
(() => {
  const { $, $$, reduce, R } = window.HB || { $: s => document.querySelector(s), $$: s => [...document.querySelectorAll(s)] };
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const THREE_SRC = R + 'assets/js/vendor/three-r128.min.js'; // self-hosted, so the page runs no third-party code

  /* ================= Blueprint to Reality ================= */
  const sec = $('#blueprint'), stage = $('#b2r-stage');
  if (sec && stage) {
    const steps = $$('#b2r-steps li'), tag = $('#b2r-tag'), layers = $$('.ly', stage);
    let cur = -1;
    const setStep = i => {
      if (i === cur) return; cur = i;
      steps.forEach((s, k) => { s.classList.toggle('on', k <= i); s.classList.toggle('cur', k === i); });
      tag.textContent = i >= 5 ? 'Completed Hayat Builder project' : 'Conceptual model';
    };
    if (reduce || !('IntersectionObserver' in window)) { sec.classList.add('static'); setStep(5); }
    else {
      // Each picture slides open over its own slice [from, to] of the scroll. The frame moves one way and the picture
      // inside moves the other way, so the picture stands still. Only transforms change, which keeps phones smooth.
      const cuts = innerWidth <= 900 ? [[0, .2], [.28, .39], [.43, .54], [.58, .68], [.72, .82], [.87, .97]] : [[0, .14], [.2, .32], [.36, .49], [.53, .65], [.69, .8], [.85, .97]], marks = cuts.map(([a, b]) => (a + b) / 2); marks[0] = 0;
      const parts = layers.map((el, i) => ({ el, inner: el.firstElementChild, a: cuts[i][0], b: cuts[i][1], side: el.classList.contains('side'), v: -1, on: null }));
      const render = p => {
        parts.forEach(o => { o.n = Math.min(1, Math.max(0, (p - o.a) / (o.b - o.a))); });
        parts.forEach((o, i) => {
          const on = o.n > 0 && !(parts[i + 1] && parts[i + 1].n === 1 && parts[i + 1].ready); // hidden before its turn and once fully covered
          if (on !== o.on) { o.on = on; o.el.style.visibility = on ? 'visible' : 'hidden'; }
          if (!on || o.n === o.v) return;
          const d = (1 - o.n) * 100; o.v = o.n;
          o.el.style.transform = o.side ? `translate3d(${-d}%,0,0)` : `translate3d(0,${d}%,0)`;
          o.inner.style.transform = o.side ? `translate3d(${d}%,0,0)` : `translate3d(0,${-d}%,0)`;
          o.el.classList.toggle('mv', o.n < 1);
        });
        let i = 0; marks.forEach((m, k) => { if (p >= m) i = k; }); setStep(i);
      };
      // fetch and unpack the pictures shortly before the section is reached, not while it is moving
      const warm = new IntersectionObserver(es => {
        if (!es[0].isIntersecting) return; warm.disconnect();
        parts.forEach(o => { const im = o.el.querySelector('img'), done = () => { o.ready = true; render(shown); }; im.loading = 'eager'; im.decode().then(done, () => { if (im.complete && im.naturalWidth) done(); else im.addEventListener('load', done, { once: true }); }); });
      }, { rootMargin: '120% 0px' });
      let shown = 0, raf = 0, near = false;
      // on phones the drawing starts while the section is still scrolling in, so the frame is never empty
      const target = () => { const lead = innerWidth <= 900 ? innerHeight * .45 : 0, r = sec.getBoundingClientRect(); return Math.min(1, Math.max(0, (lead - r.top) / Math.max(1, r.height - innerHeight + lead))); };
      const loop = () => {
        const t = target(); shown += (t - shown) * .16;
        if (Math.abs(t - shown) < .0008) shown = t;
        render(shown); raf = near && shown !== t ? requestAnimationFrame(loop) : 0;
      };
      const kick = () => { if (near && !raf) raf = requestAnimationFrame(loop); };
      new IntersectionObserver(es => { near = es[0].isIntersecting; if (!near) { shown = target(); render(shown); } kick(); }).observe(sec);
      addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick);
      render(0); warm.observe(sec);
    }
  }

  /* ================= 3D house explorer ================= */
  const vp = $('#x3d-vp'), btn = $('#x3d-load'), side = $('#x3d-side'), list = $('#x3d-list');
  if (!vp) return;
  // p: where the marker sits. look, th, ph, r: where the camera goes when it is chosen (see house3d.js).
  const HS = [
    { n: 'New house construction', p: [-3, 5.1, 2.9], look: [.8, 4.2, 0], th: -.3, ph: 1.4, r: 24, url: 'services/new-house-construction', d: 'Custom residential construction and the development of new homes, from foundation to finished exterior.' },
    { n: 'House extensions', p: [.3, 3.75, -13.9], look: [.3, 2.6, -11.5], th: Math.PI - .5, ph: 1.25, r: 15, url: 'services/extensions', d: 'Expand existing residential and commercial properties with space that ties into the original structure.' },
    { n: 'Roofing & structure', p: [4.5, 9.2, 1.6], look: [3, 8.2, 0], th: .5, ph: 1.05, r: 15, url: 'services/new-house-construction', d: 'Framing, roof structure and structural elements are part of our new home and addition work.' },
    { n: 'Concrete driveways', p: [-7.7, .15, 8.4], look: [-7, 1.4, 5], th: -.25, ph: 1.2, r: 16, url: 'services/concrete-driveways', d: 'Durable concrete driveways, including stamped and decorative finishes where available.' },
    { n: 'Sidewalks', p: [3.2, .15, 15.3], look: [2.2, 1.6, 9.5], th: .55, ph: 1.2, r: 17, url: 'services/sidewalk-installation', d: 'Safe and functional concrete walkways for residential and commercial properties.' },
    { n: 'Renovations & additions', p: [-7.35, 5.1, .8], look: [-7.4, 4.3, 0], th: -.45, ph: 1.4, r: 12, url: 'services/renovations-additions', d: 'Property improvements, structural additions and renovations.' },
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
    Promise.all([load(THREE_SRC), load(vp.dataset.src)])
      .then(() => window.HBHouse.mount({ T: window.THREE, vp, marks: HS, reduce, onPick: showInfo }))
      .then(house => { $('.poster', vp).remove(); select = house.select; if (active >= 0) showInfo(active); })
      .catch(() => { btn.disabled = false; btn.firstChild.textContent = '3D could not load. Try again '; });
  });
})();
