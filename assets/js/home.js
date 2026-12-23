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
