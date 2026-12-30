// The picture on My day: the flag going up on Iwo Jima, February 23, 1945, filmed by Marine Sgt. Bill Genaust (public domain, U.S. Marine Corps).
// It belongs to the page: the whole frame, never zoomed in, its edges melting into the black. The first time each day it fades in slowly and plays once, a little slower than life,
// then rests on its last frame with the flag up. Touching the picture plays it again. No button, and nothing on the page waits for it.
// Drawn from ten sheets of pictures (film/1.webp to film/10.webp, 12 frames each), because phones can refuse to start a video by themselves.
{
  const canvas = Object.assign(document.createElement("canvas"), { className: "film", width: 960, height: 720 }), ctx = canvas.getContext("2d"), SHEETS = 10, PER = 12, COLS = 4, FW = 480, FH = 360, LAST = SHEETS * PER - 2, PACE = 8.4; // frames a second; it was filmed at 12
  canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Marines raising the flag on Iwo Jima, 1945");
  const sheets = []; let raf = 0, playing = false, grain = null;
  const sheet = i => sheets[i] ||= new Promise((ok, no) => { const m = new Image(); m.onload = () => { sheets[i].img = m; ok(m); }; m.onerror = () => { sheets[i] = null; no(new Error("no film")); }; m.src = `film/${i + 1}.webp`; });
  function noise() { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 96 + Math.random() * 64; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c; }
  const put = (n, alpha) => { const img = sheets[Math.floor(n / PER)]?.img, f = n % PER; if (!img) return false; ctx.globalAlpha = alpha; ctx.drawImage(img, (f % COLS) * FW, Math.floor(f / COLS) * FH, FW, FH, 0, 0, 960, 720); return true; };
  function draw(at) { // one frame melts into the next, so the slower pace stays smooth
    const n = Math.min(LAST, Math.floor(at)); ctx.globalCompositeOperation = "source-over"; if (!put(n, 1)) return false; if (at > n) put(n + 1, Math.min(1, at - n));
    grain ||= noise(); ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = .3; const x = -Math.random() * 380, y = -Math.random() * 380; for (let i = x; i < 960; i += 384) for (let j = y; j < 720; j += 384) ctx.drawImage(grain, i, j, 384, 384); return true;
  }
  const rest = () => { cancelAnimationFrame(raf); playing = false; sheet(SHEETS - 1).then(() => { if (!playing) { draw(LAST); canvas.classList.add("shown"); } }).catch(() => {}); };
  async function play() {
    if (playing) return; playing = true; canvas.classList.remove("shown"); const from = performance.now();
    try { await sheet(0); await new Promise(r => setTimeout(r, Math.max(0, 500 - (performance.now() - from)))); if (!playing) return; for (let i = 1; i < SHEETS; i++) sheet(i).catch(() => {}); draw(0); canvas.classList.add("shown"); let at = 0, last = 0, wait = 0;
      raf = requestAnimationFrame(function step(t) { if (!playing) return; const dt = Math.min(80, t - last || 16); last = t; if (canvas.isConnected && !document.hidden) { const go = Math.min(LAST, at + dt / 1000 * PACE); if (draw(go)) { at = go; wait = 0; } else if ((wait += dt) > 6000) return rest(); } if (at >= LAST) { playing = false; return; } raf = requestAnimationFrame(step); });
    } catch { playing = false; }
  }
  canvas.addEventListener("click", play);
  window.Film = { canvas, play, rest, get playing() { return playing; } };
}
