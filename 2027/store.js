// Saving. A tick is written to this browser first (instant), then to the GitHub repo when a token is connected.
// The repo is the source of truth: 2027/data/progress.json (days, boxes, kept promises, his own goals) and data/solved.json (NeetCode, shared with the LeetCode tracker).
// Entries wait in the browser until the published copy has them, so nothing is lost offline or without a token.
const Store = (() => {
  const REPO = "nepali234/job-switch-ready", TOKEN = "gh-token", AI = "ai-agents/"; // the token is the one the LeetCode tracker uses
  const FILES = { "2027/data/progress.json": { days: "g27-days", boxes: "g27-boxes", vows: "g27-vows", goals: "g27-goals" }, "data/solved.json": { solved: "solved-marks" } };
  const KEYS = Object.assign({}, ...Object.values(FILES)), P = {}, saved = {};
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const token = () => { try { return localStorage.getItem(TOKEN) || ""; } catch { return ""; } };
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), json = async p => { const r = await fetch(p, { cache: "no-store" }); if (!r.ok) throw new Error("Could not load " + p); return r.json(); };
  let note = "", bad = false, timer = null, busy = false, more = false;

  async function load() { // published ticks, with the ones still waiting here on top
    const [a, b] = await Promise.all(["data/progress.json", "../data/solved.json"].map(p => json(p).catch(() => null)));
    if (a) for (const f of ["days", "boxes", "vows", "goals"]) saved[f] = a[f] || {}; if (b) saved.solved = b.solved || {};
    for (const f in KEYS) { const mine = read(KEYS[f]); let n = 0; if (f === "solved" ? b : a) for (const k in mine) if (same((saved[f] || {})[k], mine[k])) { delete mine[k]; n++; } if (n) put(KEYS[f], mine); P[f] = { ...saved[f], ...mine }; for (const k in P[f]) if (P[f][k] === null) delete P[f][k]; }
  }
  const strip = o => Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith(AI)).map(([k, v]) => [k.slice(AI.length), v]));
  const view = () => ({ days: strip(P.days), boxes: strip(P.boxes), vows: { ...P.vows }, solved: { ...P.solved }, goals: Object.entries(P.goals).map(([id, g]) => ({ ...g, id })) });
  function mark(field, key, value) { // value: true, a date or a goal when set; null when taken back
    const k = field === "days" || field === "boxes" ? AI + key : key, mine = read(KEYS[field]); mine[k] = value ?? null; if (value == null) delete P[field][k]; else P[field][k] = value;
    if (!put(KEYS[field], mine)) return say("This browser is blocking storage, so that change can't be kept.", true);
    if (field === "solved") try { localStorage.setItem("unsynced", "1"); } catch {} // tells the LeetCode tracker too
    say(); clearTimeout(timer); if (token()) timer = setTimeout(sync, 1200);
  }
  const waiting = () => Object.values(KEYS).some(k => Object.keys(read(k)).length);

  async function gh(file, opts = {}) {
    const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${file}${opts.method ? "" : "?ref=main"}`, { ...opts, cache: "no-store", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token() } });
    if (r.status === 401 || r.status === 403) throw new Error("GitHub refused the token"); return r;
  }
  async function push(file, fields) {
    if (!Object.values(fields).some(k => Object.keys(read(k)).length)) return;
    for (let i = 0; ; i++) {
      const r = await gh(file); if (!r.ok) throw new Error("GitHub said " + r.status);
      const j = await r.json(), doc = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g, "")), c => c.charCodeAt(0)))); let n = 0;
      for (const f in fields) { doc[f] = doc[f] || {}; for (const [k, v] of Object.entries(read(fields[f]))) if (!same(doc[f][k], v)) { n++; if (v === null) delete doc[f][k]; else doc[f][k] = v; } }
      if (!n) return;
      const w = await gh(file, { method: "PUT", body: JSON.stringify({ message: `2027: ${n} update${n > 1 ? "s" : ""} (${iso()})`, branch: "main", sha: j.sha, content: btoa(Array.from(new TextEncoder().encode(JSON.stringify(doc, null, 2) + "\n"), c => String.fromCharCode(c)).join("")) }) });
      if ((w.status === 409 || w.status === 422) && i < 3) { await new Promise(r => setTimeout(r, 400 * (i + 1))); continue; } // someone else saved first
      if (!w.ok) throw new Error("GitHub said " + w.status); return;
    }
  }
  async function sync() {
    if (!token()) return; if (busy) { more = true; return; } busy = true; say("Saving…");
    try { for (const [file, fields] of Object.entries(FILES)) await push(file, fields); say("Saved to GitHub."); }
    catch (e) { say(`Not saved to GitHub yet: ${e.message}. It's kept on this device.`, true); }
    busy = false; if (more) { more = false; sync(); }
  }
  const text = () => note || (token() ? (waiting() ? "Saving soon." : "Saved to GitHub.") : "Saved on this device only.");
  function say(msg = "", wrong = false) { note = msg; bad = wrong; paint(); }
  function paint() { // in the footer, and as a small note at the bottom of the screen only when something went wrong
    const el = document.querySelector("#save"); if (el) el.textContent = text(); const b = document.querySelector("[data-sync]"); if (b) b.textContent = token() ? "Sync settings" : "Sync my devices";
    let t = document.querySelector("#oops"); if (bad && !t) { document.body.insertAdjacentHTML("beforeend", '<button id="oops" role="alert"></button>'); t = document.querySelector("#oops"); t.onclick = () => t.remove(); } if (t) bad ? t.textContent = note : t.remove();
  }
  async function connect(v) { // returns what went wrong, or nothing
    const old = token(); try { localStorage.setItem(TOKEN, v); const r = await gh("2027/data/progress.json"); if (!r.ok) throw new Error("GitHub said " + r.status); sync(); }
    catch (e) { try { old ? localStorage.setItem(TOKEN, old) : localStorage.removeItem(TOKEN); } catch {} return e.message; }
  }
  const disconnect = () => { try { localStorage.removeItem(TOKEN); } catch {} say(); };
  addEventListener("online", () => { if (token() && waiting()) sync(); });
  return { json, load, view, mark, sync, token, waiting, text, connect, disconnect, paint };
})();
