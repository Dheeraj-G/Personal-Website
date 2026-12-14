// @ts-nocheck
// Pixel-art cherry blossom scene: a branch under a partly visible moon,
// swaying in the wind and dropping petals. Clicking sends a gust.
// Ported from a standalone canvas sketch; kept close to the original math.
// Petals keep falling past the scene: `ov` is an optional fixed, viewport-sized
// canvas that draws the petals once they drop below the scene's bottom edge.
// Returns a cleanup function that stops the animation and removes listeners.

export function startBlossom(cv: HTMLCanvasElement, ov?: HTMLCanvasElement): () => void {
  const ctx = cv.getContext('2d');
  const octx = ov ? ov.getContext('2d') : null;
  let VW = 0, VH = 0;
  // How far below the scene's top the page continues; petals fall until then.
  const pageLimit = () => Math.max(H, document.documentElement.scrollHeight - (cv.getBoundingClientRect().top + scrollY));
  const CELL = 6, GAP = 1;
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const noise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx) * (1 - sy) + (hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx) * sy;
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BG = [0, 0, 0], BR_D = [52, 32, 22], BR_L = [92, 60, 40];
  const DEEP = [168, 28, 64], CRIM = [212, 44, 88], ROSE = [234, 96, 132], BLUSH = [244, 158, 184], PALE = [249, 196, 212], STAMEN = [128, 20, 48], GOLDS = [246, 206, 120];
  const STOPS = [[0, PALE], [.18, PALE], [.34, BLUSH], [.56, ROSE], [.8, CRIM], [1, DEEP]];
  const grad = q => { q = clamp(q, 0, 1); for (let i = 1; i < STOPS.length; i++) if (q <= STOPS[i][0]) { const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i]; return mix(ca, cb, (q - a) / ((b - a) || 1)); } return DEEP; };
  const rngFrom = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const TILT = .3;
  const MAIN = [
    { p: [[-.03, .25], [.08, .21], [.2, .2], [.3, .28], [.4, .36], [.5, .33], [.6, .29], [.68, .27], [.8, .3], [.88, .33]], r0: 17, r1: 1.2 },
    { p: [[.2, .21], [.26, .3], [.3, .38], [.34, .44], [.36, .48]], r0: 7, r1: 1 },
    { p: [[.05, .23], [.06, .3], [.08, .38], [.12, .42]], r0: 3.2, r1: 1 },
    { p: [[.07, .2], [.09, .14], [.1, .09], [.09, .06]], r0: 2.6, r1: 1 },
    { p: [[.25, .21], [.27, .15], [.28, .11]], r0: 2.2, r1: 1 },
    { p: [[.52, .32], [.55, .26], [.57, .21]], r0: 2, r1: 1 },
    { p: [[.62, .29], [.66, .35], [.7, .38]], r0: 1.8, r1: 1 },
    { p: [[.45, .36], [.48, .42], [.52, .43]], r0: 1.8, r1: 1 },
    { p: [[.72, .27], [.78, .24], [.83, .22]], r0: 1.4, r1: 1 },
    { p: [[.3, .38], [.25, .44], [.22, .48]], r0: 1.8, r1: 1 },
    { p: [[.33, .42], [.38, .4], [.41, .41]], r0: 1.4, r1: 1 },
  ];
  const SMALL = [
    { p: [[-.03, .3], [.15, .26], [.3, .3], [.45, .35], [.6, .32], [.75, .3], [.85, .31]], r0: 13, r1: 1.2 },
    { p: [[.25, .28], [.3, .2], [.33, .14]], r0: 2.6, r1: 1 },
    { p: [[.5, .34], [.56, .42], [.6, .45]], r0: 2.2, r1: 1 },
    { p: [[.68, .31], [.72, .24], [.75, .21]], r0: 1.6, r1: 1 },
  ];
  const CRATERS = [[-.55, .32, .13], [-.28, .62, .09], [-.7, .6, .07], [-.22, .24, .1], [-.8, .18, .06], [-.48, .78, .06], [-.36, .44, .05], [.05, .55, .07], [-.6, -.05, .06]];
  let W = 0, H = 0, SC = 1, cols = 0, rows = 0, branch = [], blooms = [], flowerPts = [], moon = [];
  const dots = document.createElement('canvas');

  const buildMoon = () => {
    moon = []; const MR = 165 * SC, mx = W - MR * .12, my = MR * .1;
    const L = [236, 228, 204], D = [176, 168, 146], MARE = [150, 146, 132], RIM = [250, 244, 224], ext = MR * 1.3;
    for (let r = 0; r <= Math.ceil((my + ext) / CELL); r++) for (let c = Math.floor((mx - ext) / CELL); c < cols; c++) {
      const cx = (c + .5) * CELL, cy = (r + .5) * CELL, nx = (cx - mx) / MR, ny = (cy - my) / MR, d = Math.hypot(nx, ny);
      if (d > 1) { if (d < 1.3) moon.push({ x: cx, y: cy, color: mix(BG, L, (1 - (d - 1) / .3) ** 2 * .16) }); continue; }
      let col = mix(L, D, d ** 3 * .55), glyph;
      const m = noise(nx * 2.2 + 7, ny * 2.2 + 3) * .65 + noise(nx * 5 + 1, ny * 5 + 9) * .35;
      if (m > .55) col = mix(col, MARE, clamp((m - .55) * 3, 0, .7));
      for (const [cxr, cyr, rr] of CRATERS) {
        const cd = Math.hypot(nx - cxr, ny - cyr) / rr;
        if (cd < .8) col = mix(col, D, .55 * (1 - cd * .5)); else if (cd < 1.05) { col = mix(col, RIM, .5); if (hash(c, r) < .25) glyph = '.'; }
      }
      if (hash(c * 3, r * 7) < .04) col = mix(col, D, .4);
      moon.push({ x: cx, y: cy, color: col, glyph });
    }
  };

  const spline = pts => {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < 20; k++) {
        const t = k / 20, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(pts[pts.length - 1]); return out;
  };

  const generate = () => {
    const R = rngFrom(7), map = new Map(); branch = []; blooms = []; flowerPts = [];
    const group = (limbsIn, S, Y0, rScale, fScale, off = 0, extra = 0, opt: any = {}) => {
      rScale *= SC; fScale *= SC;
      const limbs = limbsIn.map(l => ({ ...l, p: l.p.slice() }));
      if (off > 0) limbs[0].p.unshift([-(.03 + off) / S, .27]);
      const rx = limbs[0].p[0][0], ry = limbs[0].p[0][1], ryt = ry + TILT * (1 - rx) - TILT / 2;
      const toPx = ([x, y]) => { const yt = y + TILT * (1 - x) - TILT / 2; return [(1 - x * S - off) * W, (Y0 + (yt - ryt) * S) * H]; };
      const [rootX, rootY] = toPx([rx, ry]), samples = [], flowers = [], baseSpots = [], dipPx = opt.dip ? toPx(opt.dip) : null;
      limbs.forEach((l, li) => {
        const dense = spline(l.p.map(toPx)), r0 = l.r0 * rScale, r1 = l.r1 * Math.max(1, SC * .8); let L = 0; const acc = [0];
        for (let i = 1; i < dense.length; i++) { L += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]); acc.push(L); }
        let j = 0, lastBloom = 0;
        for (let s = 0; s <= L; s += 3) {
          while (j < acc.length - 2 && acc[j + 1] < s) j++;
          const a = dense[j], b = dense[j + 1], t = (s - acc[j]) / ((acc[j + 1] - acc[j]) || 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
          const r = r0 + (r1 - r0) * (s / L) ** .8, ax = b[0] - a[0], ay = b[1] - a[1], al = Math.hypot(ax, ay) || 1; samples.push({ x, y, r });
          if (li === 0 && s < L * .32 && x < W - 10) baseSpots.push({ x, y, r, nx: -ay / al, ny: ax / al });
          if (r < 4 * SC && R() < .012) { const ang = Math.atan2(ay, ax) + (R() < .5 ? 1 : -1) * (.6 + R() * .5), len = (8 + R() * 12) * fScale; for (let k = 2; k < len; k += 3) samples.push({ x: x + Math.cos(ang) * k, y: y + Math.sin(ang) * k, r: Math.max(1, SC * .8) }); }
          if (s - lastBloom > 14 * fScale && s > 14 && R() < .55) { lastBloom = s; const side = R() < .5 ? 1 : -1, o = r + 3 + R() * 8 * fScale; flowers.push({ x: x - ay / al * o * side + (R() - .5) * 5, y: y + ax / al * o * side + (R() - .5) * 5 }); }
        }
        const e = dense[dense.length - 1]; for (let k = 0; k < 2 + Math.floor(R() * 2); k++) flowers.push({ x: e[0] + (R() - .5) * 16 * fScale, y: e[1] + (R() - .5) * 14 * fScale });
      });
      if (extra && baseSpots.length) {
        const R2 = rngFrom(99);
        for (let i = 0; i < extra; i++) {
          const sp = baseSpots[Math.floor(R2() * baseSpots.length)], side = R2() < .62 ? 1 : -1, o = sp.r * (.35 + R2() * .75) + R2() * 7 * SC;
          flowers.push({ x: sp.x + sp.nx * o * side + (R2() - .5) * 8 * SC, y: sp.y + sp.ny * o * side + (R2() - .5) * 6 * SC, extra: true });
        }
      }
      if (opt.edgeBloom && baseSpots.length) {
        const sp = baseSpots.reduce((a, b) => b.x > a.x ? b : a);
        flowers.push({ x: sp.x + sp.nx * sp.r * .7 - 8 * SC, y: sp.y + sp.ny * sp.r * .7, extra: true, force: true });
      }
      const gm = Math.max(...samples.map(s => Math.hypot(s.x - rootX, s.y - rootY)));
      for (const s of samples) {
        const r = Math.max(s.r, CELL * .55), c0 = Math.floor((s.x - r) / CELL), c1 = Math.floor((s.x + r) / CELL), r0 = Math.floor((s.y - r) / CELL), r1 = Math.floor((s.y + r) / CELL);
        for (let rr = r0; rr <= r1; rr++) for (let c = c0; c <= c1; c++) {
          const cx = (c + .5) * CELL, cy = (rr + .5) * CELL; if (Math.hypot(cx - s.x, cy - s.y) > r) continue;
          let col = mix(BR_D, BR_L, clamp(.5 - (cy - s.y) / r * .5, 0, 1) * .85); if (s.r > 4 && hash(c, rr) < .08) col = mix(col, BR_D, .6);
          const d = Math.hypot(cx - rootX, cy - rootY); map.set(rr * 100000 + c, { x: cx, y: cy, color: col, dist: d, k: d / gm });
        }
      }
      const LX = -.6, LY = -.8, R3 = rngFrom(123);
      flowers.forEach(f => {
        const q_ = f.extra ? R3 : R; f.id = Math.floor(q_() * 1e6); f.dist = Math.hypot(f.x - rootX, f.y - rootY); f.k = Math.min(1, f.dist / gm);
        f.R = (6.5 + q_() * 4.5) * fScale; f.rot = q_() * 6.28; f.tilt = .65 + q_() * .35; f.bud = q_() < (f.extra ? .15 : .12); f.tone = (q_() - .5) * .2;
        if (f.force) { f.bud = false; f.R = Math.max(f.R, 10 * SC); f.tilt = Math.max(f.tilt, .85); }
        if (dipPx && !f.extra && Math.hypot(f.x - dipPx[0], f.y - dipPx[1]) < 60 * SC && hash(f.id, 3) < .38) return;
        if (!f.bud) flowerPts.push(f);
        const ext = f.R + CELL, cr = Math.cos(-f.rot), sr = Math.sin(-f.rot), bx = 3.5 * SC, by = 5 * SC;
        for (let r = Math.floor((f.y - ext) / CELL); r <= Math.floor((f.y + ext) / CELL); r++) for (let c = Math.floor((f.x - ext) / CELL); c <= Math.floor((f.x + ext) / CELL); c++) {
          const dx = (c + .5) * CELL - f.x, dy = (r + .5) * CELL - f.y, lx = dx * cr - dy * sr, ly = (dx * sr + dy * cr) / f.tilt; let col, glyph;
          if (f.bud) { const q = Math.hypot(lx / bx, ly / by); if (q > 1) continue; col = mix(mix(ROSE, DEEP, q), BLUSH, clamp((dx * LX + dy * LY) / (6 * SC), 0, .4)); }
          else {
            const rr = Math.hypot(lx, ly), th = Math.atan2(ly, lx), lobe = Math.abs(Math.cos(2.5 * th)), Rt = f.R * (.55 + .45 * lobe ** .6); if (rr > Rt) continue;
            const q = rr / f.R, kk = Math.round(th / (Math.PI * 2 / 5)), pv = (hash(f.id, kk) - .5) * .16;
            col = grad(q + f.tone + pv); col = mix(col, DEEP, (1 - lobe) * .22 * Math.min(1, q * 2));
            const rl = Math.hypot(dx, dy) || 1, light = (dx / rl) * LX + (dy / rl) * LY;
            col = light > 0 ? mix(col, PALE, light * .22 * q) : mix(col, DEEP, -light * .14 * q);
            if (rr > Rt - CELL * .6) col = mix(col, DEEP, .18);
            if (q < .12) col = mix(PALE, GOLDS, .2); else if (q > .16 && q < .32 && hash(c, r) < .4) { col = STAMEN; glyph = "'"; }
          }
          blooms.push({ x: (c + .5) * CELL, y: (r + .5) * CELL, color: col, glyph, dist: f.dist, k: f.k });
        }
      });
    };
    group(MAIN, .62, .31, .8, .9, .09, 9, { dip: [.4, .36], edgeBloom: true });
    group(SMALL, .3, .53, .6, .75);
    branch = [...map.values()];
    buildMoon();
  };

  const resize = () => {
    W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; SC = clamp(Math.min(W / 680, H / 460), .6, 2.2);
    const d = devicePixelRatio || 1; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0); cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL);
    generate(); dots.width = cv.width; dots.height = cv.height; const g = dots.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (ov) { VW = innerWidth; VH = innerHeight; ov.width = Math.round(VW * d); ov.height = Math.round(VH * d); octx.setTransform(d, 0, 0, d, 0, 0); }
  };

  let t = 0, wind = .5, gust = 0; const petals = [];
  const sway = (dist, k) => { const w = Math.sin(t * 1.1 + dist * .006 / SC) * .6 + Math.sin(t * .5 + dist * .002 / SC), amp = (2.5 + (wind + gust) * 9) * SC * k ** 1.6; return [w * amp * .35, w * amp]; };
  const spawn = (x, y, vx, vy) => { const tone = Math.random(); petals.push({ x, y, vx, vy, ph: Math.random() * 6.28, spin: 2.5 + Math.random() * 4, rot: Math.random() * 6.28, rotv: (Math.random() - .5) * 3, depth: Math.random() < .25 ? .55 : 1, base: grad(.55 + tone * .45), tip: grad(.15 + tone * .3) }); };
  const spawnFromFlower = () => { const f = flowerPts[Math.floor(Math.random() * flowerPts.length)]; if (!f) return; const [ox, oy] = sway(f.dist, f.k); spawn(f.x + ox, f.y + oy, -8 - Math.random() * 15, 6 + Math.random() * 10); };

  // Below the bridge's deck, petals slowly fade out and are gone by fadeLen further down.
  const fadeZone = () => {
    const br = document.querySelector('.blossom-bridge');
    if (!ov || !br || !br.dataset.deckBottom) return null;
    const start = br.getBoundingClientRect().top - cv.getBoundingClientRect().top + Number(br.dataset.deckBottom);
    return { start, len: Math.max(260, innerHeight * .55) };
  };
  const fadeAt = (y, z) => z ? 1 - clamp((y - z.start) / z.len, 0, 1) : 1;

  const update = dt => {
    t += dt; gust = Math.max(0, gust - dt * .6); wind = .45 + .35 * Math.sin(t * .21) * Math.sin(t * .13 + 1);
    if (Math.random() < dt * (.3 + (wind + gust) * .6) * Math.max(1, W / 1000)) spawnFromFlower();
    const z = fadeZone(), limit = ov ? (z ? Math.min(pageLimit(), z.start + z.len) : pageLimit()) : H;
    for (let i = petals.length - 1; i >= 0; i--) {
      // Below the scene the wind dies down, so petals drift mostly straight down the page.
      const calm = ov ? 1 - .8 * clamp((petals[i].y - H) / (H * .5), 0, 1) : 1;
      const p = petals[i], tvx = -(18 + (wind + gust) * 35) * calm * p.depth * SC, tvy = (22 + Math.sin(p.ph * .5) * 8) * p.depth * SC;
      p.vx += (tvx - p.vx) * Math.min(1, dt * .8); p.vy += (tvy - p.vy) * Math.min(1, dt * .6); p.ph += dt * p.spin; p.rot += dt * p.rotv;
      p.x += p.vx * dt + Math.cos(p.ph) * 10 * dt; p.y += p.vy * dt; if (p.x < -20 || p.y > limit + 20) petals.splice(i, 1);
    }
  };

  const drawPetal = (p, fade, put) => {
    const len = 1 + Math.round(2 * Math.abs(Math.sin(p.ph))), ux = Math.cos(p.rot), uy = Math.sin(p.rot), flip = Math.cos(p.ph) > 0;
    if (len === 1) { put(p.x, p.y, { color: mix(BG, mix(p.base, p.tip, .5), fade), glyph: "'" }); return; }
    for (let k = 0; k < len; k++) { const g = k / (len - 1); let col = mix(p.base, p.tip, flip ? g : 1 - g); if (!flip) col = mix(col, DEEP, .12); put(p.x + ux * k * CELL, p.y + uy * k * CELL, { color: mix(BG, col, fade) }); }
  };
  const paint = (g, cells, top) => {
    g.font = `bold ${CELL + 3}px ui-monospace,Menlo,Consolas,monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [key, c] of cells) {
      const x = key % cols, y = Math.floor(key / cols); g.fillStyle = `rgb(${c.color[0] | 0},${c.color[1] | 0},${c.color[2] | 0})`;
      if (c.glyph) g.fillText(c.glyph, (x + .5) * CELL, top + (y + .5) * CELL); else g.fillRect(x * CELL + GAP / 2, top + y * CELL + GAP / 2, CELL - GAP, CELL - GAP);
    }
  };

  // Soft placement for anything that moves: a cell-sized square at an exact (sub-cell)
  // position overlaps up to four cells. The one it covers most is drawn solid; the
  // others it covers a fair share of get a dim glyph, but only where nothing solid
  // is drawn. As a piece moves, its edges flicker gently instead of whole cells popping.
  const EDGE = ':=+*';
  const softPut = (cells, fringe, x, y, cell, ok) => {
    const fx = x / CELL - .5, fy = y / CELL - .5, c0 = Math.floor(fx), r0 = Math.floor(fy), ax = fx - c0, ay = fy - r0;
    const opts = [[c0, r0, (1 - ax) * (1 - ay)], [c0 + 1, r0, ax * (1 - ay)], [c0, r0 + 1, (1 - ax) * ay], [c0 + 1, r0 + 1, ax * ay]];
    let best = opts[0]; for (const o of opts) if (o[2] > best[2]) best = o;
    for (const [c, r, w] of opts) {
      if (!ok(c, r)) continue;
      const key = r * cols + c;
      if (o_eq(best, c, r)) cells.set(key, cell);
      else if (w > .22 && !fringe.has(key)) fringe.set(key, { color: mix(BG, cell.color, .25 + w * .7), glyph: cell.glyph || EDGE[Math.floor(hash(c, r) * EDGE.length)] });
    }
  };
  const o_eq = (o, c, r) => o[0] === c && o[1] === r;
  // Fringe glyphs go underneath: never over a solid cell.
  const merge = (cells, fringe) => { for (const [k, v] of fringe) if (!cells.has(k)) cells.set(k, v); return cells; };

  const draw = () => {
    ctx.drawImage(dots, 0, 0, W, H); const cells = new Map(), fringe = new Map();
    const inScene = (c, r) => c >= 0 && c < cols && r >= 0 && r < rows;
    const put = (x, y, cell) => { const c = Math.floor(x / CELL), r = Math.floor(y / CELL); if (inScene(c, r)) cells.set(r * cols + c, cell); };
    const soft = (x, y, cell) => softPut(cells, fringe, x, y, cell, inScene);
    for (const m of moon) put(m.x, m.y, m);
    for (const p of petals) if (p.depth < 1) drawPetal(p, .5, soft);
    for (const b of branch) { const [ox, oy] = sway(b.dist, b.k); soft(b.x + ox, b.y + oy, b); }
    for (const b of blooms) { const [ox, oy] = sway(b.dist, b.k); soft(b.x + ox, b.y + oy, b); }
    for (const p of petals) if (p.depth === 1) drawPetal(p, 1, soft);
    paint(ctx, merge(cells, fringe), 0);
  };

  // Petals below the scene, drawn on the fixed overlay on the same cell grid.
  const drawOverlay = () => {
    if (!octx) return;
    octx.clearRect(0, 0, VW, VH);
    const top = cv.getBoundingClientRect().top, cells = new Map(), fringe = new Map();
    const below = (c, r) => { const sy = top + r * CELL; return r >= rows && c >= 0 && c < cols && sy > -CELL && sy < VH; };
    const put = (x, y, cell) => softPut(cells, fringe, x, y, cell, below);
    const z = fadeZone();
    for (const p of petals) if (p.depth < 1) drawPetal(p, .5 * fadeAt(p.y, z), put);
    for (const p of petals) if (p.depth === 1) drawPetal(p, fadeAt(p.y, z), put);
    paint(octx, merge(cells, fringe), top);
  };

  resize();
  for (let i = 0; i < 14; i++) { const fx = Math.random(); spawn(W * (.2 + .75 * fx), Math.min(H - 10, H * (.38 + Math.random() * .56)), -22 * SC, 18 * SC); }
  // Start with a few petals already drifting down the rest of the page.
  if (ov) { const z0 = fadeZone(), below = (z0 ? Math.min(pageLimit(), z0.start + z0.len) : pageLimit()) - H; for (let i = 0; i < below / 140; i++) spawn(W * (.05 + .9 * Math.random()), H + Math.random() * below, -4 * SC, 18 * SC); }

  const onClick = e => {
    const box = cv.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top; gust = 1.4;
    const near = flowerPts.filter(f => Math.hypot(f.x - x, f.y - y) < 200 * SC), src = near.length ? near : flowerPts;
    for (let i = 0; i < 10; i++) { const f = src[Math.floor(Math.random() * src.length)]; if (!f) break; const [ox, oy] = sway(f.dist, f.k), dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) || 1; spawn(f.x + ox, f.y + oy, (dx / d * 60 - 30) * SC, dy / d * 40 * SC); }
    if (reduce) { draw(); drawOverlay(); }
  };
  cv.addEventListener('click', onClick);

  let rt;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { resize(); draw(); drawOverlay(); }, 120); };
  addEventListener('resize', onResize);
  // With motion reduced there is no animation loop, so redraw the overlay as the page scrolls.
  const onScroll = () => { if (reduce) drawOverlay(); };
  addEventListener('scroll', onScroll, { passive: true });

  let last = performance.now(), raf = 0;
  const tick = now => { raf = requestAnimationFrame(tick);
    // The petal overlay is fixed to the window: repaint it every frame so petals
    // stay locked to the page while it scrolls instead of jittering.
    // Everything moves a little every frame rather than in 30fps steps.
    update(Math.min(.1, (now - last) / 1000)); last = now;
    drawOverlay();
    // Only repaint the scene while any of it is on screen; petals below it always move.
    if (cv.getBoundingClientRect().bottom > 0) draw(); };
  draw(); drawOverlay(); if (!reduce) raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(rt);
    cv.removeEventListener('click', onClick);
    removeEventListener('resize', onResize);
    removeEventListener('scroll', onScroll);
  };
}
