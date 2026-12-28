// Erzeugt von werkzeuge/bauen.py aus werkzeuge/sw.vorlage.js. Rezitationen verwaltet audio.js in einem eigenen Speicher.
const VERSION = "kik-shell-__VERSION__";
const DATEIEN = __DATEIEN__;

// cache: "reload" umgeht den HTTP-Zwischenspeicher, sonst könnte eine neue Version alte Dateien einsammeln.
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(x => (x.startsWith("kik-shell-") && x !== VERSION) || x === "kik-fonts").map(x => caches.delete(x))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(r, {ignoreSearch: true})).then(treffer => treffer
    || fetch(r).catch(() => r.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
