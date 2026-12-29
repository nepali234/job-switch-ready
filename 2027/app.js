// 2027 goals: loading, saving and the shared pieces of both pages.
// Data: data/goals.json (list of goals), data/<goal>.json (its plan), data/progress.json (what's done).
const REPO = "nepali234/job-switch-ready", FILE = "2027/data/progress.json", TOKEN = "gh-token"; // same token as the LeetCode tracker
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const load = async p => { const r = await fetch(p, { cache: "no-store" }); if (!r.ok) throw new Error("Could not load " + p); return r.json(); };

// Dates are "YYYY-MM-DD". No 24-hour math, so clock changes can't shift a day.
// "Today" is always the date in Seattle, whatever the device's clock is set to.
const iso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const date = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const gap = (a, b) => Math.round((date(b) - date(a)) / 864e5);
const nice = (s, o = { month: "long", day: "numeric" }) => date(s).toLocaleDateString("en-US", o);
function due(g) {
  const n = gap(iso(), g.deadline);
  return `Due ${nice(g.deadline)} · ` + (n > 1 ? `${n} days left` : n === 1 ? "1 day left" : n === 0 ? "today" : "finished");
}

// ---- Saving: this browser first, then GitHub when a token is connected ----
const get = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const token = () => { try { return localStorage.getItem(TOKEN) || ""; } catch { return ""; } };
const KEYS = { days: "g27-days", boxes: "g27-boxes" };
const P = { days: {}, boxes: {} };
let saved = { days: {}, boxes: {} };
const same = (a, b) => (a || null) === (b || null);

async function loadProgress() {
  try { saved = await load("data/progress.json"); } catch {}
  for (const f in KEYS) {
    const mine = get(KEYS[f]);
    for (const k in mine) if (same((saved[f] || {})[k], mine[k])) delete mine[k]; // already published
    put(KEYS[f], mine);
    P[f] = { ...saved[f], ...mine };
  }
}
function mark(field, key, value) { // value: true or a date when done, null when not
  P[field][key] = value;
  const mine = get(KEYS[field]); mine[key] = value; put(KEYS[field], mine);
  status(); clearTimeout(mark.t);
  if (token()) mark.t = setTimeout(sync, 1200);
}
const waiting = () => Object.values(KEYS).some(k => Object.keys(get(k)).length);

async function gh(opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${FILE}${opts.method ? "" : "?ref=main"}`, {
    ...opts, cache: "no-store", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token() } });
  if (r.status === 401 || r.status === 403) throw new Error("GitHub refused the token");
  return r;
}
let busy = false, again = false;
async function sync() {
  if (!token()) return;
  if (busy) { again = true; return; }
  busy = true; status("Saving…");
  try {
    for (let i = 0; ; i++) {
      const r = await gh(); if (!r.ok) throw new Error("GitHub said " + r.status);
      const j = await r.json();
      const doc = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g, "")), c => c.charCodeAt(0))));
      let n = 0;
      for (const f in KEYS) {
        doc[f] = doc[f] || {};
        for (const [k, v] of Object.entries(get(KEYS[f]))) if (!same(doc[f][k], v)) { n++; if (v) doc[f][k] = v; else delete doc[f][k]; }
      }
      if (n) {
        const w = await gh({ method: "PUT", body: JSON.stringify({ message: `2027: ${n} update${n > 1 ? "s" : ""} (${iso()})`, branch: "main", sha: j.sha,
          content: btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(doc, null, 2) + "\n"))) }) });
        if ((w.status === 409 || w.status === 422) && i < 2) continue; // someone else saved first
        if (!w.ok) throw new Error("GitHub said " + w.status);
      }
      break;
    }
    status("Saved to GitHub.");
  } catch (e) { status("Not saved to GitHub yet: " + e.message + "."); }
  busy = false;
  if (again) { again = false; sync(); }
}
function status(msg) {
  const el = $("#save"); if (!el) return;
  el.textContent = msg || (token() ? (waiting() ? "Saving soon." : "Saved to GitHub.") : "Saved on this device only.");
  $("#connect").textContent = token() ? "Sync settings" : "Sync my devices";
}
function connect() {
  const link = "https://github.com/settings/personal-access-tokens/new?name=job-switch-ready%20tracker&target_name=nepali234&expires_in=366&contents=write";
  sheet(`<h2>Sync my devices</h2><p>Do this once on each device.</p>
    <ol><li>Open <a href="${link}" target="_blank" rel="noopener">GitHub's token page</a>.</li><li>Choose only the repo <b>job-switch-ready</b>.</li>
    <li>Set Contents to <b>Read and write</b>.</li><li>Create it, then paste it here.</li></ol>
    <label class="vh" for="tok">GitHub token</label><input id="tok" type="password" autocomplete="off" placeholder="github_pat_…" aria-describedby="tokmsg">
    <p class="soft" id="tokmsg" aria-live="polite">It stays in this browser.</p>
    <div class="row"><button class="pill" id="ok">Connect</button>${token() ? '<button class="plain" id="off">Disconnect</button>' : ""}<button class="plain" data-close>Close</button></div>`);
  $("#ok").onclick = async () => {
    const v = $("#tok").value.trim(), old = token();
    if (!v) { $("#tokmsg").textContent = "Paste the token first."; return; }
    localStorage.setItem(TOKEN, v); $("#tokmsg").textContent = "Checking…";
    try { const r = await gh(); if (!r.ok) throw new Error("GitHub said " + r.status); $("dialog").close(); sync(); }
    catch (e) { old ? localStorage.setItem(TOKEN, old) : localStorage.removeItem(TOKEN); $("#tokmsg").textContent = "That didn't work: " + e.message + "."; }
  };
  if ($("#off")) $("#off").onclick = () => { localStorage.removeItem(TOKEN); $("dialog").close(); status(); };
}
function sheet(html) {
  const d = $("dialog"); d.innerHTML = html;
  d.querySelectorAll("[data-close]").forEach(b => b.onclick = () => d.close());
  d.onclick = e => { if (e.target === d) d.close(); };
  if (!d.open) d.showModal();
}

// ---- Shared pieces ----
const dayKey = (g, d) => g.id + "/" + d, boxKey = (g, b) => g.id + "/" + b;
const worked = (g, plan) => plan.days.filter(d => P.days[dayKey(g, d.date)]).length;
const short = s => nice(s, { month: "short", day: "numeric" });
// ---- Getting better: what you can do now, against what the plan expected by now ----
const skillBoxes = plan => plan.skills.filter(Boolean).flatMap(s => s.steps.filter(b => b.from).map(b => ({ ...b, skill: s })));
function progress(g, plan) {
  const t = iso(), at = d => { const x = date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return gap(plan.days[0].date, `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`); };
  const done = skillBoxes(plan).filter(b => P.boxes[boxKey(g, b.id)]).map(b => ({ ...b, on: P.boxes[boxKey(g, b.id)] })).sort((a, b) => a.on < b.on ? 1 : -1);
  const wk = at(t), due = plan.days.filter(d => d.date < t).reduce((n, d) => n + d.boxes.length, 0);
  let i = plan.days.findIndex(d => d.date === current(plan)), row = 0;
  if (!P.days[dayKey(g, plan.days[i].date)]) i--; // today not done yet doesn't break the row
  while (i >= 0 && P.days[dayKey(g, plan.days[i].date)]) { row++; i--; }
  return { done, due, row, fresh: done.filter(b => at(b.on) === wk), last: done.filter(b => at(b.on) === wk - 7).length };
}
function statsView(g, plan) {
  const p = progress(g, plan), total = skillBoxes(plan).length, d = p.done.length - p.due;
  return [[p.done.length, `of ${total} boxes you can do`], [p.fresh.length, `new this week. Last week: ${p.last}`],
    [Math.abs(d), `box${Math.abs(d) === 1 ? "" : "es"} ${d > 0 ? "ahead of" : "behind"} plan`], [p.row, `day${p.row === 1 ? "" : "s"} in a row`]].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("");
}
function canView(g, plan) {
  const p = progress(g, plan), fresh = new Set(p.fresh.map(b => b.id));
  return `<div>${plan.skills.filter(s => s && s.steps[0].from).map(s => { const on = s.steps.filter(b => P.boxes[boxKey(g, b.id)]).sort((a, b) => fresh.has(a.id) - fresh.has(b.id));
    return `<div class="sk"><span>${esc(s.name)}</span><span role="img" aria-label="${on.length} of 8">${s.steps.map((_, i) => `<i class="${on[i] ? (fresh.has(on[i].id) ? "new" : "on") : ""}"></i>`).join("")}</span><em>${on.length}</em></div>`; }).join("")}</div>
    <div><h3>New this week</h3><ul>${p.fresh.map(b => `<li>${esc(b.step)}</li>`).join("") || '<li class="soft">Nothing yet. Finish a box and it shows up here.</li>'}</ul></div>`;
}
// The climb: planned boxes (dashed) and your boxes (solid), day by day.
function climb(svg, g, plan) {
  const W = svg.clientWidth || 1200, small = W < 600, H = small ? 330 : 430, L = 4, R = small ? 10 : 30, T = 56, B = small ? 64 : 84;
  const ds = plan.days, all = skillBoxes(plan).length, x = i => L + i / (ds.length - 1) * (W - L - R), y = n => H - B - n / all * (H - T - B);
  const now = ds.findIndex(d => d.date === current(plan)), line = f => ds.map((d, i) => [x(i), y(f(d, i))]);
  let n = 0; const want = line(d => n += d.boxes.length), dates = skillBoxes(plan).map(b => P.boxes[boxKey(g, b.id)]).filter(Boolean);
  const mine = line(d => dates.filter(o => o <= d.date).length).slice(0, now + 1), path = a => "M" + a.map(p => p.map(v => v.toFixed(1)).join(" ")).join("L");
  const [mx, my] = mine.at(-1), ends = Object.keys(plan.books).map(k => ds.findLastIndex(d => d.book === k)), have = dates.length;
  const right = mx > W * .72;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px";
  svg.innerHTML = `<title>You can do ${have} of ${all} boxes on day ${now + 1} of ${ds.length}</title>
    ${ends.map((e, i) => `<line x1="${x(e)}" x2="${x(e)}" y1="${want[e][1]}" y2="${H - B}" stroke="#5a5a63"/><text x="${i === 3 ? x(e) : (x(i ? ends[i - 1] : 0) + x(e)) / 2}" y="${H - B + 24}" text-anchor="${i === 3 ? "end" : "middle"}">Book ${i + 1}</text>`).join("")}
    <line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="#5a5a63"/>
    <path d="${path(want)}" fill="none" stroke="#8d8d99" stroke-width="2" stroke-dasharray="3 7" stroke-linecap="round"/>
    <path d="${path(mine)}" fill="none" stroke="#f0f0fa" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${want.at(-1)[0]}" cy="${want.at(-1)[1]}" r="9" fill="#d92d3a"/><text class="big" x="${W - R + 9}" y="${T - 34}" text-anchor="end">Disgustingly good</text><text x="${W - R + 9}" y="${T - 15}" text-anchor="end">${all} boxes by ${short(g.deadline)}</text>
    <circle cx="${mx + 1}" cy="${my}" r="15" fill="#f3cf7a" opacity=".28"/><circle cx="${mx + 1}" cy="${my}" r="7" fill="#f3cf7a"/>
    <text class="big" x="${have ? mx + (right ? -22 : 24) : L}" y="${my + (have ? 28 : small ? -104 : -64)}" text-anchor="${right ? "end" : "start"}">You, ${have} box${have === 1 ? "" : "es"}</text>
    ${small ? "" : `<text x="${x(38)}" y="${want[38][1] - 22}" text-anchor="end">The plan</text>`}`;
}
// The whole plan: where you are, the four books, and every week. The current week is open.
function planView(g, plan, open) {
  const t = iso(), ds = plan.days, now = current(plan), at = ds.findIndex(d => d.date === now), started = t >= ds[0].date;
  const legs = Object.keys(plan.books).map(k => { const x = ds.filter(d => d.book === k); return { k, n: x.length, from: x[0].date, to: x.at(-1).date }; });
  const leg = legs.find(l => l.k === ds[at].book), next = legs[legs.indexOf(leg) + 1];
  let html = `<h3>The plan</h3><p class="at soft">${started ? `Day ${at + 1} of ${ds.length}. Book ${leg.k} of ${legs.length}.` : `Starts ${nice(ds[0].date)}.`} ${next ? `Book ${next.k} starts ${nice(next.from)}.` : "This is the last book."}</p>
    <div class="road"><span class="here" style="left:${(at / ds.length * 100).toFixed(2)}%">You are here</span>${legs.map(l =>
      `<div class="leg${l === leg ? " on" : ""}" style="flex:${l.n} 1 0;--p:${l.to < now ? 100 : l === leg ? Math.round((gap(l.from, now) + 1) / l.n * 100) : 0}%"><b>Book ${l.k}</b><span class="soft">by ${short(l.to)}</span></div>`).join("")}</div>`;
  let book = "";
  plan.weeks.forEach((w, i) => {
    const wk = ds.slice(i * 7, i * 7 + 7), a = wk[0], z = wk.at(-1), here = wk.some(d => d.date === now);
    if (a.book !== book) { book = a.book; const l = legs.find(x => x.k === book); html += `<div class="bk"><b>Book ${book}. ${esc(plan.books[book].title)}</b><span class="soft">Finish by ${nice(l.to)}</span></div>`; }
    const st = d => (P.days[dayKey(g, d.date)] ? "done" : d.date < t ? "miss" : "") + (d.date === t ? " today" : "");
    const n = wk.filter(d => P.days[dayKey(g, d.date)]).length;
    html += `<details data-week="${i}" class="${here ? "now" : ""}"${open.has(i) ? " open" : ""}><summary>${here ? '<span class="tag">This week</span>' : ""}
      <span class="w"><b>${short(a.date)}${a === z ? "" : " to " + (a.date.slice(0, 7) === z.date.slice(0, 7) ? date(z.date).getDate() : short(z.date))}</b></span>
      <span class="f"><b>${esc(w.focus)}</b><span class="soft">${esc(w.what)}</span></span>
      <span class="sq" role="img" aria-label="${n} of ${wk.length} days done">${wk.map(d => `<i class="${st(d)}"></i>`).join("")}</span></summary>
      ${wk.map(d => { const on = !!P.days[dayKey(g, d.date)]; return `<div class="dy${d.date === t ? " today" : ""}"><button class="ck" data-done="${d.date}" aria-pressed="${on}" aria-label="${nice(d.date)} done"><i>${on ? "✓" : ""}</i></button>
        <span>${d.date === t ? "Today" : nice(d.date, { weekday: "short", day: "numeric" }).replace(/^(\d+) (\w+)$/, "$2 $1")}</span><span>${esc(d.make)}<br><span class="soft">${d.book !== a.book ? `Book ${d.book}. ` : ""}${esc(d.read)}</span></span></div>`; }).join("")}</details>`;
  });
  return html;
}
const doneButton = (g, d) => {
  const on = P.days[dayKey(g, d)], t = d === iso();
  return `<button class="pill${on ? " done" : ""}" data-done="${d}" aria-pressed="${!!on}">${on ? "✓ Done" : t ? "I did today's work" : "I did this"}</button>`;
};
const toggleDay = (g, d) => mark("days", dayKey(g, d), P.days[dayKey(g, d)] ? null : true);
// The plan day to show: today, or the first/last day when today is outside the plan.
const current = plan => { const t = iso(), ds = plan.days; return t < ds[0].date ? ds[0].date : t > ds.at(-1).date ? ds.at(-1).date : t; };

function start(render) {
  document.body.insertAdjacentHTML("beforeend", '<dialog aria-label="Details"></dialog>');
  $("main").insertAdjacentHTML("beforeend", '<footer><span id="save" aria-live="polite"></span> <button id="connect"></button></footer>');
  $("#connect").onclick = connect;
  let day = iso();
  document.addEventListener("visibilitychange", async () => { // coming back later: new day, or changes from another device
    if (document.hidden || $("dialog").open) return;
    await loadProgress(); render(iso() !== day); day = iso(); status();
  });
  status(); if (token() && waiting()) sync();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("../sw.js").catch(() => {});
}
