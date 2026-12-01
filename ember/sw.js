// Offline shell: network-first (bypassing the HTTP cache), falling back to the cached copy when offline.
// V must match the ?v= on every file in index.html and the imports (tools/ember-test.js checks this).
// Bump it whenever any ember file changes, so browsers can't mix old and new files.
const V = "9";
const CACHE = `ember-v${V}`;
const SHELL = ["./", "index.html", "manifest.json", "icon.svg",
  ...["style.css", "app.js", "lib/store.js", "lib/watch.js", "lib/claude.js", "lib/barcode.js", "lib/nutrition.js"].map((f) => `${f}?v=${V}`)];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // no-cache: always ask the server for the newest file, so an update shows on the next open
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request)));
});
