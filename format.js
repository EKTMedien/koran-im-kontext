// Zwei Formate mit gleichem Inhalt: Mac (Seitenleiste, volle Breite) und iPhone (schmal, Menü unten).
// Ohne Auswahl entscheidet die Fenstergröße. Muss im Kopf der Seite laufen, damit nichts springt. Stile: html.mac und html.handy in styles.css
(function(){
"use strict";
const breit = matchMedia("(min-width:900px) and (min-height:500px)"), feld = document.querySelector('meta[name="viewport"]'), normal = feld.content;
let gemerkt = null; try { gemerkt = localStorage.getItem("kik-format"); } catch (e) {}
const wahl = () => gemerkt === "mac" || gemerkt === "iphone" ? gemerkt : "auto";
function setze(){
  const w = wahl(), handy = Math.min(screen.width, screen.height) < 600, k = document.documentElement.classList;
  const v = w === "mac" && handy ? "width=1180, viewport-fit=cover" : normal; // Mac-Format auf dem Handy: verkleinert wie eine Desktop-Seite
  if (feld.content !== v) feld.content = v;
  k.toggle("mac", w === "mac" || (w === "auto" && breit.matches)); k.toggle("handy", w === "iphone");
}
setze(); breit.addEventListener("change", setze);
window.KIK_FORMAT = {wahl, waehle: w => { gemerkt = w; try { w === "auto" ? localStorage.removeItem("kik-format") : localStorage.setItem("kik-format", w); } catch (e) {} setze(); }};
})();
