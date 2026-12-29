// Erzeugt von werkzeuge/bauen.py aus werkzeuge/sw.vorlage.js. Rezitationen verwaltet audio.js in einem eigenen Speicher.
const VERSION = "kik-shell-f658048fdef6";
const DATEIEN = ["./", "index.html", "abgleich.js", "app.js", "audio.js", "bilder.js", "brennpunkte.js", "data-suren.js", "duas.js", "format.js", "fortschritt.js", "gebetszeiten.js", "glossar.js", "icon-180.png", "icon-192.png", "icon-512.png", "icons.js", "lektionen1.js", "lektionen10.js", "lektionen11.js", "lektionen12.js", "lektionen13.js", "lektionen2.js", "lektionen3.js", "lektionen4.js", "lektionen5.js", "lektionen6.js", "lektionen7.js", "lektionen8.js", "lektionen9.js", "lernen.js", "lernstuecke.js", "manifest.webmanifest", "mushaf.js", "qibla.js", "styles.css", "suratext.js", "unterricht.js", "update.js", "fonts/amiri-bold.woff2", "fonts/amiri.woff2", "fonts/reddit-sans.woff2", "audio/ve11.bin", "eigen/daten.js"];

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
