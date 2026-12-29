// Drei Formate mit gleichem Inhalt: iPhone (schmal, Menü unten), iPad (breit, Menü unten) und Mac (Seitenleiste).
// Ohne Auswahl entscheidet das Gerät. Muss im Kopf der Seite laufen, damit nichts springt.
// Klassen an <html> für styles.css: mac, pad, weit (= mac oder pad), handy (= iPhone von Hand gewählt)
(function(){
"use strict";
const breit = matchMedia("(min-width:900px) and (min-height:500px)"), mittel = matchMedia("(min-width:600px)"), feld = document.querySelector('meta[name="viewport"]'), normal = feld.content;
const ARTEN = ["iphone", "ipad", "mac"];
let gemerkt = null; try { gemerkt = localStorage.getItem("kik-format"); } catch (e) {}
const wahl = () => ARTEN.includes(gemerkt) ? gemerkt : "auto";
function setze(){
  const w = wahl(), kurz = Math.min(screen.width, screen.height), touch = navigator.maxTouchPoints > 1, k = document.documentElement.classList;
  // Größeres Format auf kleinerem Gerät: verkleinert anzeigen wie eine Desktop-Seite
  const soll = w === "mac" && (kurz < 600 || (touch && kurz < 900)) ? 1180 : w === "ipad" && kurz < 600 ? 820 : 0, v = soll ? `width=${soll}, viewport-fit=cover` : normal;
  if (feld.content !== v) feld.content = v;
  // Das iPad gibt sich als Mac aus, hat aber einen Touchscreen
  const art = w !== "auto" ? w : touch && kurz >= 600 && mittel.matches ? "ipad" : breit.matches ? "mac" : "iphone";
  k.toggle("mac", art === "mac"); k.toggle("pad", art === "ipad"); k.toggle("weit", art !== "iphone"); k.toggle("handy", w === "iphone");
}
setze(); [breit, mittel].forEach(m => m.addEventListener("change", setze));
window.KIK_FORMAT = {wahl, waehle: w => { gemerkt = w; try { w === "auto" ? localStorage.removeItem("kik-format") : localStorage.setItem("kik-format", w); } catch (e) {} setze(); }};
})();
