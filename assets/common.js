// Shared helpers: data loading, schedule, NeetCode marks, rough doodle drawing.

const DAY = 86400000;

async function loadJSON(path) {
  const r = await fetch(path, { cache: "no-store" });
  if (!r.ok) throw new Error("Could not load " + path);
  return r.json();
}

function parseDate(s) {
  // "YYYY-MM-DD" as a local date
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

// Calendar-safe day math (no 24h arithmetic, so daylight-saving changes can't shift a day)
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function daysBetween(a, b) { return Math.round((startOfDay(b) - startOfDay(a)) / DAY); }

function mondayOf(d) {
  const x = startOfDay(d);
  return addDays(x, -((x.getDay() + 6) % 7)); // Mon = 0
}

function fmtDate(d) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
function fmtShort(d) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ---- The schedule: A/B rotation ----
// Week A (from weekAStart): Mon NeetCode, Tue AI, Wed NeetCode, Thu AI, Fri NeetCode. Week B swaps.
// Saturday and Sunday each have a fixed kind (rotation.saturdayKind / sundayKind).
function dayPlan(goals, date) {
  const rot = goals.rotation;
  const d = startOfDay(date);
  if (d < parseDate(goals.started)) return null;
  const weeks = Math.round(daysBetween(mondayOf(parseDate(rot.weekAStart)), mondayOf(d)) / 7);
  const week = weeks % 2 === 0 ? "A" : "B";
  const dow = (d.getDay() + 6) % 7; // Mon = 0 ... Sun = 6
  let kind;
  if (dow === 5) kind = rot.saturdayKind || "neetcode";
  else if (dow === 6) kind = rot.sundayKind || "ai";
  else {
    kind = rot.weekA[dow];
    if (week === "B") kind = kind === "neetcode" ? "ai" : "neetcode";
  }
  const weekend = dow >= 5;
  const text = kind === "neetcode"
    ? (weekend ? rot.saturday : "NeetCode: 2 problems from your current category")
    : (weekend ? rot.sunday : "AI course: today's lesson");
  return { kind, week, weekend, text };
}

function todayFocus(goals, now = new Date()) {
  const p = dayPlan(goals, now) || dayPlan(goals, parseDate(goals.started));
  return { ...p, text: (p.kind === "neetcode" ? "NeetCode day: " : "AI day: ") + p.text.replace(/^(NeetCode|AI course): /, "") };
}

// ---- Days done ----
// data/days.json holds days saved in the repo; clicks on the calendar are kept in this browser on top.
// A NeetCode day also counts as done when a problem was marked solved that day.
const DAYS_KEY = "days-done";
function localDays() { try { return JSON.parse(localStorage.getItem(DAYS_KEY) || "{}"); } catch (e) { return {}; } }
function setDay(iso, done) {
  const m = localDays(); m[iso] = done;
  try { localStorage.setItem(DAYS_KEY, JSON.stringify(m)); } catch (e) {}
}
async function loadDays() {
  let saved = { days: {} };
  try { saved = await loadJSON("data/days.json"); } catch (e) {}
  return { ...(saved.days || {}), ...localDays() };
}
function dayStatus(goals, date, days, nc, now = new Date()) {
  const plan = dayPlan(goals, date);
  if (!plan) return { plan: null, state: "before" };
  const iso = todayISO(date);
  const solves = nc ? (nc.activityByDay.get(startOfDay(date).getTime()) || 0) : 0;
  let done = days[iso];
  if (done === undefined) done = plan.kind === "neetcode" && solves > 0;
  const today = startOfDay(now);
  const state = done ? "done" : startOfDay(date) < today ? "missed" : startOfDay(date).getTime() === today.getTime() ? "today" : "future";
  return { plan, state, solves, iso };
}

// ---- NeetCode progress: marked by hand ----
// data/solved.json holds marks saved in the repo (Claude can fill these from your NeetCode page).
// Ticks you make on the page are kept in this browser and laid on top.
const MARKS_KEY = "solved-marks";

function todayISO(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function localMarks() {
  try { return JSON.parse(localStorage.getItem(MARKS_KEY) || "{}"); } catch (e) { return {}; }
}

function setMark(slug, date) {
  // date = "YYYY-MM-DD" to mark solved, null to unmark
  const m = localMarks();
  m[slug] = date;
  try { localStorage.setItem(MARKS_KEY, JSON.stringify(m)); } catch (e) {}
}

async function loadProgress(nc150) {
  let saved = { solved: {}, extra: [] };
  try { saved = await loadJSON("data/solved.json"); } catch (e) {}
  const merged = { ...(saved.solved || {}) };
  const local = localMarks();
  for (const [slug, date] of Object.entries(local)) {
    if (date === null) delete merged[slug]; else merged[slug] = date;
  }
  return analyzeProgress(nc150, merged, saved.extra || [], Object.keys(local).length);
}

function analyzeProgress(nc150, marks, extra, localCount) {
  const problems = [];
  for (const cat of nc150.categories) {
    for (const p of cat.problems) {
      const date = marks[p.slug] || (p.aliases || []).map(a => marks[a]).find(Boolean) || null;
      problems.push({ ...p, category: cat.name, solved: !!date, firstSolved: date ? parseDate(date) : null });
    }
  }
  const activityByDay = new Map();
  const bump = d => { const k = startOfDay(d).getTime(); activityByDay.set(k, (activityByDay.get(k) || 0) + 1); };
  problems.filter(p => p.firstSolved).forEach(p => bump(p.firstSolved));
  extra.forEach(e => e.date && bump(parseDate(e.date)));

  const solved = problems.filter(p => p.solved);
  const byDiff = d => ({ solved: solved.filter(p => p.diff === d).length, total: problems.filter(p => p.diff === d).length });
  const cats = nc150.categories.map(c => {
    const ps = problems.filter(p => p.category === c.name);
    return { name: c.name, problems: ps, solved: ps.filter(p => p.solved).length, total: ps.length };
  });
  const dates = [...activityByDay.keys()].sort((a, b) => b - a);
  return {
    problems, solved: solved.length, total: problems.length,
    easy: byDiff("Easy"), medium: byDiff("Medium"), hard: byDiff("Hard"),
    cats, otherSolved: extra.length, extra, activityByDay, localCount,
    lastSolve: dates.length ? new Date(dates[0]) : null,
  };
}

// New problems per week (by the day you marked them solved).
function weeklyCounts(nc, weeks = 12, now = new Date()) {
  const thisMon = mondayOf(now);
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(thisMon, -7 * i);
    const end = addDays(start, 7);
    let n = 0;
    for (const [k, v] of nc.activityByDay) if (k >= start.getTime() && k < end.getTime()) n += v;
    out.push({ start, n });
  }
  return out;
}

function streakDays(nc, now = new Date()) {
  let d = startOfDay(now);
  if (!nc.activityByDay.get(d.getTime())) d = addDays(d, -1); // today not done yet is OK
  let n = 0;
  while (nc.activityByDay.get(d.getTime())) { n++; d = addDays(d, -1); }
  return n;
}

// ---- AI proficiency score (0..1): skill levels toward the target ----
function aiProgress(goals) {
  const c = goals.ai.course;
  const t = c.skillTarget || 4;
  const sum = c.skills.reduce((a, s) => a + Math.min(s.level || 0, t) / t, 0);
  return sum / c.skills.length;
}

// ---- Rough doodle drawing ----
let _seed = 7;
function rc(svg) { return rough.svg(svg); }

function drawBar(svg, frac, color = "#2f8f4e", opts = {}) {
  if (!window.rough) return;
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const w = svg.clientWidth || svg.parentElement.clientWidth || 200;
  const h = svg.clientHeight || 26;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const r = rc(svg);
  svg.appendChild(r.rectangle(2, 3, w - 4, h - 6, { roughness: 1.4, stroke: "#2b2b2b", strokeWidth: 1.6, seed: _seed++ }));
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0) {
    svg.appendChild(r.rectangle(4, 5, Math.max(6, (w - 8) * f), h - 10, {
      fill: color, fillStyle: "hachure", hachureGap: 5, fillWeight: 2, stroke: "none", roughness: 1.6, seed: _seed++,
    }));
  }
  for (const m of opts.marks || []) {
    const x = 2 + (w - 4) * m;
    svg.appendChild(r.line(x, 0, x, h, { stroke: "#d2453a", strokeWidth: 2.2, roughness: 1, seed: _seed++ }));
  }
}

function drawBarsIn(root = document) {
  root.querySelectorAll("svg.bar[data-frac]").forEach(svg => {
    const marks = svg.dataset.marks ? svg.dataset.marks.split(",").map(Number) : [];
    drawBar(svg, Number(svg.dataset.frac), svg.dataset.color || "#2f8f4e", { marks });
  });
}

function barSVG(frac, color, marks) {
  return `<svg class="bar" data-frac="${frac}" ${color ? `data-color="${color}"` : ""} ${marks ? `data-marks="${marks}"` : ""}></svg>`;
}

let _resizeT;
window.addEventListener("resize", () => { clearTimeout(_resizeT); _resizeT = setTimeout(() => drawBarsIn(), 150); });

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Installable app: register the offline service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
