/* The 3D house explorer. home.js loads this file and Three.js r128 only after the visitor asks for the model.
   Everything is drawn in code (shapes and textures), so there are no model or picture files to download.
   Units are metres: x runs left to right along the front, y is up, and z points from the house to the street. */
window.HBHouse = (() => {
  /* ---------- small helpers ---------- */
  let seed = 7;
  const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const v = seed / 2147483647; return b === undefined ? v * a : a + v * (b - a); };
  const pause = () => new Promise(ok => setTimeout(ok)); // lets the page breathe between heavy steps
  const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  const speckle = (g, w, h, n, lo, hi, a, size = 2) => { for (let i = 0; i < n; i++) { const v = rnd(lo, hi); g.fillStyle = rgb(v, v, v, a); g.fillRect(rnd(w), rnd(h), rnd(1, size), rnd(1, size)); } };

  /* ---------- textures: [colour, height] pairs ---------- */
  const art = {
    stone() { // ledge stone, 2 m tile
      const S = 512, rects = [];
      for (let y = 0; y < S;) {
        const h = Math.min(S - y, [38, 46, 54, 64][rnd(4) | 0]), rowH = S - y - h < 34 ? S - y : h;
        for (let x = 0; x < S;) { let w = rnd(56, 150); if (S - x - w < 50) w = S - x; if (rowH > 50 && rnd() < .3) { const k = rowH * rnd(.4, .6); rects.push([x, y, w, k], [x, y + k, w, rowH - k]); } else rects.push([x, y, w, rowH]); x += w; }
        y += rowH;
      }
      const shape = (g, [x, y, w, h]) => { const m = 3, r = 7; g.beginPath(); g.moveTo(x + m + r, y + m + rnd(3)); g.lineTo(x + w - m - r, y + m + rnd(3)); g.quadraticCurveTo(x + w - m, y + m, x + w - m, y + m + r); g.lineTo(x + w - m - rnd(3), y + h - m - r); g.quadraticCurveTo(x + w - m, y + h - m, x + w - m - r, y + h - m); g.lineTo(x + m + r, y + h - m - rnd(3)); g.quadraticCurveTo(x + m, y + h - m, x + m, y + h - m - r); g.lineTo(x + m + rnd(3), y + m + r); g.closePath(); };
      const col = canvas(S, S, g => {
        g.fillStyle = '#77726a'; g.fillRect(0, 0, S, S);
        rects.forEach(r => { const v = rnd(118, 188), t = rnd(-4, 16); shape(g, r); g.fillStyle = rgb(v + t, v + t * .4, v - t * .7); g.fill(); g.save(); g.clip(); for (let i = 0; i < 26; i++) { const d = rnd(-26, 26); g.fillStyle = rgb(v + d + t, v + d, v + d - t, .35); g.fillRect(r[0] + rnd(r[2]), r[1] + rnd(r[3]), rnd(6, 34), rnd(2, 7)); } g.restore(); });
        speckle(g, S, S, 5000, 60, 220, .12);
      });
      const bump = canvas(S, S, g => { g.fillStyle = '#111'; g.fillRect(0, 0, S, S); rects.forEach(r => { const v = rnd(130, 225); shape(g, r); g.fillStyle = rgb(v, v, v); g.fill(); }); speckle(g, S, S, 6000, 60, 255, .16, 6); });
      return [col, bump];
    },
    shingle() { // architectural shingles, 2 m tile
      const S = 512, rows = 14, h = S / rows, tabs = [];
      for (let r = 0; r < rows; r++) for (let x = 0; x < S;) { let w = rnd(26, 70); if (S - x - w < 24) w = S - x; tabs.push([x, r * h, w, rnd()]); x += w; }
      return [canvas(S, S, g => {
        tabs.forEach(([x, y, w, v]) => { const c = 50 + v * 34; g.fillStyle = rgb(c, c + 2, c + 6); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, 1.5, h); });
        speckle(g, S, S, 14000, 20, 150, .22); g.fillStyle = 'rgba(0,0,0,.5)'; for (let r = 0; r < rows; r++) g.fillRect(0, (r + 1) * h - 4, S, 4);
      }), canvas(S, S, g => { tabs.forEach(([x, y, w, v]) => { const k = g.createLinearGradient(0, y, 0, y + h), c = 120 + v * 70; k.addColorStop(0, rgb(c * .5, c * .5, c * .5)); k.addColorStop(1, rgb(c, c, c)); g.fillStyle = k; g.fillRect(x, y, w, h); }); g.fillStyle = '#000'; for (let r = 0; r < rows; r++) g.fillRect(0, (r + 1) * h - 3, S, 3); })];
    },
    stucco() { // 3 m tile
      return [canvas(256, 256, g => { g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 2600, 205, 255, .3, 3); }),
        canvas(256, 256, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 9000, 40, 215, .35, 3); })];
    },
    concrete() { // 4 m tile
      return [canvas(512, 512, g => {
        g.fillStyle = '#c6c2ba'; g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 90; i++) { const x = rnd(512), y = rnd(512), r = rnd(30, 110), v = rnd() < .5 ? 150 : 235; [0, -512, 512].forEach(dx => [0, -512, 512].forEach(dy => { if (x + dx + r < 0 || x + dx - r > 512 || y + dy + r < 0 || y + dy - r > 512) return; const k = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); k.addColorStop(0, rgb(v, v - 3, v - 8, .12)); k.addColorStop(1, rgb(v, v, v, 0)); g.fillStyle = k; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); })); }
        speckle(g, 512, 512, 12000, 110, 245, .16);
      }), null];
    },
    paver() { // 1 m tile
      const S = 256, bricks = [];
      for (let r = 0; r < 8; r++) for (let i = 0; i < 4; i++) bricks.push([(i * 64 + (r % 2) * 32) % S, r * 32, rnd(88, 128)]);
      const paint = (g, fill) => bricks.forEach(([x, y, v]) => [x, x - S].forEach(px => { g.fillStyle = fill(v); g.fillRect(px + 1.5, y + 1.5, 61, 29); }));
      return [canvas(S, S, g => { g.fillStyle = '#4b4a49'; g.fillRect(0, 0, S, S); paint(g, v => rgb(v, v, v + 4)); speckle(g, S, S, 3000, 60, 170, .2); }), canvas(S, S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); paint(g, v => rgb(v + 90, v + 90, v + 90)); })];
    },
    grass() { // 5 m tile
      return [canvas(512, 512, g => {
        g.fillStyle = '#567a34'; g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 18000; i++) { const v = rnd(-34, 34), x = rnd(512), y = rnd(512); g.strokeStyle = rgb(88 + v, 118 + v, 52 + v * .6, .5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-3, 3), y - rnd(3, 8)); g.stroke(); }
      }), null];
    },
    glass() { // one window: blinds seen through glass
      return [canvas(128, 256, (g, w, h) => {
        const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#8298a3'); k.addColorStop(.5, '#4d6570'); k.addColorStop(1, '#253239'); g.fillStyle = k; g.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(12,24,28,.42)'; g.fillRect(0, y, w, 2.5); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, y + 3, w, 2); }
      }), null];
    },
    leaves() { // white leaf cluster with see-through gaps; the material tints it
      return [canvas(256, 256, g => {
        for (let i = 0; i < 380; i++) { const a = rnd(Math.PI * 2), d = Math.pow(rnd(), .7) * 118, v = rnd(165, 255); g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(rnd(Math.PI * 2)); g.fillStyle = rgb(v, v, v * .94); g.beginPath(); g.ellipse(0, 0, rnd(6, 11), rnd(3, 5.5), 0, 0, 7); g.fill(); g.restore(); }
      }), null];
    },
    sky() { // all-round view: sky, clouds and a line of autumn trees; also what the windows reflect
      return [canvas(2048, 1024, (g, w, h) => {
        const k = g.createLinearGradient(0, 0, 0, h / 2); k.addColorStop(0, '#3f7fc4'); k.addColorStop(.6, '#8cbbe4'); k.addColorStop(1, '#dbe8ee'); g.fillStyle = k; g.fillRect(0, 0, w, h / 2);
        g.fillStyle = '#5f7a3c'; g.fillRect(0, h / 2, w, h / 2);
        for (let i = 0; i < 26; i++) { const cx = rnd(w), cy = rnd(170, 400), s = rnd(.5, 1.3); for (let j = 0; j < 26; j++) { const x = cx + rnd(-150, 150) * s, y = cy + rnd(-13, 13) * s, r = rnd(14, 46) * s; [0, w, -w].forEach(dx => { if (x + dx + r * 3 < 0 || x + dx - r * 3 > w) return; g.save(); g.translate(x + dx, y); g.scale(2.4, .7); const c = g.createRadialGradient(0, 0, 0, 0, 0, r); c.addColorStop(0, 'rgba(255,255,255,.17)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }); } }
        const tint = [[74, 92, 48], [96, 108, 52], [168, 126, 48], [186, 142, 56], [142, 96, 46], [62, 80, 46]];
        for (let row = 0; row < 3; row++) for (let i = 0; i < 150; i++) { const x = rnd(w), top = rnd(18, 50) - row * 9, c = tint[rnd(6) | 0], f = .72 + row * .14; for (let j = 0; j < 34; j++) { const v = rnd(-20, 20), y = h / 2 - rnd(top); g.fillStyle = rgb((c[0] + v) * f + (2 - row) * 22, (c[1] + v) * f + (2 - row) * 24, (c[2] + v) * f + (2 - row) * 26, .75); const px = (x + rnd(-15, 15) + w) % w; g.beginPath(); g.ellipse(px, y, rnd(3, 9), rnd(2, 7), 0, 0, 7); g.fill(); } }
      }), null];
    },
  };
  const tile = { stone: 2, shingle: 2, stucco: 3, concrete: 4, paver: 1, grass: 5 };

  /* ---------- the model ---------- */
  async function build(T, renderer) {
    seed = 7;
    const scene = new T.Scene(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const tex = {};
    for (const name of Object.keys(art)) {
      const pair = art[name](), size = tile[name];
      tex[name] = pair.map((c, i) => { if (!c) return null; const t = new T.CanvasTexture(c); if (!i) t.encoding = T.sRGBEncoding; t.anisotropy = aniso; if (size) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / size, 1 / size); } return t; });
      await pause();
    }
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(tex.sky[0]).texture; pm.dispose();

    const lin = c => new T.Color(c).convertSRGBToLinear(); // colours below are written the usual web way
    const std = (o, name, bump) => new T.MeshStandardMaterial(Object.assign({ roughness: .9, metalness: 0, envMapIntensity: .5 }, name && { map: tex[name][0], bumpMap: tex[name][1], bumpScale: bump || 0 }, o, o.color && { color: lin(o.color) }, o.emissive && { emissive: lin(o.emissive) }));
    // a cheaper material for the lawn and plants, which cover most of the picture; glow stands in for light from the sky
    const soft = (name, c, glow, o) => new T.MeshLambertMaterial(Object.assign({ map: tex[name][0], color: lin(c), emissive: lin(c), emissiveMap: tex[name][0], emissiveIntensity: glow }, o));
    const mats = {
      stucco: std({}, 'stucco', .006), stone: std({ color: 0xcfc8be }, 'stone', .05), cap: std({ color: 0xbfb9ad }, 'concrete'), roof: std({ roughness: .95 }, 'shingle', .03),
      white: std({ color: 0xf1efe9 }), black: std({ color: 0x17191c, roughness: .45, envMapIntensity: .9 }), door: std({ color: 0x23272c, roughness: .4, envMapIntensity: .9 }),
      wood: std({ color: 0x9a6a3c }), glass: std({ roughness: .08, metalness: .15, envMapIntensity: 1.1 }, 'glass'), metal: std({ color: 0xb9b9b4, roughness: .3, metalness: .9, envMapIntensity: 1 }),
      lamp: std({ color: 0xffe2ad, emissive: 0xffb757, emissiveIntensity: .8 }), concrete: std({ color: 0xe2ddd4 }, 'concrete'), joint: std({ color: 0x7d7a73 }), paver: std({}, 'paver', .02),
      soil: std({ color: 0x4a3426, roughness: 1 }), asphalt: std({ color: 0x55575a, roughness: 1 }), bark: std({ color: 0x5b4a3b, roughness: 1 }),
    };

    // Every part with the same material is joined into one mesh, so the whole house needs only a few draw calls.
    const bags = {}, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), EAST = V(1, 0, 0);
    const put = (name, geo, mx, keepUV) => {
      const g = geo.index ? geo.toNonIndexed() : geo; if (mx) g.applyMatrix4(mx);
      if (!g.attributes.normal) g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal, b = bags[name] = bags[name] || { p: [], n: [], u: [] };
      const nn = V(), t = V(), s = V(), v = V();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i); b.p.push(v.x, v.y, v.z); b.n.push(nn.x, nn.y, nn.z);
        if (keepUV) b.u.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
        else { if (Math.abs(nn.y) > .98) { t.copy(EAST); s.set(0, 0, -1); } else { t.crossVectors(UP, nn).normalize(); s.crossVectors(nn, t); } b.u.push(v.dot(t), v.dot(s)); } // real-world size texture mapping
      }
    };
    const at = (x, y, z, ry = 0) => new T.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    // box from its corners
    const box = (m, x0, x1, y0, y1, z0, z1, F) => { const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); put(m, g, F); };
    const poly = (m, pts, F) => { const a = []; for (let i = 1; i < pts.length - 1; i++) a.push(...pts[0], ...pts[i], ...pts[i + 1]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); put(m, g, F); };
    const prism = (m, pts, z0, z1, F, holes) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))); if (holes) s.holes = holes; const g = new T.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 20 }); g.translate(0, 0, z0); put(m, g, F); };
    const bar = (m, a, b, r) => { const d = b.clone().sub(a), g = new T.CylinderGeometry(r, r, d.length(), 6); const q = new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize()); put(m, g, new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, V(1, 1, 1))); };

    // F places a wall face: x to the right, y up, z out of the wall
    const win = (F, x0, x1, y0, y1, o = {}) => {
      const f = .075, t = o.trim === undefined ? .13 : o.trim;
      if (t) { box('white', x0 - t, x1 + t, y1, y1 + t, 0, .05, F); box('white', x0 - t, x1 + t, y0 - t, y0, 0, .08, F); box('white', x0 - t, x0, y0, y1, 0, .05, F); box('white', x1, x1 + t, y0, y1, 0, .05, F); }
      box('black', x0, x0 + f, y0, y1, 0, .1, F); box('black', x1 - f, x1, y0, y1, 0, .1, F); box('black', x0, x1, y1 - f, y1, 0, .1, F); box('black', x0, x1, y0, y0 + f, 0, .12, F);
      const n = o.panes || 1; for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; box('black', x - .04, x + .04, y0, y1, 0, .1, F); }
      if (!o.fixed) { const y = y0 + (y1 - y0) * .5; box('black', x0, x1, y - .035, y + .035, 0, .085, F); }
      for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n, g = new T.PlaneGeometry(b - a, y1 - y0); g.translate((a + b) / 2, (y0 + y1) / 2, .02); put('glass', g, F, true); }
    };
    // gable roof running along z, over the wall between c-hw and c+hw
    const gable = (c, hw, eave, pitch, zf, zb, o = {}) => {
      const s = o.side === undefined ? .42 : o.side, f = .45, bk = o.back ? .4 : 0, pk = eave + hw * pitch, w = hw + s, ye = pk - w * pitch, k = Math.sqrt(1 + pitch * pitch);
      prism('stucco', [[c - hw, o.from || 0], [c + hw, o.from || 0], [c + hw, eave], [c, pk], [c - hw, eave]], zb, zf);
      [-1, 1].forEach(d => {
        const X = v => c + d * v;
        prism('white', [[X(0), pk + .02], [X(0), pk + .1], [X(w), ye + .1], [X(w), ye + .02]], zb - bk, zf + f - .06);
        prism('black', [[X(0), pk + .1], [X(0), pk + .1 + .13 * k], [X(w + .05), ye + .1 + .13 * k - .05 * pitch], [X(w + .05), ye + .1 - .05 * pitch]], zb - bk - .03, zf + f);
        prism('black', [[X(0), pk - .1], [X(0), pk + .12], [X(w), ye + .12], [X(w), ye - .1]], zf + f - .07, zf + f + .01); // front trim board
        const y = v => pk + .115 + .13 * k - v * pitch, q = [[X(0), y(0), zf + f + .03], [X(w + .08), y(w + .08), zf + f + .03], [X(w + .08), y(w + .08), zb - bk - .05], [X(0), y(0), zb - bk - .05]];
        poly('roof', d > 0 ? q : q.reverse());
        const g0 = X(w + .04), g1 = X(w + .17); box('black', Math.min(g0, g1), Math.max(g0, g1), ye + .02, ye + .17, zb - bk, zf + f + .02); // gutter
        if (o.returns !== false) { const r0 = X(hw - .28), r1 = X(w + .02); box('black', Math.min(r0, r1), Math.max(r0, r1), ye - .12, ye + .1, zf + .0, zf + f - .02); }
      });
    };
    const hip = (x0, x1, zb, zf, y, pitch, o = .45) => {
      const a = x0 - o, b = x1 + o, c = zb - o, d = zf + o, r = (d - c) / 2, top = y + r * pitch, m = (c + d) / 2, t = y + .14, h = top + .14;
      box('white', a + .04, b - .04, y - .1, y - .04, c + .04, d - .04); box('black', a, b, y - .06, y + .15, c, d);
      box('black', a - .11, b + .11, y + .02, y + .14, d, d + .11); box('black', a - .11, b + .11, y + .02, y + .14, c - .11, c); box('black', a - .11, a, y + .02, y + .14, c, d); box('black', b, b + .11, y + .02, y + .14, c, d);
      const A = [a - .06, t, d + .06], B = [b + .06, t, d + .06], C = [b + .06, t, c - .06], D = [a - .06, t, c - .06], P = [a + r, h, m], Q = [b - r, h, m];
      poly('roof', [A, B, Q, P]); poly('roof', [C, D, P, Q]); poly('roof', [B, C, Q]); poly('roof', [D, A, P]);
    };
    // lean-to roof against a wall: high edge at zw, low edge at zf
    const pent = (F, x0, x1, zw, zf, yLow, yHigh) => {
      poly('roof', [[x0, yLow + .16, zf + .05], [x1, yLow + .16, zf + .05], [x1, yHigh + .16, zw], [x0, yHigh + .16, zw]], F);
      [[x0, true], [x1, false]].forEach(([x, l]) => { const q = [[x, yLow, zf], [x, yLow, zw], [x, yHigh + .15, zw], [x, yLow + .15, zf]]; poly('black', l ? q.reverse() : q, F); });
      box('black', x0 - .02, x1 + .02, yLow - .02, yLow + .15, zf, zf + .12, F); box('white', x0 + .02, x1 - .02, yLow - .05, yLow, zw, zf, F);
    };
    const spout = (x, z, y0, y1) => { box('black', x - .045, x + .045, y0, y1, z, z + .08); box('black', x - .045, x + .045, y0, y0 + .08, z, z + .3); };
    const front = z => at(0, 0, z);

    /* garage wing */
    gable(-7.85, 3.15, 6, .62, 0, -8, { back: true });
    box('stucco', -11.02, -4.68, 0, 3, -.4, .32);
    box('stone', -11.08, -10.2, 0, .85, -.3, .4); box('stone', -4.95, -4.72, 0, .85, -.3, .4); box('stone', -11.08, -10.95, 0, .85, -8.05, -.3);
    pent(null, -11.4, -4.7, 0, 1, 2.95, 3.4);
    { const F = front(.32), x0 = -9.95, x1 = -5.1;
      box('wood', x0 - .12, x0, 0, 2.72, 0, .1, F); box('wood', x1, x1 + .12, 0, 2.72, 0, .1, F); box('wood', x0 - .12, x1 + .12, 2.6, 2.72, 0, .1, F);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const w = (x1 - x0) / 4, a = x0 + i * w, y = r * .65; box('door', a, a + w, y + .008, y + .642, 0, .03, F); if (r < 3) box('door', a + .1, a + w - .1, y + .1, y + .55, .03, .055, F); else { box('black', a + .14, a + w - .14, y + .14, y + .5, .03, .06, F); const g = new T.PlaneGeometry(w - .36, .28); g.translate(a + w / 2, y + .32, .065); put('glass', g, F, true); } }
      box('metal', -7.6, -7.45, .5, .54, .05, .09, F); }
    box('stucco', -9.05, -5.65, 3.85, 6, -.2, .6); box('white', -9.1, -5.6, 3.78, 3.86, -.2, .66);
    pent(null, -9.4, -5.3, 0, 1, 5.95, 6.4); win(front(.6), -8.45, -7.37, 4.5, 5.75); win(front(.6), -7.33, -6.25, 4.5, 5.75);
    spout(-10.95, .33, 0, 2.95);

    /* main body */
    box('stucco', -4.7, 6.9, 0, 7.2, -9, 1);
    hip(-4.7, 6.9, -9, 1, 7.25, .6);
    gable(2.3, 4, 7.4, .66, 1.66, -4, { from: 4.5 });
    gable(4.5, 2.15, 7.35, .66, 2.2, -2.6, { from: 4.5, side: .38 });
    box('stucco', -4.7, 3.2, 0, 4.5, .9, 2.6); box('stone', -4.78, 3.24, 0, 1.05, .8, 2.68); box('cap', -4.8, 3.26, 1.05, 1.11, .8, 2.72);
    pent(null, -5.1, 7.35, 1.02, 3.05, 4.5, 5.1);
    { const L = front(2.6), U = front(1), G = front(1.66);
      win(L, -3.6, -2.25, 1.75, 3.95); win(L, -.95, .45, 1.75, 3.95); win(L, .53, 1.93, 1.75, 3.95);
      win(U, -3.5, -2.4, 5.35, 6.85); win(G, -1.25, -.02, 5.35, 6.85); win(G, .04, 1.27, 5.35, 6.85);
      win(front(2.2), 3.62, 5.38, 5.35, 7.15, { fixed: true }); }
    spout(-4.6, 2.69, 0, 4.5); spout(-4.55, 1.02, 5, 7.2); spout(2.2, 2.21, 5.1, 7);

    /* entry: stone surround, arched double door, lanterns, steps and railings */
    box('stone', 3.2, 6.95, 1.05, 4.35, .9, 1.7); box('stone', 6.5, 6.95, 0, 4.35, .9, 2.6); box('stone', 3.2, 3.5, 1.05, 4.35, .9, 2.6); box('stucco', 3.2, 6.95, 4.05, 4.5, 2.2, 2.62);
    { const F = front(1.7), c = 5, y0 = 1.12, W = 1.12, H = 2.72, spring = 1.7;
      box('black', c - W - .1, c + W + .1, y0 - .02, y0 + H + .1, 0, .06, F);
      [-1, 1].forEach(d => {
        const leaf = (inset, z0, z1, m, lift = 0) => { const s = [], a = inset + .015, b = W - inset, n = 10; const top = x => spring + (H - spring - .06) * Math.sqrt(Math.max(0, 1 - (x / W) ** 2)) - inset; s.push([a, inset + lift], [b, inset + lift]); for (let i = 0; i <= n; i++) { const x = b - (b - a) * i / n; s.push([x, Math.max(top(x), spring - inset * 2)]); } const pts = s.map(([x, y]) => [c + d * x, y0 + y]); prism(m, d > 0 ? pts : pts.reverse(), z0, z1, F); };
        leaf(0, .06, .11, 'door'); leaf(.17, .11, .13, 'black', .75); leaf(.23, .13, .155, 'door', .75);
        const a = c + d * .19, b = c + d * .93; box('black', Math.min(a, b), Math.max(a, b), y0 + .17, y0 + .72, .11, .13, F); box('door', Math.min(a, b) + .06, Math.max(a, b) - .06, y0 + .23, y0 + .66, .13, .155, F);
        const h = c + d * .1; box('metal', h - .018, h + .018, y0 + .95, y0 + 1.4, .16, .2, F);
        const l = c + d * 1.42; box('black', l - .1, l + .1, 3.02, 3.4, .1, .3, F); box('lamp', l - .075, l + .075, 3.06, 3.34, .085, .315, F); box('lamp', l - .115, l + .115, 3.06, 3.34, .125, .275, F); box('black', l - .14, l + .14, 3.38, 3.43, .06, .34, F); box('black', l - .06, l + .06, 3.43, 3.52, .13, .27, F);
      }); }
    box('cap', 3.4, 7.1, 0, 1.1, 1.6, 2.75);
    for (let i = 0; i < 6; i++) { const y = 1.1 - (i + 1) * .157, z = 2.75 + i * .33; box('concrete', 3.3 - (i > 3 ? .12 : 0), 7.5 + (i > 3 ? .12 : 0), 0, y - .05, 2.6, z + .33); box('cap', 3.27 - (i > 3 ? .12 : 0), 7.53 + (i > 3 ? .12 : 0), y - .05, y, 2.6, z + .37); }
    [3.42, 7.38].forEach(x => { const a = V(x, 2.02, 2.7), b = V(x, 1.12, 4.55); bar('black', a, b, .03); bar('black', a.clone().setY(1.26), b.clone().setY(.36), .018); bar('black', V(x, 2.02, 2.66), V(x, 1, 2.66), .032); bar('black', V(x, 1.14, 4.55), V(x, .1, 4.55), .035); for (let i = 1; i < 13; i++) { const p = a.clone().lerp(b, i / 13); bar('black', p, p.clone().setY(p.y - .76), .011); } });

    /* right wing */
    gable(8.95, 2.05, 6.85, .7, 1.4, -7, { back: true });
    box('stucco', 6.9, 11.02, 0, 3.85, 1, 2.1); box('stone', 7.5, 11.1, 0, 1.05, .9, 2.18); box('stone', 10.9, 11.08, 0, 1.05, -7.05, 1); box('cap', 7.5, 11.12, 1.05, 1.11, .9, 2.22);
    pent(null, 6.95, 11.4, 1.4, 2.55, 3.85, 4.3);
    win(front(2.1), 7.3, 10.2, 1.75, 3.45, { panes: 3 }); win(front(1.4), 7.6, 8.4, 5.2, 6.6); win(front(1.4), 9.5, 10.3, 5.2, 6.6); spout(10.95, 2.12, 0, 3.85);
    { const F = at(11, 0, 0, Math.PI / 2); win(F, -.6, .5, 5.2, 6.6); win(F, 3.2, 4.4, 5.2, 6.6); win(F, .4, 1.7, 1.8, 3.6); win(F, 3.4, 4.7, 1.8, 3.6); }
    { const F = at(-11, 0, 0, -Math.PI / 2); win(F, -5.6, -4.4, 4.2, 5.4); win(F, -3, -1.8, 4.2, 5.4); win(F, -5, -3.8, 1.2, 2.4); }

    /* back of the house, with the extension */
    { const F = at(0, 0, -9, Math.PI); [[-6.3, -5.2], [-3.4, -2.2], [-.6, .6], [2.4, 3.6]].forEach(([a, b]) => win(F, a, b, 5.55, 6.8)); win(F, -6.4, -5.1, 1.75, 3.6);
      const G = at(0, 0, -8, Math.PI); win(G, 6.6, 9, 4.2, 5.6, { panes: 2 }); win(G, 6.8, 8.6, 1.2, 2.5, { panes: 2 }); const W = at(0, 0, -7, Math.PI); win(W, -10, -8, 1.8, 3.5, { panes: 2 }); win(W, -9.7, -8.3, 5, 6.3, { panes: 2 }); }
    box('stone', -4.78, 6.96, 0, 1.05, -9.08, -8.5); box('stone', -11.08, -4.6, 0, .85, -8.08, -7.6); box('stone', 6.8, 11.08, 0, 1.05, -7.08, -6.6);
    box('stucco', -3.8, 4.3, 0, 4.1, -13.6, -8.8); box('stone', -3.88, 4.38, 0, .55, -13.68, -8.9); box('cap', -3.9, 4.4, .55, .6, -13.71, -8.9);
    { const F = at(0, 0, -13.6, Math.PI), S = at(0, 0, -9, Math.PI); pent(S, -4.7, 4.2, 0, 5.05, 4.1, 5.15);
      win(F, -2.5, 2.1, .62, 3.35, { panes: 4, fixed: true }); win(F, -3.75, -3, 1.6, 3.35); win(F, 2.6, 3.4, 1.6, 3.35);
      const tilt = Math.atan2(1.05, 5.05); [-2.6, -.25, 2.1].forEach(x => { const M = at(x, 4.74, -11.4, Math.PI).multiply(new T.Matrix4().makeRotationX(tilt)); box('black', -.5, .5, -.02, .12, -.75, .75, M); const g = new T.PlaneGeometry(.84, 1.34); g.rotateX(-Math.PI / 2); g.translate(0, .13, 0); put('glass', g, M, true); });
      const E = at(4.3, 0, 0, Math.PI / 2), K = at(-3.8, 0, 0, -Math.PI / 2); win(E, 10.3, 12.2, 1.5, 3.3, { panes: 2 }); win(K, -12.2, -10.3, 1.5, 3.3, { panes: 2 }); }
    box('cap', -2.6, 3, 0, .5, -14.4, -13.5); box('cap', -2.9, 3.3, 0, .25, -14.8, -13.5);
    box('concrete', -4.2, 4.7, 0, .06, -18.4, -13.5); [-1.2, 1.7].forEach(x => box('joint', x - .015, x + .015, .05, .064, -18.4, -14.8)); box('joint', -4.2, 4.7, .05, .064, -16.6, -16.57);
    [[-4.5, -4.2, -18.7, -13.6], [4.7, 5, -18.7, -13.6], [-4.2, 4.7, -18.7, -18.4]].forEach(([a, b, c, d]) => box('paver', a, b, 0, .07, c, d));
    await pause();

    /* planters, driveway, walks and street */
    const planter = (x0, x1) => { box('stone', x0, x1, 0, .66, 4.15, 4.5); box('cap', x0 - .05, x1 + .05, .66, .74, 4.1, 4.56); box('soil', x0, x1, 0, .6, 2.6, 4.15); };
    planter(-4.6, 3.1); planter(7.75, 11.5); box('stone', -4.6, -4.3, 0, .66, 2.65, 4.2); box('stone', 11.2, 11.5, 0, .66, 2, 4.2); box('cap', -4.65, -4.25, .66, .74, 2.65, 4.2); box('cap', 11.15, 11.55, .66, .74, 2, 4.2);
    const X0 = -10.35, X1 = -5.05;
    box('concrete', X0, X1, -.05, .06, .3, 17.6); box('joint', -7.715, -7.685, .05, .064, .35, 14.4);
    for (let z = 3; z < 14; z += 2.8) box('joint', X0, X1, .05, .064, z - .015, z + .015);
    box('paver', X0 - .55, X0, -.05, .07, .4, 14.4); box('paver', X1, X1 + .5, -.05, .07, .4, 14.4); box('paver', X0 - .55, X1 + .5, -.04, .075, 14, 14.45);
    box('concrete', X1 + .5, 11.6, -.05, .055, 4.75, 6.05); for (let x = -3.2; x < 11.5; x += 1.5) box('joint', x - .012, x + .012, .05, .06, 4.75, 6.05);
    box('concrete', -40, 40, -.05, .065, 14.5, 16.1); for (let x = -39.3; x < 40; x += 1.6) box('joint', x - .015, x + .015, .055, .07, 14.5, 16.1);
    box('cap', -45, X0 - .5, -.05, .12, 17.5, 17.72); box('cap', X1 + .5, 45, -.05, .12, 17.5, 17.72); box('asphalt', -75, 75, -.05, .015, 17.72, 25.5); box('cap', -75, 75, -.05, .12, 25.5, 25.72);

    for (const [name, b] of Object.entries(bags)) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
      const o = new T.Mesh(g, mats[name]); o.castShadow = o.receiveShadow = true; scene.add(o);
    }
    await pause();

    /* lawn, soft shade where the house meets the ground, and the sky */
    const lawn = new T.RingGeometry(.01, 88, 72, 70); lawn.rotateX(-Math.PI / 2);
    { const p = lawn.attributes.position, u = lawn.attributes.uv, c = []; // light and dark patches, so the grass is not one flat green
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), v = .8 + .1 * Math.sin(x * .41 + Math.sin(z * .33) * 2) + .08 * Math.sin(z * .72 - x * .27) + rnd(-.07, .07); u.setXY(i, x, z); c.push(v * 1.04, v, v * .9); }
      lawn.setAttribute('color', new T.Float32BufferAttribute(c, 3)); }
    const ground = new T.Mesh(lawn, soft('grass', 0xd2bfae, .1, { vertexColors: true })); ground.position.y = -.02; ground.receiveShadow = true; ground.renderOrder = 3; scene.add(ground); // drawn after the house, so hidden grass costs nothing
    const shade = canvas(256, 256, g => { g.filter = 'blur(7px)'; g.fillStyle = 'rgba(0,0,0,.55)'; const k = 256 / 36, r = (x0, x1, z0, z1) => g.fillRect((x0 + 18) * k, (z0 + 22) * k, (x1 - x0) * k, (z1 - z0) * k); r(-11.2, 11.2, -8, 1); r(-4.8, 11.6, 0, 4.7); r(-4, 4.5, -14, -8); });
    const sm = new T.Mesh(new T.PlaneGeometry(36, 36), new T.MeshBasicMaterial({ map: new T.CanvasTexture(shade), transparent: true, depthWrite: false })); sm.rotation.x = -Math.PI / 2; sm.position.set(0, .085, -4); scene.add(sm);
    const dome = new T.Mesh(new T.SphereGeometry(90, 40, 24), new T.MeshBasicMaterial({ map: tex.sky[0], side: T.BackSide, toneMapped: false })); dome.renderOrder = 4; scene.add(dome);

    /* trees, shrubs and flowers: small leaf cards facing outwards */
    const leaf = c => soft('leaves', c, .3, { alphaTest: .4, side: T.DoubleSide });
    const crown = (blobs, n, size) => {
      const MID = V(...blobs[blobs.length - 1]); // leaves are lit as one round crown
      const p = [], nm = [], u = [], q = new T.Quaternion(), e = new T.Euler();
      blobs.forEach(([bx, by, bz, r, ry = r]) => { for (let i = 0; i < n; i++) {
        const a = rnd(Math.PI * 2), h = rnd(-.75, 1), k = Math.sqrt(1 - h * h), d = rnd(.7, 1), c = V(Math.cos(a) * k * r * d, h * ry * d, Math.sin(a) * k * r * d), o = V();
        e.set(rnd(6), rnd(6), rnd(6)); q.setFromEuler(e); const s = size * rnd(.7, 1.2), co = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([x, y]) => V(x, y, 0).applyQuaternion(q).add(c).add(V(bx, by, bz)));
        [0, 1, 2, 0, 2, 3].forEach(j => { p.push(co[j].x, co[j].y, co[j].z); o.copy(co[j]).sub(MID).normalize(); nm.push(o.x, o.y + .25, o.z); u.push(j === 1 || j === 2 ? 1 : 0, j > 1 ? 1 : 0); });
      } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nm, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); return g;
    };
    const plant = (g, m, x, y, z, s = 1, r = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = r; o.castShadow = true; o.renderOrder = 2; o.customDepthMaterial = depth; scene.add(o); return o; };
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex.leaves[0], alphaTest: .45 });
    const gold = leaf(0xe0ab45), amber = leaf(0xcf8338), green = leaf(0x7d9447), dark = leaf(0x5a7d3c), bloom = leaf(0xf2f0dc), pink = leaf(0xc45f78);
    const oak = crown([[0, 6.2, 0, 2.5], [1.7, 5.2, .5, 1.8], [-1.6, 5, -.4, 1.9], [.2, 4.9, 1.6, 1.7], [-.2, 5.3, -1.7, 1.8], [.4, 8, .1, 1.6], [0, 5.6, 0, 1.9]], 60, .55);
    const trunk = (() => { const g = new T.CylinderGeometry(.13, .24, 5.4, 7); g.translate(0, 2.7, 0); return g; })();
    const trees = [];
    [[-16.5, -3, 1.15, gold], [-19, 5.5, 1, green], [-17, -11, 1.25, amber], [-10.5, -19.5, 1.3, gold], [-20, -18, 1.4, green], [9.8, -18.5, 1.25, green], [16.5, -9.5, 1.3, gold], [17.5, -1, 1.1, amber], [19.5, 7, 1, gold], [17.5, -19, 1.35, amber], [-1, -25, 1.3, gold], [6, -27, 1.4, amber]].forEach(([x, z, s, m], i) => { const o = plant(oak, m, x, 0, z, s, i * 1.7), t = new T.Mesh(trunk, mats.bark); t.castShadow = true; o.add(t); trees.push(o); });
    const bush = crown([[0, .38, 0, .47, .42], [0, .34, 0, .3, .3]], 70, .15), head = crown([[-.34, .74, .24, .13], [.3, .8, .26, .13], [0, .95, 0, .14], [-.12, .66, .55, .13], [.54, .6, .05, .12], [-.55, .6, 0, .12], [.26, .5, .56, .12], [-.36, .46, .5, .11], [0, .6, .3, .1]], 12, .075);
    [[-3.7, .95], [-2.1, 1], [-.5, .95], [1.1, 1], [2.5, .9]].forEach(([x, s], i) => { plant(bush, dark, x, .56, 3.4, s, i); plant(head, bloom, x, .56, 3.4, s, i); });
    [[8.5, .85], [9.7, .95], [10.8, .85]].forEach(([x, s], i) => { plant(bush, dark, x, .56, 3.2, s, i); plant(head, pink, x, .56, 3.2, s, i + 2); });
    [[-4.7, -10], [-5, -11.6], [5.3, -10.3], [5.5, -12], [12, -1], [12, -3], [12.1, -5], [-11.9, -2], [-11.9, -4], [-12, -6]].forEach(([x, z], i) => plant(bush, i % 3 ? dark : green, x, 0, z, 1.5, i));

    /* light */
    scene.add(new T.HemisphereLight(0xdcebff, 0x8a8f6a, .28));
    const sun = new T.DirectionalLight(0xffedd2, 1.5); sun.position.set(20, 26, 24); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .05; sun.shadow.bias = -.0004;
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 24, bottom: -24, near: 5, far: 90 }); scene.add(sun);
    const fill = new T.DirectionalLight(0xd6e4ff, .4); fill.position.set(-14, 12, -20); scene.add(fill); // soft light for the back of the house
    return { scene, trees };
  }

  /* ---------- the viewer ---------- */
  // marks: [{ n, p: marker position, look: point to look at, th: angle around the house, ph: angle from above, r: distance }]
  async function mount({ T, vp, marks, reduce, onPick }) {
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const sharp = Math.min(devicePixelRatio, 2); let moving = sharp, ratio = sharp, still = 0; // slower phones draw fewer pixels while the view moves, then one sharp picture when it stops
    renderer.setPixelRatio(ratio); renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // nothing moves, so shadows are drawn once
    const { scene, trees } = await build(T, renderer);
    const cv = renderer.domElement; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Interactive 3D model of a white two-story house with a stone base, garage and driveway. Drag to rotate, use the plus and minus buttons to zoom.');

    const cam = new T.PerspectiveCamera(36, 1, .3, 220), HOME = { x: 0, y: 3.4, z: .5, th: .42, ph: 1.37, r: 0 };
    let view = null, goal = null, fit = 1;
    const RMIN = 7, rMax = () => 36 * fit;
    const home = () => Object.assign({}, HOME, { r: 30 * fit });
    const pts = marks.map(m => new T.Vector3(...m.p));
    const hs = marks.map((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hs'; b.textContent = i + 1; b.setAttribute('aria-label', `${i + 1}: ${m.n}`); b.setAttribute('aria-pressed', 'false'); b.onclick = () => onPick(i); return b; });

    // simple solid shapes used to keep the camera outside the house and to dim markers that are behind it
    const B = (...a) => new T.Box3(new T.Vector3(a[0], a[1], a[2]), new T.Vector3(a[3], a[4], a[5]));
    const solids = [B(-10.9, 0, -7.9, -4.7, 6, -.1), B(-4.7, 0, -8.9, 6.9, 8.6, .9), B(6.9, 0, -6.9, 10.9, 6.8, 1.3), B(-3.7, 0, -13.5, 4.2, 4.1, -8.9)], hull = B(-13, -1, -16, 13, 11, 6);
    const ray = new T.Ray(), dir = new T.Vector3(), hit = new T.Vector3(), tmp = new T.Vector3();
    const place = () => {
      dir.set(Math.sin(view.ph) * Math.sin(view.th), Math.cos(view.ph), Math.sin(view.ph) * Math.cos(view.th)); tmp.set(view.x, view.y, view.z);
      let r = view.r;
      if (hull.containsPoint(tmp)) { const out = Math.min(...['x', 'y', 'z'].map(k => dir[k] ? ((dir[k] > 0 ? hull.max : hull.min)[k] - tmp[k]) / dir[k] : 1e9)); r = Math.max(r, out + 1); }
      cam.position.copy(dir).multiplyScalar(r).add(tmp); cam.position.y = Math.max(1.3, cam.position.y); cam.lookAt(tmp);
    };
    const draw = () => {
      if (!view) return;
      place();
      const len = cam.position.length(); dir.copy(cam.position).divideScalar(len);
      trees.forEach(t => { // a tree between the camera and the house steps aside
        const along = t.position.x * dir.x + t.position.z * dir.z, side = Math.abs(t.position.x * dir.z - t.position.z * dir.x);
        t.visible = !(along > 5 && along < len + 6 && side < 11 * fit);
      });
      renderer.render(scene, cam);
      const w = vp.clientWidth, h = vp.clientHeight;
      pts.forEach((p, i) => {
        const v = tmp.copy(p).project(cam), s = hs[i].style, x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; s.left = x + 'px'; s.top = y + 'px';
        s.display = v.z < 1 && x > 8 && x < w - 8 && y > 8 && y < h - 8 ? '' : 'none';
        ray.origin.copy(cam.position); ray.direction.copy(p).sub(cam.position); const d = ray.direction.length(); ray.direction.divideScalar(d);
        hs[i].classList.toggle('behind', solids.some(b => { const q = ray.intersectBox(b, hit); return q && q.distanceTo(cam.position) < d - .6; }));
      });
    };

    const setRatio = v => { ratio = v; renderer.setPixelRatio(v); size(); };
    let raf = 0, last = 0, slow = 0;
    const frame = now => {
      raf = 0; const gap = last ? now - last : 16; last = now;
      if (goal) {
        const k = reduce ? 1 : 1 - Math.exp(-Math.min(gap, 130) / 190); let left = 0;
        for (const a in goal) { const d = goal[a] - view[a]; view[a] += d * k; left += Math.abs(d) * (a === 'th' || a === 'ph' ? 12 : 1); }
        if (left < .03) { Object.assign(view, goal); goal = null; }
      }
      if (ratio !== moving) setRatio(moving);
      draw();
      if (gap > 30 && gap < 500) slow++; else if (slow) slow -= .5;
      if (slow > 3 && moving > .75) { moving = Math.max(.75, moving * .75); slow = 0; }
      if (goal) raf = requestAnimationFrame(frame);
      else { clearTimeout(still); still = setTimeout(() => { last = 0; if (!raf && ratio !== sharp) { setRatio(sharp); draw(); } }, 160); }
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const go = g => { const turn = (g.th - view.th) % (2 * Math.PI); g.th = view.th + (turn > Math.PI ? turn - 2 * Math.PI : turn < -Math.PI ? turn + 2 * Math.PI : turn); goal = g; req(); };
    const clamp = () => { view.ph = Math.min(1.52, Math.max(.4, view.ph)); view.r = Math.min(rMax(), Math.max(RMIN, view.r)); };
    const size = () => { const w = vp.clientWidth, h = vp.clientHeight; if (!w || !h) return false; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); return true; };
    const resize = () => { if (!size()) return; const f = Math.max(1, 1.42 / cam.aspect), first = !view; if (view) view.r *= f / fit; fit = f; if (first) view = home(); draw(); };

    // drag to turn; two fingers to zoom. On touch screens an up or down swipe still scrolls the page (touch-action: pan-y).
    const pt = new Map(); let gap = 0;
    const spread = () => { const [a, b] = [...pt.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    vp.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); vp.setPointerCapture(e.pointerId); goal = null; if (pt.size === 2) gap = spread(); });
    vp.addEventListener('pointermove', e => {
      const o = pt.get(e.pointerId); if (!o) return;
      const n = { x: e.clientX, y: e.clientY }; pt.set(e.pointerId, n);
      if (pt.size === 2) { const g = spread(); if (g) view.r *= gap / g; gap = g; }
      else { view.th -= (n.x - o.x) * .008; if (e.pointerType !== 'touch') view.ph -= (n.y - o.y) * .006; }
      clamp(); req();
    });
    ['pointerup', 'pointercancel'].forEach(t => vp.addEventListener(t, e => pt.delete(e.pointerId)));
    vp.addEventListener('wheel', e => { e.preventDefault(); goal = null; view.r += e.deltaY * .02; clamp(); req(); }, { passive: false });
    vp.tabIndex = 0;
    vp.addEventListener('keydown', e => { const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (k) { e.preventDefault(); goal = null; view.th += k[0]; view.ph += k[1]; clamp(); req(); } });
    cv.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; req(); });

    const ctl = document.createElement('div'); ctl.className = 'ctl';
    ctl.innerHTML = '<button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button><button type="button" aria-label="Reset view">⟲</button>';
    const [zi, zo, rs] = ctl.children, zoom = f => { const g = Object.assign({}, view, goal || {}); g.r = Math.min(rMax(), Math.max(RMIN, g.r * f)); go(g); };
    zi.onclick = () => zoom(.78); zo.onclick = () => zoom(1.28); rs.onclick = () => go(home());

    resize(); vp.prepend(cv); vp.append(...hs, ctl); new ResizeObserver(resize).observe(vp);
    return {
      select(i) { const m = marks[i], [x, y, z] = m.look; go({ x, y, z, th: m.th, ph: m.ph, r: Math.min(rMax(), m.r * (1 + (fit - 1) * .75)) }); },
      info: renderer.info, view: v => { if (v) { Object.assign(view, v); draw(); } return Object.assign({}, view); },
    };
  }
  return { mount };
})();
