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

// ---- NeetCode GitHub sync ----
const CACHE_MIN = 10;

async function gh(url) {
  const r = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (r.status === 403 || r.status === 429) throw new Error("GitHub rate limit hit (60 reads/hour without sign-in). Showing the last saved numbers; try again later.");
  if (!r.ok) throw new Error("GitHub said " + r.status + " for " + url);
  return r.json();
}

async function fetchNeetcode(repo, { force = false } = {}) {
  const key = "nc-sync:" + repo;
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(key) || "null"); } catch (e) {}
  if (!force && cached && Date.now() - cached.fetchedAt < CACHE_MIN * 60000) return { ...cached, fromCache: true };

  try {
    const commits = [];
    let treeSha = null;
    for (let page = 1; page <= 15; page++) {
      const batch = await gh(`https://api.github.com/repos/${repo}/commits?per_page=100&page=${page}`);
      if (page === 1 && batch.length) treeSha = batch[0].commit.tree.sha;
      for (const c of batch) commits.push({ date: c.commit.author.date, msg: c.commit.message });
      if (batch.length < 100) break;
    }
    let paths = [];
    if (treeSha) {
      const tree = await gh(`https://api.github.com/repos/${repo}/git/trees/${treeSha}?recursive=1`);
      paths = tree.tree.filter(t => t.type === "blob").map(t => t.path);
    }
    const data = { commits, paths, fetchedAt: Date.now() };
    try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) {}
    return data;
  } catch (err) {
    if (cached) return { ...cached, fromCache: true, warning: err.message };
    throw err;
  }
}

// Turn the raw sync into progress against the NeetCode 150.
function analyzeNeetcode(nc150, raw) {
  const bySlug = new Map();
  const problems = [];
  for (const cat of nc150.categories) {
    for (const p of cat.problems) {
      const prob = { ...p, category: cat.name, solved: false, firstSolved: null, submissions: 0 };
      problems.push(prob);
      for (const s of [p.slug, ...(p.aliases || [])]) bySlug.set(s, prob);
    }
  }

  // Which problems have a synced submission file
  const otherSlugs = new Set();
  for (const path of raw.paths) {
    const parts = path.split("/");
    if (parts.length < 3 || !/^submission/i.test(parts[parts.length - 1])) continue;
    const slug = parts[parts.length - 2];
    const prob = bySlug.get(slug);
    if (prob) { prob.solved = true; prob.submissions++; }
    else if (/algorithm/i.test(parts[0])) otherSlugs.add(slug);
  }

  // Dates: commits (newest first from GitHub). Try to tie a commit to a problem via its message.
  const realCommits = raw.commits.filter(c => !/^initiali[sz]e/i.test(c.msg));
  const nameIndex = problems.map(p => ({ p, keys: [p.slug, ...(p.aliases || []), p.name.toLowerCase()] }));
  for (const c of realCommits.slice().reverse()) {
    const m = c.msg.toLowerCase();
    const hit = nameIndex.find(x => x.keys.some(k => m.includes(k)));
    if (hit && !hit.p.firstSolved) hit.p.firstSolved = new Date(c.date);
  }

  const activityByDay = new Map();
  for (const c of realCommits) {
    const k = startOfDay(new Date(c.date)).getTime();
    activityByDay.set(k, (activityByDay.get(k) || 0) + 1);
  }

  const solved = problems.filter(p => p.solved);
  const byDiff = d => ({ solved: solved.filter(p => p.diff === d).length, total: problems.filter(p => p.diff === d).length });

  const cats = nc150.categories.map(c => {
    const ps = problems.filter(p => p.category === c.name);
    return { name: c.name, problems: ps, solved: ps.filter(p => p.solved).length, total: ps.length };
  });

  return {
    problems, solved: solved.length, total: problems.length,
    easy: byDiff("Easy"), medium: byDiff("Medium"), hard: byDiff("Hard"),
    cats, otherSolved: otherSlugs.size,
    commits: realCommits, activityByDay,
    datesKnown: problems.some(p => p.firstSolved),
    lastSync: realCommits.length ? new Date(realCommits[0].date) : null,
  };
}

// New problems (or submissions, if commit messages can't be matched) per week.
function weeklyCounts(nc, weeks = 12, now = new Date()) {
  const thisMon = mondayOf(now);
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(thisMon.getTime() - i * 7 * DAY);
    const end = new Date(start.getTime() + 7 * DAY);
    let n;
    if (nc.datesKnown) n = nc.problems.filter(p => p.firstSolved && p.firstSolved >= start && p.firstSolved < end).length;
    else n = nc.commits.filter(c => { const d = new Date(c.date); return d >= start && d < end; }).length;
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
