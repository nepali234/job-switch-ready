// The sea under the big number on the note: rows of slow waves drawn as fine lines, far to near, with the number's reflection broken up by the water.
window.Sea = (() => {
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches; let now = null;
  const swell = (x, j, t) => .6 * Math.sin(x * .0062 + t * .34 + j * .42) + .34 * Math.sin(x * .0135 - t * .5 + j * 1.3) + .16 * Math.sin(x * .031 + t * .8 + j * 2.1);
  function start(canvas, word, num) { // num: the element whose size the reflection copies
    const me = now = { shown: 0 }, ctx = canvas.getContext("2d"), pic = document.createElement("canvas"), pen = pic.getContext("2d"); let W = 0, H = 0, dpr = 1, size = 0, wide = 0, skip = false;
    const font = () => `500 ${size}px "Kode Mono",monospace`;
    function fit() {
      const w = canvas.clientWidth, h = canvas.clientHeight, s = parseFloat(getComputedStyle(num).fontSize); if (w === W && h === H && s === size || !w) return; W = w; H = h; size = s; dpr = Math.min(devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); pen.font = font(); const m = pen.measureText(word); num.style.setProperty("--drop", ((size - m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) / 2 / size - .012).toFixed(3)); // sink the box so the digits stand on the waterline
      wide = num.firstElementChild.getBoundingClientRect().width; pic.width = Math.ceil((wide + 20) * dpr); pic.height = Math.ceil(size * dpr); pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.font = font(); pen.letterSpacing = "-.02em"; pen.fillStyle = "#969c93"; pen.translate(10, 0); pen.scale(wide / pen.measureText(word).width, -1); pen.fillText(word, 0, 0); // upside down, feet at the top
    }
    function draw(ms) {
      const t = calm ? 0 : ms / 1000, ROWS = 30, cx = W / 2; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
      for (let j = 0; j < ROWS; j++) {
        const z = j / (ROWS - 1), y = 1 + (H + 34) * Math.pow(z, 1.7), tall = .5 + 25 * Math.pow(z, 1.2), far = .16 + z, p = new Path2D(); p.moveTo(-4, y + swell(-cx / far, j, t) * tall); for (let x = 4; x <= W + 8; x += 8) p.lineTo(x, y + swell((x - cx) / far, j, t) * tall);
        const body = new Path2D(p); body.lineTo(W + 8, H + 40); body.lineTo(-4, H + 40); const deep = 5 + 9 * z; ctx.fillStyle = `rgb(${deep} ${deep + 1} ${deep})`; ctx.fill(body);
        const a = (j ? (j % 4 ? .3 : .6) : .8) * (1 - z * .3), g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, `rgb(218 223 215/${a * .3})`); g.addColorStop(.5, `rgb(218 223 215/${a})`); g.addColorStop(1, `rgb(218 223 215/${a * .3})`); ctx.strokeStyle = g; ctx.lineWidth = j % 4 ? 1 : 1.4; ctx.stroke(p); // brighter in the middle, like moonlight
      }
      if (me.on) me.shown = Math.min(1, Math.max(0, (ms - me.on - 1500) / 1800)); if (!me.shown) return;
      const step = 2, reach = Math.min(size * .8, H - 4); for (let d = 0; d < reach; d += step) { const f = d / reach, off = swell(d * 34, 3, t * 2.4) * (1.5 + 15 * f); ctx.globalAlpha = me.shown * .5 * Math.pow(1 - f, 1.3) * (.75 + .25 * Math.sin(d * .5 + t * 1.6)); ctx.drawImage(pic, 0, d * dpr, pic.width, step * dpr, cx - wide / 2 - 10 + off, 3 + d, wide + 20, step); } ctx.globalAlpha = 1;
    }
    function frame(ms) {
      if (me !== now || !canvas.isConnected) return; fit(); const r = canvas.getBoundingClientRect(); if (W && !document.hidden && r.top < innerHeight && r.right > 0 && r.left < innerWidth && (calm || (skip = !skip))) draw(ms); if (!calm || !me.shown) requestAnimationFrame(frame);
    }
    (document.fonts?.load ? document.fonts.load('500 40px "Kode Mono"') : Promise.resolve()).finally(() => { size = 0; requestAnimationFrame(frame); });
    return { rise: () => { me.on = calm ? -1e6 : performance.now(); if (calm) requestAnimationFrame(frame); } };
  }
  return { start };
})();
