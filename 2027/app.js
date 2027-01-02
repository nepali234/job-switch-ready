{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

// Dates are "YYYY-MM-DD"; today is always Seattle's date.
const day = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const gap = (a, b) => Math.round((day(b) - day(a)) / 864e5);
const nice = (s, o = { month: "long", day: "numeric" }) => day(s).toLocaleDateString("en-US", o);
const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return nice(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`); };

// Everything he has ticked. Store (store.js) keeps it in this browser and in the repo.
let S = Store.view();

// ---- the two real goals ----
const ai = DATA.ai;
const box = {}; ai.skills.forEach((s, i) => s && s.steps.forEach(b => box[b.id] = { ...b, i, skill: s }));
ai.days.forEach(d => d.boxes.forEach(id => box[id].day = d.date));
const tasks = Object.values(box).filter(b => b.from);
// The task at hand is the first one he has not marked done. The calendar never moves it: only he does. A finished one stays up for the rest of that day, unless he asks for the next.
let ahead = ""; try { ahead = localStorage.getItem("g27-ahead") || ""; } catch {} // the finished task he has already moved on from
const planDay = () => { const t = iso(), a = ai.days, open = a.find(d => !S.days[d.date]) || null, last = a.filter(d => S.days[d.date] === t && (!open || d.date < open.date)).at(-1); return !open ? a.at(-1) : last && last.date !== ahead ? last : open; };
const early = () => iso() < ai.days[0].date && !ai.days.some(d => S.days[d.date]); // the plan has a start date that is still to come
const solved = () => S.solved;
const probs = DATA.nc.flatMap(c => c.problems.map(([name, diff, slug]) => ({ name, diff, slug, cat: c.name })));
function twoToday() {
  const s = solved(), t = iso(), did = probs.filter(p => s[p.slug] === t);
  return [...did, ...probs.filter(p => !s[p.slug])].slice(0, Math.max(2, did.length));
}
// Each goal gives the graph three things: the plan, what he did, and how far along today is (all from 0 to 1).
const clamp = v => Math.max(0, Math.min(1, v));
// The deadlines are a coin flip on purpose. The small arrows are the pace that leaves an even chance, not the perfect plan, and the light on the horizon is the chance itself: its ordinary brightness at even,
// brighter above it, darker below. No words or numbers on the page ever say so. RATE is what an ordinary week brings (6 days in 7, and for LeetCode one extra problem on weekend days); checked against tests/even-chance.py.
const RATE = { ai: 6 / 7, nc: 2 };
const daysLeft = (from, due, did) => gap(iso() > from ? iso() : from, due) + (did ? 0 : 1); // with today, until today's work is done
const chance = (have, all, left, rate) => have >= all ? 1 : left <= 0 ? 0 : 1 / (1 + Math.exp(-1.7 * (have - all + rate * left) / (rate * Math.sqrt(.22 * left + (.06 * left) ** 2))));
function aiGraph() {
  const ds = ai.days, all = tasks.length, from = ds[0].date, len = gap(from, DATA.aiGoal.deadline), dates = tasks.map(b => S.boxes[b.id]).filter(Boolean); // the deadline is later than the last task: the days between are spare
  let n = 0; const want = ds.map(d => (n += d.boxes.length) / all);
  return { from, at: clamp(gap(from, iso()) / len), have: dates.length, all, plan: p => want[Math.round(ds.length - RATE.ai * (1 - p) * len) - 1] || 0, chance: chance(aiFar(), ds.length, daysLeft(from, DATA.aiGoal.deadline, aiDid()), RATE.ai), mine: p => dates.filter(o => gap(from, o) <= p * len + .01).length / all };
}
// Days from today until the last AI task, at an ordinary week's pace.
const aiFar = () => { // tasks behind him: the ones he marked done, but no further than the boxes he can explain, so the light never disagrees with his arrow
  const have = tasks.filter(b => S.boxes[b.id]).length; let n = 0; const reach = ai.days.filter(d => (n += d.boxes.length) <= have).length; return Math.min(reach, ai.days.filter(d => S.days[d.date]).length);
};
const aiDid = () => ai.days.some(d => S.days[d.date] === iso());
const aiLeft = () => { const n = Math.ceil((ai.days.length - aiFar()) / RATE.ai), wait = gap(iso(), ai.days[0].date); return Math.max(0, n - (aiDid() ? 0 : 1) + Math.max(0, wait)); };
// Days from today until the last NeetCode problem, at 2 a day. Before the start date, the count begins there.
const ncLeft = () => { const n = probs.filter(p => !solved()[p.slug]).length, wait = gap(iso(), DATA.ncFrom); return Math.max(0, wait > 0 ? wait - 1 + Math.ceil(n / 2) : Math.ceil((n - twoToday().filter(p => !solved()[p.slug]).length) / 2)); };
function ncGraph() { // from where he stood on the start date (planStart and planHave in ../data/goals.json)
  const a = DATA.ncFrom, len = gap(a, DATA.ncDue), dates = Object.values(solved()), when = dates.map(d => gap(a, d));
  return { from: a, at: clamp(gap(a, iso()) / len), have: dates.length, all: 150, plan: p => Math.max(DATA.ncHave, 150 - RATE.nc * (1 - p) * len) / 150, chance: chance(dates.length, 150, daysLeft(a, DATA.ncDue, twoToday().every(p => solved()[p.slug])), RATE.nc), mine: p => when.filter(d => d <= p * len + .01).length / 150 };
}
const goals = () => [
  { id: "mirror", name: "A note to self", graph: null }, // where he always lands
  { id: "day", nav: "My day", name: "My day", graph: null }, // his thoughts, and when he got up, worked, trained and went to bed
  { id: "ai-agents", nav: "AI agents", name: DATA.aiGoal.name, due: DATA.aiGoal.deadline, graph: aiGraph() },
  { id: "neetcode", nav: "NeetCode", name: "Finish NeetCode 150", due: DATA.ncDue, graph: ncGraph() },
  ...S.goals.map((g, i) => { const from = g.from || iso(); return { ...g, nav: g.name.length > 16 ? g.name.slice(0, 15).trim() + "…" : g.name, mine: i, graph: { from, at: clamp(gap(from, iso()) / Math.max(1, gap(from, g.due))), plan: p => p, mine: () => 0 } }; }),
  { id: "wisdom", nav: "House of Wisdom", name: "House of Wisdom", graph: null }, // a passage to read slowly
  { id: "new", nav: "Next goal", name: "Your next goal", graph: null },
];

// ---- first page: one stage, and scrolling changes which goal is on it ----
let list = [], at = 0, first = true;
const svg = d3.select("#graph"), N = 13, ts = d3.range(N).map(i => i / (N - 1)); // 13 real points, joined by a smooth curve
svg.html(`<defs><linearGradient id="fade" gradientUnits="userSpaceOnUse"><stop stop-color="#8ca678" stop-opacity=".3"/><stop offset="1" stop-color="#8ca678"/></linearGradient><filter id="halo" x="-15%" y="-60%" width="130%" height="220%"><feMorphology in="SourceAlpha" operator="dilate" radius="4"/><feGaussianBlur stdDeviation="1.6" result="a"/><feFlood flood-color="#000"/><feComposite in2="a" operator="in"/></filter><path id="track"/><path id="lane"/></defs>
  <path class="ground" fill="none" stroke="#fff" stroke-width="1.25" stroke-opacity=".7"/><g class="weeks" stroke="#fff"></g><line class="drop" stroke="#fff" stroke-opacity=".3"/>
  <path class="plan" fill="none" stroke="#fff" stroke-width="1.25" stroke-opacity=".6" stroke-linejoin="round"/>
  <path class="proj" fill="none" stroke="#8ca678" stroke-width="1.5" stroke-dasharray="1 6" stroke-linecap="round"/><line class="alt" stroke="#fff" stroke-opacity=".5" stroke-dasharray="1 5" stroke-linecap="round"/>
  <path class="mine" fill="none" stroke="url(#fade)" stroke-width="3"/><circle class="spot" fill="none" stroke="#8ca678" stroke-width="1.5"/>
  <path class="aim" fill="none" stroke="#fff" stroke-width="2"/><path class="core" fill="none" stroke="#fff" stroke-width="1.5"/>
  <use href="#due" filter="url(#halo)"/><text id="due" class="due b" text-anchor="end"/><path class="you" d="M14 0L-10 -9.5L-5 0L-10 9.5Z" fill="#8ca678"/><text class="now b"/>`);
const craft = window.craft = { L: 0, you: { alpha: 0 }, shock: null }; // where today's dot is, and the finish wave for horizon.js
function space() { // where the horizon is; the graph stands on this same curve
  const s = $(".stage"), W = s.clientWidth, H = s.clientHeight, sm = W < 760, hy = H * (sm ? .74 : .7), sag = sm ? 24 : W * .045, R = (W * W / 4 + sag * sag) / (2 * sag), cy = hy + R;
  const pad = parseFloat(getComputedStyle($(".stage .say")).left), arc = x => cy - Math.sqrt(R * R - (x - W / 2) ** 2);
  const x = p => pad + 6 + p * (W - 2 * pad - (sm ? 40 : 30 + W * .05)), top = H * (sm ? .47 : .24), tall = arc(x(1)) - top;
  return { W, H, R, cy, sm, arc, x, y: (p, f) => arc(x(p)) - f * tall };
}
const smooth = d3.line().curve(d3.curveMonotoneX), track = $("#track"), lane = $("#lane");
const heading = (path, s) => { const n = path.getTotalLength(), a = path.getPointAtLength(Math.max(0, s - 2)), b = path.getPointAtLength(Math.min(n, s + 2)); return Math.atan2(b.y - a.y, b.x - a.x); };
// The plan is a row of small arrows, every one pointing down the flight path to the target.
function arrows(pts, step, a, skip) {
  track.setAttribute("d", smooth(pts)); const len = track.getTotalLength() - 30; let d = "";
  for (let s = step * .8; s < len; s += step) {
    const p = track.getPointAtLength(s); if (skip(p.x, p.y)) continue; const t = heading(track, s), at = (u, v) => `${(p.x + u * Math.cos(t) - v * Math.sin(t)).toFixed(2)} ${(p.y + u * Math.sin(t) + v * Math.cos(t)).toFixed(2)}`;
    d += `M${at(-a, 0)}L${at(a, 0)}M${at(a * .2, -a * .75)}L${at(a, 0)}L${at(a * .2, a * .75)}`;
  }
  return d;
}
const brackets = (x, y, r) => { const q = r * .55; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `M${x + a * r} ${y + b * q}V${y + b * r}H${x + a * q}`).join(""); };
// Where he comes down if he goes on like an ordinary week. Only his own two goals have one.
function landing(g) {
  const q = g.graph, len = q && gap(q.from, g.due); if (!q?.all || q.have >= q.all) return null;
  const days = g.id === "neetcode" ? ncLeft() : aiLeft(), late = days - gap(iso(), g.due);
  return { p: (gap(q.from, iso()) + days) / len, late };
}
let flight, waitFor, preview = false, shown = {}, scene = null;
function put(o, path, s, k) { // a spot on a path, and which way it's heading
  const p = path.getPointAtLength(s), a = path.getTotalLength() < 1 ? -Math.PI / 2 : heading(path, s); 
  o.x = p.x; o.y = p.y; o.a = a; return p;
}
const point = o => svg.select(".you").attr("transform", `translate(${o.x} ${o.y}) rotate(${o.a * 180 / Math.PI}) scale(${scene.k.sm ? .85 : 1})`); // the lead arrow: where he is, and which way he's heading
function trail(s) {
  const { k, q } = scene, me = craft.you, node = svg.select(".mine").node(); put(me, node, s, k); if (!q?.have) { me.a = heading(lane, 0); me.x += Math.cos(me.a) * 25; me.y += Math.sin(me.a) * 25; } // at zero: just off the ground, aimed down the plan
  svg.select(".mine").attr("stroke-dasharray", `${Math.max(0, s - craft.L * .42)} 99999`); point(me);
  const low = me.y + craft.L * .5 * Math.abs(Math.sin(me.a)) + 8, floor = k.arc(me.x) - 4;
  svg.select(".alt").attr("x1", me.x).attr("x2", me.x).attr("y1", low).attr("y2", floor).attr("opacity", q && floor - low > 14 ? 1 : 0);
}
function aim(r, o, color = "#fff", ex = scene.ex, ey = scene.ey) { svg.select(".aim").attr("d", brackets(ex, ey, r)).attr("opacity", o).attr("stroke", color); svg.select(".core").attr("d", `M${ex} ${ey - 5}l5 5l-5 5l-5 -5z`).attr("opacity", o).attr("stroke", color); }
// The count and the target share one clock. The count starts fast and slows; as it slows, the target picks up the motion, and they come to rest together.
const DIM = .22, SIZE = 20, WIDE = 36, CLOCK = 1700, part = (p, a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));
const glide3 = p => p * p * p * (p * (p * 6 - 15) + 10); // starts and stops with no jolt at all
function lock() { // everything at rest
  const { q, land } = scene; aim(SIZE, q ? 1 : 0, land && land.late <= 0 ? "#8ca678" : "#fff"); svg.selectAll(".proj,.spot").interrupt().attr("opacity", land ? 1 : 0); svg.select(".due").interrupt().attr("opacity", q ? 1 : 0);
}
const count = v => $("#t").textContent = v === null ? "T-?" : v >= 0 ? `T-${v}` : `T+${-v}`;
function launch(fresh) { // his line grows to today; the days count up, and as the count slows the target closes in and lights up
  const { g, q, land } = scene, node = svg.select(".mine").node(), len = node.getTotalLength(), me = craft.you, from = fresh ? 0 : Math.min(len, shown[g.id] ?? 0), go = len - from > 2, n = g.due ? gap(iso(), g.due) : 0;
  flight?.stop(); shown[g.id] = len; me.alpha = q ? 1 : 0; svg.select(".you").attr("display", q ? null : "none"); if (!q) { aim(SIZE, 0); count(null); return; }
  const scan = fresh && n > 1 && !calm, grow = go ? 380 : 0, run = scan ? CLOCK : 0; if (!scan) { lock(); count(n); }
  if (calm || !scan && !go) { trail(len); dispatchEvent(new Event("horizon")); return finish(); }
  let last = -1; if (scan) aim(WIDE, DIM);
  flight = d3.timer(t => {
    trail(from + (len - from) * d3.easeCubicOut(grow ? Math.min(1, t / grow) : 1));
    if (scan) { const p = Math.min(1, t / run), d = Math.round(n * (1 - Math.pow(1 - p, 3.2))); if (d !== last) { last = d; count(d); }
      const f = glide3(part(p, .2, 1)); aim(WIDE + (SIZE - WIDE) * f, DIM + (1 - DIM) * f, land && land.late <= 0 ? "#8ca678" : "#fff");
      svg.select(".due").attr("opacity", glide3(part(p, .58, 1))); if (land) svg.selectAll(".proj,.spot").attr("opacity", glide3(part(p, .66, 1))); }
    if (t >= Math.max(grow, run)) { flight.stop(); if (scan) { count(n); lock(); } finish(); }
  });
}
function finish() { const { q } = scene; if (q?.all && q.have >= q.all) hit(true); else if (preview) { preview = false; waitFor = setTimeout(() => hit(false), 900); } }
function hit(real) { // T-0: into the target, and a shockwave runs along the horizon
  const { k, ex, ey, g } = scene, me = craft.you, x0 = me.x, y0 = me.y; flight?.stop(); clearTimeout(waitFor);
  const dx = ex - x0, dy = ey - y0; track.setAttribute("d", `M${x0} ${y0}Q${x0 + dx * .45 + Math.cos(me.a) * 60} ${Math.min(y0 + Math.sin(me.a) * 120, y0 + dy * .75)} ${ex} ${ey}`);
  const path = track.cloneNode(), len = path.getTotalLength(), base = svg.select(".mine").node().getAttribute("d"); $("defs", svg.node()).append(path);
  svg.selectAll(".proj,.spot,.alt").attr("opacity", 0); svg.select(".mine").attr("stroke-dasharray", null).attr("d", base + path.getAttribute("d").replace("M", "L"));
  const total = svg.select(".mine").node().getTotalLength() - len; svg.select("#fade").attr("x2", ex).attr("y2", ey);
  const boom = () => { me.alpha = 0; svg.select(".you").attr("display", "none"); craft.shock = { x: ex, y: ey, t0: performance.now() }; svg.select(".due").text(real ? "Target hit" : `Target hit, ${nice(g.due)}`); svg.select(".mine").attr("stroke-dasharray", null);
    if (calm) aim(SIZE, 1, "#8ca678"); else d3.select(".aim").interrupt().transition().duration(900).ease(d3.easeCubicOut).tween("r", () => t => aim(SIZE + 60 * t, 1 - t, "#8ca678"));
    path.remove(); if (!real) waitFor = setTimeout(() => draw(), 3600); };
  if (calm || real && Math.hypot(dx, dy) < 6) return boom();
  flight = d3.timer(t => { const p = Math.min(1, t / 1700), s = len * d3.easeQuadIn(p); put(me, path, s, k); point(me); svg.select(".mine").attr("stroke-dasharray", `${total + Math.max(0, s - craft.L * .42)} 99999`); if (p === 1) { flight.stop(); boom(); } });
}
const tabs = g => { document.body.classList.toggle("mirror", g.id === "mirror"); document.body.classList.toggle("wisdom", g.id === "wisdom" || g.id === "day"); document.body.classList.toggle("day", g.id === "day"); $(".yr").classList.toggle("on", g.id === "mirror");
  $$("[data-nav]").forEach(a => { const on = a.dataset.nav === g.id; a.classList.toggle("on", on); if (on) a.parentNode.scrollTo({ left: a.offsetLeft - a.parentNode.offsetLeft - 60, behavior: calm ? "auto" : "smooth" }); }); };
function draw(move, quiet) {
  tabs(list[at]); if (list[at].id === "wisdom") { flight?.stop(); clearTimeout(waitFor); craft.shock = null; first = false; return recite(); }
  shutBook(); if (list[at].id === "day") { flight?.stop(); clearTimeout(waitFor); craft.shock = null; first = false; leave(); if (move || !$("#dayview").firstChild || +$("#dayview").dataset.w !== innerWidth) dayPage(); return; } // a change of size (the keyboard opening) must not touch what he is writing
  if (list[at].id === "mirror") { flight?.stop(); clearTimeout(waitFor); craft.shock = null; first = false; const k = space(); window.horizon = { W: k.W, H: k.H, R: k.R, cy: k.cy, sun: k.x(.1) }; dispatchEvent(new Event("horizon")); return reflect(quiet); } // the horizon gets ready out of sight
  leave(); const g = list[at], k = space(), q = g.graph, time = calm || !move ? 0 : 220, tr = svg.transition().duration(time).ease(d3.easeCubicInOut), fresh = first || !!move, land = landing(g);
  flight?.stop(); clearTimeout(waitFor); craft.L = 30; craft.shock = null;
  window.horizon = { W: k.W, H: k.H, R: k.R, cy: k.cy, sun: k.x(q ? q.at : .5), light: q?.all ? Math.max(.1, 2 * q.chance) : 1 }; dispatchEvent(new Event("horizon"));
  svg.attr("viewBox", `0 0 ${k.W} ${k.H}`);
  const px = v => Math.round(v) + .5, pts = f => ts.map(f);
  svg.select(".ground").attr("d", `M0 ${k.arc(0)}A${k.R} ${k.R} 0 0 1 ${k.W} ${k.arc(k.W)}`); // one true arc, not many short pieces
  const len = q ? gap(q.from, g.due) : 0, ruler = d3.range(0, len + 1, len > 200 ? 30 : 7).map(d => k.x(d / Math.max(1, len))); // a small mark for every week, like a ruler
  svg.select(".weeks").selectAll("line").data(ruler).join("line").attr("x1", px).attr("x2", px).attr("y1", x => k.arc(x) + 6).attr("y2", x => k.arc(x) + 14).attr("stroke-opacity", .45);
  const m = q ? Math.max(1, Math.round(q.at * 12)) : 1, week = p => { const i = Math.min(m - 1, Math.floor(p * m)), a = q.mine(i / m * q.at); return a + (q.mine((i + 1) / m * q.at) - a) * (p * m - i); }; // about one real point a week, so a short line has no wiggles
  const plan = q ? pts(p => [k.x(p), k.y(p, q.plan(p))]) : pts(p => [k.x(p), k.y(p, 0)]), mx = q ? k.x(q.at) : k.x(0), my = q ? k.y(q.at, q.mine(q.at)) : k.y(0, 0), [ex, ey] = plan.at(-1);
  const mine = pts(p => [k.x(p * (q?.at || 0)), q ? k.y(p * q.at, week(p)) : my]), up = !q?.have || mx - mine[0][0] < 1; // standing on the pad, or straight up on day one
  svg.select(".mine").attr("d", up ? `M${mx} ${k.arc(mx)}${q?.have ? `L${mx} ${my}` : ""}` : smooth(mine));
  svg.select("#fade").attr("x1", up ? mx : mine[0][0]).attr("y1", up ? k.arc(mx) : mine[0][1]).attr("x2", mx).attr("y2", my);
  lane.setAttribute("d", smooth(plan)); scene = { g, q, k, ex, ey, land };
  const near = (x, y) => { // the plan leaves room for his line
    if (Math.hypot(x - mx, y - Math.min(my, k.arc(mx) - craft.L * .4)) < craft.L * (q?.have ? .72 : 1.75)) return true; if (up || x > mx) return false;
    let i = mine.findIndex(p => p[0] >= x); if (i < 1) i = 1; const [a, b] = [mine[i - 1], mine[i]]; return Math.abs(a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))) - y) < 14; };
  const node = svg.select(".plan").node(), old = node._p || plan, set = p => { node.setAttribute("d", arrows(p, k.sm ? 17 : 25, k.sm ? 3.5 : 5, near));  node._p = p; };
  if (time) tr.select(".plan").attrTween("d", () => { const f = d3.interpolateArray(old, plan); return t => { set(f(t).map(p => p.slice())); return node.getAttribute("d"); }; }); else set(plan);
  svg.selectAll(".plan,.drop,.now").attr("opacity", q ? 1 : 0); svg.select(".due").interrupt().attr("opacity", 0);
  svg.selectAll(".proj,.spot,.alt").interrupt().attr("opacity", 0); svg.select(".mine").attr("stroke-dasharray", "0 99999");
  if (land) { // the dotted path ahead, and the spot where it comes down
    const lx = Math.min(k.x(land.p), k.W - (k.sm ? 14 : 22)), a = up ? -Math.PI / 2 : heading(svg.select(".mine").node(), 1e6), w = lx - mx; svg.select(".proj").attr("d", `M${mx + Math.cos(a) * craft.L * .6} ${my + Math.sin(a) * craft.L * .6}Q${mx + w * .42} ${my + (ey - my) * .62} ${lx} ${ey}`);
    svg.select(".spot").attr("cx", lx).attr("cy", ey).attr("r", 5);
  }
  const edge = Math.min(k.W - parseFloat(getComputedStyle($(".stage .say")).left), ex + 60);
  scene.dueY = ey - 36; svg.select(".due").attr("x", edge).attr("y", scene.dueY).text(g.due ? nice(g.due) : "");
  svg.select(".drop").attr("x1", px(ex)).attr("x2", px(ex)).attr("y1", ey + 26).attr("y2", k.arc(ex));
  const right = mx > k.W * .6 || mx + 180 > k.W; svg.select(".now").attr("x", mx + (right ? 10 : -10)).attr("y", k.arc(mx) + 44).attr("text-anchor", right ? "end" : "start").text(q ? (q.all ? `Today, ${q.have} of ${q.all} done` : "Today") : "");
  svg.attr("aria-label", q?.all ? `${q.have} of ${q.all} done. The target is ${q.all} by ${nice(g.due)}.` : g.name);
  craft.you.alpha = 0; svg.select(".you").attr("display", "none"); if (!q) aim(SIZE, 0);
  if (fresh) launch(true); else if (document.body.classList.contains("down")) { /* covered by the task page: fly when he scrolls back up */ } else launch(false);
  const T = $("#t"), n = g.due ? gap(iso(), g.due) : null; d3.select(T).interrupt(); if (!fresh || calm || !q || n <= 1) count(n); else count(0);
  T.setAttribute("aria-label", n === null ? "No date yet" : `${n} days left`);
  decode($("#name"), g.name);
  $("#open").innerHTML = g.id === "new" ? '<button class="go" data-edit="new">Add a goal</button>' : g.mine === undefined ? `<button class="go" data-down>Today's task <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3v12M4 10l5 5 5-5"/></svg></button>` : `<button class="go" data-edit="${g.mine}">Change this goal</button>`;
  first = false;
}
function decode(el, text) { // letters settle into place from left to right
  if (el._to === text) return; el._to = text; el.setAttribute("aria-label", text); if (calm) { el.textContent = text; return; }
  const abc = "abcdefghijklmnopqrstuvwxyz"; d3.select(el).interrupt().transition().duration(260).ease(d3.easeLinear).tween("d", () => t => {
    const n = Math.floor(t * text.length * 1.25); el.textContent = t === 1 ? text : text.split("").map((c, i) => i < n || !/[a-z]/i.test(c) ? c : i < n + 5 ? abc[Math.random() * 26 | 0] : "\u2007").join(""); });
}
function home() {
  list = goals(); at = Math.min(at, list.length - 1);
  $("#nav").innerHTML = list.slice(1).map(g => `<a href="#${esc(g.id)}" data-nav="${esc(g.id)}">${esc(g.nav)}</a>`).join("");
  if (!$("#mirror")) rail.innerHTML = '<section class="mirror" id="mirror" aria-label="A note to self"></section>';
  const book = $("#wise") || Object.assign(document.createElement("section"), { id: "wise", className: "wise", ariaLabel: "House of Wisdom" }), top = $(".leaf", book)?.scrollTop || 0;
  const diary = $("#dayview") || Object.assign(document.createElement("section"), { id: "dayview", className: "diary", ariaLabel: "My day" }), low = diary.scrollTop;
  $$(":scope > i", rail).forEach(e => e.remove()); list.slice(1).forEach(g => rail.append(g.id === "wisdom" ? book : g.id === "day" ? diary : document.createElement("i"))); if (top) $(".leaf", book).scrollTop = top; if (low) diary.scrollTop = low;
}

// ---- the mirror: a note to himself, typed out each time he opens the page. A promise he has kept gets a line through it. ----
const VOWS = [["ai", "I will be disgustingly fucking good at AI."], ["interview", "I will master the fundamentals of interviews, including but not limited to LeetCode and system design."], ["world", "My understanding of the world is absolutely limited, so I will learn through a lot of books."], ["strong", "I will get freakishly strong by the end of the year."]];
const PACE = { h1: 56, hail: 46, tell: 40, vow: 40.6, guest: 37, creed: 55 }, REST = 400; // ms for each letter, and the pause after each line
const CREED = "I am capable of achieving anything, and I will be patient. Whatever I become will be the result of my own persistent effort, compounded every day.";
let typing = null, typed = false;
// The big number: three reels, like an old counter. They roll down and stop one after another on the days left until 2027 is over.
const yearEnd = () => ({ y: 2028, n: Math.max(0, gap(iso(), "2028-01-01")) }); // this page is for 2027, so the clock runs out when 2027 does
function bigHtml() {
  const { y, n } = yearEnd(), reels = String(n).padStart(3, "0").split("").map((d, i) => { const N = 14 + 9 * i; return `<span class="reel"><span style="--n:${N - 1}">${d3.range(N).map(k => `<i>${(+d + N - 1 - k) % 10}</i>`).join("")}</span></span>`; }).join("");
  return `<div class="big" role="img" aria-label="${n} days until ${y}"><p class="num" aria-hidden="true">T-${reels}</p><p class="till" aria-hidden="true">until ${y}</p></div>`;
}
function roll() { // off they go
  const b = $("#mirror .big"); b.classList.add("on"); if (calm) return;
  b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700 });
  $$(".reel>span", b).forEach((e, i) => e.animate([{ transform: "translateY(0)" }, { transform: `translateY(${-getComputedStyle(e).getPropertyValue("--n")}em)` }], { duration: 2100 + 650 * i, easing: "cubic-bezier(.16,.62,.12,1)", fill: "backwards" }));
}
function leave() { typing?.stop(); typing = null; typed = false; $("#mirror").innerHTML = ""; } // gone to a goal: the note starts over when he comes back
// One quote a day, the same on every visit and every device, so he can sit with it. It changes at midnight in Seattle.
function todaysQuote() { const n = QUOTES.length, [lead, q] = QUOTES[((gap("2026-12-29", iso()) % n) + n) % n]; return `${lead} “${q}”`; }
function reflect(quiet) { // type the note, every time he lands on it. quiet: his phone closed the page for a moment after he had read it, so it is simply there again
  const m = $("#mirror"), ink = s => `<span class="ink">${esc(s)}</span>`;
  if (typing) return fitMirror();
  if (typed) { VOWS.forEach(([k]) => $(`[data-vow="${k}"]`, m).setAttribute("aria-pressed", !!S.vows[k])); return fitMirror(); } // still on the page, so only the size may have changed
  m.innerHTML = `<div class="msg"><h1 data-pace="h1">${ink("A note to self")}</h1><div><p class="tell" data-pace="hail">${ink("Welcome, soldier.")}</p><p class="tell" data-pace="tell">${ink("These are the promises that you made to yourself.")}</p></div>
    <ul>${VOWS.map(([k, s]) => `<li><button class="vow" data-vow="${k}" data-pace="vow" aria-pressed="${!!S.vows[k]}">${ink(`“${s}”`)}</button></li>`).join("")}</ul>
    <p class="guest" data-pace="guest">${ink(todaysQuote())}</p>
    <div><p class="tell" data-pace="tell">${ink("And lastly, when times get tough, remember what you told yourself.")}</p><p class="tell" data-pace="hail">${ink("Repeat after me.")}</p><p class="creed last" data-pace="creed">${ink(CREED)}<span class="shut" aria-hidden="true">”</span></p></div></div>${bigHtml()}`;
  fitMirror(); const last = $(".last .ink", m), end = () => { typed = true; roll(); }; // the closing mark appears, the cursor is gone: the note has ended
  if (quiet) { typed = true; $(".big", m).classList.add("on"); return; } if (calm) return end();
  let follow = true; const msg = $(".msg", m), letGo = () => follow = false; for (const ev of ["wheel", "touchmove"]) msg.addEventListener(ev, letGo, { passive: true }); // the page scrolls along with the message until he scrolls it himself
  // Every letter already has its place, only unseen, so nothing jumps around while it types.
  const lines = $$("[data-pace]", m).map(e => { const s = $(".ink", e), text = s.textContent; s.innerHTML = `<span></span><b class="caret busy" aria-hidden="true"></b><span class="yet">${esc(text)}</span>`; e.classList.add("wait"); return { e, s, text, on: s.children[0], rest: s.children[2], ms: PACE[e.dataset.pace] }; });
  const put = (l, c) => { l.on.textContent = l.text.slice(0, c); l.rest.textContent = l.text.slice(c); };
  const marks = []; let t = 700; lines.forEach((l, i) => { for (let c = 1; c <= l.text.length; c++) { const was = l.text[c - 2]; t += l.ms * (1 + .2 * c / l.text.length) * (.7 + Math.random() * .6) + (was === "," ? 90 : was === "." && c < l.text.length ? 260 : 0); marks.push([t, i, c]); } t += REST; });
  let k = 0, now = 0; lines[0].e.classList.remove("wait");
  typing = d3.timer(ms => {
    let to = 0; while (k < marks.length && marks[k][0] <= ms) { const [, i, c] = marks[k++]; if (i !== now) { put(lines[now], lines[now].text.length); lines[now].e.classList.add("past"); lines[i].e.classList.remove("wait"); now = i; } to = c; }
    if (to) { put(lines[now], to); }
    if (follow && msg.classList.contains("long")) { const a = $(".caret", lines[now].s).getBoundingClientRect().top - msg.getBoundingClientRect().top - msg.clientHeight * .6; if (a > 1) msg.scrollTop += Math.max(1, a * .06); }
    if (k === marks.length) done(); });
  const done = () => { typing?.stop(); typing = null; lines.forEach(l => { l.s.textContent = l.text; l.e.classList.remove("wait", "past"); }); end(); if (follow && msg.classList.contains("long")) msg.scrollTo({ top: 1e5, behavior: "smooth" }); }; typing.done = done;
}
function fitMirror() { // the biggest letters that fill the screen. If those would be small, keep them big and let the message scroll.
  const m = $("#mirror"), msg = $(".msg", m), big = $(".big", m), W = innerWidth, H = innerHeight, tallish = W < 760 || W < H * 1.15; if (big.parentNode !== (tallish ? msg : m)) (tallish ? msg : m).append(big); // on a wide screen the number stands beside the words
  const set = f => m.style.setProperty("--f", f + "px"), foot = parseFloat(getComputedStyle(msg).paddingBottom), fits = () => msg.lastElementChild.getBoundingClientRect().bottom + msg.scrollTop <= msg.getBoundingClientRect().bottom - foot + 1; msg.classList.remove("long");
  const col = msg.firstElementChild.getBoundingClientRect().width; let lo = H < 500 ? 17 : W < 560 ? 18 : tallish ? 23 : 16.5, hi = Math.max(lo, Math.min(34, col / (col < 560 ? 15.5 : 23)));
  set(lo); const long = !fits(); if (!long) { set(hi); if (!fits()) { for (let i = 0; i < 9; i++) { const f = (lo + hi) / 2; set(f); if (fits()) lo = f; else hi = f; } set(Math.floor(lo * 4) / 4); } }
  msg.classList.toggle("long", long); document.body.classList.toggle("deep", long);
}
// ---- the House of Wisdom: the whole passage, to read at his own pace. When he is done, a touch on the last line opens the next one ----
let leafNo = 0; try { leafNo = +localStorage.getItem("wise-2027") || 0; } catch {} // the passage he is on, so the page always opens on the one he left
const passage = (n = 0) => WISDOM[(leafNo + n) % WISDOM.length];
function turnLeaf() {
  const old = $("#wise .leaf"); if (!old || old.dataset.going) return; old.dataset.going = 1;
  const next = () => { if (!old.isConnected) return; leafNo = (leafNo + 1) % WISDOM.length; try { localStorage.setItem("wise-2027", leafNo); } catch {}
    shutBook(); recite(); remember(); const leaf = $("#wise .leaf"); leaf.focus({ preventScroll: true }); if (!calm) leaf.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" }); };
  if (calm) return next(); old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).finished.then(next, next);
}
function shutBook() { const w = $("#wise"); if (w) w.innerHTML = ""; drift = null; }
let drift = null; // the dawn behind the words: wake() after a change of size
function recite() {
  const w = $("#wise"); if (w.firstChild) { fitWise(); return drift.wake(); } // only the size may have changed
  leave(); const q = passage(), words = t => esc(t).replace(/\*(.+?)\*/g, '<span class="heart">$1</span>');
  w.innerHTML = `<div class="dawn" aria-hidden="true"></div><div class="leaf" tabindex="-1"><header><h1>House of Wisdom</h1><p class="lead">${esc(q.lead)}</p></header>
    <blockquote>${q.text.map((t, i) => `<p>${words(t)}${i === q.text.length - 1 ? '<span class="end" aria-hidden="true">”</span>' : ""}</p>`).join("")}</blockquote><footer><p class="by">${esc(q.by)}<br><span>${esc(q.from)}</span></p>${WISDOM.length > 1 ? `<button class="onward">Next: ${esc(passage(1).by)}</button>` : ""}</footer></div>`;
  const on = $(".onward", w); if (on) on.onclick = turnLeaf;
  fitWise(); drift = floating(w);
}
function floating(w) { // The words never move or dim. Only a faint dawn behind them follows his scroll, slowly.
  const leaf = $(".leaf", w), room = () => leaf.scrollHeight - leaf.clientHeight; let light = -1, last = 0, busy = false;
  const frame = now => {
    if (!leaf.isConnected) return; const dt = Math.min(50, now - last), r = room(), p = r > 1 ? clamp(leaf.scrollTop / r) : .5; last = now;
    light = light < 0 || calm ? p : light + (p - light) * (1 - Math.exp(-dt / 600)); w.style.setProperty("--p", light.toFixed(4));
    if (Math.abs(p - light) > .001) requestAnimationFrame(frame); else busy = false;
  };
  const wake = () => { if (busy) return; busy = true; last = performance.now(); requestAnimationFrame(frame); };
  leaf.addEventListener("scroll", wake, { passive: true }); wake(); return { wake };
}
function fitWise() { // the biggest letters that show the whole passage at once. On a phone they stay big and the page scrolls.
  const w = $("#wise"), leaf = $(".leaf", w), W = innerWidth, set = f => w.style.setProperty("--f", f + "px"); let lo = W < 560 ? 23 : 20, hi = Math.max(lo, Math.min(36, W / 38));
  set(hi); if (W < 1000 || leaf.scrollHeight <= leaf.clientHeight + 1) return; for (let i = 0; i < 8; i++) { const f = (lo + hi) / 2; set(f); if (leaf.scrollHeight <= leaf.clientHeight + 1) lo = f; else hi = f; } set(Math.floor(lo * 4) / 4);
}
// ---- switching apps: he comes back to exactly where he was ----
// A phone does three things behind his back: it closes the page, it resizes the page for its own pictures of open apps, and the swipe up that leaves the app can drag the page along.
// So his place is written down the moment he leaves (spot), nothing may move it while he is away, and it is put back when he returns (comeBack), whether the page stayed open or had to load again.
// After 6 hours away, and on every new day, the page opens on the note to self again: that is how he starts his day.
const AWAY = 6 * 36e5, OPENED = iso(); // the day this page was opened: left open overnight, it starts on the note again
let here = null, away = false, leftAt = 0, coming = null, edge = null, popup = null; // here: his place when he left. coming: the place being put back. edge: his place before a swipe from the bottom edge. popup: the box or skill that is open
function spot() {
  if (coming) return { ...coming, t: Date.now() };
  const g = list[bound ?? at]; if (!g) return null; const H = tall(), low = !!view && (gliding ? !!stable : scrollY > H / 2), e = bound === null || bound === at ? pageOf() : null;
  return { id: g.id, y: low ? Math.max(0, scrollY - H) : null, room: document.documentElement.scrollHeight - H, w: innerWidth, in: e ? e.scrollTop : 0, of: e ? e.scrollHeight - e.clientHeight : 0, // y: how far down the task page. in: how far down a page of words
    typed, mode, whole, step: stepOn, look: looking, open: $$("#page details").flatMap((d, k) => d.open ? [k] : []), popup: sheet.open ? popup : null, t: Date.now(), d: OPENED };
}
function remember() { if (away) return; const p = spot(); if (p) try { localStorage.setItem("place-2027", JSON.stringify(p)); } catch {} }
function lastPlace() { try { const p = JSON.parse(localStorage.getItem("place-2027")); if (p && Date.now() - p.t < AWAY && p.d === iso() && list.some(g => g.id === p.id)) return p; } catch {} return null; }
function putBack() { // moves only what is not already in place
  const p = coming; if (!p) return; const i = list.findIndex(g => g.id === p.id); if (i < 0) return coming = null; if (i !== at) { jump(p.id, true); select(true, rested(p)); reopen(p); } park();
  const same = p.w === innerWidth, scaled = (v, was, now) => Math.round(same ? v : was > 0 ? v / was * now : 0), H = tall();
  if (p.y != null && view) { const y = H + scaled(p.y, p.room, document.documentElement.scrollHeight - H); gliding = 0; stable = 1; if (Math.abs(scrollY - y) > 1) scrollTo(0, y); } else if (scrollY > 0) { gliding = 0; stable = 0; scrollTo(0, 0); }
  const e = pageOf(); if (e && !typing) { const y = scaled(p.in, p.of, e.scrollHeight - e.clientHeight); if (Math.abs(e.scrollTop - y) > 1) e.scrollTop = y; }
}
function comeBack(p) { coming = p; hold(); putBack(); requestAnimationFrame(putBack); [60, 200, 500, 1000, 2000].forEach(ms => setTimeout(putBack, ms)); document.fonts?.ready.then(putBack); } // a phone is still settling its size for a moment. His first touch ends it
const rested = p => p.id === "mirror" && p.typed && Date.now() - p.t < 18e5; // he had read the whole note a moment ago, so it is not typed again
function reopen(p) { // the page had to load again: the parts that are not a scroll
  if (view) { p.open?.forEach(k => { const d = $$("#page details")[k]; if (d) d.open = true; }); if (p.look != null && tour) { looking = p.look; crisp(); } }
  if (p.popup && !sheet.open) (p.popup[0] === "box" ? openBox : openSkill)(p.popup[1]);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (away) return; here = edge && Date.now() - edge.t < 2e4 ? edge.p : spot(); if (here) here.t = Date.now(); coming = null; edge = null; finger = false; from = null; gliding = 0; clearTimeout(settle); leftAt = Date.now(); away = true; try { localStorage.setItem("place-2027", JSON.stringify(here)); } catch {} } // an iPhone may never say that this finger was lifted
  else if (away) { away = false; if (here) comeBack(here); }
});
addEventListener("pagehide", remember); addEventListener("scroll", () => { clearTimeout(remember.t); remember.t = setTimeout(remember, 250); }, { passive: true, capture: true });
// The swipe up that leaves the app starts at the bottom edge. The phone cancels it, but it may have moved the page first, so his place from before it is the one that counts, also when he lingers among his open apps first.
addEventListener("touchstart", e => { const t = e.touches[0]; edge = t && t.clientY > innerHeight - 44 ? { p: spot(), t: Date.now() } : null; }, { passive: true, capture: true });
addEventListener("touchend", () => edge = null, { passive: true, capture: true });
const pageOf = () => list[at].id === "mirror" ? $(".msg") : list[at].id === "wisdom" ? $(".leaf") : list[at].id === "day" ? $("#dayview") : null, taller = e => e && (e.matches(".msg") ? e.matches(".long") : e.scrollHeight > e.clientHeight + 1); // the two screens made of words, which may scroll by themselves
const rail = $("#rail"), tall = () => $("#home").offsetHeight;
// Sideways moves between goals. The words follow your finger; the graph bends into the next goal's.
// A phone can ignore or undo the jump to a screen while the page is still being laid out. Then the menu says "My day" but the row is parked on the empty screen beside it: all black.
// So until he touches the page, the row is checked and put back where it belongs. How bright each screen is never waits for a scroll either.
let parked = true;
const shade = () => { const p = rail.scrollLeft / rail.clientWidth; if (!isFinite(p)) return null; $("#mirror").style.opacity = Math.max(0, 1 - p * 1.9); $("#wise").style.opacity = Math.max(0, 1 - Math.abs(p - list.findIndex(g => g.id === "wisdom")) * 1.9); $("#dayview").style.opacity = Math.max(0, 1 - Math.abs(p - 1) * 1.9); return p; };
function park() { if (!parked || !rail.clientWidth) return; const x = at * rail.clientWidth; if (Math.abs(rail.scrollLeft - x) > 1) { rail.scrollTo({ left: x, behavior: "instant" }); if (Math.abs(rail.scrollLeft - x) > 1) rail.scrollLeft = x; } shade(); }
function hold() { parked = true; park(); requestAnimationFrame(park); [60, 200, 500, 1000, 2000].forEach(ms => setTimeout(park, ms)); clearTimeout(hold.t); hold.t = setTimeout(() => { parked = false; coming = null; land(); }, 2500); }
["pointerdown", "touchstart", "wheel", "keydown"].forEach(k => addEventListener(k, () => { parked = false; coming = null; }, { passive: true, capture: true }));
let broad = 0; new ResizeObserver(() => { const w = rail.clientWidth; if (w !== broad && broad && w && (away || !finger)) rail.scrollTo({ left: at * w, behavior: "instant" }); broad = w; if (parked) park(); land(); }).observe(rail); // folding or turning the phone keeps the same screen
// A swipe always ends on a whole screen. An iPhone can drop a swipe halfway when the page changes under the finger, so (1) the note and My day are only rebuilt once the swipe has landed, and (2) if it stops between two screens, it is finished for him.
let arriving = false, bound = null; // bound: the page he tapped in the menu. The row goes there whatever happens on the way, and the pages in between are not built.
addEventListener("touchstart", () => { bound = null; }, { passive: true, capture: true });
function land() {
  clearTimeout(land.t); land.t = setTimeout(() => {
    if (away) return; const w = rail.clientWidth; if (finger) return land(); if (!w || parked) return; const i = bound !== null && bound < list.length ? bound : Math.max(0, Math.min(list.length - 1, Math.round(rail.scrollLeft / w))), x = i * w;
    if (Math.abs(rail.scrollLeft - x) > 1.5) { land.n = (land.n || 0) + 1; rail.scrollTo({ left: x, behavior: calm || land.n > 2 ? "instant" : "smooth" }); return land(); }
    land.n = 0; bound = null; if (i !== at) { at = i; arriving = true; } if (arriving) { arriving = false; select(true); }
  }, 130);
}
["touchend", "touchcancel", "pointerup", "pageshow", "focus"].forEach(k => addEventListener(k, () => land(), { passive: true })); document.addEventListener("visibilitychange", () => { if (!document.hidden) land(); }); addEventListener("load", park);
rail.addEventListener("scroll", () => {
  const p = shade(); if (p === null || away) return; if (parked && Math.round(p) !== at) return park(); const i = Math.max(0, Math.min(list.length - 1, Math.round(p))), off = p - i;
  if (!calm) { const w = $(".stage .say"); w.style.transform = `translateX(${-off * rail.clientWidth * .5}px)`; w.style.opacity = 1 - Math.abs(off) * 1.9; }
  if (i !== at) { at = i; if (scrollY > 0) { gliding = 0; stable = 0; scrollTo(0, 0); } const id = list[i].id; if (bound !== null && i !== bound) arriving = true; else if (id === "mirror" || id === "day" && $("#dayview").firstChild) { arriving = true; tabs(list[i]); } else { arriving = false; select(true); } } // a new goal always opens on its main page
  land();
}, { passive: true });
function jump(id, now) { const i = list.findIndex(g => g.id === id); if (i < 0) return; if (now) { at = i; bound = null; } else { parked = false; coming = null; bound = i; } rail.scrollTo({ left: i * rail.clientWidth, behavior: now || calm ? "instant" : "smooth" }); }
function select(move, quiet) { // show this goal, and put its task page underneath
  const g = list[at]; draw(move, quiet);
  view = views[g.id] ? g.id : null; $("#cover").hidden = !view; $("#page").innerHTML = ""; if (view) views[view]();
  remember(); seen = false; looking = null; if (view === "ai-agents") lightUp();
  document.title = (g.nav || g.name) + ", 2027"; try { history.replaceState(null, "", location.pathname + location.search); } catch {} // a clean address, and remember() keeps the place
}

// Down opens today's task. Up from its top goes back to the main page. Sideways always lands on a goal's main page.
// A swipe is never perfectly straight, so nothing happens until it has clearly picked a direction, and then it keeps that direction.
let gliding = 0, finger = false, stable = 0, settle; // stable: where the page last came to rest, 0 = main page, 1 = task page
const swipe = { t: -9999, x: 0, y: 0, axis: "", used: false, low: 1e9 };
function glide(to) {
  stable = to > 0 ? 1 : 0; if (calm) { scrollTo(0, to); return; }
  const from = scrollY, t0 = performance.now(), mine = gliding = t0;
  requestAnimationFrame(function step(t) { if (gliding !== mine) return; const p = Math.max(0, Math.min(1, (t - t0) / 600)); scrollTo(0, from + (to - from) * d3.easeCubicInOut(p)); if (p < 1) requestAnimationFrame(step); else gliding = 0; });
}
function sideways(dir) { // from a task page: up to the main page first, then across
  if (scrollY > 2) { gliding = 0; stable = 0; scrollTo(0, 0); }
  const g = list[at + dir]; if (g) jump(g.id);
}
addEventListener("wheel", e => {
  if (sheet.open || e.ctrlKey) return; if (scrollY < 2 && taller(pageOf()) && Math.abs(e.deltaY) > Math.abs(e.deltaX)) return; // the message is longer than the screen: let it scroll
  const now = e.timeStamp, H = tall(), s = swipe, // the trackpad's own clock, so a busy page can't split one swipe into two
     dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX, dy = e.shiftKey ? 0 : e.deltaY, size = Math.hypot(dx, dy), y = scrollY, home = y < H - 1;
  // A new swipe: after a pause, or when a fading one suddenly speeds up again.
  if (now - s.t > 200 || s.used && now - s.hit > 500 && size > s.low * 2 + 14) Object.assign(s, { x: 0, y: 0, axis: "", used: false, low: 1e9 });
  s.t = now; s.x += dx; s.y += dy; s.low = Math.min(s.low, size);
  const ax = Math.abs(s.x), ay = Math.abs(s.y), act = f => { s.used = true; s.hit = now; s.low = size; f(); };
  if (!s.axis) { const far = home ? 34 : 12; if (ax > far && ax > ay * (home ? .9 : 1.15)) s.axis = "x"; else if (ay > far && ay > ax * (home ? 1.5 : .87)) s.axis = "y"; }
  if (!s.axis) { if (home || ax > ay) e.preventDefault(); return; }
  if (s.axis === "x") { e.preventDefault(); if (!s.used && !gliding && ax > (home ? 34 : 70)) act(() => sideways(Math.sign(s.x))); return; }
  if (gliding || s.used) { e.preventDefault(); return; } // the rest of the swipe that already did its job
  if (home) { e.preventDefault(); if (s.y > 24 && view) act(() => glide(H)); else if (s.y < -24 && y > 0) act(() => glide(0)); }
  else if (dy < 0 && y <= H + 1) { e.preventDefault(); if (s.y < -24) act(() => glide(0)); }
  else if (dy < 0 && y + dy < H) { e.preventDefault(); act(() => scrollTo(0, H)); } // a hard flick up stops at the task first
}, { passive: false });
const rest = () => { clearTimeout(settle); settle = setTimeout(() => { const H = tall(), y = scrollY; if (away || finger || gliding || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; if (y <= 1) stable = 0; else if (y >= H - 1) stable = 1; else if (!view) scrollTo(0, 0); else glide(stable ? (y < H * .88 ? 0 : H) : (y > H * .12 ? H : 0)); }, 110); };
addEventListener("focusout", () => rest());
let from = null;
addEventListener("touchstart", e => { finger = true; gliding = 0; const t = e.touches[0]; from = e.touches.length === 1 && !e.target.closest(".mini,dialog,.nav,textarea") ? { x: t.clientX, y: t.clientY, page: scrollY >= tall() - 1 || !!e.target.closest(".open") } : null; }, { passive: true });
addEventListener("touchend", e => { finger = false; const t = e.changedTouches[0], a = from; from = null; if (a?.page) { const dx = a.x - t.clientX, dy = a.y - t.clientY; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) return sideways(Math.sign(dx)); } rest(); }, { passive: true });
addEventListener("touchcancel", () => { finger = false; from = null; rest(); }, { passive: true });
addEventListener("scroll", () => {
  const y = scrollY, H = tall(), under = y >= H - 2, was = document.body.classList.contains("down");
   document.body.classList.toggle("inner", y > H - 80); document.body.classList.toggle("down", under); if (under !== was) dispatchEvent(new Event("horizon")); if (was && !under && view) draw(); // back at the horizon: fly to the new spot
  if (!gliding) rest();
}, { passive: true });
addEventListener("keydown", e => {
  if (typing && ["Enter", " ", "Escape"].includes(e.key)) { e.preventDefault(); return typing.done(); }
  if (pageOf() && !sheet.open && scrollY < 2 && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && ["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(e.key)) { e.preventDefault(); return pageOf().scrollBy({ top: (/Up/.test(e.key) ? -1 : 1) * innerHeight * (/Page/.test(e.key) ? .8 : .25), behavior: "smooth" }); }
  if (sheet.open || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  e.preventDefault(); sideways(e.key === "ArrowRight" ? 1 : -1);
});

// ---- AI agents page ----
let seen = false;
const doneBtn = (k, on, words) => `<button class="go${on ? " off" : ""}" data-${k} aria-pressed="${!!on}">${on ? "✓ Done. Undo" : words}</button>`;
function cell(b, today) {
  const on = S.boxes[b.id], now = today.includes(b.id);
  return `<button class="cell${on ? " did" : ""}${now ? " now" : ""}" data-box="${b.id}">${esc(b.step)}${now ? "<small>Today</small>" : ""}</button>`;
}
const head = (i, mid) => { const s = ai.skills[i], n = s.steps.filter(b => S.boxes[b.id]).length; return `<button class="cell ${mid ? "name" : "head"}" data-skill="${i}">${esc(s.name)}<small>${n} of 8</small></button>`; };
const core = `<div class="cell core">${esc(ai.center)}</div>`;
function gridHtml() {
  const now = planDay(), today = now.ask || now.boxes; // on a question day, the old boxes he is asked about
  return `<div class="nine">${ai.skills.map((s, i) => { if (!s) return `<div class="block" data-b="4">${ai.skills.map((k, j) => k ? head(j, true) : core).join("")}<span class="lab" aria-hidden="true"><span>The goal</span></span></div>`;
    const c = s.steps.map(b => cell(box[b.id], today)); c.splice(4, 0, head(i)); return `<div class="block" data-b="${i}">${c.join("")}<span class="lab" aria-hidden="true"><span>${esc(s.name)}</span></span></div>`; }).join("")}</div>`;
}
const todayGroup = () => { const now = planDay(), id = (now.ask || now.boxes)[0] || ai.days.find(d => d.date > now.date && d.boxes.length)?.boxes[0]; return id ? box[id].i : 4; };
// ---- the grid on phones: all 81 boxes first, and a small 3x3 pad that is its only control. A frame on the pad is the camera: around all nine squares when he sees everything, on one square when he sees one group. ----
// Only the camera moves. The grid itself is always the full 9x9 with every line: no box is ever merged, moved or replaced. Scrolling does nothing to it. On a wide screen all of it fits and can be read at once, so there is no pad.
let tour = null, looking = null; // looking: the group on the screen, or null for all of it
function crisp() { // measure the grid, and place the camera
  const pan = $(".pan"), old = tour; tour = null; if (!pan) return; const nine = $(".nine"), t = $(".tour");
  if (innerWidth > 940) { nine.style.transform = $(".cap").style.minHeight = $(".below").style.minHeight = ""; caption(null); pan.style.setProperty("--w", Math.floor((pan.clientWidth - 22) / 9) + "px"); return; } // whole pixels keep every line equally sharp
  const cap = $(".cap"), low = $(".below"); cap.style.minHeight = low.style.minHeight = ""; let a = 0, b = 0; for (const i of [null, 0, 1, 2, 3, 4, 5, 6, 7, 8]) { caption(i); a = Math.max(a, cap.offsetHeight); b = Math.max(b, low.offsetHeight); } cap.style.minHeight = a + "px"; low.style.minHeight = b + "px"; caption(looking); // room for the longest words, so the grid never changes size on the way
  const W = pan.clientWidth, H = pan.clientHeight, c = Math.floor((W - 30) / 3), ch = Math.floor(Math.max(44, Math.min((H - 26) / 3, c * 1.3))); pan.style.setProperty("--c", c + "px"); pan.style.setProperty("--ch", ch + "px");
  const gw = nine.offsetWidth, gh = nine.offsetHeight, s0 = Math.min((W - 10) / gw, (H - 4) / gh), all = [gw / 2, gh / 2, W / s0], look = i => { if (i === null) return all; const b = $(`.block[data-b="${i}"]`); return [b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2, W]; };
  pan.style.setProperty("--lf", (Math.max(11, Math.min(24, gw * s0 / 3 * .108, ch * s0 / 2.45)) / s0).toFixed(1) + "px");
  const pad = $(".mini"), k = pad.children, u = k[1].offsetLeft, v = k[1].offsetTop; // the first square, and where the ninth ends
  tour = { t, pan, nine, W, H, s0, gw, gh, look, eye: k[0], u, v, uw: k[9].offsetLeft + k[9].offsetWidth - u, vh: k[9].offsetTop + k[9].offsetHeight - v, view: look(looking), fly: null, far: true }; film();
}
function film() { // draws what the camera sees, and the same thing as a frame on the pad
  const o = tour; if (!o || !o.t.isConnected) return; o.due = false;
  if (o.fly) { const f = o.fly, q = Math.min(1, (performance.now() - f.t) / f.ms); o.view = f.way(d3.easeCubicInOut(q)); if (q < 1) { o.due = true; requestAnimationFrame(film); } else { o.fly = null; f.then?.(); } }
  const v = o.view, s = o.W / v[2], near = Math.max(0, Math.min(1, (s - .5) / .3)), name = 1 - Math.max(0, Math.min(1, (s / o.s0 - 1.08) / .4)); o.far = looking === null;
  o.nine.style.transform = `translate(${(o.W / 2 - v[0] * s).toFixed(2)}px,${(o.H / 2 - v[1] * s).toFixed(2)}px) scale(${s.toFixed(5)})`; for (const [k, x] of [["--z", (Math.round(near * 20) / 20).toString()], ["--name", (Math.round(name * 20) / 20).toString()], ["--ln", (Math.round(Math.max(1, .8 / s) * 5) / 5).toFixed(1) + "px"]]) if (o[k] !== x) o.pan.style.setProperty(k, o[k] = x); // only when it changes: 81 boxes follow these
  const in01 = n => Math.max(0, Math.min(1, n)), l = in01((v[0] - o.W / s / 2) / o.gw), r = in01((v[0] + o.W / s / 2) / o.gw), t = in01((v[1] - o.H / s / 2) / o.gh), b = in01((v[1] + o.H / s / 2) / o.gh), e = o.eye.style;
  e.left = (o.u + l * o.uw - 4).toFixed(1) + "px"; e.width = ((r - l) * o.uw + 8).toFixed(1) + "px"; e.top = (o.v + t * o.vh - 4).toFixed(1) + "px"; e.height = ((b - t) * o.vh + 8).toFixed(1) + "px";
}
function glideTo(to, ms, then) { const o = tour; o.fly = { way: d3.interpolateZoom(o.view, to), t: performance.now(), ms: calm ? 0 : ms, then }; if (!o.due) film(); }
function goSee(i, ms = 620) { if (!tour) return; looking = i; caption(i, true); glideTo(tour.look(i), ms); }
function caption(i, move) {
  const all = i === null, s = all ? null : ai.skills[i], have = s && s.steps.filter(b => S.boxes[b.id]).length, now = todayGroup(), cap = $(".capt"), low = $(".below");
  $(".capt h2").textContent = all ? "The grid" : s ? s.name : "The goal"; $(".capt p").innerHTML = all ? `${tasks.filter(k => S.boxes[k.id]).length} of ${tasks.length} boxes done.` : `${s ? `${have} of 8 done.` : "8 skills around it."} <button class="undo" data-fit>See all</button>`;
  $(".about").textContent = all ? "" : s ? s.about : `${ai.center}. Each skill has its own group of boxes.`; low.classList.toggle("all81", all);
  $$(".mini button").forEach(b => { const on = +b.dataset.jump === i; b.classList.toggle("on", on); b.classList.toggle("today", +b.dataset.jump === now); b.setAttribute("aria-pressed", on); });
  if (move && !calm) for (const e of [cap, low]) e.animate([{ opacity: 0, transform: "translateY(8px)" }, {}], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
}
// The pad. Press a square and the camera goes there; slide a finger over it and the camera follows; press the lit square again and all 81 are back.
{ let on = null; const square = e => { const o = tour, r = $(".mini").getBoundingClientRect(), c = (p, a, n) => Math.max(0, Math.min(2, Math.floor((p - a) / n * 3))); return c(e.clientY, r.top + o.v, o.vh) * 3 + c(e.clientX, r.left + o.u, o.uw); };
  const go = (e, ms) => { const i = square(e); if (i === looking) return false; try { navigator.vibrate?.(8); } catch {} goSee(i, ms); return true; };
  addEventListener("pointerdown", e => { const m = tour && e.target.closest?.(".mini"); if (!m || on) return; try { m.setPointerCapture(e.pointerId); } catch {} m.classList.add("held"); try { localStorage.setItem("g27-pad", "1"); } catch {} on = { id: e.pointerId, m, moved: go(e) }; });
  addEventListener("pointermove", e => { if (on?.id === e.pointerId && tour && go(e, 380)) on.moved = true; });
  const up = e => { if (on?.id !== e.pointerId) return; const { m, moved } = on; on = null; m.classList.remove("held"); if (!moved && e.type === "pointerup" && tour) goSee(null); }; addEventListener("pointerup", up); addEventListener("pointercancel", up); }
function padHint() { // no words: until he has used the pad once, the frame on it closes in a little by itself, and the grid goes with it
  let used = calm; try { used ||= !!localStorage.getItem("g27-pad"); } catch {} const o = tour; if (used || !o || looking !== null || o.fly) return;
  glideTo(d3.interpolateZoom(o.look(null), o.look(todayGroup()))(.42), 800, () => setTimeout(() => { if (tour === o && looking === null && !o.fly) glideTo(o.look(null), 700); }, 260));
}
addEventListener("focusin", e => { const b = tour && e.target.matches?.(".cell:focus-visible") && e.target.closest(".block"); if (b && looking !== +b.dataset.b) goSee(+b.dataset.b); }); // the Tab key takes the camera along
const reading = d => d.ask ? `${d.ask.map(id => box[id].step).join("; ")}. ${d.read}` : d.book === "6" ? d.read : `Read: ${d.read}`; // a question day names its old boxes
function weekRows() {
  const now = planDay(), w = Math.floor(ai.days.indexOf(now) / 7);
  return ai.days.slice(w * 7, w * 7 + 7).map((d, i) => `<div class="row"><b>${d === now && !early() ? "Today" : `Day ${w * 7 + i + 1}`}</b><div>${d === now ? `<b>${esc(d.make)}</b>` : esc(d.make)}<span class="soft">${esc(reading(d))}</span></div>
    <button class="tick" data-day="${d.date}" aria-pressed="${!!S.days[d.date]}" aria-label="Day ${w * 7 + i + 1} done">✓</button></div>`).join("");
}
function books() {
  const now = planDay();
  return Object.entries(ai.books).map(([k, title]) => {
    const ds = ai.days.filter(d => d.book === k), end = ds.at(-1).date, here = now.book === k;
    const wk = ai.weeks.map((w, i) => ({ ...w, a: ai.days[i * 7] })).filter(w => w.a.book === k);
    return `<details data-book="${k}"><summary><span>${here ? '<span class="here">You are here</span>' : ""}<b>${esc(title)}</b></span><span class="soft">by ${nice(end, { month: "short", day: "numeric" })}</span></summary>
      ${wk.map(w => `<div class="wk"><b>Week of ${nice(w.a.date, { month: "short", day: "numeric" })}</b><span>${esc(w.focus)}</span></div>`).join("") || ds.map(d => `<div class="wk"><b>${nice(d.date, { month: "short", day: "numeric" })}</b><span>${esc(d.read)}</span></div>`).join("")}</details>`; }).join("");
}
const foot = () => `<p class="foot"><span id="save" aria-live="polite">${esc(Store.text())}</span> <button data-sync>${Store.token() ? "Sync settings" : "Sync my devices"}</button> <button data-hit>Preview the final hit</button></p>`;
function aiPage() {
  const d = planDay(), did = S.days[d.date], more = ai.days.some(x => !S.days[x.date]), open = $$("#page details[open]").map(e => e.dataset.book), y = scrollY;
  const n = tasks.filter(k => S.boxes[k.id]).length;
  $("#page").innerHTML = `<section class="job"><p class="name">Day ${ai.days.indexOf(d) + 1} of ${ai.days.length}${early() ? `, starts ${nice(d.date)}` : ""}</p><h1>${esc(d.make)}</h1>
      <p class="read">${d.book === "6" ? esc(reading(d)) : `Read: ${esc(ai.books[d.book])}. ${d.link ? `<a href="${esc(d.link)}" target="_blank" rel="noopener">${esc(d.read)}</a>` : esc(d.read)}`}.</p>
      <div class="acts">${did && more ? '<button class="go" data-onward>Start the next one</button>' : ""}${doneBtn("today", did, "I did it")}</div></section>
    <section class="sec" id="grid"><div class="tour"><div class="shot">
      <div class="cap"><div class="capt"><h2>The grid</h2><p>${n} of ${tasks.length} boxes done.</p></div><div class="mini" role="group" aria-label="Move around the grid"><i class="eye"></i>${ai.skills.map((s, i) => `<button data-jump="${i}" aria-label="${s ? esc(s.name) : "The goal"}"></button>`).join("")}</div></div>
      <div class="pan">${gridHtml()}</div>
      <div class="below all81"><p class="about"></p><div class="key"><span><i style="--k:#fff"></i>Today's task</span><span><i style="--k:var(--green)"></i>Skill</span><span><i style="--k:var(--deep)"></i>Done</span></div></div></div></div></section>
    <section class="light sec"><h2>This week</h2><div class="list">${weekRows()}</div></section>
    <section class="light sec"><h2>What's coming</h2><div class="list">${books()}</div></section>${foot()}`;
  open.forEach(k => $(`details[data-book="${k}"]`).open = true);
  crisp(); if (Math.abs(scrollY - y) > 1) scrollTo(0, y); // a tick never moves the page
}
const pop = (el, to, ms, delay = 0) => { if (!calm && el) el.animate(to, { duration: ms, delay, easing: "cubic-bezier(.2,1.4,.4,1)", fill: "backwards" }); };
function lightUp() { // first look at the grid: the nine middles light up one by one
  if (calm || seen || coming) return; seen = true;
  const o = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; o.disconnect(); $$(".block .cell.head,.core").forEach((c, i) => pop(c, [{ backgroundColor: "#1f211f", transform: "scale(.7)" }, {}], 450, i * 70)); setTimeout(padHint, 1300); }, { threshold: .6 }); o.observe($(".pan"));
}

// ---- NeetCode page ----
function ncPage() {
  const s = solved(), have = probs.filter(p => s[p.slug]).length, leftN = probs.length - have, two = twoToday(), did = two.every(p => s[p.slug]), t = iso();
  const open = $$("#page details[open]").map(e => e.dataset.cat);
  const row = p => `<div class="row"><b>${p.diff}</b><div>${esc(p.name)}</div><button class="tick" data-solve="${p.slug}" aria-pressed="${!!s[p.slug]}" aria-label="${esc(p.name)} solved">✓</button></div>`;
  const pace = leftN ? `${leftN} to go.` : "All 150 are solved.";
  $("#page").innerHTML = `<section class="job short"><p class="name">${t < DATA.ncFrom ? `Starts ${nice(DATA.ncFrom)}` : "Today"}</p><h1>${did ? "Today is done." : "Solve 2 problems."}</h1><p class="read">${pace}</p>
      <div class="list" style="width:100%">${two.map(row).join("")}</div></section>
    <section class="light sec"><h2>${have} of 150 solved</h2><div class="list">${DATA.nc.map(c => { const n = c.problems.filter(p => s[p[2]]).length, here = c.name === two.find(p => !s[p.slug])?.cat;
      return `<details data-cat="${esc(c.name)}"><summary><span>${here ? '<span class="here">You are here</span>' : ""}<b>${esc(c.name)}</b><span class="bar" aria-hidden="true">${c.problems.map((_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span></span><span>${n} of ${c.problems.length}</span></summary>${c.problems.map(([name, diff, slug]) => row({ name, diff, slug })).join("")}</details>`; }).join("")}</div></section>${foot()}`;
  open.forEach(k => { const e = $$("#page details").find(x => x.dataset.cat === k); if (e) e.open = true; });
}

// ---- details sheet ----
const sheet = $("#sheet");
function show(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); if (!calm) sheet.animate([{ transform: "translateY(40px)", opacity: 0 }, {}], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" }); }
const close = '<button class="go off" data-close>Close</button>';
function openBox(id) {
  const b = box[id], [k, c] = b.from.split("."); popup = ["box", id];
  show(`<p>${esc(b.skill.name)}</p><h2>${esc(b.step)}</h2><p>${esc(b.means)}</p><p>Learn it in ${b.where ? esc(b.where) : `${esc(ai.books[k])}, chapter ${c}`}. Planned for ${nice(b.day)}.</p>
    <div class="acts"><button class="go" data-can="${id}">${S.boxes[id] ? "Not yet, undo" : "I can do this, book closed"}</button>${close}</div>`);
}
function openSkill(i) { const s = ai.skills[i]; popup = ["skill", i]; show(`<h2>${esc(s.name)}</h2><p>${esc(s.about)}</p><ul style="margin-top:20px">${s.steps.map(b => `<li>${S.boxes[b.id] ? "✓ " : ""}${esc(b.step)}</li>`).join("")}</ul><div class="acts">${close}</div>`); }
function editGoal(i) {
  const g = i === "new" ? { name: "", due: "" } : S.goals[i]; popup = null;
  show(`<h2>${i === "new" ? "Add a goal" : "Change this goal"}</h2><form><label for="gname">What's the goal?</label><input id="gname" required maxlength="60" value="${esc(g.name)}">
    <label for="gdue">Finish by</label><input id="gdue" type="date" required value="${esc(g.due)}">
    <div class="acts"><button class="go">${i === "new" ? "Add goal" : "Save"}</button>${i === "new" ? "" : `<button type="button" class="go off" data-drop="${i}">Remove goal</button>`}<button type="button" class="go off" data-close>Close</button></div></form>`);
  $("form", sheet).onsubmit = e => {
    e.preventDefault(); const v = { id: g.id || "goal-" + Date.now().toString(36), name: $("#gname").value.trim(), due: $("#gdue").value, from: g.from || iso() }; if (!v.name) return;
    S.goals = i === "new" ? [...S.goals, v] : S.goals.map((x, j) => j === +i ? v : x); Store.mark("goals", v.id, { name: v.name, due: v.due, from: v.from }); sheet.close(); home(); jump(v.id, true); select(true);
  };
}

function syncBox() { popup = null; // one time on each device: the token that lets this page save to the repo
  const link = "https://github.com/settings/personal-access-tokens/new?name=job-switch-ready%20tracker&target_name=nepali234&expires_in=366&contents=write";
  show(`<h2>Sync my devices</h2><p>Do this once on each device.</p><ol><li>Open <a href="${link}" target="_blank" rel="noopener">GitHub's token page</a>.</li><li>Choose only the repo <b>job-switch-ready</b>.</li><li>Set Contents to <b>Read and write</b>.</li><li>Create it, then paste it here.</li></ol>
    <form><label for="tok">GitHub token</label><input id="tok" type="password" autocomplete="off" placeholder="github_pat_…" aria-describedby="tokmsg"><p id="tokmsg" aria-live="polite">It stays in this browser.</p>
    <div class="acts"><button class="go">Connect</button>${Store.token() ? '<button type="button" class="go off" data-unsync>Disconnect</button>' : ""}<button type="button" class="go off" data-close>Close</button></div></form>`);
  $("form", sheet).onsubmit = async e => { e.preventDefault(); const v = $("#tok").value.trim(), m = $("#tokmsg"); if (!v) { m.textContent = "Paste the token first."; return; } m.textContent = "Checking…"; const wrong = await Store.connect(v); if (wrong) m.textContent = `That didn't work: ${wrong}.`; else { sheet.close(); Store.paint(); } };
}

// ---- My day, right after the note to self. One button when he wakes, his thoughts, one button when the phone goes away. ----
// Kept on this device only (localStorage "g27-journal"), never in the repo: everything in the repo can be read by anyone through the site.
// {"YYYY-MM-DD": {up: ms, note: text, done: true, work: ms, home: ms, gym: ms, squat: lb, dead: lb, study: [[from, to, "am" or "pm"]], bed: ms}}. A night belongs to the day before it, also when he goes to bed after midnight.
const Journal = { get: () => { try { return JSON.parse(localStorage.getItem("g27-journal")) || {}; } catch { return {}; } }, set: j => { try { localStorage.setItem("g27-journal", JSON.stringify(j)); return true; } catch { return false; } } };
const zone = o => new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", ...o }), clock = ms => zone({ hour: "numeric", minute: "2-digit" }).format(ms), hourNow = () => +zone({ hour: "numeric", hourCycle: "h23" }).format(Date.now());
const lastBefore = (j, t) => Object.keys(j).filter(d => d < t).sort().at(-1), yesterday = t => { const d = day(t); d.setDate(d.getDate() - 1); return d.toLocaleDateString("en-CA"); };
// Which button is due: "wake", "day" (he's up, so his thoughts, then bed) or "night" (the phone is away).
function due() {
  const j = Journal.get(), t = iso(), e = j[t], h = hourNow(), y = yesterday(t), late = h < 2 && !!j[y] && !j[y].bed; // still up after midnight
  if (!e && Date.now() - (j[y]?.bed || 0) < 36e5) return { is: "night", d: y }; // went to bed just after midnight, or just before it
  if (e?.bed) return { is: "night", d: t }; if (e?.up) return { is: "day", d: t }; if (late) return { is: "day", d: y };
  return { is: h >= 17 ? "day" : "wake", d: t };
}
const inBed = (j, d) => { const b = j[lastBefore(j, d)]?.bed, m = b && j[d].up ? Math.round((j[d].up - b) / 6e4) : 0; return m > 30 && m < 960 ? m : 0; }, hm = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
const partOf = ([a, , p]) => p || (minsOf(a) < 720 && minsOf(a) >= 120 ? "am" : "pm"); // which deep work a session belongs to: the circle he pressed, or for older ones the time it started
// Every step stands alone: a press starts, stops or marks that one step and never touches another (he asked for this). So the two deep works can also run side by side.
const lastDeep = (e, k) => (e.study || []).filter(x => partOf(x) === k).at(-1);
const running = (e, k) => (e.study || []).find(x => !x[1] && partOf(x) === k);
const LIFTS = [["squat", "Squat"], ["dead", "Deadlift"]]; // the slots under Gym, once it's logged. One number each, in pounds.
const lifted = e => e.gym ? LIFTS.filter(([k]) => e[k]).map(([k, s]) => `${s} ${e[k]} lb`).join(", ") : "";
// After Anduril's Lattice: every task carries its own status, and nothing counts as started until it is reported as started. The look is what SpaceX, Apple, Tesla, Neuralink and Palantir share: one picture, one short title, one button. So one step is on the screen at a time, he moves between them with the arrows, and a press never moves him on.
const short = ms => clock(ms).replace(/ [AP]M/, "");
const STEPS = [["up", "I'm up"], ["am", "Deep work"], ["gym", "I trained"], ["work", "I'm off to work"], ["home", "I'm home"], ["pm", "Deep work"], ["bed", "Good night"]], isDeep = k => k === "am" || k === "pm";
const spent = (e, k) => { const m = Math.round(studied(e, k)); return m ? hm(m) : ""; }, isDone = (e, k) => isDeep(k) ? !running(e, k) && !!spent(e, k) : !!e[k];
let stepOn = null, stepAt = 0; // the step he is looking at: [the day, its place in STEPS]
function stepFor(e, d) { // what the page opens on: deep work that is on, else the first step still open in this half of the day. It only shows it; nothing starts by itself.
  if (stepOn && stepOn[0] === d) return stepOn[1]; const h = hourNow(), wd = day(d).getDay(), on = STEPS.findIndex(([k]) => isDeep(k) && running(e, k)); if (on >= 0) return on;
  const half = h >= 2 && h < 12 ? [0, 1, 2, 3] : [4, 5, 6], usual = i => i === 2 ? [2, 4, 6].includes(wd) : i === 3 || i === 4 ? wd % 6 : true; return half.find(i => usual(i) && !isDone(e, STEPS[i][0])) ?? half.at(-1);
}
// There is no button: the name of the step is what he touches. Not done yet, the words are dim, and now and then light catches on them. A touch strikes them like a match (spark()), and the time appears underneath.
// They are one and the same element all day, hung again on every redraw, so the light only ever fades from how it was to how it should be.
const act = document.createElement("button"); act.className = "act"; act.innerHTML = "<b></b><span></span>";
let touch = [60, 30]; act.addEventListener("pointerdown", ev => { const r = act.getBoundingClientRect(); touch = [ev.clientX - r.left, ev.clientY - r.top]; }, { passive: true });
function spark() { // struck like a match: light runs through the letters from his finger, and a few sparks fly up and go out
  if (calm) return; const b = $("b", act), [x, y] = touch, far = b.offsetWidth + 60, t0 = performance.now(), box = $(".step1");
  b.style.setProperty("--x", `${x}px`); b.style.setProperty("--y", `${y}px`); b.classList.add("struck");
  requestAnimationFrame(function run(t) { const q = Math.min(1, Math.max(0, t - t0) / 800); b.style.setProperty("--r", `${(1 - (1 - q) ** 2.2) * far}px`); q < 1 && b.isConnected ? requestAnimationFrame(run) : b.classList.remove("struck"); });
  for (let n = 0; n < 11; n++) { const s = document.createElement("em"), size = 1.5 + Math.random() * 2, dx = (Math.random() - .42) * 120, up = 26 + Math.random() * 62; s.className = "spark"; s.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`; box.append(s);
    s.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx * .7}px,${-up}px)`, opacity: .95, offset: .45, easing: "ease-in" }, { transform: `translate(${dx}px,${-up * .55}px) scale(.3)`, opacity: 0 }], { duration: 520 + Math.random() * 480, easing: "cubic-bezier(.1,.7,.4,1)", fill: "forwards" }).onfinish = () => s.remove(); }
}
const swap = (el, word) => { if (el.textContent === word) return; el.textContent = word; if (!calm && word) el.animate([{ opacity: 0 }, {}], { duration: 700, easing: "ease-out" }); };
function light(e, i) {
  const [k, name] = STEPS[i], run = isDeep(k) && running(e, k), done = isDone(e, k), info = run ? `since ${clock(run[0])}` : done ? isDeep(k) ? spent(e, k) : k === "gym" ? "done" : clock(e[k]) : "";
  $(".step1").prepend(act); void act.offsetWidth; // it is on the page again, looking as it did a moment ago
  swap($("b", act), name); swap($("span", act), info); act.classList.toggle("lit", !!run || done); act.disabled = done; act.dataset.j = k; act.setAttribute("aria-label", `${name}${done ? `. ${info}` : run ? `, on ${info}. Stop` : isDeep(k) ? ". Start" : ""}`);
}
function stage(e, i, d) {
  const [k] = STEPS[i], run = isDeep(k) && running(e, k), done = isDone(e, k), arrow = (to, sign, label) => `<button class="turn" data-turn="${to}" aria-label="${label}"${STEPS[to] ? "" : " disabled"}>${sign}</button>`;
  return `<p class="when">${nice(d, { weekday: "long" })} ${i < 4 ? "morning" : "evening"}</p><div class="step1">${arrow(i - 1, "‹", "Step before")}${arrow(i + 1, "›", "Next step")}</div>
    <p class="back">${done || run ? `<button class="undo" data-j="undo">Undo</button>` : ""}${done && isDeep(k) ? `<button class="undo" data-j="${k}">Start again</button>` : ""}</p>`;
}
const slots = e => e.gym ? `<div class="lifts2">${LIFTS.map(([k, s]) => `<label for="lb-${k}">${s}<input id="lb-${k}" data-lb="${k}" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="6" placeholder="lb" value="${esc(e[k] || "")}"></label>`).join("")}</div>` : "";
const workday = e => e.work && e.home ? `Work ${clock(e.work)} to ${clock(e.home)}` : e.work ? `Went to work ${clock(e.work)}` : e.home ? `Got home ${clock(e.home)}` : "";
// ---- My year: one number, one wave across the year, then everything he wrote. After SpaceX, Anduril and Palantir: black, one object, almost no words. ----
// A gym day counts as one hour, the length of his class.
const YEAR0 = "2026-12-28", YEAR1 = "2027-12-31", sum = a => a.reduce((x, y) => x + y, 0), mean = a => a.length ? sum(a) / a.length : 0;
const minsOf = ms => { const [h, m] = zone({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms).split(":").map(Number); return h * 60 + m; };
const studied = (e, part) => sum((e.study || []).filter(x => x[1] && (part === undefined || partOf(x) === part)).map(([a, b]) => (b - a) / 6e4));
function tally(j) { // one row a day, in minutes
  return Object.keys(j).sort().map(d => { const e = j[d], n = e.up ? inBed(j, d) : 0, up = e.up && minsOf(e.up), w = e.work && e.home ? (e.home - e.work) / 6e4 : 0;
    return { d, am: studied(e, "am"), pm: studied(e, "pm"), gym: e.gym ? 60 : 0, work: w > 0 && w < 1080 ? w : 0, night: n, lift: (+e.squat || 0) + (+e.dead || 0) }; }).filter(r => r.d >= YEAR0 && r.d <= YEAR1);
}
const big = m => m < 600 ? hm(Math.round(m)) : `${Math.round(m / 60).toLocaleString("en-US")} h`;
const KINDS = [["all", "All"], ["study", "Deep work"], ["gym", "Gym"], ["work", "Work"], ["night", "Sleep"]], worth = { all: r => r.am + r.pm + r.gym + r.work, study: r => r.am + r.pm, gym: r => r.gym, work: r => r.work, night: r => r.night };
let kind = "all"; // what the wave is made of right now
// Every day of the year. v: that day. week: the seven days that end on it. wave: the same, smoothed, which is the line he sees. For the gym it is what he lifts, squat plus deadlift.
function lay(j, k) {
  const rows = Object.fromEntries(tally(j).map(r => [r.d, r])), keys = Object.keys(rows), last = [iso(), keys.at(-1) || ""].sort().at(-1), from = keys[0], out = [], heavy = k === "gym" && keys.some(d => rows[d].lift); let squat = 0, dead = 0;
  for (let t = day(YEAR0); ; t.setDate(t.getDate() + 1)) { const d = t.toLocaleDateString("en-CA"); if (d > YEAR1) break; const r = rows[d]; if (r && j[d].gym) { squat = +j[d].squat || squat; dead = +j[d].dead || dead; } out.push({ d, past: !!from && d >= from && d <= last, v: r ? worth[k](r) : 0, squat, dead }); }
  const past = out.filter(p => p.past); past.forEach((p, i) => { const w = past.slice(Math.max(0, i - 6), i + 1), n = w.filter(q => k !== "night" || q.v); p.times = w.filter(q => q.v).length; p.week = heavy ? p.squat + p.dead : k === "night" ? mean(n.map(q => q.v)) : k === "gym" ? p.times : sum(n.map(q => q.v)); p.line = p.week; });
  const full = past.findIndex((p, i) => i >= Math.min(6, past.length - 1) && p.line); for (let i = 0; i < full; i++) past[i].line = past[full].line; // the first days are not a week yet, so the line waits level for the first full one
  const L = past.length - 1, near = q => q < 0 ? 2 * past[0].line - past[Math.min(L, -q)].line : q > L ? 2 * past[L].line - past[Math.max(0, 2 * L - q)].line : past[q].line; // past both ends it is mirrored, so the smoothed line still starts and ends on the true number
  past.forEach((p, i) => { let a = 0, b = 0; for (let q = -12; q <= 12; q++) { const g = Math.exp(-(q ** 2) / 32); a += g * near(i + q); b += g; } p.wave = a / b; }); return { days: out, past, heavy };
}
const unit = (v, k, heavy) => heavy ? [Math.round(v), "lb"] : k === "gym" ? [v, v === 1 ? "day" : "days"] : k === "night" ? [(v / 60).toFixed(1), "h"] : v < 60 && v ? [Math.round(v), "min"] : [Math.round(v / 60), "h"];
function verdict({ past, heavy }, k) { // the big number, what it means in a few words, and what it is compared with
  if (!past.some(p => p.v)) return [unit(0, k, heavy), "Nothing here yet.", "Every tap on Today moves this wave."];
  const done = past.filter(p => p.d !== iso()), p = done.at(-1) || past[0];
  if (heavy) { const a = past.find(p => p.squat + p.dead).week, b = past.at(-1).week; return [unit(b, k, 1), b > a ? "Getting stronger." : b < a ? "Lifting less." : "The first numbers.", `Squat ${past.at(-1).squat}, deadlift ${past.at(-1).dead}.${b !== a ? ` You began at ${Math.round(a)}.` : ""}`]; }
  if (done.length < 14) return [unit(past.at(-1).week, k), `Day ${past.length}.`, k === "night" ? "Hours of sleep a night." : "Your wave starts here."];
  const old = mean(done.slice(-35, -7).filter((_, i) => i % 7 === 6).map(p => p.week)), up = p.week > old * 1.07, down = p.week < old * .93, usual = unit(old, k).join(" ");
  if (!p.week && !old) return [unit(0, k), "Quiet lately.", "Nothing logged in the past five weeks."];
  return [unit(p.week, k), k === "work" ? up ? "Work is taking more." : down ? "Work is taking less." : "Work is steady." : k === "night" ? up ? "Sleeping more." : down ? "Sleeping less." : "Sleep is steady." : up ? "Climbing." : down ? "Slipping." : "Holding steady.", `${k === "night" ? "A night, the past 7 days" : "The past 7 days"}. Your usual is ${usual}.`];
}
let swell = null; // the wave on the page now, so that a new choice can grow out of the old one
function wave(j) {
  const c = $("#wave"), all = lay(j, kind), { days, past, heavy } = all, num = $(".figures b"), of = $(".figures small"), h = $(".figures h1"), p = $(".figures p"), [[n0, u0], h0, p0] = verdict(all, kind);
  const say = (n, u, a, b) => { num.textContent = n; of.textContent = u; h.textContent = a; p.textContent = b; c.setAttribute("aria-label", `${n} ${u}. ${a} ${b}`); }; say(n0, u0, h0, p0); // the words go in first, because they decide how much room the wave gets
  const W = c.clientWidth, H = c.clientHeight, dpr = Math.min(3, devicePixelRatio || 1), ctx = c.getContext("2d"); c.width = W * dpr; c.height = H * dpr;
  const E = 22, floor = H - 34, X = i => E + i / (days.length - 1) * (W - 2 * E), first = days.findIndex(p => p.past), end = first + past.length - 1, v = past.map(p => p.wave), hi = Math.max(...v, 1), lo = Math.min(...v, hi) * .55, tall = floor - 30, few = past.length < 8;
  const to = days.map((p, i) => first < 0 ? 0 : ((i < first ? v[0] : i > end ? v.at(-1) : p.wave) - lo) / (hi - lo || 1) * tall * (few ? .3 : 1)), from = swell || days.map(() => 0); let at = from, pick = null, raf = 0;
  const line = (a, b, k) => { ctx.beginPath(); for (let i = a; i <= b; i++) { const y = floor - at[i] * k; i === a ? ctx.moveTo(X(i), y) : ctx.lineTo(X(i), y); } }, white = a => `rgba(255,255,255,${a})`;
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineJoin = ctx.lineCap = "round"; const now = pick ?? Math.max(end, 0);
    if (past.length > 1) {
      line(first, end, 1); ctx.lineTo(X(end), floor); ctx.lineTo(X(first), floor); ctx.closePath(); const g = ctx.createLinearGradient(0, floor - tall, 0, floor); g.addColorStop(0, white(.15)); g.addColorStop(1, white(0)); ctx.fillStyle = g; ctx.fill(); // light under the wave, like the light under the horizon
      for (let k = 1; k < 9; k++) { line(first, end, k / 9); ctx.strokeStyle = white(.03 + .022 * k); ctx.lineWidth = 1; ctx.stroke(); }
      line(first, end, 1); ctx.save(); ctx.shadowColor = white(.75); ctx.shadowBlur = 16 * dpr; ctx.strokeStyle = white(.95); ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore(); if (pick !== null && pick < end) { ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(X(pick), 0, W, H); ctx.globalCompositeOperation = "source-over"; }
    }
    line(Math.max(end, 0), days.length - 1, 1); ctx.setLineDash([1, 7]); ctx.strokeStyle = white(.42); ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]); // the part of the year still ahead
    ctx.font = `400 14px "Inter Tight",sans-serif`; ctx.textBaseline = "alphabetic"; days.forEach((p, i) => { if (!p.d.endsWith("-01")) return; const x = Math.round(X(i)) + .5; ctx.strokeStyle = white(.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, floor + 5); ctx.lineTo(x, floor + 11); ctx.stroke(); if (+p.d.slice(5, 7) % 3 === 1) { ctx.fillStyle = "#b4b8b5"; ctx.fillText(nice(p.d, { month: "short" }), x - 1, H - 4); } });
    const x = X(now), y = floor - at[now]; ctx.fillStyle = "#8ca678";
    if (pick === null) { ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fillStyle = "#8ca67840"; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = "#8ca678"; ctx.fill(); }
    else { ctx.strokeStyle = white(.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x, floor + 5); ctx.stroke(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.75; ctx.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(x + a * 14, y + b * 7); ctx.lineTo(x + a * 14, y + b * 14); ctx.lineTo(x + a * 7, y + b * 14); } ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill(); } // the same target as on his goals
  }
  function show(i) { // the week that ends on one day, or the whole year again
    pick = i; if (i === null) say(n0, u0, h0, p0); else { const q = days[i], [n, u] = unit(q.week, kind, heavy); say(n, u, nice(q.d, { month: "long", day: "numeric" }), heavy ? `Squat ${q.squat}, deadlift ${q.dead}.` : kind === "night" ? "A night, that week." : "The 7 days up to here."); } draw();
  }
  cancelAnimationFrame(wave.raf); show(null); if (calm) { at = swell = to; draw(); } else { let t0 = 0; wave.raf = requestAnimationFrame(function go(t) { t0 ||= t; const q = Math.min(1, (t - t0) / 900), e = d3.easeCubicInOut(q); swell = at = to.map((v, i) => from[i] + (v - from[i]) * e); draw(); if (q < 1 && c.isConnected) wave.raf = requestAnimationFrame(go); }); }
  const find = ev => Math.max(first, Math.min(end, Math.round((ev.clientX - c.getBoundingClientRect().left - E) / (W - 2 * E) * (days.length - 1)))), go = ev => { if (first < 0) return; const i = find(ev); if (i !== pick) show(i); }, back = () => { if (pick !== null) show(null); };
  c.onpointerdown = ev => { c.setPointerCapture?.(ev.pointerId); go(ev); }; c.onpointermove = go; c.onpointerup = c.onpointercancel = ev => { if (ev.pointerType !== "mouse") back(); }; c.onpointerleave = back; // let go, and it is today again
  c.onkeydown = ev => { const n = { ArrowLeft: -7, ArrowRight: 7 }[ev.key]; if (ev.key === "Escape") return back(); if (!n || first < 0) return; ev.preventDefault(); ev.stopPropagation(); show(Math.max(first, Math.min(end, (pick ?? end) + n))); }; c.onblur = back;
}
let mode = "today", whole = false; // which half of My day is showing, and whether every note is unfolded
const twins = () => `<div class="twins" role="group" aria-label="My day">${[["today", "Today"], ["year", "My year"]].map(([k, s]) => `<button data-mode="${k}" aria-pressed="${mode === k}">${s}</button>`).join("")}</div>`;
function yearPage() {
  const el = $("#dayview"), j = window.SAMPLE || Journal.get(), notes = Object.keys(j).filter(d => j[d].note).sort().reverse(), some = whole ? notes : notes.slice(0, 10); el.dataset.w = innerWidth;
  const sample = window.SAMPLE ? `<p class="sample">Sample numbers. <button class="undo" data-mine>Show my own</button></p>` : "";
  el.innerHTML = `<div class="year"><div class="sky1">${twins()}<div class="figures"><div class="t"><b></b><small></small></div><h1></h1><p></p></div><canvas id="wave" tabindex="0" role="img"></canvas>
    <div class="kinds" role="group" aria-label="What to look at">${KINDS.map(([k, s]) => `<button data-kind="${k}" aria-pressed="${k === kind}">${s}</button>`).join("")}</div></div>${sample}
    ${notes.length ? `<section class="wrote"><h2>What I wrote</h2><div class="list">${some.map(d => `<article class="entry"><h3>${nice(d, { weekday: "long", month: "long", day: "numeric" })}</h3>${j[d].up ? `<p class="soft">Up at ${clock(j[d].up)}</p>` : ""}<p class="said">${esc(j[d].note)}</p></article>`).join("")}</div></section>` : ""}
    ${Object.keys(j).length ? `<div class="acts">${some.length < notes.length ? `<button class="go" data-whole>Show all ${notes.length}</button>` : ""}<button class="go off" data-copyall>Copy all my days</button></div>` : ""}</div><p class="foot">Your days are kept only on this device.</p>`;
  wave(j);
}
// ---- My day: the film (film.js) is the picture at the top of the page. It plays by itself the first time each day, then rests with the flag up. ----
let raised = false;
function hang() { // the same picture is hung again each time the page is redrawn, so a press never restarts it
  const at = $(".frame"); if (!at || !window.Film) return; at.append(Film.canvas); if (raised) return; raised = true; let seen = false; try { seen = !window.SAMPLE && localStorage.getItem("g27-flag") === iso(); localStorage.setItem("g27-flag", iso()); } catch {} seen ? Film.rest() : Film.play();
}

function dayPage() { // the land fills the screen; the words sit at the top and the keys at the bottom
  if (mode === "year") return yearPage();
  const j = Journal.get(), { d } = due(), e = j[d] || {}, i = stepFor(e, d), k = STEPS[i][0], el = $("#dayview"); stepOn = [d, i]; el.dataset.w = innerWidth;
  el.innerHTML = `<section class="deck">${twins()}<div class="frame"></div>${stage(e, i, d)}${k === "gym" && e.gym ? slots(e) : e.up || e.note ? `<textarea id="note" rows="1" aria-label="What am I thinking? What am I feeling?" placeholder="What am I thinking? What am I feeling?">${esc(e.note || "")}</textarea>` : ""}</section>`;
  light(e, i); hang(); offer = d;
  const keep = (k, v) => { const all = Journal.get(); all[d] = { ...all[d] }; if (v) all[d][k] = v; else delete all[d][k]; Journal.set(all); };
  $$("[data-lb]").forEach(i => { i.oninput = () => { const v = parseFloat(i.value.replace(",", ".")); keep(i.dataset.lb, v > 0 ? v : 0); }; i.onkeydown = ev => { if (ev.key === "Enter") i.blur(); }; });
  const box = $("#note"); if (!box) return; const fit = () => { box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight, 150) + "px"; if (document.activeElement === box) { const over = box.getBoundingClientRect().bottom + 14 - (window.visualViewport?.height || innerHeight); if (over > 0) el.scrollTop += over; } }; box.addEventListener("input", () => { fit(); keep("note", box.value.trim()); }); box.addEventListener("focus", () => setTimeout(fit, 350)); fit(); // saved as he types
}
// The page can stay open for hours in his pocket. A new day brings its own page, but never while he is writing.
const offered = () => due().d; let offer = "";
function freshen() { if (document.hidden || mode !== "today" || list[at]?.id !== "day" || arriving || !$("#dayview").firstChild || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || offered() === offer) return; const v = $("#dayview"), y = v.scrollTop; dayPage(); v.scrollTop = y; }
setInterval(freshen, 30000); document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - Math.max(stepAt, leftAt) > 3e5 && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) { stepOn = null; offer = ""; } freshen(); }); // back after five minutes or more: it opens on the step that fits
const toTop = () => { dayPage(); $("#dayview").scrollTop = 0; };
function journal(what) {
  const j = Journal.get(), { d } = due(), e = j[d] = { ...j[d] }, now = Date.now(); let told = "";
  stepAt = now; const at = STEPS[stepFor(e, d)][0];
  if (what === "undo") { if (isDeep(at)) { const x = running(e, at) || lastDeep(e, at); e.study = e.study.flatMap(y => y !== x ? [y] : x[1] ? [[x[0], null, at]] : []); if (!e.study.length) delete e.study; } else delete e[at]; } // takes back the step on the screen, whichever he pressed last
  else if (isDeep(what)) { const x = running(e, what); if (!x) e.study = [...(e.study || []), [now, null, what]]; else { const slip = now - x[0] < 6e4; e.study = e.study.flatMap(y => y !== x ? [y] : slip ? [] : [[x[0], now, what]]); if (slip) told = "Under a minute, so not counted"; if (!e.study.length) delete e.study; } }
  else { if (e[what]) return; e[what] = now; } // a step that is done stays done
  if (!Object.keys(e).length) delete j[d]; const ok = Journal.set(j), v = $("#dayview"), y = v.scrollTop; dayPage(); v.scrollTop = y; struck(what, ok ? told : "Storage is blocked");
}
// What a press feels like, the same as on the other pages: light rises from the line, its piece fills with green from left to right, and the time stays. The page stays on that step until he moves.
const GIVES = ".tick,.turn,.go,.twins button,.kinds button,.undo"; // .down is set by hand because phones skip :active
addEventListener("pointerdown", e => { e.target.closest?.(GIVES)?.classList.add("down"); }, { passive: true });
["pointerup", "pointercancel"].forEach(k => addEventListener(k, () => $$(".down").forEach(b => b.matches("button") && setTimeout(() => b.classList.remove("down"), 90)), { passive: true }));
function struck(k, told) {
  if (k !== "undo" && !told) spark(); try { navigator.vibrate?.(12); } catch {} if (told) $(".when").textContent = told; 
}
function copyDays(b) { // plain text, oldest first, to paste into Claude
  const j = window.SAMPLE || Journal.get(), text = Object.keys(j).sort().map(d => [nice(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" }), j[d].up && `Up: ${clock(j[d].up)}`, inBed(j, d) && `In bed: ${hm(inBed(j, d))}`, studied(j[d], "am") && `Morning deep work: ${hm(Math.round(studied(j[d], "am")))}`, j[d].gym && `Gym: ${lifted(j[d]) || "yes"}`, workday(j[d]), studied(j[d], "pm") && `Evening deep work: ${hm(Math.round(studied(j[d], "pm")))}`, j[d].bed && `Phone away: ${clock(j[d].bed)}`, j[d].note].filter(Boolean).join("\n")).join("\n\n");
  navigator.clipboard.writeText(text).then(() => b.textContent = "Copied", () => b.textContent = "Copying was blocked"); setTimeout(() => b.textContent = "Copy all my days", 2500);
}

// ---- which view ----
const views = { "ai-agents": aiPage, neetcode: ncPage }; let view = null;
function route() {
  home(); const id = location.hash.slice(1), named = list.some(g => g.id === id), back = first && !named ? lastPlace() : null;
  if (back) { mode = back.mode || mode; whole = !!back.whole; if (back.step && Date.now() - back.t < 3e5) { stepOn = back.step; stepAt = Date.now(); } coming = back; } // a moment away: the same step of My day too
  jump(named ? id : back?.id || list[0].id, true); select(!first, back && rested(back)); if (back) { reopen(back); comeBack(back); } else if (named) hold();
}
const again = () => { if (!view) return; views[view](); list = goals(); draw(); }; // the graph behind keeps up with every tick
addEventListener("hashchange", () => { scrollTo(0, 0); route(); });
let wide = innerWidth;
addEventListener("resize", () => { crisp(); if (innerWidth !== wide) { wide = innerWidth; jump(list[at].id, true); } draw(); });
document.addEventListener("click", e => {
  if (typing && e.target.closest("#mirror")) return typing.done(); // a tap shows everything at once
  const n = e.target.closest("[data-nav],.yr");
  if (n) { // from a task page, go up first, then across
    e.preventDefault(); const id = n.dataset.nav || list[0].id, far = scrollY > 2; if (far) { gliding = 0; stable = 0; scrollTo(0, 0); } jump(id, far); if (far) select(); return;
  }
  const b = e.target.closest("button"); if (!b) { if (e.target === sheet) sheet.close(); return; }
  const x = b.dataset, t = iso(), flip = (o, k, v) => { S[o] = { ...S[o] }; if (S[o][k]) delete S[o][k]; else S[o][k] = v; Store.mark(o, k, S[o][k]); if (o === "days" && k === ahead && !S[o][k]) { ahead = ""; try { localStorage.removeItem("g27-ahead"); } catch {} } };
  if ("close" in x) sheet.close();
  else if ("unsync" in x) { Store.disconnect(); sheet.close(); }
  else if (x.vow) { flip("vows", x.vow, t); b.setAttribute("aria-pressed", !!S.vows[x.vow]); }
  else if ("down" in x) glide(tall());
  else if (x.j) journal(x.j);
  else if (x.turn) { stepOn = [due().d, +x.turn]; stepAt = Date.now(); dayPage(); ($(`.turn[aria-label="${b.getAttribute("aria-label")}"]:not(:disabled)`) || $(".turn:not(:disabled)")).focus({ preventScroll: true }); }
  else if (x.mode) { mode = x.mode; swell = null; toTop(); }
  else if (x.kind) { kind = x.kind; $$("[data-kind]").forEach(k => k.setAttribute("aria-pressed", k === b)); wave(window.SAMPLE || Journal.get()); }
  else if ("whole" in x) { whole = true; const v = $("#dayview"), y = v.scrollTop; dayPage(); v.scrollTop = y; }
  else if ("mine" in x) { delete window.SAMPLE; swell = null; toTop(); }
  else if ("copyall" in x) copyDays(b);
  else if ("hit" in x) { preview = true; scrollTo(0, 0); }
  else if ("today" in x) { flip("days", planDay().date, t); again(); $("[data-today]").focus({ preventScroll: true }); }
  else if ("onward" in x) { ahead = planDay().date; try { localStorage.setItem("g27-ahead", ahead); } catch {} again(); $("[data-today]").focus({ preventScroll: true }); }
  else if (x.day) { flip("days", x.day, t); again(); $(`[data-day="${x.day}"]`).focus({ preventScroll: true }); }
  else if (x.solve) { flip("solved", x.solve, t); again(); }
  else if (x.can) { flip("boxes", x.can, t); sheet.close(); again(); pop($(`[data-box="${x.can}"]`), [{ transform: "scale(1.35)", position: "relative", zIndex: 3 }, {}], 500); }
  else if (x.box) tour?.far ? goSee(+b.closest(".block").dataset.b) : openBox(x.box);
  else if (x.skill) tour?.far ? goSee(+b.closest(".block").dataset.b) : tour && b.closest('[data-b="4"]') ? goSee(+x.skill) : openSkill(+x.skill);
  else if (x.jump) { if (!e.detail) goSee(+x.jump === looking ? null : +x.jump); } // a keyboard; fingers and mice are handled at the pad
  else if ("fit" in x) goSee(null);
  else if (x.edit) editGoal(x.edit);
  else if (x.drop) { Store.mark("goals", S.goals[x.drop].id, null); S.goals = S.goals.filter((_, j) => j !== +x.drop); sheet.close(); home(); jump("new", true); select(true); }
  else if ("sync" in x) syncBox();
});
if ("scrollRestoration" in history) history.scrollRestoration = "manual"; // comeBack() puts him where he was
scrollTo(0, 0); route();
let seenDay = iso(), before = JSON.stringify(S);
document.addEventListener("visibilitychange", async () => { // back later, or ticks from another device
  if (document.hidden || sheet.open) return; if (iso() !== seenDay) return location.reload();
  await Store.load(); const now = JSON.stringify(Store.view()); if (now === before && now === JSON.stringify(S) || sheet.open) return; before = now; S = Store.view(); const id = list[at].id; home(); at = Math.max(0, list.findIndex(g => g.id === id)); jump(list[at].id, true); hold(); if (view) again(); else draw(); Store.paint();
});
addEventListener("pageshow", e => { if (e.persisted) { away = false; const p = here || spot(); if (p) comeBack(p); } });
}
