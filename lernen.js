// Duʿā lernen: Liste „Noch zu lernen“ und die Übung Schritt für Schritt.
// Die Teile (d.teile) sind Wortgrenzen [Ende im arabischen Text, Ende in der Lautschrift], erzeugt von werkzeuge/duas_teilen.py.
(function(){
"use strict";
const lies = (k, leer) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? leer : v; } catch (e) { return leer; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const VORGABE = ["ve11"];
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const I = n => window.ICON(n);

const alle = () => window.DUAS.kategorien.flatMap(k => k.items);
const finde = id => alle().find(d => d.id === id);
const gelernt = () => lies("kik-dua-learned", []);
const liste = () => lies("kik-dua-liste", VORGABE).filter(id => !gelernt().includes(id) && finde(id));
const setzeListe = l => merke("kik-dua-liste", l);
const schritt = id => (lies("kik-dua-schritt", {})[id] || 0);
function setzeSchritt(id, n){ const s = lies("kik-dua-schritt", {}); if (n) s[id] = n; else delete s[id]; merke("kik-dua-schritt", s); }
function aufListe(id){ if (!liste().includes(id)) setzeListe([...liste(), id]); if (gelernt().includes(id)) merke("kik-dua-learned", gelernt().filter(x => x !== id)); }
function vonListe(id){ setzeListe(liste().filter(x => x !== id)); }
function setzeGelernt(id, ja){
  const g = gelernt().filter(x => x !== id);
  merke("kik-dua-learned", ja ? [...g, id] : g);
  if (ja) { vonListe(id); setzeSchritt(id, 0); }
}

/* ───────── Übung ───────── */
function schritte(d){
  const n = d.teile.length, s = [{typ: "ganz"}];
  if (n > 1) d.teile.forEach((_, i) => s.push({typ: "lesen", i}, {typ: "luecke", i}, {typ: "frei", i}));
  s.push({typ: "luecke"}, {typ: "frei"});
  return s;
}
function ausschnitt(d, i){
  const a = d.arab.split(/\s+/), l = d.laut.split(/\s+/);
  if (i === undefined) return [a, l];
  const [a0, l0] = i ? d.teile[i - 1] : [0, 0], [a1, l1] = d.teile[i];
  return [a.slice(a0, a1), l.slice(l0, l1)];
}
const istWort = w => /[\u0621-\u064a\u0671a-zA-Z]/.test(w);
function worte(w, luecken){
  let n = 0;
  return w.map(x => {
    const zu = luecken && istWort(x) && n++ % 2 === 1;
    return zu ? `<button type="button" class="luecke" aria-label="Verdecktes Wort zeigen">${esc(x)}</button>` : esc(x);
  }).join(" ");
}
function view(id){
  const d = finde(id); if (!d) return "";
  const s = schritte(d), nr = Math.min(schritt(id), s.length), pct = Math.round(100 * nr / s.length);
  const kopf = `<div class="ueb-kopf"><button type="button" class="rund" data-ueb="zu" aria-label="Übung schließen">${I("schliessen")}</button>
    <div class="progress" role="img" aria-label="${pct} Prozent geschafft"><div style="width:${pct}%"></div></div></div>`;
  if (nr >= s.length) return `<div class="view uebung">${kopf}<div class="ueb-mitte">
      <h1>Du kannst sie auswendig</h1><p class="lead">„${esc(d.titel)}“ steht jetzt bei deinen gelernten Duʿās. Sprich sie heute noch in einem Gebet, dann bleibt sie.</p></div>
      <div class="ueb-fuss"><button type="button" class="audio-btn ghost" data-ueb="neu">Von vorn üben</button><button type="button" class="audio-btn" data-ueb="fertig">Fertig</button></div></div>`;
  const j = s[nr], [a, l] = ausschnitt(d, j.i), n = d.teile.length, teil = j.i !== undefined ? `Teil ${j.i + 1} von ${n}` : n > 1 && nr ? "Alles zusammen" : esc(d.titel);
  const auftrag = {ganz: "Lies die ganze Duʿā einmal in Ruhe", lesen: "Lies laut, dreimal hintereinander", luecke: "Sprich mit und ergänze die Lücken", frei: "Jetzt aus dem Kopf"}[j.typ];
  const davor = j.i ? ausschnitt(d, j.i - 1)[1].slice(-3).join(" ") : "";
  const text = `<p class="dua-ar">${worte(a, j.typ === "luecke")}</p><p class="dua-laut">${worte(l, j.typ === "luecke")}</p>`;
  return `<div class="view uebung">${kopf}
    <div class="ueb-mitte"><p class="ueb-teil">${teil}</p><h1>${auftrag}</h1>${davor ? `<p class="ueb-davor">Davor kam: … ${esc(davor)}</p>` : ""}
      ${j.typ === "frei" ? `<div class="ueb-verdeckt" id="ueb-text" hidden>${text}</div>` : `<div id="ueb-text">${text}</div>`}
      <p class="dua-de">${esc(d.de)}</p>
      ${j.typ === "luecke" ? `<p class="audio-note">Tippe auf eine Lücke, wenn dir das Wort fehlt.</p>` : ""}
      ${nr === 0 && window.KIK_AUDIO ? `<div class="ueb-ton">${window.KIK_AUDIO.duaActions(d)}</div>` : ""}</div>
    <div class="ueb-fuss">${j.typ === "frei"
      ? `<button type="button" class="audio-btn" data-ueb="zeigen">Zeigen und prüfen</button>
         <button type="button" class="audio-btn ghost" data-ueb="nochmal" hidden>Nochmal üben</button><button type="button" class="audio-btn" data-ueb="weiter" hidden>Gewusst</button>`
      : `${nr ? `<button type="button" class="audio-btn ghost" data-ueb="zurueck">Zurück</button>` : ""}<button type="button" class="audio-btn" data-ueb="weiter">Weiter</button>`}</div></div>`;
}
function bind(root, id, zu){
  const d = finde(id), s = schritte(d);
  const gehe = n => { setzeSchritt(id, Math.max(0, n)); if (n >= s.length) { setzeGelernt(id, true); setzeSchritt(id, s.length); } window.render(); window.scrollTo(0, 0); };
  root.querySelectorAll(".luecke").forEach(b => b.onclick = () => { b.classList.add("offen"); });
  root.querySelectorAll("[data-ueb]").forEach(b => b.onclick = () => {
    const n = Math.min(schritt(id), s.length), k = b.dataset.ueb;
    if (k === "zu") { if (n >= s.length) setzeSchritt(id, 0); zu(); }
    else if (k === "fertig") { setzeSchritt(id, 0); zu(); }
    else if (k === "neu") { setzeSchritt(id, 0); window.render(); }
    else if (k === "weiter") gehe(n + 1);
    else if (k === "zurueck") gehe(n - 1);
    else if (k === "nochmal") gehe(n - (s[n].i === undefined ? 1 : 2));
    else if (k === "zeigen") { root.querySelector("#ueb-text").hidden = false; b.hidden = true; root.querySelectorAll('[data-ueb="nochmal"],[data-ueb="weiter"]').forEach(x => { x.hidden = false; }); }
  });
}
function fortschritt(id){ const d = finde(id), s = schritte(d); return {nr: Math.min(schritt(id), s.length), von: s.length}; }

window.KIK_LERNEN = {alle, finde, liste, gelernt, aufListe, vonListe, setzeGelernt, fortschritt, view, bind};
})();
