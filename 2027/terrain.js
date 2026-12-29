// A mountain drawn as contour lines, like a terrain map seen from straight above. Each goal has its own.
// Every height is its own sheet. Higher sheets are nearer to the eye, so when the page moves they slide further and cover the ground behind them.
{
  const $ = s => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, rail = $("#rail"), cover = $("#cover");
  const LEVELS = 18, CELL = 12, RISE = .62, PAD = 220; // RISE: how much closer the highest sheet is
  // Each hill: center x, center y, width, height, turn, how tall. Positions are parts of the screen.
  const WIDE = [[[.735, .47, .54, .42, -.5, 1], [1.06, .16, .5, .36, .3, .5], [.72, .92, .4, .24, .2, .3]], [[.75, .43, .46, .5, .5, 1], [.98, .82, .42, .34, .2, .55], [.56, .2, .3, .26, 0, .3]], [[.7, .5, .6, .34, .3, 1], [.97, .26, .34, .42, -.3, .74]]];
  const SLIM = [[[1.02, .62, .62, .56, .4, 1], [1.1, .3, .4, .4, .2, .4]], [[1, .58, .56, .64, -.3, 1], [1.05, .95, .4, .4, .2, .5]], [[.98, .64, .7, .46, .2, 1], [1.08, .3, .4, .4, 0, .5]]];
  // Landing pages: the same lines, but a pit. Center x, center y, width, height, turn, and a second dent that keeps the rim uneven.
  const PIT = [[[.7, .475, .36, .29, -.35, 1], [.8, .38, .2, .15, .3, .16]], [[.71, .48, .34, .31, .4, 1], [.6, .56, .18, .16, 0, .15]], [[.7, .44, .4, .29, .15, 1], [.83, .5, .2, .18, -.4, .17]], [[.81, .54, .22, .42, .06, 1], [.86, .3, .1, .12, 0, .06]]]; // the last one is the mirror: a tall oval
  const DENT = [[[.75, .628, .36, .25, -.3, 1], [.95, .56, .2, .15, 0, .16]], [[.75, .632, .34, .25, .35, 1], [.5, .66, .2, .14, 0, .15]], [[.72, .58, .42, .32, .1, 1], [.98, .64, .2, .18, 0, .15]], [[.5, .53, .36, .31, .04, 1], [.7, .3, .09, .05, 0, .06]]];
  const rough = (u, v) => Math.sin(u * 1.7 + Math.sin(v * 1.3) * 1.4) * .5 + Math.sin(v * 2.3 - u * .9 + Math.sin(u * 2.1)) * .32 + Math.sin(u * 4.1 + v * 3.3) * .13;
  const goal = () => Math.round(rail.scrollLeft / Math.max(1, rail.clientWidth)), shape = () => { const g = goal(); return g ? (g - 1) % 3 : 3; };
  function land(W, H, n, lift, deep) { // one closed shape per height
    const u = W < 760 ? 330 : Math.min(620, W * .4), nx = Math.ceil((W + PAD * 2) / CELL), ny = Math.ceil((H * deep + PAD * 2) / CELL), z = new Float64Array(nx * ny), hills = (W < 760 ? SLIM : WIDE)[n].map(([cx, cy, rx, ry, t, h]) => [cx * W, (cy - lift) * H, rx * u, ry * u, Math.cos(t), Math.sin(t), h]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = i * CELL - PAD, y = j * CELL - PAD; let v = 0; for (const [cx, cy, rx, ry, a, b, h] of hills) { const p = ((x - cx) * a + (y - cy) * b) / rx, q = ((y - cy) * a - (x - cx) * b) / ry; v += h * Math.exp(-(p * p + q * q)); }
      z[j * nx + i] = v * (1 + .26 * rough(x / u * 2.3 + n * 2.6, y / u * 2.3 - n * 1.7));
    }
    return d3.contours().size([nx, ny]).thresholds(d3.range(LEVELS).map(k => .12 + k * .056))(z).map(c => { const p = new Path2D();
      for (const poly of c.coordinates) for (const ring of poly) { const q = ring.slice(0, -1).map(([a, b]) => [(a - .5) * CELL - PAD, (b - .5) * CELL - PAD]), m = q.length; if (m < 8) continue; const half = i => [(q[i % m][0] + q[(i + 1) % m][0]) / 2, (q[i % m][1] + q[(i + 1) % m][1]) / 2]; p.moveTo(...half(0)); for (let i = 1; i <= m; i++) p.quadraticCurveTo(...q[i % m], ...half(i)); p.closePath(); }
      return p; });
  }
  const slim = (W, H, n) => n === 3 ? W < 760 || W < H * 1.15 : W < 760; // on a tall screen the mirror stands behind the words
  const spot = (W, H, n) => { const [cx, cy] = (slim(W, H, n) ? DENT : PIT)[n][0]; return [cx * W, cy * H]; };
  function place() { // tells fall.js where the abyss is
    const W = $("#peak").clientWidth, H = $("#peak").clientHeight; if (!W) return; const [x, y] = spot(W, H, shape()), s = 1 / 2.15, ox = W / 2 + (x - W / 2) * .5, oy = H / 2 + (y - H / 2) * .5;
    window.abyss = { x: x + (ox - x) * .3, y: y + H * (W < 760 ? .012 : .022), deepX: ox + (x - ox) * s, deepY: oy + (y - oy) * s, man: W < 760 ? Math.min(62, H * .074) : Math.min(140, W * .088, H * .15) };
  }
  // The hole as numbers: how far out each depth reaches in every direction. That lets a ring sit at any depth, so the rings can keep coming.
  const TURNS = 96, DEPTHS = 40, holes = {};
  function hole(W, H, n) {
    const id = W + "x" + H + n; if (holes[id]) return holes[id]; const u = W < 760 ? 330 : Math.min(620, W * .4), own = n === 3 && slim(W, H, n), hills = (slim(W, H, n) ? DENT : PIT)[n].map(([cx, cy, rx, ry, a, h]) => [cx * W, cy * H, rx * (own ? W : u), ry * (own ? H : u), Math.cos(a), Math.sin(a), h]), [cx, cy] = hills[0], out = [];
    for (let i = 0; i < TURNS; i++) { const a = i / TURNS * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), row = new Float32Array(DEPTHS + 1); let low = 9, d = DEPTHS, was = 0;
      for (let q = 0; q <= Math.max(u * 1.1, own ? H * .6 : 0) && d >= 0; q += 2) { const x = cx + c * q, y = cy + s * q; let v = 0; for (const [hx, hy, rx, ry, ca, sa, h] of hills) { const p = ((x - hx) * ca + (y - hy) * sa) / rx, w = ((y - hy) * ca - (x - hx) * sa) / ry; v += h * Math.exp(-(p * p + w * w)); }
        v *= 1 + .13 * rough(x / u * 2.3 + n * 2.6, y / u * 2.3 - n * 1.7); low = Math.min(low, v); while (d >= 0 && low <= .1 + d / DEPTHS * .8) row[d--] = q; was = q; }
      while (d >= 0) row[d--] = was; out.push(row); }
    for (let d = 0; d <= DEPTHS; d++) { const ring = out.map(r => r[d]); for (let i = 0; i < TURNS; i++) { let v = 0, w = 0; for (let e = -4; e <= 4; e++) { const g = Math.exp(-e * e / 6); v += ring[(i + e + TURNS) % TURNS] * g; w += g; } out[i][d] = v / w; } }
    return holes[id] = out;
  }
  // Stars: scattered at random, never inside the abyss, fading out toward the horizon, and dimmer behind the words of the note. Half of them breathe very slowly.
  const skies = [$("#stars"), $("#twinkle")]; let drawn = "";
  function stars() {
    const W = innerWidth, H = skies[0].clientHeight, h = window.horizon, g = goal(); if (!W || !h || h.W !== W) return; const n = shape(), id = [W, H, n].join(); if (id === drawn) return; drawn = id;
    const dpr = Math.min(devicePixelRatio || 1, 3), table = hole(W, H, n), [cx, cy] = spot(W, H, n), rnd = d3.randomLcg(.37), ctx = skies.map(c => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const x = c.getContext("2d"); x.scale(dpr, dpr); return x; });
    for (let i = 0, N = Math.round(W * H / (W < 760 ? 3600 : 5200)); i < N; i++) {
      const x = rnd() * W, y = rnd() * H, size = rnd() ** 5, glow = rnd(), up = g ? Math.hypot(x - h.W / 2, y - h.cy) - h.R : H; if (up < 6) continue;
      const a = Math.atan2(y - cy, x - cx) / (Math.PI * 2), rim = table[Math.floor((a + 1) % 1 * TURNS) % TURNS][0]; if ((g || !slim(W, H, 3)) && Math.hypot(x - cx, y - cy) < rim + 5) continue; // on a phone the note's oval fills the screen, so there they show through
      const c = ctx[i % 2], bright = (.3 + .35 * glow + .45 * size) * Math.min(1, up / (H * .2)) * (!g && (slim(W, H, 3) || x < W * .64) && y > 80 ? .5 : 1); c.fillStyle = `rgb(${glow > .7 ? "214 224 236" : "236 238 232"}/${bright})`; c.beginPath(); c.arc(x, y, .5 + size * 1.1, 0, 7); c.fill();
    }
  }
  // look() says where the camera should be: x, y, how visible, and whether anyone can see it.
  function mountain(canvas, { lift, deep, power, look, pit }) {
    const ctx = canvas.getContext("2d"), made = {}; let W = 0, H = 0, dpr = 1, busy = false, x = 0, y = 0, px = 0, aim = 0;
    const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || w === W && Math.abs(h - H) < 2) return; W = w; H = h; dpr = Math.min(devicePixelRatio || 1, pit ? 2 : 2.5); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); for (const k in made) delete made[k]; y = look().y; };
    const get = n => made[n] ||= pit ? hole(W, H, n) : land(W, H, n, lift, deep);
    function draw(v) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); if (v.show <= 0) return; const vx = W / 2, vy = H / 2, soft = power * v.show * (W < 760 ? .7 : 1);
      if (pit) { // deepest ring first, then each nearer sheet with a hole cut in it. The rings rise past him, so the fall never ends. Scrolling down follows him in.
        const n = shape(), [cx, cy] = spot(W, H, n), ox = vx + (cx - vx) * .5, oy = vy + (cy - vy) * .5, table = hole(W, H, n), RINGS = 20, phase = calm || n === 3 && slim(W, H, 3) ? .5 : performance.now() / 1000 * .42;
        const depth = []; for (let i = 0; i < RINGS; i++) depth.push([(i + 1 - phase % 1) / RINGS, i + Math.floor(phase)]); depth.sort((a, b) => b[0] - a[0]);
        const want = n === 3 ? .1 + .95 * (window.noteDone ?? 1) : 1.05; built = n !== 3 || want < built - .3 ? want : built + (want - built) * .06; // the note's circle gains depth as he types: rings are added from the rim inward
        for (const [f, id] of depth) { const made = Math.max(0, Math.min(1, (built - f) / .07)); if (!made) continue;
          const s = 1 / Math.max(.25, 1 + 1.15 * f - v.dive * .75), key = id % 4 === 0, near = Math.min(1, f / .09), far = Math.min(1, (1 - f) / .12) * made, g = 34 * Math.min(1, f * 6) * Math.pow(1 - f, 1.5) * v.show, d = f * DEPTHS, lo = Math.min(DEPTHS - 1, Math.floor(d)), mix = d - lo, p = new Path2D(), pts = [];
          for (let a = 0; a < TURNS; a++) { const q = table[a][lo] + (table[a][lo + 1] - table[a][lo]) * mix, w = a / TURNS * Math.PI * 2; pts.push([ox + (cx + Math.cos(w) * q - ox - x - px) * s, oy + (cy + Math.sin(w) * q - oy - y) * s]); }
          const half = a => [(pts[a % TURNS][0] + pts[(a + 1) % TURNS][0]) / 2, (pts[a % TURNS][1] + pts[(a + 1) % TURNS][1]) / 2]; p.moveTo(...half(0)); for (let a = 1; a <= TURNS; a++) p.quadraticCurveTo(...pts[a % TURNS], ...half(a)); p.closePath();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const cut = new Path2D(p); cut.rect(-50, -50, W + 100, H + 100); ctx.fillStyle = `rgb(${g} ${g + 1} ${g})`; ctx.fill(cut, "evenodd");
          ctx.lineWidth = key ? 1.5 : 1; ctx.strokeStyle = `rgb(218 223 215/${(key ? .52 : .28) * (1 - f * .72) * near * far * v.show})`; ctx.stroke(p);
        }
        return;
      }
      get(shape() % 3).forEach((p, k) => {
        const f = k / (LEVELS - 1), s = 1 + RISE * f, key = k % 4 === 0, g = (4 + 22 * f) * v.show; // every fourth line is stronger, as on a real map
        ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (vx - (vx + x + px) * s), dpr * (vy - (vy + y) * s)); ctx.fillStyle = `rgb(${g} ${g + 1} ${g})`; ctx.fill(p, "evenodd");
        ctx.lineWidth = (key ? 1.35 : .9) / s; ctx.strokeStyle = `rgb(214 219 211/${((key ? .3 : .15) + .3 * f) * soft})`; ctx.stroke(p);
      });
    }
    let skip = 0, built = .1;
    function frame() { const v = look(), k = calm ? 1 : .22; if (pit && !calm && v.on && !document.hidden) { // the abyss is always moving; at rest half the frames are plenty
        const lively = Math.abs(aim - px) > .15 || v.dive > 0 || v.x !== x; x = v.x; px += (aim - px) * k; if (lively || (skip = !skip)) draw(v); requestAnimationFrame(frame); return; }
      x = v.x; y += (v.y - y) * k; px += (aim - px) * k; draw(v); if (v.on && (Math.abs(v.y - y) > .15 || Math.abs(aim - px) > .15)) requestAnimationFrame(frame); else busy = false; }
    const wake = () => { if (busy || !look().on) return; size(); if (!W) return; busy = true; requestAnimationFrame(frame); };
    return { wake, point: v => { aim = v * 46; wake(); }, ready: () => { size(); if (W) for (const n of pit ? [0, 1, 2, 3] : [0, 1, 2]) setTimeout(() => get(n), 120 * n); } };
  }
  const main = mountain($("#peak"), { lift: 0, deep: 1, power: 1, pit: true, look: () => { const p = rail.scrollLeft / Math.max(1, rail.clientWidth), off = p - Math.round(p); return { x: off * innerWidth * .45, y: 0, dive: Math.min(1, scrollY / innerHeight), show: Math.max(0, 1 - Math.abs(off) * 2) * (p < .5 ? (slim(innerWidth, innerHeight, 3) ? .42 : .9) : 1), on: scrollY < innerHeight }; } });
  const task = mountain($("#depth"), { lift: 0, deep: 2.1, power: 1, look: () => ({ x: 0, y: Math.max(0, Math.min(innerHeight * 1.05, (scrollY - innerHeight) * .42)), show: 1, on: !cover.hidden && scrollY > 1 }) });
  const drift = () => { const p = rail.scrollLeft / Math.max(1, rail.clientWidth), off = p - Math.round(p), o = Math.max(0, 1 - Math.abs(off) * 2.4); for (const c of skies) { c.style.transform = `translateX(${-off * innerWidth * .16}px)`; c.parentNode.style.opacity = o; } }; // far away, so they slide the least
  const both = () => { place(); stars(); drift(); main.wake(); task.wake(); };
  addEventListener("horizon", () => stars());
  addEventListener("scroll", both, { passive: true }); rail.addEventListener("scroll", both, { passive: true }); addEventListener("resize", both);
  document.addEventListener("visibilitychange", both);
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { const v = e.clientX / innerWidth - .5; main.point(v); task.point(v); } }, { passive: true });
  place(); stars(); dispatchEvent(new Event("abyss")); main.wake(); setTimeout(() => { main.ready(); if (!cover.hidden) task.ready(); }, 700);
}
