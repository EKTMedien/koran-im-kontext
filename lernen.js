// Duʿā lernen, immer ein Satz auf einmal. Jeder Satz lässt sich einzeln anhören, wiederholen und verdecken.
// d.teile enthält je Satz [Wortende arabisch, Wortende Lautschrift, Wortende deutsch], d.ton die Stelle auf der Aufnahme.
(function(){
"use strict";
const lies = (k, leer) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? leer : v; } catch (e) { return leer; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const VORGABE = ["ve11"];
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const I = n => window.ICON(n), TON = () => window.KIK_AUDIO;

const alle = () => window.DUAS.kategorien.flatMap(k => k.items);
const finde = id => alle().find(d => d.id === id);
const gelernt = () => lies("kik-dua-learned", []);
const liste = () => lies("kik-dua-liste", VORGABE).filter(id => !gelernt().includes(id) && finde(id));
const setzeListe = l => merke("kik-dua-liste", l);
const stelle = id => { const n = lies("kik-dua-satz", {})[id]; return Number.isInteger(n) && n > 0 ? Math.min(n, letzte(finde(id))) : 0; };
function setzeStelle(id, n){ const s = lies("kik-dua-satz", {}); if (n > 0) s[id] = n; else delete s[id]; merke("kik-dua-satz", s); }
function aufListe(id){ if (!liste().includes(id)) setzeListe([...liste(), id]); if (gelernt().includes(id)) merke("kik-dua-learned", gelernt().filter(x => x !== id)); }
function vonListe(id){ setzeListe(liste().filter(x => x !== id)); }
function setzeGelernt(id, ja){
  const g = gelernt().filter(x => x !== id);
  merke("kik-dua-learned", ja ? [...g, id] : g);
  if (ja) { vonListe(id); setzeStelle(id, 0); }
}
function saetze(d){
  const klar = t => t.replace(/\s*۝\s*/g, " ").trim(); // Verszeichen ohne Nummer weglassen
  const a = d.arab.split(/\s+/), l = d.laut.split(/\s+/), g = d.de.split(/\s+/);
  let p = [0, 0, 0];
  return d.teile.map(t => { const s = {ar: klar(a.slice(p[0], t[0]).join(" ")), laut: l.slice(p[1], t[1]).join(" "), de: g.slice(p[2], t[2]).join(" ")}; p = t; return s; });
}
// Bei mehreren Sätzen kommt am Ende noch „Alles zusammen“ als eigener Schritt.
const letzte = d => d.teile.length > 1 ? d.teile.length : 0;
function fortschritt(id){ const d = finde(id), n = d.teile.length, i = stelle(id); return {i, n, text: n === 1 ? "Ein Satz" : i >= n ? "Alles zusammen" : `Satz ${i + 1} von ${n}`}; }

/* ───────── Ein Satz pro Bildschirm ───────── */
let verdeckt = false, wdh = false;
const satzHtml = s => `<p class="dua-ar">${esc(s.ar)}</p><p class="dua-laut">${esc(s.laut)}</p>`;
function view(id){
  const d = finde(id); if (!d) return "";
  const s = saetze(d), n = s.length, i = stelle(id), ende = i >= letzte(d), ganz = n > 1 && i === n;
  const pct = Math.round(100 * (i + 1) / (letzte(d) + 1)), ton = TON().hatTon(d), z = !ganz && TON().zusammen(d, i);
  const hinweis = z ? (z[0] === 0 && z[1] === n - 1 ? "Hier hörst du die ganze Duʿā, die Sätze sind auf der Aufnahme nicht getrennt." : `Auf der Aufnahme werden Satz ${z[0] + 1} bis ${z[1] + 1} in einem Atemzug gesprochen.`) : "";
  return `<div class="view uebung"><div class="ueb-kopf"><button type="button" class="rund" data-ueb="zu" aria-label="Schließen">${I("schliessen")}</button>
      <div class="progress" aria-hidden="true"><div style="width:${pct}%"></div></div><span class="ueb-nr">${ganz ? "Alles" : `${i + 1} von ${n}`}</span></div>
    <div class="ueb-mitte${ganz ? " ganz" : ""}"><h1 class="ueb-titel">${ganz ? "Jetzt alles zusammen" : esc(d.titel)}</h1>
      ${ganz ? `<ol class="satzliste">${s.map((x, k) => satzZeile(d, x, k)).join("")}</ol>`
             : `<div class="satz${verdeckt ? " verdeckt" : ""}" id="satz"><div class="satz-text">${satzHtml(s[i])}</div>${verdeckt ? `<button type="button" class="satz-zeigen" data-ueb="blick">Zeigen</button>` : ""}<p class="dua-de">${esc(s[i].de)}</p></div>`}
    </div>
    <div class="ueb-ton">${ton ? `<button type="button" class="ton-neben${wdh ? " an" : ""}" data-ueb="wdh" aria-pressed="${wdh}">${I("wiederholen")}<span>Wiederholen</span></button>
        <button type="button" class="ton-haupt" data-ueb="ton" aria-label="${ganz ? "Ganze Duʿā" : "Satz"} abspielen">${I("spielen")}</button>
        ${ganz ? "<span class=\"ton-neben\"></span>" : `<button type="button" class="ton-neben${verdeckt ? " an" : ""}" data-ueb="decken" aria-pressed="${verdeckt}">${I("auge")}<span>Verdecken</span></button>`}`
      : `<div class="ton-fehlt">${TON().tonFehlt(d)}</div>`}</div>
    ${hinweis && ton ? `<p class="audio-note ueb-hinweis">${hinweis}</p>` : ""}
    <div class="ueb-fuss">${i ? `<button type="button" class="audio-btn ghost" data-ueb="zurueck">Zurück</button>` : ""}
      <button type="button" class="audio-btn" data-ueb="${ende ? "kann" : "weiter"}">${ende ? "Kann ich auswendig" : i === n - 1 ? "Alles zusammen" : "Nächster Satz"}</button></div></div>`;
}
// Eine Zeile mit eigenem Abspielknopf, auch für die Duʿā-Seite
function satzZeile(d, s, k){
  return `<li class="satz-zeile" data-satz="${d.id}:${k}">${TON().hatTon(d) ? `<button type="button" class="satz-ton" data-ton-satz="${d.id}:${k}" aria-label="Satz ${k + 1} abspielen">${I("spielen")}</button>` : ""}<div>${satzHtml(s)}<p class="dua-de">${esc(s.de)}</p></div></li>`;
}
function satzliste(d){ return `<ol class="satzliste">${saetze(d).map((s, k) => satzZeile(d, s, k)).join("")}</ol>`; }

function bind(root, id, zu){
  const d = finde(id), i = stelle(id), ganz = d.teile.length > 1 && i === d.teile.length;
  const neu = () => { const y = scrollY; window.render(); scrollTo(0, y); };
  const gehe = n => { TON().stop(); setzeStelle(id, n); window.render(); scrollTo(0, 0); };
  const spiele = () => TON().spieleSatz(d, ganz ? null : i, wdh);
  TON().vorbereiten(d);
  root.querySelectorAll("[data-ueb]").forEach(b => { b.onclick = () => {
    const k = b.dataset.ueb, st = TON().stand();
    if (k === "zu") { TON().stop(); zu(); }
    else if (k === "weiter") gehe(i + 1);
    else if (k === "zurueck") gehe(i - 1);
    else if (k === "kann") { TON().stop(); setzeGelernt(id, true); TON().toast("Māschāʾ Allāh. Sie steht jetzt bei „Gelernt“."); zu(); }
    else if (k === "ton") { if (st.spielt) TON().stop(); else spiele(); }
    else if (k === "wdh") { wdh = !wdh; const lief = st.spielt; neu(); if (lief) spiele(); }
    else if (k === "decken") { verdeckt = !verdeckt; neu(); }
    else if (k === "blick") { root.querySelector("#satz").classList.remove("verdeckt"); b.remove(); }
  }; });
  zeigeStand();
}
function zeigeStand(){
  const st = window.KIK_AUDIO.stand(), h = document.querySelector('[data-ueb="ton"]');
  if (h) { h.innerHTML = st.laedt ? '<span class="dreher"></span>' : I(st.spielt ? "pause" : "spielen"); h.setAttribute("aria-label", st.spielt ? "Anhalten" : "Abspielen"); }
  document.querySelectorAll("[data-satz]").forEach(z => {
    const [id, k] = z.dataset.satz.split(":"), an = st.dua === id && st.satz !== null && +k === st.satz;
    z.classList.toggle("spielt", an);
    const b = z.querySelector(".satz-ton"); if (b) b.innerHTML = I(an && st.spielt ? "pause" : "spielen");
  });
}
addEventListener("kik-ton", zeigeStand);

window.KIK_LERNEN = {alle, finde, liste, gelernt, aufListe, vonListe, setzeGelernt, fortschritt, saetze, satzliste, view, bind};
})();
