// The note's background: a chart of an ocean floor that fills the whole screen. It stands still, so nothing moves behind the words. Every fifth line is heavier, as on a real chart.
// It is dimmer behind the words and around the big number. Drawn once, and again only when the window changes.
(() => {
  const canvas = document.querySelector("#chart"), rail = document.querySelector("#rail"), gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power", preserveDrawingBuffer: true });
  if (!gl) { canvas.remove(); return; }
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; }, prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}"));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; uniform vec2 res,spot; uniform float dpr,slim; const float t=8.; out vec4 o;
    vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx)*2.-1.; }
    float n(vec3 p){ vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
      return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
                 mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z); }
    float floorAt(vec2 p){ vec2 q=mat2(.88,.48,-.48,.88)*p; q.x*=.6; float w=n(vec3(q*.9,t*.02+4.)); vec2 r=q+vec2(w*.8,w*-.55);
      return .42*q.y + .74*n(vec3(r*1.25,t*.028)) + .2*n(vec3(r*2.9+9.,t*.036)); }
    void main(){
      vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/dpr, size=res/dpr, p=(px-size*.5)/mix(430.,300.,slim);
      float d=distance(px,spot);
      float v=floorAt(p)*15.+40., w=fwidth(v), id=floor(v+.5), near=abs(v-id)/max(w,1e-4), heavy=step(mod(id,5.),.5);
      float line=1.-smoothstep((.45+.42*heavy)*dpr-.5,(.45+.42*heavy)*dpr+.6,near); line*=1.-smoothstep(.28,.6,w*dpr*.5);
      float step5=mod(floor(v),30.)/30., lip=fract(v), base=(.012+.05*abs(step5*2.-1.))*(1.-.45*exp(-lip*5.));   // each level is a sheet with a soft shadow at its edge
      float side=mix(mix(.2,1.,smoothstep(.45,.76,px.x/size.x)),.3,slim), quiet=1.-.6*exp(-pow(d/(size.x*mix(.13,.36,slim)),2.))*(1.-slim);
      vec3 c=vec3(.96,1.,.95)*base*mix(.75,1.,side)+vec3(.855,.875,.843)*line*(.24+.3*heavy)*side*quiet; o=vec4(c,1.);
    }`));
  gl.linkProgram(prog); gl.useProgram(prog); const u = Object.fromEntries(["res", "spot", "dpr", "slim"].map(k => [k, gl.getUniformLocation(prog, k)]));
  let last = "";
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; const d = Math.min(devicePixelRatio || 1, 3), tall = w < 760 || w < h * 1.15, id = [w, h, d].join(); if (id === last) return; last = id;
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform2f(u.spot, w * .805, h * .52); gl.uniform1f(u.dpr, d); gl.uniform1f(u.slim, tall ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const fade = () => { canvas.style.opacity = Math.max(0, 1 - rail.scrollLeft / Math.max(1, rail.clientWidth) * 2.2); }; // slides away with the note
  rail.addEventListener("scroll", fade, { passive: true }); addEventListener("resize", () => { draw(); fade(); }); canvas.addEventListener("webglcontextlost", () => { last = ""; }); draw(); fade();
})();
