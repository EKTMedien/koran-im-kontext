// Meldet den Service Worker an und zeigt einen Hinweis, sobald eine neue Version bereitsteht.
(function(){
  "use strict";
  if (!("serviceWorker" in navigator) || !(location.hostname.endsWith("github.io") || location.hostname === "localhost")) return;
  const hatteAlte = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hatteAlte || document.getElementById("kik-update")) return;
    const bar = document.createElement("div");
    bar.id = "kik-update"; bar.setAttribute("role", "status");
    bar.innerHTML = 'Neue Version verfügbar <button type="button">Aktualisieren</button>';
    bar.querySelector("button").onclick = () => location.reload();
    document.body.appendChild(bar);
  });
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").then(r => r.update()).catch(() => {}));
})();
