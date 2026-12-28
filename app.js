"use strict";
const APP_NAME = "Tadabbur"; // setzt werkzeuge/bauen.py
const LEKTIONEN_ALLE = ["LEKTIONEN","LEKTIONEN2","LEKTIONEN3","LEKTIONEN4","LEKTIONEN5","LEKTIONEN6","LEKTIONEN7",
  "LEKTIONEN8","LEKTIONEN9","LEKTIONEN10","LEKTIONEN11","LEKTIONEN12","LEKTIONEN13"]
  .flatMap(k => Array.isArray(window[k]) ? window[k] : [])
  .sort((a, b) => a.offb - b.offb);
// Überall dieselbe Schreibweise der Surennamen wie in den Lektionen
LEKTIONEN_ALLE.forEach(l => { const s = window.SUREN.find(x => x.n === l.sure); if (s) s.name = l.name; });
const AUD = window.KIK_AUDIO, LERN = window.KIK_LERNEN, QIB = window.KIK_QIBLA, BUCH = window.KIK_BUCH, FORT = window.KIK_FORTSCHRITT, I = window.ICON;

const state = {view: "start", lesson: null, ueben: null, dua: null, dkat: null, sort: "buch", ort: "alle", q: "", gq: "", dq: "", dliste: "lernen"};
window.state = state;
const MENUE = [
  {id: "start", label: "Start", icon: "start", views: ["start"]},
  {id: "suren", label: "Koran", icon: "koran", views: ["suren", "pfad"]},
  {id: "dua", label: "Duʿā", icon: "dua", views: ["dua"]},
  {id: "qibla", label: "Gebet", icon: "gebet", views: ["qibla", "kompass"]},
  {id: "mehr", label: "Mehr", icon: "mehr", views: ["mehr", "brenn", "glossar", "quellen", "offline", "sichern"]},
];

/* ───────── Helfer ───────── */
const el = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const lies = (k, leer) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? leer : v; } catch (e) { return leer; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const erledigt = () => lies("kik-done", []);
function toggleErledigt(id){ const d = erledigt(); merke("kik-done", d.includes(id) ? d.filter(x => x !== id) : [...d, id]); }
const arabKurz = l => l.arab.replace("سُورَةُ ", "");
const lektionVon = id => LEKTIONEN_ALLE.find(l => "l" + l.sure === id);

/* ───────── Startseite ───────── */
function zeile(ziel, titel, wert, unter){
  return `<button type="button" class="zeile" data-geh="${ziel}"><span class="z-text"><span class="z-klein">${titel}</span><span class="z-gross">${wert}</span>${unter ? `<span class="z-unter">${unter}</span>` : ""}</span>${I("weiter")}</button>`;
}
function gebetZeile(){
  const n = QIB.naechstesKurz(); if (!n) return zeile("qibla", "Gebet", "Zeiten und Qibla");
  return zeile("qibla", n.morgen ? "Nächstes Gebet, morgen" : "Nächstes Gebet", `${esc(n.name)} ${n.zeit}`, `in ${n.dauer}`);
}
function koranZeile(){
  const k = FORT.kurz();
  if (!k) return zeile("suren", "Koran", "Wo bist du gerade?", "Seite eintragen, die App merkt sie sich");
  return `<div class="zeile-paar">${zeile("suren", "Koran", `Seite ${k.seite}`, esc(k.unter)).replace(I("weiter"), "")}<button type="button" class="seite-knopf voll" data-seite="1" aria-label="Eine Seite weiter">${I("plus")}</button></div>`;
}
function kompassZeile(){
  const r = QIB.richtungKurz();
  return `<button type="button" class="zeile" data-kompass><span class="z-text"><span class="z-klein">Gebetsrichtung</span><span class="z-gross">Kompass öffnen</span>${r ? `<span class="z-unter">${esc(r)}</span>` : ""}</span>${I("kompass")}</button>`;
}
function viewStart(){
  const offen = LERN.liste(), dua = offen.length ? LERN.finde(offen[0]) : null;
  return `<div class="view start"><h1 class="s-titel">${APP_NAME}</h1>
    <div class="buch" id="buch" role="button" tabindex="0" aria-label="Koran aufschlagen">
      <div class="buch-ersatz" aria-hidden="true"><span>القرآن<br>الكريم</span></div></div>
    <div class="zeilen">
      <div id="s-koran">${koranZeile()}</div>
      <div id="s-gebet">${gebetZeile()}</div>
      ${kompassZeile()}
      ${dua ? zeile("ueben-" + dua.id, "Duʿā auswendig lernen", esc(dua.titel), LERN.fortschritt(dua.id).text) : zeile("dua", "Duʿā", "Duʿā aussuchen", "Und Satz für Satz auswendig lernen")}
    </div></div>`;
}
let startUhr = null;
function bindStart(root){
  const b = el("buch"), auf = () => { root.querySelector(".start").classList.add("oeffnet"); BUCH.klappeAuf(() => geh("suren")); };
  BUCH.zeige(b, auf);
  const koran = () => { const k = el("s-koran"); FORT.bind(k, () => { k.innerHTML = koranZeile(); bindGeh(k); koran(); }); };
  koran();
  b.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); auf(); } };
  b.onclick = () => { if (!b.classList.contains("bereit")) geh("suren"); };
  startUhr = setInterval(() => { const g = el("s-gebet"); if (g) { g.innerHTML = gebetZeile(); bindGeh(g); } }, 30000);
}

/* ───────── Koran: Lernpfad und Suren ───────── */
function reiter(liste, an, attr){
  return `<div class="reiter" role="tablist">${liste.map(([id, t]) => `<button type="button" role="tab" aria-selected="${an === id}" class="${an === id ? "an" : ""}" ${attr}="${id}">${t}</button>`).join("")}</div>`;
}
const koranReiter = () => reiter([["suren", "Suren"], ["pfad", "Lernpfad"]], state.view, "data-geh");
function lektionZeile(id, nr, name, unter, arab, fertig){
  return `<button type="button" class="l-zeile${fertig ? " fertig" : ""}" data-geh="${id}"><span class="l-nr">${fertig ? I("haken") : nr}</span>
    <span class="l-text"><span class="l-name">${esc(name)}</span><span class="l-unter">${esc(unter)}</span></span>${arab ? `<span class="l-ar">${esc(arab)}</span>` : ""}</button>`;
}
function viewPfad(){
  const d = erledigt(), n = d.filter(x => x === "grundlagen" || lektionVon(x)).length, von = LEKTIONEN_ALLE.length + 1;
  const gruppe = ort => LEKTIONEN_ALLE.filter(l => l.ort === ort).map(l => lektionZeile("l" + l.sure, l.offb, l.name, `${l.de} · ${l.verse} Verse`, arabKurz(l), d.includes("l" + l.sure))).join("");
  return `<div class="view"><h1>Koran</h1>${koranReiter()}
    <p class="lead">Hier lernst du die Suren in der Reihenfolge, in der sie offenbart wurden.</p>
    <div class="progress" role="img" aria-label="${n} von ${von} Lektionen geschafft"><div style="width:${100 * n / von}%"></div></div><p class="audio-note">${n} von ${von} geschafft</p>
    <div class="l-liste">${lektionZeile("grundlagen", "0", "Grundlagen", "Wie du den Koran richtig einordnest", "", d.includes("grundlagen"))}</div>
    <h2>Offenbart in Mekka</h2><div class="l-liste">${gruppe("Mekka")}</div>
    <h2>Offenbart in Medina</h2><div class="l-liste">${gruppe("Medina")}</div></div>`;
}
function surenListe(){
  const q = state.q.trim().toLowerCase();
  const l = window.SUREN.filter(s => (state.ort === "alle" || s.ort === state.ort) && (!q || s.name.toLowerCase().includes(q) || s.de.toLowerCase().includes(q) || String(s.n) === q));
  l.sort(state.sort === "offb" ? (a, b) => a.o - b.o : (a, b) => a.n - b.n);
  if (!l.length) return `<p class="lead">Keine Sure gefunden. Such nach dem Namen oder der Nummer.</p>`;
  return l.map(s => `<button type="button" class="l-zeile hoch" data-geh="l${s.n}"><span class="l-nr">${state.sort === "offb" ? s.o : s.n}</span>
    <span class="l-text"><span class="l-name">${esc(s.name)}</span><span class="l-unter">${esc(s.de)} · ${s.v} Verse · ${s.ort} · ${state.sort === "offb" ? "Sure " + s.n : s.o + ". Offenbarung"}</span><span class="l-thema">${esc(s.t)}</span></span><span class="l-ar">${esc(s.arab)}</span></button>`).join("");
}
function viewSuren(){
  const wahl = (id, werte, an) => `<select id="${id}" aria-label="${id === "s-sort" ? "Reihenfolge" : "Offenbarungsort"}">${werte.map(([v, t]) => `<option value="${v}" ${an === v ? "selected" : ""}>${t}</option>`).join("")}</select>`;
  return `<div class="view"><h1>Koran</h1><div id="k-stand">${FORT.block()}</div>${koranReiter()}
    ${suchfeld("s-q", "Sure suchen", state.q)}
    <div class="filter">${wahl("s-sort", [["buch", "Wie im Koran"], ["offb", "Nach Offenbarung"]], state.sort)}${wahl("s-ort", [["alle", "Mekka und Medina"], ["Mekka", "Nur Mekka"], ["Medina", "Nur Medina"]], state.ort)}</div>
    <div class="l-liste" id="suren-liste">${surenListe()}</div></div>`;
}
const suchfeld = (id, text, wert) => `<label class="suche">${I("suche")}<input type="search" id="${id}" placeholder="${text}" aria-label="${text}" value="${esc(wert)}"></label>`;

/* ───────── Lektion ───────── */
const zurueckLeiste = (titel, ziel) => `<div class="leiste"><button type="button" class="rund" data-zurueck="${ziel}" aria-label="Zurück">${I("zurueck")}</button><span class="leiste-titel">${esc(titel)}</span></div>`;
function viewGrundlagen(){
  const g = window.GRUNDLAGEN;
  return `<div class="view lesen">${zurueckLeiste("Grundlagen", "mehr")}<h1>${esc(g.titel)}</h1><p class="einstieg">${esc(g.kurz)}</p>
    ${g.abschnitte.map(a => `<h2>${esc(a.t)}</h2>${a.p.map(p => `<p>${esc(p)}</p>`).join("")}`).join("")}${fertigLeiste("grundlagen")}
    <div class="blaettern"><span></span><button type="button" data-geh="l${LEKTIONEN_ALLE[0].sure}">${esc(LEKTIONEN_ALLE[0].name)}${I("weiter")}</button></div></div>`;
}
function viewLektion(l){
  const abschnitte = [["sure", "Sure"], ["kontext", "Kontext"], ["begriffe", "Begriffe"], ["tafsir", "Tafsir"], ["hadithe", "Hadithe"], ["umsetzung", "Umsetzung"]];
  const zitat = (t, q) => `<blockquote class="zitat"><p>${esc(t)}</p><cite>${esc(q)}</cite></blockquote>`;
  const i = LEKTIONEN_ALLE.indexOf(l), vor = LEKTIONEN_ALLE[i - 1], nach = LEKTIONEN_ALLE[i + 1];
  return `<div class="view lesen">${zurueckLeiste(l.name, "suren")}
    <header class="l-kopf"><p class="l-kopf-ar">${esc(l.arab)}</p><h1>${esc(l.name)}</h1><p class="lead">${esc(l.de)}</p>
      <p class="audio-note">Lektion ${l.offb} · Sure ${l.sure} · ${l.verse} Verse · ${l.ort}</p></header>
    <nav class="sprung" aria-label="Abschnitte">${abschnitte.map(([id, t]) => `<button type="button" data-sprung="a-${id}">${t}</button>`).join("")}</nav>
    <p class="einstieg">${esc(l.kurz)}</p>
    <figure class="leitvers"><p class="ar">${esc(l.schluessel.arab)}</p><figcaption>„${esc(l.schluessel.ueb)}“<cite>Koran ${esc(l.schluessel.ref)}</cite></figcaption></figure>
    <section id="a-sure"><h2>Die ganze Sure</h2>${suraText(l)}</section>
    <section id="a-kontext"><h2>Kontext und Zeit</h2><p class="lead">${esc(l.zeit)}</p>${l.kontext.map(p => `<p>${esc(p)}</p>`).join("")}
      <h3>Offenbarungsanlässe</h3>${l.asbab.map(a => typeof a === "string" ? `<p>${esc(a)}</p>` : zitat(a.text, a.quelle)).join("")}</section>
    <section id="a-begriffe"><h2>Arabische Schlüsselbegriffe</h2><dl class="begriffe">${l.begriffe.map(b => `<div><dt><span>${esc(b.tr)}</span><span class="ar">${esc(b.arab)}</span></dt><dd>${esc(b.erkl)}<span class="wurzel">Wurzel ${esc(b.wurzel)}</span></dd></div>`).join("")}</dl></section>
    <section id="a-tafsir"><h2>Tafsir</h2>${l.tafsir.map(t => `<h3>${esc(t.vers)}</h3><p>${esc(t.text)}</p>`).join("")}</section>
    <section id="a-hadithe"><h2>Hadithe zu dieser Sure</h2>${l.ahadith.map(h => zitat(h.text, h.quelle)).join("")}
      ${l.hanafi ? `<div class="hanafibox"><h3>Nach hanafitischer Schule</h3><p>${esc(l.hanafi)}</p></div>` : ""}</section>
    <section id="a-umsetzung"><h2>Umsetzung im Alltag</h2><ul class="todo">${l.umsetzung.map(u => `<li>${esc(u)}</li>`).join("")}</ul></section>
    ${fertigLeiste("l" + l.sure)}
    <div class="blaettern">${vor ? `<button type="button" data-geh="l${vor.sure}">${I("zurueck")}${esc(vor.name)}</button>` : `<button type="button" data-geh="grundlagen">${I("zurueck")}Grundlagen</button>`}
      ${nach ? `<button type="button" data-geh="l${nach.sure}">${esc(nach.name)}${I("weiter")}</button>` : "<span></span>"}</div></div>`;
}
function suraText(l){
  const v = (window.SURATEXT || {})[l.sure]; if (!v) return "";
  return `${AUD.suraToolbar(l.sure)}<details class="sura-text" data-sura="${l.sure}"${v.length <= 22 ? " open" : ""}><summary>Alle ${v.length} Verse${I("plus")}</summary>
    ${l.sure !== 1 && l.sure !== 9 ? `<p class="sura-basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>` : ""}
    ${v.map(x => `<div class="verse-item" data-vk="${l.sure}:${x.n}"><p class="ar">${esc(x.a)}</p><p class="de"><span class="nr">${x.n}</span>${esc(x.d)}</p>${AUD.verseActions(l.sure, x.n)}</div>`).join("")}
    <p class="audio-note">Übersetzung: Bubenheim und Elyas</p></details>`;
}
function fertigLeiste(id){
  const f = erledigt().includes(id);
  return `<div class="fertig-leiste"><p>${f ? "Geschafft. Kannst du sie jemandem in drei Sätzen erklären?" : "Kannst du das jemandem in drei Sätzen erklären? Dann hak es ab."}</p>
    <button type="button" class="audio-btn${f ? " ghost" : ""}" data-done="${id}">${f ? "Haken entfernen" : `${I("haken")}Geschafft`}</button></div>`;
}

/* ───────── Duʿā ───────── */
// Aufbau: Liste (Noch zu lernen / Alle) → Thema → Duʿā → ein Satz pro Bildschirm (lernen.js)
function duaZeile(d, ziel, unter){
  const g = LERN.gelernt().includes(d.id), auf = LERN.liste().includes(d.id);
  return `<button type="button" class="l-zeile" data-geh="${ziel || "dua-"}${d.id}"><span class="l-text"><span class="l-name">${esc(d.titel)}</span>${unter || auf ? `<span class="l-unter">${unter || "Auf deiner Liste"}</span>` : ""}</span>${g ? `<span class="dua-stand">${I("haken")}<span class="nur-vorlesen">Gelernt</span></span>` : ""}${I("weiter")}</button>`;
}
function duaSuche(){
  const q = state.dq.trim().toLowerCase();
  if (!q) return `<div class="l-liste">${window.DUAS.kategorien.map(k => `<button type="button" class="l-zeile" data-geh="duas-${k.id}"><span class="l-text"><span class="l-name">${esc(k.titel)}</span></span><span class="l-zahl">${k.items.length}</span>${I("weiter")}</button>`).join("")}</div>`;
  const t = LERN.alle().filter(d => [d.titel, d.de, d.laut, d.nutzen || "", d.quelle].join(" ").toLowerCase().includes(q));
  return t.length ? `<div class="l-liste">${t.map(d => duaZeile(d)).join("")}</div>` : `<p class="lead">Keine Duʿā gefunden. Versuch ein anderes Wort, zum Beispiel „Schlaf“ oder „Reise“.</p>`;
}
function viewDua(){
  if (state.dua) return viewEineDua(LERN.finde(state.dua));
  const k = state.dkat && window.DUAS.kategorien.find(x => x.id === state.dkat);
  if (k) return `<div class="view">${zurueckLeiste("Duʿā", "dua")}<h1>${esc(k.titel)}</h1>${k.intro ? `<p class="lead">${esc(k.intro)}</p>` : ""}<div class="l-liste">${k.items.map(d => duaZeile(d)).join("")}</div></div>`;
  const offen = LERN.liste(), g = LERN.gelernt().filter(LERN.finde);
  const kopf = `<div class="view"><h1>Duʿā</h1>${reiter([["lernen", "Noch zu lernen"], ["alle", "Alle Duʿās"]], state.dliste, "data-dliste")}`;
  if (state.dliste === "lernen") return `${kopf}
    ${offen.length ? `<div class="l-liste">${offen.map(id => duaZeile(LERN.finde(id), "ueben-", LERN.fortschritt(id).text)).join("")}</div>`
      : `<p class="lead">Deine Liste ist leer. Such dir unter „Alle Duʿās“ eine aus und tippe auf „Auswendig lernen“.</p>`}
    ${g.length ? `<h2>Gelernt</h2><div class="l-liste">${g.map(id => duaZeile(LERN.finde(id))).join("")}</div>` : ""}</div>`;
  return `${kopf}${suchfeld("d-q", "Duʿā suchen", state.dq)}<div id="dua-list">${duaSuche()}</div>
    <details class="seite-mehr"><summary>So liest du die Lautschrift${I("plus")}</summary><p>${esc(window.DUAS.intro[1].replace("Lese-Hilfe zur Lautschrift: ", ""))}</p></details></div>`;
}
function viewEineDua(d){
  const g = LERN.gelernt().includes(d.id), auf = LERN.liste().includes(d.id), kat = window.DUAS.kategorien.find(k => k.items.includes(d));
  return `<div class="view">${zurueckLeiste(kat.titel, "duas-" + kat.id)}<h1>${esc(d.titel)}</h1>
    <div class="knoepfe"><button type="button" class="audio-btn" data-lernen="${d.id}">Auswendig lernen</button>${AUD.duaActions(d)}</div>
    ${LERN.satzliste(d)}
    ${d.wdh ? `<p class="dua-wdh">${esc(d.wdh)}</p>` : ""}${d.nutzen ? `<p class="dua-nutzen">${esc(d.nutzen)}</p>` : ""}<p class="audio-note">${esc(d.quelle)}</p>
    <div class="knoepfe">${auf ? `<button type="button" class="textknopf" data-liste-weg="${d.id}">Von „Noch zu lernen“ nehmen</button>` : ""}<button type="button" class="textknopf" data-learn="${d.id}">${g ? "Nicht mehr als gelernt markieren" : "Kann ich schon"}</button></div></div>`;
}
function bindDua(root){
  const neu = f => b => { b.onclick = () => { f(b); neuZeichnen(); }; };
  root.querySelectorAll("[data-dliste]").forEach(b => { b.onclick = () => { state.dliste = b.dataset.dliste; render(); scrollTo(0, 0); }; });
  root.querySelectorAll("[data-lernen]").forEach(b => { b.onclick = () => { LERN.aufListe(b.dataset.lernen); geh("ueben-" + b.dataset.lernen); }; });
  root.querySelectorAll("[data-learn]").forEach(neu(b => LERN.setzeGelernt(b.dataset.learn, !LERN.gelernt().includes(b.dataset.learn))));
  root.querySelectorAll("[data-liste-weg]").forEach(neu(b => LERN.vonListe(b.dataset.listeWeg)));
  const q = root.querySelector("#d-q");
  if (q) q.oninput = () => { state.dq = q.value; const l = el("dua-list"); l.innerHTML = duaSuche(); bindGeh(l); };
}

/* ───────── Mehr ───────── */
function viewMehr(){
  return `<div class="view"><h1>Mehr</h1><div class="zeilen">
    ${zeile("sichern", "Koran-Seite, Duʿās, Lektionen", "Fortschritt sichern", "Und auf ein anderes Gerät mitnehmen")}
    ${zeile("brenn", "Umstrittene Verse", "Brennpunkt-Verse", "Kontext, Urteil und wie du es erklärst")}
    ${zeile("offline", "Ohne Internet hören", "Offline und Ton", "Koran und Duʿās speichern")}
    ${zeile("glossar", "Arabisch verstehen", "Glossar", `${window.GLOSSAR.length} Schlüsselbegriffe`)}
    ${zeile("grundlagen", "Zum Einstieg", "Grundlagen", "Wie du den Koran richtig einordnest")}
    ${zeile("quellen", "Woher es stammt", "Quellen und Methode")}</div></div>`;
}
function viewBrenn(){
  const B = window.BRENNPUNKTE, feld = (t, x) => `<h3>${t}</h3><p>${esc(x)}</p>`;
  return `<div class="view lesen">${zurueckLeiste("Brennpunkt-Verse", "mehr")}<h1>Brennpunkt-Verse</h1>${B.intro.text.map(p => `<p>${esc(p)}</p>`).join("")}
    ${B.gruppen.map(g => `<h2>${esc(g.titel)}</h2><p class="lead">${esc(g.intro)}</p><div class="duas">${g.verse.map(v => `<details class="dua"><summary><span class="dua-titel">${esc(v.ref)}</span>${I("plus")}</summary><div class="dua-innen">
      <p class="dua-ar">${esc(v.arab)}</p><p class="dua-de">„${esc(v.ueb)}“</p>${feld("Kurz gesagt", v.kurz)}${feld("Kontext", v.kontext)}${feld("Klassischer Tafsir", v.tafsir)}${feld("Urteil (Ḥukm)", v.hukm)}${feld("So erklärst du es", v.erklaeren)}</div></details>`).join("")}</div>`).join("")}
    <p class="audio-note">Nach aṭ-Ṭabarī, Ibn Kathīr und al-Qurṭubī, bei Rechtsfragen nach der hanafitischen Schule. Für verbindliche Einzelfragen frag qualifizierte Gelehrte.</p></div>`;
}
function glossarListe(){
  const q = state.gq.trim().toLowerCase();
  const html = [...new Set(window.GLOSSAR.map(g => g.kat))].map(k => {
    const t = window.GLOSSAR.filter(g => g.kat === k && (!q || (g.tr + " " + g.erkl).toLowerCase().includes(q)));
    return t.length ? `<h2>${esc(k)}</h2><dl class="begriffe">${t.map(b => `<div><dt><span>${esc(b.tr)}</span><span class="ar">${esc(b.arab)}</span></dt><dd>${esc(b.erkl)}<span class="wurzel">Wurzel ${esc(b.wurzel)}</span></dd></div>`).join("")}</dl>` : "";
  }).join("");
  return html || `<p class="lead">Kein Begriff gefunden.</p>`;
}
const viewGlossar = () => `<div class="view lesen">${zurueckLeiste("Glossar", "mehr")}<h1>Glossar</h1>${suchfeld("g-q", "Begriff suchen", state.gq)}<div id="glossar-liste">${glossarListe()}</div></div>`;
function viewQuellen(){
  const Q = window.QUELLEN;
  return `<div class="view lesen">${zurueckLeiste("Quellen", "mehr")}<h1>${esc(Q.titel)}</h1><p>${esc(Q.intro)}</p>
    ${Q.gruppen.map(g => `<h2>${esc(g.t)}</h2><dl class="begriffe">${g.items.map(i => `<div><dt><span>${esc(i.n)}</span></dt><dd>${esc(i.d)}</dd></div>`).join("")}</dl>`).join("")}<p class="audio-note">${esc(Q.hinweis)}</p></div>`;
}
const viewSichern = () => `<div class="view lesen">${zurueckLeiste("Fortschritt sichern", "mehr")}${FORT.view()}</div>`;
const viewKompass = () => `<div class="view">${zurueckLeiste("Gebetsrichtung", "start")}${QIB.viewKompass()}</div>`;
const viewOffline = () => AUD.viewOffline().replace('<div class="view">', `<div class="view">${zurueckLeiste("Offline und Ton", "mehr")}`);

/* ───────── Navigation ───────── */
const VIEWS = {start: viewStart, pfad: viewPfad, suren: viewSuren, dua: viewDua, qibla: () => QIB.view(), kompass: viewKompass, sichern: viewSichern, mehr: viewMehr, brenn: viewBrenn, glossar: viewGlossar, quellen: viewQuellen, offline: viewOffline};
function setzeZiel(h){
  h = h === "gebet" ? "qibla" : h; state.lesson = null; state.ueben = null; state.dua = null; state.dkat = null;
  const u = /^ueben-([a-z]+\d+)$/.exec(h), d = /^dua-([a-z]+\d+)$/.exec(h), l = /^l-?(\d+)$/.exec(h), k = /^duas-([a-z-]+)$/.exec(h);
  if (u && LERN.finde(u[1])) { state.view = "dua"; state.ueben = u[1]; }
  else if (d && LERN.finde(d[1])) { state.view = "dua"; state.dua = d[1]; }
  else if (k && window.DUAS.kategorien.some(x => x.id === k[1])) { state.view = "dua"; state.dkat = k[1]; state.dliste = "alle"; }
  else if (l && lektionVon("l" + l[1])) { state.view = "suren"; state.lesson = "l" + l[1]; }
  else if (h === "grundlagen") { state.view = "mehr"; state.lesson = h; }
  else state.view = VIEWS[h] ? h : "start";
  if (state.lesson) merke("kik-letzte", state.lesson);
}
// Die Zurück-Geste des Handys soll in der App bleiben und an der alten Stelle landen.
let tiefe = 0;
function geh(h){
  try { history.replaceState({...(history.state || {}), y: scrollY, tiefe}, ""); history.pushState({y: 0, tiefe: ++tiefe}, "", "#" + h.replace(/^l(\d)/, "l-$1")); } catch (e) {}
  setzeZiel(h); render(); scrollTo(0, 0);
}
function zurueck(ziel){ if (tiefe > 0) history.back(); else geh(ziel); }
addEventListener("popstate", e => {
  tiefe = (e.state && e.state.tiefe) || 0;
  setzeZiel(location.hash.slice(1)); render(); scrollTo(0, (e.state && e.state.y) || 0);
});
function bindGeh(root){
  root.querySelectorAll("[data-geh]").forEach(b => { b.onclick = () => geh(b.dataset.geh); });
  // Der Kompass braucht auf dem iPhone eine Erlaubnis, die nur direkt beim Tippen abgefragt werden darf.
  root.querySelectorAll("[data-kompass]").forEach(b => { b.onclick = () => { geh("kompass"); QIB.starte(); }; });
  root.querySelectorAll("[data-zurueck]").forEach(b => { b.onclick = () => zurueck(b.dataset.zurueck); });
}
function menue(){
  el("menue").innerHTML = MENUE.map(m => { const an = m.views.includes(state.view); return `<button type="button" data-geh="${m.id}" ${an ? 'aria-current="page"' : ""}>${I(m.icon)}<span>${m.label}</span></button>`; }).join("");
  el("menue").querySelectorAll("button").forEach(b => { b.onclick = () => geh(b.dataset.geh); });
}
function render(){
  clearInterval(startUhr); BUCH.verlasse(); QIB.leave();
  document.body.classList.toggle("im-ueben", !!state.ueben);
  const main = el("main"), l = state.lesson && lektionVon(state.lesson), rein = !state.lesson && !state.ueben;
  main.innerHTML = state.ueben ? LERN.view(state.ueben) : state.lesson === "grundlagen" ? viewGrundlagen() : l ? viewLektion(l) : VIEWS[state.view]();
  menue(); bindGeh(main); AUD.bind(main);
  if (state.ueben) { LERN.bind(main, state.ueben, () => { state.dliste = "lernen"; zurueck("dua"); }); return; }
  main.querySelectorAll("[data-done]").forEach(b => { b.onclick = () => { toggleErledigt(b.dataset.done); neuZeichnen(); }; });
  main.querySelectorAll("[data-sprung]").forEach(b => { b.onclick = () => el(b.dataset.sprung).scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"}); });
  if (rein && state.view === "start") bindStart(main);
  if (rein && state.view === "dua") bindDua(main);
  if (rein && state.view === "suren") { const k = () => FORT.bind(el("k-stand"), () => { el("k-stand").innerHTML = FORT.block(); bindGeh(el("k-stand")); k(); }); k(); }
  if (rein && (state.view === "qibla" || state.view === "kompass")) QIB.bind(main);
  if (rein && state.view === "sichern") FORT.bindSichern(main, neuZeichnen);
  const eingabe = (id, setze, ziel, liste) => { const x = el(id); if (x) x.oninput = () => { setze(x.value); const z = el(ziel); z.innerHTML = liste(); bindGeh(z); }; };
  eingabe("s-q", v => { state.q = v; }, "suren-liste", surenListe);
  eingabe("g-q", v => { state.gq = v; }, "glossar-liste", glossarListe);
  [["s-sort", "sort"], ["s-ort", "ort"]].forEach(([id, k]) => { const x = el(id); if (x) x.onchange = () => { state[k] = x.value; const z = el("suren-liste"); z.innerHTML = surenListe(); bindGeh(z); }; });
}
function neuZeichnen(){ const y = scrollY; render(); scrollTo(0, y); }
window.render = render;
document.title = APP_NAME;

(function(){
  const h = location.hash.slice(1); setzeZiel(h);
  try { history.replaceState({y: 0, tiefe: 0}, ""); history.scrollRestoration = "manual"; } catch (e) {}
  if (AUD.banner()) el("hinweis").innerHTML = AUD.banner();
  if (LEKTIONEN_ALLE.length < window.SUREN.length || !window.SURATEXT) {
    el("hinweis").innerHTML = `<div class="app-banner"><p>Ein Teil der App wurde nicht geladen. Prüf deine Verbindung und lade neu.</p><button type="button" class="audio-btn">Neu laden</button></div>`;
    el("hinweis").querySelector("button").onclick = () => location.reload();
  }
  render();
})();
