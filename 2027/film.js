// The picture on My day: the flag going up on Iwo Jima, February 23, 1945, filmed by Marine Sgt. Bill Genaust (public domain, U.S. Marine Corps).
// It belongs to the page: soft edges melting into the black. The view starts on the men and follows the flag to the middle of the page as it goes up (that move is already in the pictures).
// The first time each day it fades in and plays once: the flag goes up slowly, then waves at the speed of life, then rests in the middle. Touching the picture plays it again. No button, and nothing waits for it.
// Drawn from 25 sheets of pictures (film/1.webp to film/25.webp, 12 frames each), because phones can refuse to start a video by themselves. Extra frames were drawn between the
// real ones by following the motion, so slow stays smooth: never fade two far-apart frames together, it shows two poles.
{
  const FW = 420, FH = 390, canvas = Object.assign(document.createElement("canvas"), { className: "film", width: FW * 2, height: FH * 2 }), ctx = canvas.getContext("2d"), SHEETS = 25, PER = 12, COLS = 4, LAST = 286;
  const UP = 112, RISE = 8.5, WAVE = 23; // frame where the pole stands, seconds it takes to get there, then frames a second (2 for each one filmed, at 12 a second)
  canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Marines raising the flag on Iwo Jima, 1945");
  let sheets = [], raf = 0, playing = false, grain = null, edge = null;
  const sheet = i => sheets[i] ||= new Promise((ok, no) => { const m = new Image(); m.onload = () => { if (sheets[i]) sheets[i].img = m; ok(m); }; m.onerror = () => { sheets[i] = null; no(new Error("no film")); }; m.src = `film/${i + 1}.webp?v=35`; });
  const soft = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // Starts gently, moves steadily, and meets the waving part at its own speed, so nothing jerks when the pole stands up. The last pictures slow to a stop. It rests on 286, where the whole flag is in the picture (after that its tip leaves the old film).
  const frameAt = s => { if (s >= RISE) { const at = UP + (s - RISE) * WAVE, left = LAST - 16; if (at < left) return at; const u = Math.min(1, (at - left) / 32); return LAST - 16 * (1 - u) ** 2; } const t = s / RISE, a = 5 / UP * RISE, b = WAVE / UP * RISE * .8; return UP * ((t ** 3 - 2 * t * t + t) * a + (3 * t * t - 2 * t ** 3) + (t ** 3 - t * t) * b); };
  function noise() { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 96 + Math.random() * 64; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c; }
  function melt() { const c = document.createElement("canvas"); c.width = FW; c.height = FH; const x = c.getContext("2d"), d = x.createImageData(FW, FH); for (let j = 0, k = 3; j < FH; j++) for (let i = 0; i < FW; i++, k += 4) d.data[k] = 255 * soft((1 - ((2 * i / FW - 1) ** 4 + (2 * j / FH - 1) ** 4) ** .25) / .34) + Math.random() * .9; x.putImageData(d, 0, 0); return c; } // a rounded shape, so the corners of the flag are not cut
  const put = (n, alpha) => { const img = sheets[Math.floor(n / PER)]?.img, f = n % PER; if (!img) return false; ctx.globalAlpha = alpha; ctx.drawImage(img, (f % COLS) * FW, Math.floor(f / COLS) * FH, FW, FH, 0, 0, FW * 2, FH * 2); return true; };
  function draw(at) {
    const n = Math.min(LAST, Math.floor(at)); ctx.globalCompositeOperation = "source-over"; if (!put(n, 1)) return false; if (at > n) put(n + 1, Math.min(1, at - n));
    grain ||= noise(); edge ||= melt(); ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = .3; const x = -Math.random() * 380, y = -Math.random() * 380; for (let i = x; i < FW * 2; i += 384) for (let j = y; j < FH * 2; j += 384) ctx.drawImage(grain, i, j, 384, 384);
    ctx.globalCompositeOperation = "destination-in"; ctx.globalAlpha = 1; ctx.drawImage(edge, 0, 0, FW * 2, FH * 2); return true;
  }
  const near = i => { for (let k = 0; k < SHEETS; k++) if (k >= i && k <= i + 3) sheet(k).catch(() => {}); else if (k < i) sheets[k] = null; }; // loads just ahead and lets go of what has played, so it stays light on a phone
  const rest = () => { cancelAnimationFrame(raf); playing = false; sheet(Math.floor(LAST / PER)).then(() => { if (!playing) { draw(LAST); canvas.classList.add("shown"); } }).catch(() => {}); };
  async function play() {
    if (playing) return; playing = true; canvas.classList.remove("shown"); const from = performance.now();
    try { await sheet(0); await new Promise(r => setTimeout(r, Math.max(0, 500 - (performance.now() - from)))); if (!playing) return; near(0); draw(0); canvas.classList.add("shown"); let s = 0, last = 0, wait = 0, on = 0;
      raf = requestAnimationFrame(function step(t) { if (!playing) return; const dt = Math.min(80, t - last || 16); last = t; if (canvas.isConnected && !document.hidden) { const at = frameAt(s + dt / 1000), k = Math.floor(at / PER); if (k !== on) near(on = k); if (draw(at)) { s += dt / 1000; wait = 0; } else if ((wait += dt) > 6000) return rest(); if (at >= LAST) { playing = false; return; } } raf = requestAnimationFrame(step); });
    } catch { playing = false; }
  }
  canvas.addEventListener("click", play);
  window.Film = { canvas, play, rest, get playing() { return playing; } };
}
