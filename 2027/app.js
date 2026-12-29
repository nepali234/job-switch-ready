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
// One square per day, one column per week (Monday on top). pick: the selected day, if squares are buttons.
function tracker(g, plan, pick) {
  const now = iso(), ds = plan.days, lead = (date(ds[0].date).getDay() + 6) % 7;
  const months = []; let last = "";
  for (let i = 0; i < ds.length; i += 7) { // named after the week's first day
    const m = nice(ds[i].date, { month: "short" }); months.push(m !== last ? m : ""); last = m;
  }
  const sq = ds.map((d, i) => {
    const done = P.days[dayKey(g, d.date)], st = done ? "done" : d.date < now ? "miss" : "";
    const c = `day ${st}${d.date === now ? " today" : ""}${pick === d.date ? " pick" : ""}`;
    const at = i ? "" : ` style="grid-row-start:${lead + 1}"`;
    const say = nice(d.date) + (done ? ", worked" : d.date < now ? ", no work" : d.date === now ? ", today" : "");
    return pick ? `<button class="${c}" data-day="${d.date}" aria-label="${say}"${at}${pick === d.date ? ' aria-current="date"' : ""}></button>` : `<i class="${c}"${at}></i>`;
  }).join("");
  const n = worked(g, plan);
  return `<div class="months" aria-hidden="true">${months.map(m => `<span>${m}</span>`).join("")}</div>
    <div class="track" ${pick ? "" : `role="img" aria-label="Worked ${n} of ${ds.length} days"`}>${sq}</div>`;
}
const doneButton = (g, d) => {
  const on = P.days[dayKey(g, d)], t = d === iso();
  return `<button class="pill push${on ? " done" : ""}" data-done="${d}" aria-pressed="${!!on}">${on ? "✓ Done" : t ? "I did today's work" : "I did this"}</button>`;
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
