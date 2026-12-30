// Offline support. Pages and data: network first (so new solves show up), cache as backup.
// Fonts and the doodle library: cache first.
const CACHE = "skills-ready-v8";
const SHELL = [
  "./", "index.html", "goals.html", "problem-solver.html", "ai-proficiency.html",
  "assets/doodle.css", "assets/common.js", "data/goals.json", "data/neetcode150.json", "data/solved.json", "data/days.json",
  "manifest.webmanifest", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;

  if (url.hostname === "api.github.com") return; // saving goes straight to GitHub

  const staticCdn = /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.hostname);
  if (staticCdn) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;

  // no-cache: always ask GitHub Pages if the file changed, so updates show up right away
  e.respondWith(fetch(e.request.url, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } // an error page never replaces a good copy
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
