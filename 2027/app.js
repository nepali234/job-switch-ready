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
