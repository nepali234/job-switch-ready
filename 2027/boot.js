// Loads the plan and the saved ticks, then starts the page.
const iso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); // today is always Seattle's date
// GitHub lets browsers keep an old copy of the page for 10 minutes. If a newer one is up, get it and start again (once).
const newest = async () => {
  try { const mine = +document.querySelector('script[src*="boot.js"]').src.split("v=")[1], page = await (await fetch(location.pathname, { cache: "no-store" })).text(), theirs = +(page.match(/boot\.js\?v=(\d+)/) || [])[1];
    if (theirs > mine && sessionStorage.getItem("fresh") !== String(theirs)) { sessionStorage.setItem("fresh", theirs); await fetch(location.pathname, { cache: "reload" }); location.reload(); return true; } } catch {}
};
newest(); document.addEventListener("visibilitychange", () => { if (!document.hidden && !document.querySelector("dialog[open]")) newest(); });
let DATA;
(async () => {
  const V = "?v=53", add = (src, type) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src + V; if (type) s.type = type; s.onload = ok; s.onerror = () => no(new Error("Could not load " + src)); document.body.append(s); });
  try {
    const [plan, list, settings, setup] = await Promise.all([Store.json("data/ai-agents.json"), Store.json("../data/neetcode150.json"), Store.json("../data/goals.json"), Store.json("data/goals.json"), Store.load()]);
    DATA = { ai: { ...plan, books: Object.fromEntries(Object.entries(plan.books).map(([k, b]) => [k, b.title])) }, aiGoal: setup.goals.find(g => g.id === "ai-agents"), ncDue: settings.leetcode.goalDate, ncFrom: settings.leetcode.planStart, ncHave: settings.leetcode.planHave, nc: list.categories.map(c => ({ name: c.name, problems: c.problems.map(p => [p.name, p.diff, p.slug]) })) };
    await add("film.js"); await add("app.js"); await add("terrain.js"); add("horizon.js", "module"); add("fall.js", "module");
    if (Store.token() && Store.waiting()) Store.sync(); if ("serviceWorker" in navigator) navigator.serviceWorker.register("../sw.js").catch(() => {});
  } catch (e) { document.body.insertAdjacentHTML("beforeend", '<p class="broke">The page could not load. Check your connection and refresh. Your ticks are safe.</p>'); console.error(e); }
})();
