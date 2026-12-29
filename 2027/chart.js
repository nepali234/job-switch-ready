// The note's background: a chart of an ocean floor that fills the whole screen and shifts very slowly. Every fifth line is heavier, as on a real chart.
// It is dimmer behind the words. When the big number lands, one soft swell runs out from it across the lines.
window.Chart = (() => {
  const canvas = document.querySelector("#chart"), rail = document.querySelector("#rail"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" }); let hit = -1e9;
  if (!gl) { canvas.remove(); return { ping() {} }; }
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; }, prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}"));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; uniform vec2 res,spot; uniform float dpr,t,ping,slim; out vec4 o;
    vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx)*2.-1.; }
    float n(vec3 p){ vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
      return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
                 mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z); }
    float floorAt(vec2 p){ vec2 q=mat2(.88,.48,-.48,.88)*p; q.x*=.6; float w=n(vec3(q*.9,t*.02+4.)); vec2 r=q+vec2(w*.8,w*-.55);
      return .42*q.y + .74*n(vec3(r*1.25,t*.028)) + .2*n(vec3(r*2.9+9.,t*.036)); }
    void main(){
      vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/dpr, size=res/dpr, p=(px-size*.5)/mix(430.,300.,slim);
      float d=distance(px,spot), front=ping*460., wave=exp(-pow((d-front)/90.,2.))*exp(-ping*.75)*step(0.,ping);
      float v=(floorAt(p)+.055*wave)*15.+40., w=fwidth(v), id=floor(v+.5), near=abs(v-id)/max(w,1e-4), heavy=step(mod(id,5.),.5);
      float line=1.-smoothstep((.45+.42*heavy)*dpr-.5,(.45+.42*heavy)*dpr+.6,near); line*=1.-smoothstep(.28,.6,w*dpr*.5);
      float step5=mod(floor(v),30.)/30., lip=fract(v), base=(.012+.05*abs(step5*2.-1.))*(1.-.45*exp(-lip*5.));   // each level is a sheet with a soft shadow at its edge
      float side=mix(mix(.2,1.,smoothstep(.45,.76,px.x/size.x)),.3,slim), quiet=1.-.6*exp(-pow(d/(size.x*mix(.13,.36,slim)),2.))*(1.-slim);
      vec3 c=vec3(.96,1.,.95)*base*mix(.75,1.,side)+vec3(.855,.875,.843)*line*(.24+.3*heavy+.5*wave)*side*quiet; o=vec4(c,1.);
    }`));
  gl.linkProgram(prog); gl.useProgram(prog); const u = Object.fromEntries(["res", "spot", "dpr", "t", "ping", "slim"].map(k => [k, gl.getUniformLocation(prog, k)]));
  let W = 0, H = 0, D = 0, busy = false, skip = false;
  function frame(ms) {
    const p = rail.scrollLeft / Math.max(1, rail.clientWidth), show = Math.max(0, 1 - p * 2.2); canvas.style.opacity = show; if (!show || document.hidden) { busy = false; return; } requestAnimationFrame(frame);
    if ((skip = !skip) && !calm) return; const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2), tall = w < 760 || w < h * 1.15; if (w !== W || h !== H || d !== D) { W = w; H = h; D = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); gl.viewport(0, 0, canvas.width, canvas.height); } else if (calm) return;
    const b = document.querySelector("#mirror .num")?.getBoundingClientRect(), age = (ms - hit) / 1000;
    gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform2f(u.spot, b ? b.left + b.width / 2 : w * .8, b ? b.top + b.height / 2 : h * .5); gl.uniform1f(u.dpr, d); gl.uniform1f(u.t, calm ? 0 : ms / 1000); gl.uniform1f(u.ping, age > 0 && age < 8 ? age : -1); gl.uniform1f(u.slim, tall ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const wake = () => { if (busy || document.hidden) return; busy = true; requestAnimationFrame(frame); };
  rail.addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake); document.addEventListener("visibilitychange", wake); wake();
  return { ping: () => { if (!calm) hit = performance.now() + 2300; } }; // about when the first digit stops
})();
