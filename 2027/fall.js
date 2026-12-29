// The astronaut above the abyss. He never stops falling: a slow tumble, arms and legs working. Scroll down and he drops into the dark.
import * as THREE from "./lib/three.module.min.js";
import data from "./astronaut.js";
const canvas = document.querySelector("#faller"), rail = document.querySelector("#rail"), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
let gl; try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" }); } catch { canvas.remove(); }
if (gl) {
  const raw = (s, C) => new C(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), geo = new THREE.BufferGeometry(), visor = raw(data.m, Uint8Array), tint = new Float32Array(visor.length * 3);
  visor.forEach((v, i) => tint.set(v ? [.012, .014, .014] : [.74, .75, .73], i * 3));
  geo.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(raw(data.p, Int16Array), v => v / 32000), 3)); geo.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(raw(data.n, Int8Array), v => v / 120), 3));
  geo.setAttribute("color", new THREE.BufferAttribute(tint, 3)); geo.setIndex(new THREE.BufferAttribute(raw(data.i, Uint16Array), 1));
  geo.setAttribute("limb", new THREE.BufferAttribute(Float32Array.from(raw(data.w, Uint8Array), v => v / 255), 4));
  const clock = { value: 0 }, joint = i => `vec3(${data.j[i].map(v => v.toFixed(4)).join(",")})`, skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .04, side: THREE.DoubleSide });
  skin.onBeforeCompile = s => { s.uniforms.clock = clock; s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
    attribute vec4 limb; uniform float clock;
    vec3 spin(vec3 v, vec3 a, float r){ float c=cos(r), s=sin(r); return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c); }
    vec3 swing(vec3 v, vec3 j, float w, float x, float z){ return w<.004 ? v : spin(spin(v-j, vec3(0.,0.,1.), z*w), vec3(1.,0.,0.), x*w)+j; }
    vec3 flail(vec3 v, float point){ float t=clock;
      v=swing(v, ${joint(0)}*point, limb.x, .42*sin(t*1.25), .34*sin(t*1.6+.6)); v=swing(v, ${joint(1)}*point, limb.y, .42*sin(t*1.1+2.2), .34*sin(t*1.45+3.4));
      v=swing(v, ${joint(2)}*point, limb.z, .4*sin(t*1.2+1.1), .12*sin(t*.9)); return swing(v, ${joint(3)}*point, limb.w, .4*sin(t*1.2+4.1), .12*sin(t*.8+2.)); }`)
    .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal=flail(objectNormal,0.);").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed=flail(transformed,1.);"); };
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(40, 1, .1, 20), man = new THREE.Mesh(geo, skin);
  const sun = new THREE.DirectionalLight(0xffffff, 2.3), back = new THREE.DirectionalLight(0xffffff, .5); sun.position.set(-1.1, 1.3, 1); back.position.set(1, -.6, -.8); eye.position.z = 3.3; scene.add(man, sun, back, new THREE.HemisphereLight(0xffffff, 0x000000, .22));
  const poses = [[-.62, -.38, .3], [-.5, .5, -.42], [-.75, -.1, .62]]; // a different tumble for each goal
  let size = 0, busy = false, aim = 0, px = 0, goal = -1, t0 = 0, y = 0;
  function frame(now) {
    const W = innerWidth, a = window.abyss; if (!a) { busy = false; return; }
    const p = rail.scrollLeft / Math.max(1, rail.clientWidth), n = Math.round(p), off = p - n, k = still ? 1 : .3; if (n !== goal) { goal = n; t0 = now; }
    y += (scrollY - y) * k; px += (aim - px) * k; const s = a.man, d = Math.min(1, y / innerHeight), drop = still ? 1 : Math.min(1, (now - t0) / 420), land = 1 - Math.pow(1 - drop, 3), z = (1.55 - .55 * land) / (1 + d * 4.2) * (still ? 1 : 1 + .09 * Math.sin(now / 2100)), dx = still ? 0 : 7 * Math.sin(now / 1700), dy = still ? 0 : 9 * Math.sin(now / 2300 + 1);
    if (size !== s) { size = s; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2.5)); gl.setSize(s * 1.9, s * 1.9); }
    if (!n && Math.abs(off) < .5) { canvas.style.opacity = 0; busy = false; return; } // nobody in the mirror but him
    const q = poses[(n + 2) % 3]; const t = still ? 0 : now / 1000; clock.value = t;
    man.rotation.set(q[0] - d * 1.5 + .34 * Math.sin(t * .43), q[1] + px * .5 + off * 1.1 + .55 * Math.sin(t * .31), q[2] + d * 1.7 + (1 - land) * -.35 + t * .2);
    // he is the nearest thing to the eye, so he slides further than the rings; falling pulls him to the deepest one
    canvas.style.transform = `translate3d(${a.x + (a.deepX - a.x) * d * 1.2 - off * W * .62 - px * 34 - s * .95 + dx}px,${a.y + (a.deepY - a.y) * d - s * .95 + dy}px,0) scale(${z})`; canvas.style.opacity = Math.max(0, 1 - Math.abs(off) * 2.2) * Math.min(1, .25 + land) * (1 - Math.max(0, d - .55) * 2);
    gl.render(scene, eye); if (scrollY < innerHeight && !document.hidden && (!still || Math.abs(scrollY - y) > .3)) requestAnimationFrame(frame); else busy = false;
  }
  const wake = () => { if (busy || document.hidden || scrollY >= innerHeight) return; busy = true; requestAnimationFrame(frame); };
  addEventListener("scroll", wake, { passive: true }); rail.addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake); addEventListener("abyss", wake); document.addEventListener("visibilitychange", wake);
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { aim = e.clientX / innerWidth - .5; wake(); } }, { passive: true }); wake();
}
