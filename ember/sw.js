// Offline shell: network-first (bypassing the HTTP cache), falling back to the cached copy when offline.
const CACHE = "ember-v4";
const SHELL = ["./", "index.html", "style.css", "app.js", "lib/store.js", "lib/watch.js", "lib/claude.js", "lib/barcode.js", "lib/nutrition.js", "manifest.json", "icon.svg"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // no-cache: always ask the server for the newest file, so an update shows on the next open
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request)));
});
