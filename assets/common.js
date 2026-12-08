// Shared helpers: data loading, NeetCode sync reading, rough doodle drawing.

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

function mondayOf(d) {
  const x = startOfDay(d);
  const dow = (x.getDay() + 6) % 7; // Mon = 0
  return new Date(x.getTime() - dow * DAY);
}

function fmtDate(d) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
function fmtShort(d) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ---- Today's focus from the A/B rotation ----
function todayFocus(goals, now = new Date()) {
  const rot = goals.rotation;
  const start = mondayOf(parseDate(rot.weekAStart));
  const today = startOfDay(now);
  const dow = (today.getDay() + 6) % 7; // Mon = 0 ... Sun = 6
  const weeks = Math.floor((mondayOf(today) - start) / (7 * DAY));
  const isWeekA = ((weeks % 2) + 2) % 2 === 0;
  if (dow === 5) return { kind: "both", text: "Saturday: " + rot.saturday, week: isWeekA ? "A" : "B" };
  if (dow === 6) return { kind: "both", text: "Sunday: " + rot.sunday, week: isWeekA ? "A" : "B" };
  let k = rot.weekA[dow];
  if (!isWeekA) k = k === "neetcode" ? "ai" : "neetcode";
  return {
    kind: k,
    week: isWeekA ? "A" : "B",
    text: k === "neetcode" ? "NeetCode day: 2 problems from your current category" : "AI day: today's course lesson",
  };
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
    const start = new Date(thisMon.getTime() - i * 7 * DAY);
    const end = new Date(start.getTime() + 7 * DAY);
    let n = 0;
    for (const [k, v] of nc.activityByDay) if (k >= start.getTime() && k < end.getTime()) n += v;
    out.push({ start, n });
  }
  return out;
}

function streakDays(nc, now = new Date()) {
  let d = startOfDay(now);
  if (!nc.activityByDay.get(d.getTime())) d = new Date(d.getTime() - DAY); // today not done yet is OK
  let n = 0;
  while (nc.activityByDay.get(d.getTime())) { n++; d = new Date(d.getTime() - DAY); }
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
