// Duʿās und Koran auswendig lernen, eine Aufgabe pro Bildschirm. Je Satz: hören, Lücken, Wörter ordnen, aus dem Kopf, mit den
// Sätzen davor verbinden. Die Hilfen werden dabei immer weniger. Danach kommt jede Duʿā nach 1, 3, 7, 14, 30 und 60 Tagen wieder.
// d.teile enthält je Satz [Wortende arabisch, Wortende Lautschrift, Wortende deutsch], d.ton die Stelle auf der Aufnahme.
(function(){
"use strict";
const lies = (k, leer) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? leer : v; } catch (e) { return leer; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const VORGABE = ["ve11"];
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const I = n => window.ICON(n), TON = () => window.KIK_AUDIO;

/* ───────── Koran: Abschnitte aus lernstuecke.js ─────────
   Jeder Abschnitt verhält sich wie eine Duʿā mit mehreren Sätzen. Kennung h + Sure + Abschnitt, beide dreistellig: h114000.
   So liegen Stelle, Gelerntes und Wiederholung in denselben Speichern und in derselben Sicherung. */
const istK = id => /^h\d{6}$/.test(id), idK = (s, a) => "h" + String(s).padStart(3, "0") + String(a).padStart(3, "0");
const ZIFFERN = "٠١٢٣٤٥٦٧٨٩", ende = n => ` ﴿${String(n).replace(/\d/g, z => ZIFFERN[z])}﴾`;
const kSpeicher = new Map();
function kStueck(s, q){
  const V = window.SURATEXT[s], ohne = t => t.replace(/\s*۞\s*/g, " ").trim();
  if (q.length === 2) {
    const v = V.slice(q[0] - 1, q[1]);
    return {ar: ohne(v.map(x => x.a).join(" ")), anz: v.map(x => x.a + ende(x.n)).join(" "), laut: "", de: v.map(x => x.d).join(" "), ort: q[0] === q[1] ? `Vers ${q[0]}` : `Vers ${q[0]} bis ${q[1]}`, ton: v.map(x => [s, x.n, 0, 0])};
  }
  const v = V[q[0] - 1], t = v.a.split(" ").slice(q[1], q[2]).join(" ");
  return {ar: ohne(t), anz: t + (q[5] === q[6] ? ende(v.n) : ""), laut: "", de: v.d, ganz: true, ort: `Vers ${v.n}, Teil ${q[5]} von ${q[6]}`, ton: [[s, v.n, q[3], q[4]]]};
}
function abschnitt(id){
  if (!kSpeicher.has(id)) {
    const s = +id.slice(1, 4), a = +id.slice(4), L = (window.LERNSTUECKE || {})[s], sure = window.SUREN.find(x => x.n === s);
    if (!L || !L[a] || !sure || !window.SURATEXT) return undefined;
    const st = L[a].map(q => kStueck(s, q)), vor = a ? L[a - 1] : null;
    if (kSpeicher.size > 200) kSpeicher.clear();
    kSpeicher.set(id, {id, koran: true, sure: s, nr: a, titel: sure.name + (L.length > 1 ? `, Abschnitt ${a + 1}` : ""), teile: st, saetze: st, verse: [L[a][0][0], L[a][L[a].length - 1][L[a][L[a].length - 1].length === 2 ? 1 : 0]], davor: vor ? kStueck(s, vor[vor.length - 1]).anz : ""});
  }
  return kSpeicher.get(id);
}
const alle = () => window.DUAS.kategorien.flatMap(k => k.items);
const finde = id => istK(id) ? abschnitt(id) : alle().find(d => d.id === id);
const roh = () => lies("kik-dua-learned", []), gelernt = () => roh().filter(id => !istK(id));
const liste = () => lies("kik-dua-liste", VORGABE).filter(id => !gelernt().includes(id) && finde(id));
const setzeListe = l => merke("kik-dua-liste", l);
// Stand: Satz i (i = Anzahl heißt „alles zusammen“) und darin die Aufgabe j
function stelle(id){
  const d = finde(id), i0 = lies("kik-dua-satz", {})[id], j0 = lies("kik-dua-stufe", {})[id];
  const i = Number.isInteger(i0) && i0 > 0 ? Math.min(i0, letzte(d)) : 0;
  return {i, j: Number.isInteger(j0) && j0 > 0 ? Math.min(j0, aufgaben(d, i).length - 1) : 0};
}
function setzeStelle(id, i, j){
  [["kik-dua-satz", i], ["kik-dua-stufe", j || 0]].forEach(([k, n]) => { const s = lies(k, {}); if (n > 0) s[id] = n; else delete s[id]; merke(k, s); });
}
const TAGE = [1, 3, 7, 14, 30, 60];
const tag = plus => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function plane(id, stufe){ const w = lies("kik-dua-wdh", {}); if (stufe === null) delete w[id]; else w[id] = {stufe, faellig: tag(TAGE[Math.min(stufe, TAGE.length - 1)])}; merke("kik-dua-wdh", w); }
const termin = id => { const w = lies("kik-dua-wdh", {})[id]; return w && /^\d{4}-\d\d-\d\d$/.test(w.faellig) ? {stufe: Number.isInteger(w.stufe) ? w.stufe : 0, faellig: w.faellig} : {stufe: -1, faellig: ""}; };
// Höchstens drei Duʿās und fünf Koran-Abschnitte am Tag, damit es machbar bleibt
const kGelernt = () => roh().filter(id => istK(id) && finde(id));
const kFaellig = () => kGelernt().filter(id => termin(id).faellig <= tag(0)).sort((x, y) => termin(x).faellig < termin(y).faellig ? -1 : 1).slice(0, 5);
const faellig = () => gelernt().filter(finde).filter(id => termin(id).faellig <= tag(0)).sort((x, y) => termin(x).faellig < termin(y).faellig ? -1 : 1).slice(0, 3);
function wann(id){
  const f = termin(id).faellig; if (f <= tag(0)) return "Heute wiederholen";
  const t = Math.round((new Date(f + "T12:00:00") - new Date(tag(0) + "T12:00:00")) / 864e5); return t === 1 ? "Morgen wiederholen" : `Wiederholen in ${t} Tagen`;
}
function aufListe(id){ if (!liste().includes(id)) setzeListe([...liste(), id]); if (gelernt().includes(id)) merke("kik-dua-learned", roh().filter(x => x !== id)); }
function vonListe(id){ setzeListe(liste().filter(x => x !== id)); }
function setzeGelernt(id, ja){
  const g = roh().filter(x => x !== id);
  merke("kik-dua-learned", ja ? [...g, id] : g);
  plane(id, ja ? 0 : null);
  if (ja) { if (!istK(id)) vonListe(id); setzeStelle(id, 0, 0); }
}
/* Welche Sure ist dran? Ohne eigene Wahl von An-Nās rückwärts, Al-Fātiḥa zuletzt (kann fast jeder schon). */
const REIHE = [...Array(113)].map((_, i) => 114 - i).concat(1);
const kAlle = s => ((window.LERNSTUECKE || {})[s] || []).map((_, a) => idK(s, a));
function kStand(s, g){ g = g || new Set(roh()); const l = kAlle(s), offen = l.filter(id => !g.has(id)); return {n: l.length, fertig: l.length - offen.length, naechster: offen[0] || null}; }
function kDran(){
  const w = lies("kik-hifz-sure", 0), ab = Math.max(0, REIHE.indexOf(w)), g = new Set(roh());
  return [...REIHE.slice(ab), ...REIHE.slice(0, ab)].filter(s => kStand(s, g).naechster);
}
const kWaehle = s => merke("kik-hifz-sure", s);
// „Kann ich schon“: nicht einfach abhaken, sondern verteilt auf die nächsten Tage einmal abfragen, höchstens zwei am Tag
function kKann(s, ja){
  const l = kAlle(s), w = lies("kik-dua-wdh", {}), da = roh();
  if (!ja) { merke("kik-dua-learned", da.filter(id => !l.includes(id))); l.forEach(id => delete w[id]); merke("kik-dua-wdh", w); return; }
  const voll = {}; Object.keys(w).filter(istK).forEach(id => { voll[w[id].faellig] = (voll[w[id].faellig] || 0) + 1; });
  let t = 1; const neu = l.filter(id => !da.includes(id));
  neu.forEach(id => { while ((voll[tag(t)] || 0) >= 2) t++; w[id] = {stufe: 1, faellig: tag(t)}; voll[tag(t)] = (voll[tag(t)] || 0) + 1; setzeStelle(id, 0, 0); });
  merke("kik-dua-wdh", w); merke("kik-dua-learned", [...da, ...neu]);
}
function saetze(d){
  if (d.saetze) return d.saetze;
  const klar = t => t.replace(/\s*۝\s*/g, " ").trim(); // Verszeichen ohne Nummer weglassen
  const a = d.arab.split(/\s+/), l = d.laut.split(/\s+/), g = d.de.split(/\s+/);
  let p = [0, 0, 0];
  return d.teile.map(t => { const s = {ar: klar(a.slice(p[0], t[0]).join(" ")), laut: l.slice(p[1], t[1]).join(" "), de: g.slice(p[2], t[2]).join(" ")}; p = t; return s; });
}
// Bei mehreren Sätzen kommt am Ende noch „Alles zusammen“ als eigener Schritt.
const letzte = d => d.teile.length > 1 ? d.teile.length : 0;
function fortschritt(id){ const d = finde(id), n = d.teile.length, {i, j} = stelle(id); return {i, j, n, text: d.koran ? (i >= n ? "Alles zusammen" : `${d.saetze[i].ort}${n > 1 ? ` · Stück ${i + 1} von ${n}` : ""}`) : n === 1 ? "Ein Satz" : i >= n ? "Alles zusammen" : `Satz ${i + 1} von ${n}`}; }

/* ───────── Aufgaben ───────── */
const istWort = w => /[\u0621-\u064a\u0671]/.test(w);
// Wörter für „Reihenfolge“: höchstens sechs Kacheln, bei langen Sätzen mehrere Wörter je Kachel
function kacheln(ar){
  const w = []; ar.split(/\s+/).forEach(x => { if (istWort(x) || !w.length) w.push(x); else w[w.length - 1] += " " + x; });
  const g = Math.ceil(w.length / 6), k = []; for (let i = 0; i < w.length; i += g) k.push(w.slice(i, i + g).join(" "));
  return k;
}
function aufgaben(d, i){
  if (i >= d.teile.length) return ["alles"];
  const a = ["hoeren", "luecken"]; if (kacheln(saetze(d)[i].ar).length > 2) a.push("ordnen");
  a.push("frei"); if (i > 0 && i < d.teile.length - 1) a.push("kette");
  return a;
}
const TITEL = {hoeren: "Hör zu und sprich nach", luecken: "Sprich mit und ergänze die Lücken", ordnen: "Tippe die Wörter in der richtigen Reihenfolge an", frei: "Jetzt aus dem Kopf", alles: "Die ganze Duʿā aus dem Kopf", wieder: "Kannst du sie noch?"};
let wdh = true, versatz = 1, gemischt = null;
const marken = t => t.replace(/\s?(﴿[^﴾]*﴾)/g, '\u00a0<span class="verszahl">$1</span>');
const satzHtml = s => `<p class="dua-ar" lang="ar">${marken(esc(s.anz || s.ar))}</p>${s.laut ? `<p class="dua-laut">${esc(s.laut)}</p>` : ""}`;
// Bei Teilen langer Verse steht die Übersetzung des ganzen Verses da. Ist sie lang, bleibt sie zugeklappt.
const zuLang = s => s.de.length > 230;
const bedeutung = s => `<details class="ganz-de"><summary>${s.ganz ? "Bedeutung des ganzen Verses" : "Bedeutung"}</summary><p class="dua-de leise">${esc(s.de)}</p></details>`;
const deutsch = s => zuLang(s) ? bedeutung(s) : `<p class="dua-de${s.ganz ? " leise" : ""}">${s.ganz ? "Ganzer Vers: " : ""}${esc(s.de)}</p>`;
const vonBis = (a, b) => { const x = a.ton[0][1], y = b.ton[b.ton.length - 1][1]; return x === y ? `Vers ${x}` : `Vers ${x} bis ${y}`; };
const sureName = d => window.SUREN.find(x => x.n === d.sure).name;
const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
// Koran: Der Anfang hängt am Ende davor. Genau dieser Übergang wird mitgeübt.
function davorHtml(d, i){
  const kurz = t => { const w = t.replace(/﴿[^﴾]*﴾/g, "").trim().split(/\s+/); return (w.length > 4 ? "… " : "") + w.slice(-4).join(" "); };
  const t = i > 0 ? kurz(d.saetze[i - 1].anz) : d.davor ? kurz(d.davor) : d.sure !== 1 && d.sure !== 9 ? BASMALA : "";
  return t ? `<p class="davor"><span>Davor</span><span class="ar" lang="ar">${esc(t)}</span></p>` : "";
}
function luecken(t){
  let n = versatz;
  return t.split(/\s+/).map(x => /[\u0621-\u064a\u0671a-zA-Z]/.test(x) && n++ % 2 === 1 ? `<button type="button" class="luecke" aria-label="Verdecktes Wort zeigen">${esc(x)}</button>` : esc(x)).join(" ");
}
function bereich(d, i, art){ const n = d.teile.length; return art === "alles" || art === "wieder" ? [0, n - 1] : art === "kette" ? [Math.max(0, i - 2), i] : [i, i]; }
function view(id, wieder){
  const d = finde(id); if (!d) return "";
  const s = saetze(d), n = s.length, {i, j} = stelle(id), liste = aufgaben(d, i), art = wieder ? "wieder" : liste[j], [von, bis] = bereich(d, i, art);
  const ton = TON().hatTon(d), z = bis === von && TON().zusammen(d, i), frei = ["frei", "kette", "alles", "wieder"].includes(art);
  const K = !!d.koran, ganzeSure = K && kAlle(d.sure).length === 1;
  const titel = K && art === "kette" ? "Jetzt hintereinander aus dem Kopf" : K && art === "alles" ? `${ganzeSure ? "Die ganze Sure" : "Der ganze Abschnitt"} aus dem Kopf` : K && art === "wieder" ? d.titel : art === "kette" ? `Satz ${von + 1} bis ${bis + 1} hintereinander` : TITEL[art];
  const hinweis = art !== "hoeren" || !ton || !z ? "" : z[0] === 0 && z[1] === n - 1 ? "Hier hörst du die ganze Duʿā, die Sätze sind auf der Aufnahme nicht getrennt." : `Auf der Aufnahme werden Satz ${z[0] + 1} bis ${z[1] + 1} in einem Atemzug gesprochen.`;
  const balken = wieder ? `<span class="leiste-titel">Wiederholen</span>` : `<div class="abschnitte">${s.map((_, k) => `<button type="button" data-satz-ziel="${k}" aria-label="Zu Satz ${k + 1}"${k === i ? ' aria-current="step"' : ""}><span style="width:${k < i ? 100 : k === i ? Math.round(100 * (j + .35) / liste.length) : 0}%"></span></button>`).join("")}</div><span class="ueb-nr">${i >= n ? "Alles" : `${i + 1} von ${n}`}</span>`;
  let mitte;
  if (art === "hoeren") mitte = `${satzHtml(s[i])}${deutsch(s[i])}`;
  else if (art === "luecken") mitte = `<p class="dua-ar" lang="ar">${marken(luecken(s[i].anz || s[i].ar))}</p>${s[i].laut ? `<p class="dua-laut">${luecken(s[i].laut)}</p>` : ""}${deutsch(s[i])}`;
  else if (art === "ordnen") {
    const k = kacheln(s[i].ar), key = `${id}:${i}`;
    if (!gemischt || gemischt.key !== key) { const m = k.map((_, x) => x); for (let x = m.length - 1; x > 0; x--) { const y = Math.floor(Math.random() * (x + 1)); [m[x], m[y]] = [m[y], m[x]]; } if (m.every((x, y) => x === y)) m.reverse(); gemischt = {key, m}; }
    mitte = `<p class="dua-ar ord-ziel" lang="ar" id="ord-ziel" aria-live="polite"></p>${deutsch(s[i])}<div class="ord-kacheln" lang="ar">${gemischt.m.map(x => `<button type="button" data-kachel="${esc(k[x])}">${esc(k[x])}</button>`).join("")}</div>`;
  } else if (K && von !== bis) mitte = `${davorHtml(d, von)}<div id="loesung" class="zeilen-zu verdeckt">${s.slice(von, bis + 1).map(x => `<button type="button" class="zeile-zu"><span class="nr">${esc(x.ort.replace("Vers ", "").replace(" bis ", "–").replace(", Teil ", " · ").replace(" von ", "/"))}</span><span class="dua-ar" lang="ar">${marken(esc(x.anz))}</span></button>`).join("")}</div>`;
  else if (K && zuLang(s[von])) mitte = `${davorHtml(d, von)}${bedeutung(s[von])}<div id="loesung" hidden><div class="loesung">${satzHtml(s[von])}</div></div>`;
  else mitte = `${K ? davorHtml(d, von) : ""}<p class="ueb-bedeutung${K && s[von].ganz ? " leise" : ""}">${s.slice(von, bis + 1).map(x => esc(x.de)).join(" ")}</p><div id="loesung" hidden>${s.slice(von, bis + 1).map(x => `<div class="loesung">${satzHtml(x)}</div>`).join("")}</div>`;
  const tonKnopf = !ton ? (art === "hoeren" || d.eigen ? `<div class="ton-fehlt">${TON().tonFehlt(d)}</div>` : "")
    : art === "hoeren" ? `<button type="button" class="ton-neben${wdh ? " an" : ""}" data-ueb="wdh" aria-pressed="${wdh}">${I("wiederholen")}<span>Wiederholen</span></button><button type="button" class="ton-haupt" data-ueb="ton">${I("spielen")}</button><button type="button" class="ton-neben" data-ueb="tempo">${TON().tempoText()}</button>`
    : art === "kette" ? "" : `<button type="button" class="ton-klein" data-ueb="ton"${frei ? " hidden" : ""}>${I("spielen")}</button>`;
  const fuss = frei ? `<button type="button" class="audio-btn" data-ueb="zeigen">Zeigen</button><button type="button" class="audio-btn ghost" data-ueb="nochmal" hidden>${wieder ? (K ? "Stockend" : "Vergessen") : "Nochmal"}</button><button type="button" class="audio-btn" data-ueb="gewusst" hidden>Gewusst</button>`
    : `${i || j ? `<button type="button" class="audio-btn ghost" data-ueb="zurueck">Zurück</button>` : ""}<button type="button" class="audio-btn" data-ueb="weiter">${art === "ordnen" ? "Überspringen" : "Weiter"}</button>`;
  return `<div class="view uebung"><div class="ueb-kopf"><button type="button" class="rund" data-ueb="zu" aria-label="Schließen">${I("schliessen")}</button>${balken}</div>
    <div class="ueb-mitte"><h1 class="ueb-titel">${titel}</h1>${K && art !== "wieder" ? `<p class="ueb-tipp ueb-ort">${esc(art === "alles" ? d.titel : art === "kette" ? `${sureName(d)} · ${vonBis(s[von], s[bis])}` : `${sureName(d)} · ${s[i].ort}`)}</p>` : ""}${frei ? `<p class="ueb-tipp">${!K ? "Sprich laut. Als Hilfe siehst du nur die Bedeutung." : von !== bis ? "Sag es laut auf. Hängst du, tipp auf eine Zeile." : "Sag laut, wie es weitergeht."}</p>` : ""}<div class="satz">${mitte}</div></div>
    <div class="ueb-ton">${tonKnopf}</div>${hinweis ? `<p class="audio-note ueb-hinweis">${hinweis}</p>` : ""}<div class="ueb-fuss">${fuss}</div></div>`;
}
// Eine Zeile mit eigenem Abspielknopf, auch für die Duʿā-Seite
function satzZeile(d, s, k){
  return `<li class="satz-zeile" data-satz="${d.id}:${k}">${TON().hatTon(d) ? `<button type="button" class="satz-ton" data-ton-satz="${d.id}:${k}" aria-label="Satz ${k + 1} abspielen">${I("spielen")}</button>` : ""}<div>${satzHtml(s)}<p class="dua-de">${esc(s.de)}</p></div></li>`;
}
function satzliste(d){ return `<ol class="satzliste">${saetze(d).map((s, k) => satzZeile(d, s, k)).join("")}</ol>`; }

function bind(root, id, zu, wieder){
  const d = finde(id), n = d.teile.length, {i, j} = stelle(id), liste = aufgaben(d, i), art = wieder ? "wieder" : liste[j], ganz = art === "alles" || art === "wieder";
  const q = x => root.querySelector(`[data-ueb="${x}"]`);
  const gehe = (a, b) => { TON().stop(); setzeStelle(id, a, b); window.render(); scrollTo(0, 0); };
  const weiter = () => {
    if (j < liste.length - 1) gehe(i, j + 1);
    else if (i < letzte(d)) gehe(i + 1, 0);
    else { TON().stop(); setzeGelernt(id, true); TON().toast(!d.koran ? "Māschāʾ Allāh, du kannst sie auswendig. Morgen frage ich sie noch einmal ab." : kStand(d.sure).naechster ? "Māschāʾ Allāh, der Abschnitt sitzt. Morgen frage ich ihn noch einmal ab." : `Māschāʾ Allāh, du kannst jetzt die ganze Sure ${sureName(d)}.`); zu(); }
  };
  const spiele = () => TON().spieleSatz(d, ganz ? null : i, art === "hoeren" && wdh);
  if (TON().stand().dua !== id) TON().stop(); // ein Vers, der noch in der Leiste läuft, soll hier nicht weiterspielen
  TON().vorbereiten(d, ganz ? 0 : i);
  root.querySelectorAll(".zeile-zu").forEach(b => { b.onclick = () => b.classList.toggle("offen"); });
  root.querySelectorAll("[data-satz-ziel]").forEach(b => { b.onclick = () => gehe(+b.dataset.satzZiel, 0); });
  root.querySelectorAll(".luecke").forEach(b => { b.onclick = () => b.classList.add("offen"); });
  const k = art === "ordnen" ? kacheln(saetze(d)[i].ar) : []; let dran = 0;
  root.querySelectorAll("[data-kachel]").forEach(b => { b.onclick = () => {
    if (b.dataset.kachel !== k[dran]) { b.classList.remove("falsch"); void b.offsetWidth; b.classList.add("falsch"); return; }
    dran++; b.disabled = true; b.classList.remove("falsch"); root.querySelector("#ord-ziel").textContent = k.slice(0, dran).join(" ");
    if (dran === k.length) { q("weiter").textContent = "Weiter"; root.querySelector(".ord-kacheln").classList.add("fertig"); }
  }; });
  root.querySelectorAll("[data-ueb]").forEach(b => { b.onclick = () => {
    const x = b.dataset.ueb, st = TON().stand();
    if (x === "zu") { TON().stop(); zu(); }
    else if (x === "weiter") weiter();
    else if (x === "zurueck") { if (j) gehe(i, j - 1); else gehe(i - 1, 0); }
    else if (x === "ton") { if (st.spielt) TON().stop(); else spiele(); }
    else if (x === "wdh") { wdh = !wdh; b.classList.toggle("an", wdh); b.setAttribute("aria-pressed", wdh); if (st.spielt) spiele(); }
    else if (x === "tempo") { TON().naechstesTempo(); b.innerHTML = TON().tempoText(); }
    else if (x === "zeigen") { const l = root.querySelector("#loesung"); l.hidden = false; l.classList.remove("verdeckt"); b.hidden = true; q("nochmal").hidden = q("gewusst").hidden = false; if (q("ton")) q("ton").hidden = false; }
    else if (x === "gewusst") { if (!wieder) { weiter(); return; } TON().stop(); plane(id, Math.min(termin(id).stufe + 1, TAGE.length - 1)); TON().toast(wann(id) + "."); zu(); }
    else if (x === "nochmal") {
      if (wieder && d.koran) {
        TON().stop(); const zweites = termin(id).stufe <= 0; plane(id, 0);
        if (zweites) { setzeStelle(id, 0, 1); TON().toast("Den Abschnitt üben wir noch einmal Stück für Stück."); location.replace("#ueben-" + id); window.neuesZiel(); } else { TON().toast("Kein Problem. Morgen noch einmal."); zu(); }
        return;
      }
      if (wieder) { TON().stop(); setzeGelernt(id, false); aufListe(id); setzeStelle(id, 0, 0); TON().toast("Kein Problem. Sie steht wieder bei „Lernen“."); zu(); return; }
      versatz = 1 - versatz;
      if (art === "alles") gehe(0, 0); else if (art === "kette") gehe(Math.max(0, i - 2), 1); else gehe(i, 1);
    }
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

window.KIK_LERNEN = {alle, finde, liste, gelernt, faellig, wann, aufListe, vonListe, setzeGelernt, fortschritt, saetze, satzliste, view, bind, istK, kGelernt, kFaellig, kStand, kDran, kWaehle, kKann};
})();
