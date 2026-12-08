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

// Which AI course lesson / project Sunday falls on a date (from ai.course.weeks[].lessons / sundays).
function aiPlanFor(goals, date) {
  const iso = todayISO(date);
  for (const w of goals.ai.course.weeks) {
    const li = (w.lessons || []).indexOf(iso);
    if (li >= 0) return { week: w, kind: "lesson", n: li + 1, of: w.lessons.length,
      title: (w.lessonTitles || [])[li] || w.subskill };
    const si = (w.sundays || []).indexOf(iso);
    if (si >= 0) return { week: w, kind: "project", n: si + 1, of: w.sundays.length,
      title: (w.sundayTasks || [])[si] || ("Project: " + w.project) };
  }
  return null;
}
// The course week whose two calendar weeks contain a date.
function aiWeekFor(goals, date) {
  const d = startOfDay(date);
  return goals.ai.course.weeks.find(w => {
    const first = parseDate((w.lessons || [])[0] || goals.ai.course.start);
    const from = mondayOf(first), to = addDays(from, 13);
    return d >= from && d <= to;
  }) || null;
}

function todayFocus(goals, now = new Date()) {
  const p = dayPlan(goals, now) || dayPlan(goals, parseDate(goals.started));
  return { ...p, text: (p.kind === "neetcode" ? "NeetCode day: " : "AI day: ") + p.text.replace(/^(NeetCode|AI course): /, "") };
}

// ---- Saved state ----
// The truth lives in the repo: data/solved.json (NeetCode ticks) and data/days.json (days done).
// A click is written to this browser first (instant), then saved to the repo through the GitHub API
// when saving is connected (a fine-grained token for this one repo, kept in this browser only).
// Local entries the published copy already has are dropped on load, so nothing piles up.
const REPO = "nepali234/job-switch-ready";
const DAYS_KEY = "days-done";
const MARKS_KEY = "solved-marks";
const TOKEN_KEY = "gh-token";
const UNSYNCED_KEY = "unsynced";

function todayISO(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function readLS(k) { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch (e) { return {}; } }
function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function localDays() { return readLS(DAYS_KEY); }
function localMarks() { return readLS(MARKS_KEY); }

function setDay(iso, done) {
  const m = localDays(); m[iso] = done; writeLS(DAYS_KEY, m); changed();
}
function setMark(slug, date) {
  // date = "YYYY-MM-DD" to mark solved, null to unmark
  const m = localMarks(); m[slug] = date; writeLS(MARKS_KEY, m); changed();
}

async function loadDays() {
  let saved = { days: {} };
  try { saved = await loadJSON("data/days.json"); } catch (e) {}
  const base = saved.days || {};
  const local = localDays();
  for (const k of Object.keys(local)) if (base[k] === local[k]) delete local[k]; // already published
  writeLS(DAYS_KEY, local);
  return { ...base, ...local };
}

async function loadProgress(nc150) {
  let saved = { solved: {}, extra: [] };
  try { saved = await loadJSON("data/solved.json"); } catch (e) {}
  const merged = { ...(saved.solved || {}) };
  const local = localMarks();
  for (const [slug, date] of Object.entries(local)) {
    if ((date === null && !(slug in merged)) || merged[slug] === date) { delete local[slug]; continue; } // already published
    if (date === null) delete merged[slug]; else merged[slug] = date;
  }
  writeLS(MARKS_KEY, local);
  return analyzeProgress(nc150, merged, saved.extra || [], Object.keys(local).length);
}

// --- GitHub saving ---
function ghToken() { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; } }
function isUnsynced() { try { return localStorage.getItem(UNSYNCED_KEY) === "1"; } catch (e) { return false; } }
function setUnsynced(v) { try { localStorage.setItem(UNSYNCED_KEY, v ? "1" : "0"); } catch (e) {} }
const b64enc = str => btoa(unescape(encodeURIComponent(str)));
const b64dec = b64 => decodeURIComponent(escape(atob(b64.replace(/\n/g, ""))));

async function ghApi(path, opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    ...opts, cache: "no-store",
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${ghToken()}`, ...(opts.headers || {}) },
  });
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error("GitHub refused the token (expired, or missing Contents: write on this repo)"), { auth: true });
  return r;
}
async function ghRead(file) {
  const r = await ghApi(`contents/${file}?ref=main`);
  if (r.status === 404) return { sha: null, data: null };
  if (!r.ok) throw new Error("GitHub read failed: " + r.status);
  const j = await r.json();
  return { sha: j.sha, data: JSON.parse(b64dec(j.content)) };
}
async function ghWrite(file, data, sha, message) {
  const r = await ghApi(`contents/${file}`, {
    method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, content: b64enc(JSON.stringify(data, null, 2) + "\n"), sha: sha || undefined, branch: "main" }),
  });
  if (r.status === 409 || r.status === 422) return false; // someone else wrote first: caller retries
  if (!r.ok) throw new Error("GitHub save failed: " + r.status);
  return true;
}
// Apply local changes onto the repo copy of one file; retry once if the file moved under us.
async function pushFile(file, field, local, apply, summary) {
  if (!Object.keys(local).length) return 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    const { sha, data } = await ghRead(file);
    const doc = data || { [field]: {} };
    doc[field] = doc[field] || {};
    let n = 0;
    for (const [k, v] of Object.entries(local)) n += apply(doc[field], k, v) ? 1 : 0;
    if (!n) return 0;
    if (await ghWrite(file, doc, sha, summary(n))) return n;
  }
  throw new Error("GitHub save conflicted twice; will retry");
}

let _syncTimer = null, _syncing = false;
function changed() {
  setUnsynced(true);
  updateSaveWidget();
  if (ghToken()) { clearTimeout(_syncTimer); _syncTimer = setTimeout(syncNow, 1500); }
}
async function syncNow() {
  if (!ghToken() || _syncing) return;
  _syncing = true; updateSaveWidget("saving");
  try {
    await pushFile("data/solved.json", "solved", localMarks(), (o, k, v) => {
      if (v === null) { if (k in o) { delete o[k]; return true; } return false; }
      if (o[k] === v) return false; o[k] = v; return true;
    }, n => `Tracker: ${n} NeetCode tick${n > 1 ? "s" : ""} (${todayISO()})`);
    await pushFile("data/days.json", "days", localDays(), (o, k, v) => {
      if (o[k] === v) return false; o[k] = v; return true;
    }, n => `Tracker: ${n} day${n > 1 ? "s" : ""} marked (${todayISO()})`);
    setUnsynced(false);
    try { localStorage.setItem("last-saved", String(Date.now())); } catch (e) {}
    updateSaveWidget();
  } catch (e) {
    updateSaveWidget("error", e.message);
  } finally { _syncing = false; }
}

// --- the little save-status note in the corner, plus the one-time setup box ---
function updateSaveWidget(mode, msg) {
  const el = document.getElementById("save-pill");
  if (!el) return;
  let text, cls;
  if (mode === "saving") { text = "⟳ saving to GitHub…"; cls = ""; }
  else if (mode === "error") { text = "⚠ not saved: " + msg + " (tap)"; cls = "warn"; }
  else if (!ghToken()) { text = isUnsynced() ? "● saved on this device only · tap to set up saving" : "○ saving not set up · tap"; cls = isUnsynced() ? "warn" : ""; }
  else if (isUnsynced()) { text = "● unsaved changes · tap to save"; cls = "warn"; }
  else { text = "✓ saved to GitHub"; cls = "ok"; }
  el.textContent = text; el.className = "save-pill " + cls;
}
function initSaveWidget() {
  if (document.getElementById("save-pill")) return;
  const pill = document.createElement("button");
  pill.id = "save-pill"; pill.className = "save-pill";
  pill.onclick = () => (ghToken() && isUnsynced() ? syncNow() : openSaveSetup());
  document.body.appendChild(pill);
  updateSaveWidget();
  if (ghToken() && isUnsynced()) syncNow();
}
function openSaveSetup() {
  let dlg = document.getElementById("save-setup");
  if (!dlg) {
    dlg = document.createElement("div");
    dlg.id = "save-setup";
    const link = "https://github.com/settings/personal-access-tokens/new?name=job-switch-ready%20tracker&description=Lets%20the%20tracker%20page%20save%20ticks&target_name=nepali234&expires_in=366&contents=write";
    dlg.innerHTML = `<div class="box save-box">
      <h3>Save ticks to GitHub</h3>
      <p class="small">So every device sees the same progress. One time, about a minute:</p>
      <ol class="small">
        <li>Open <a href="${link}" target="_blank" rel="noopener">GitHub → new fine-grained token</a>.</li>
        <li>Repository access: <b>Only select repositories → job-switch-ready</b>.</li>
        <li>Permissions: <b>Contents → Read and write</b>. Nothing else.</li>
        <li>Generate, copy it, paste it here:</li>
      </ol>
      <input id="tok" type="password" placeholder="github_pat_…" autocomplete="off">
      <div class="row"><button class="doodle" id="tokSave">connect</button>
        <button class="doodle" id="tokClose">close</button>
        ${ghToken() ? '<button class="doodle" id="tokForget">disconnect</button>' : ""}</div>
      <p class="small muted" id="tokMsg">The token stays in this browser only and can only write this one repo.</p>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector("#tokClose").onclick = () => dlg.remove();
    const f = dlg.querySelector("#tokForget");
    if (f) f.onclick = () => { localStorage.removeItem(TOKEN_KEY); dlg.remove(); updateSaveWidget(); };
    dlg.querySelector("#tokSave").onclick = async () => {
      const v = dlg.querySelector("#tok").value.trim();
      const msg = dlg.querySelector("#tokMsg");
      if (!v) return;
      localStorage.setItem(TOKEN_KEY, v);
      msg.textContent = "checking…";
      try {
        const r = await ghApi("contents/data/days.json?ref=main");
        if (!r.ok) throw new Error("GitHub said " + r.status);
        msg.textContent = "connected ✓";
        setUnsynced(true);
        await syncNow();
        setTimeout(() => dlg.remove(), 700);
      } catch (e) {
        localStorage.removeItem(TOKEN_KEY);
        msg.textContent = "That didn't work: " + e.message;
        updateSaveWidget();
      }
    };
  }
}
document.addEventListener("DOMContentLoaded", initSaveWidget);

// ---- The schedule's status for one day ----
// A NeetCode day also counts as done when a problem was marked solved that day.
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

// ---- NeetCode progress ----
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
