// The horizon, drawn with Three.js. app.js says where it is (window.horizon) so the graph can stand on it.
import * as THREE from "./lib/three.module.min.js";
const canvas = document.querySelector("#sky"), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
let gl; try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" }); } catch { canvas.remove(); document.body.classList.add("flat"); }
if (gl) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = { res: { value: new THREE.Vector2() }, c: { value: new THREE.Vector2() }, R: { value: 1 }, sun: { value: 0 }, dpr: { value: 1 }, t: { value: 0 }, light: { value: 1 }, air: { value: new THREE.Vector3(.86, .9, .92) }, hit: { value: new THREE.Vector3(0, 0, -1) } };
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false,
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform vec2 res,c;uniform float R,sun,dpr,t,light;uniform vec3 air,hit;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(vec2(i,3.)),h(vec2(i+1.,3.)),f);}
      void main(){
        vec2 p=vec2(gl_FragCoord.x/dpr,res.y-gl_FragCoord.y/dpr);
        float d=distance(p,c)-R, k=res.y/900.;                       // height above the ground
        float s=light*exp(-pow((p.x-sun)/(res.x*.3+90.),2.));        // brightest where you are today
        vec3 col=vec3(0.);
        float up=max(d,0.), wave=.86+.28*n(p.x*.007+n(p.x*.02)); // uneven air, standing still
        float g=.62*exp(-up/(4.*k))+.26*exp(-up/(20.*k))+.1*wave*exp(-up/(80.*k))+.035*exp(-up/(240.*k));
        vec3 sky=air*g*(.16+1.05*s)+vec3(1.)*exp(-up/(1.8*k))*(.2+.8*s);
        vec3 ground=air*.1*exp(min(d,0.)/(7.*k))*(.1+s);
        float e=.75/dpr; col=mix(ground,sky,smoothstep(-e,e,d));      // the edge blends over one real pixel, so no stair steps
        if(hit.z>=0.){                                                // T-0: a flash, then a wave running both ways along the horizon
          float a=hit.z, r=distance(p,hit.xy), front=exp(-pow((abs(p.x-hit.x)-a*res.x*.55)/(res.x*.05),2.));
          col+=vec3(1.)*(exp(-r/(90.*k))*exp(-a*3.2)*1.5+exp(-pow((r-a*520.*k)/(9.*k),2.))*exp(-a*2.2)*.6)*step(-1.,d);
          col+=air*front*exp(-a*.9)*(.9*exp(-up/(10.*k))+.4*exp(-up/(60.*k)))*smoothstep(-e,e,d);
        }
        col+=(h(gl_FragCoord.xy+t)-.5)/255.;                          // no banding
        gl_FragColor=vec4(col,1.);
      }` })));
  let w = 0, hh = 0, seen = 0, was = "", sun = null, light = 1, on = false;
  const frame = ms => {
    const o = window.horizon; if (!o) return;
    if (o.W !== w || o.H !== hh || devicePixelRatio !== seen) { seen = devicePixelRatio; w = o.W; hh = o.H; const r = Math.min(devicePixelRatio || 1, 3); gl.setPixelRatio(r); gl.setSize(w, hh); u.dpr.value = r; u.res.value.set(w, hh); }
    sun = sun === null || still ? o.sun : sun + (o.sun - sun) * .06;
    const lit = o.light ?? 1; light = still || Math.abs(lit - light) < .004 ? lit : light + (lit - light) * .05; u.light.value = light; u.c.value.set(o.W / 2, o.cy); u.R.value = o.R; u.sun.value = sun; u.t.value = still ? 0 : ms / 1000; const cr = window.craft; u.hit.value.set(cr?.shock?.x || 0, cr?.shock?.y || 0, cr?.shock ? (performance.now() - cr.shock.t0) / 1000 : -1);
    const now = [w, hh, seen, Math.round(sun * 20), light, o.cy, u.hit.value.z >= 0 && u.hit.value.z < 9 ? ms : 0].join(); if (now !== was) { was = now; gl.render(scene, cam); }
  };
  const go = () => { const want = !document.body.classList.contains("down") && !document.hidden; if (want === on && !still) return; on = want; if (still) { if (want) frame(0); } else gl.setAnimationLoop(want ? frame : null); };
  addEventListener("horizon", go); document.addEventListener("visibilitychange", () => { was = ""; go(); }); go();
}
