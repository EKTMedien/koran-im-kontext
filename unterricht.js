// Eigener Bereich: Fächer mit Lektionen, Erklärungen zum Anhören, Übungen, Wiederholung und Probeprüfung.
// Inhalt und Ton liegen nur verschlüsselt im Netz (eigen/daten.js, eigen/ton/*.bin, AES-GCM). Ohne Code ist der Reiter nicht zu sehen.
// Der Schlüssel wird einmal aus dem Code berechnet und bleibt auf dem Gerät. Erzeugt werden die Dateien von privat/unterricht/packen.py.
(function(){
"use strict";
const lies = (k, leer) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? leer : v; } catch (e) { return leer; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const I = n => window.ICON(n), TON = () => window.KIK_AUDIO;
const SCHLUESSEL = "kik-u-schluessel", TONSPEICHER = "kik-unterricht-ton-v1";
const TAGE = [1, 3, 8, 20, 50, 120], RUNDE = 20;

/* ───────── Schloss ───────── */
const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
let D = null, K = null, lektionen = new Map(), fragen = new Map(), tonSet = new Set(), fehler = "";
const offen = () => !!lies(SCHLUESSEL, null);
const moeglich = () => TON().AUDIO_OK && !!(window.crypto && crypto.subtle);
function paket(){
  if (window.EIGEN_PAKET) return Promise.resolve(window.EIGEN_PAKET);
  return new Promise((ok, nein) => { const s = document.createElement("script"); s.src = "eigen/daten.js"; s.onload = () => window.EIGEN_PAKET ? ok(window.EIGEN_PAKET) : nein(new Error("leer")); s.onerror = () => { s.remove(); nein(new Error("netz")); }; document.head.appendChild(s); });
}
const importiere = roh => crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["decrypt"]);
const entschluessle = (k, b) => crypto.subtle.decrypt({name: "AES-GCM", iv: b.slice(0, 12)}, k, b.slice(12));
function setze(d){
  D = d; lektionen = new Map(); fragen = new Map(); if (d.duas) TON().merkeSchluessel(d.duas);
  d.faecher.forEach(F => { let nr = 0; F.lektionen = [];
    F.kapitel.forEach(c => c.lektionen.forEach(l => {
      l.fach = F; l.nr = ++nr; F.lektionen.push(l); lektionen.set(l.id, l);
      l.karten.forEach(x => { x.t = "karte"; x.l = l; fragen.set(x.id, x); }); l.uebungen.forEach(x => { x.l = l; fragen.set(x.id, x); });
    })); });
}
let laeuft = null;
function lade(){
  if (D || !offen() || !moeglich()) return Promise.resolve();
  return laeuft = laeuft || (async () => {
    try {
      const p = await paket(), k = await importiere(b64(lies(SCHLUESSEL, "")));
      setze(JSON.parse(new TextDecoder().decode(await entschluessle(k, b64(p.daten))))); K = k; fehler = "";
      await tonStand(); ladeWeiter();
    } catch (e) { fehler = e.message === "netz" ? "Der Unterricht konnte nicht geladen werden. Prüf deine Verbindung und öffne die App neu." : "Der gespeicherte Code passt nicht mehr. Gib ihn bitte noch einmal ein."; }
    laeuft = null; if (!/^(ueben|wieder|sure|dua|l)-/.test(location.hash.slice(1))) window.neuZeichnen(); // nicht beim Üben oder Lesen stören
  })();
}
async function oeffne(code){
  code = code.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!code) return "Gib den Code ein.";
  let p; try { p = await paket(); } catch (e) { return "Das hat nicht geklappt. Prüf deine Verbindung."; }
  try {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]);
    const roh = new Uint8Array(await crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt: b64(p.salz), iterations: p.runden}, k, 256));
    const s = await importiere(roh), d = JSON.parse(new TextDecoder().decode(await entschluessle(s, b64(p.daten))));
    if (!merke(SCHLUESSEL, btoa(String.fromCharCode(...roh)))) return "Der Speicher dieses Browsers ist gesperrt oder voll.";
    setze(d); K = s; fehler = ""; await tonStand(); TON().askPersist(); ladeWeiter(); return "";
  } catch (e) { return "Der Code stimmt nicht."; }
}
function sperre(){ if (speichert) speichert.halt = true; TON().stop(); try { localStorage.removeItem(SCHLUESSEL); localStorage.removeItem(LADEWUNSCH); caches.delete(TONSPEICHER); } catch (e) {} D = K = null; tonSet = new Set(); lektionen = new Map(); fragen = new Map(); sitzung = null; }

/* ───────── Lernstand ─────────
   kik-u-karten: je Frage [Stufe, fällig am, zuletzt gewusst 0/1] · kik-u-fertig: geübte Lektionen · kik-u-pruefung, kik-u-termin: je Fach */
const tag = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const tageBis = t => Math.round((new Date(t + "T12:00:00") - new Date(tag(0) + "T12:00:00")) / 864e5);
const fertig = () => lies("kik-u-fertig", []);
const istFertig = id => fertig().includes(id);
function faellig(fach){
  const h = tag(0), k = lies("kik-u-karten", {});
  return Object.keys(k).filter(id => fragen.has(id) && k[id][1] <= h && (!fach || fragen.get(id).l.fach === fach)).sort((a, b) => k[a][1] < k[b][1] ? -1 : k[a][1] > k[b][1] ? 1 : k[a][0] - k[b][0]);
}
// Gewusst: Abstand wächst. Nicht gewusst: morgen wieder. Beim ersten Mal gleich richtig startet bei drei Tagen.
function werte(id, ja){
  const k = lies("kik-u-karten", {}), alt = k[id], h = tag(0);
  if (ja && alt && alt[1] > h) return; // außer der Reihe geübt, der Termin bleibt
  const s = ja ? Math.min(alt ? alt[0] + 1 : 1, TAGE.length - 1) : 0;
  k[id] = [s, tag(TAGE[s]), ja ? 1 : 0]; merke("kik-u-karten", k);
}
const stand = F => { const f = new Set(fertig()), n = F.lektionen.filter(l => f.has(l.id)).length; return {n, von: F.lektionen.length, naechste: F.lektionen.find(l => !f.has(l.id)) || null}; };
const letztes = () => { const l = lektionen.get(lies("kik-u-letzte", "")); return l ? l.fach : null; };
function weiterMit(){ const a = letztes(), F = [a, ...D.faecher.filter(x => x !== a)].filter(Boolean); for (const f of F) { const n = stand(f).naechste; if (n) return n; } return null; }

/* ───────── Ton ───────── */
const tonAdresse = id => `eigen/ton/${id}.bin`, voll = id => new URL(tonAdresse(id), location.href.split("#")[0]).href;
const alleTon = F => (F ? F.lektionen : [...lektionen.values()]).flatMap(l => l.ton);
// Alles, was offline da sein muss: Erklärungen, dazu Wörter und Clips der Animationen
const alleDateien = () => [...alleTon(), ...D.faecher.flatMap(F => Object.values(F.toene || {}))];
const speicherGeht = () => TON().OFFLINE_OK;
async function tonStand(){ if (!speicherGeht()) return; try { tonSet = new Set((await (await caches.open(TONSPEICHER)).keys()).map(r => r.url.split("/").pop().replace(".bin", ""))); } catch (e) {} }
async function holeTon(id, nurSpeichern, art){
  let r = null; const c = speicherGeht() ? await caches.open(TONSPEICHER).catch(() => null) : null;
  if (c) r = await c.match(voll(id));
  if (!r) { r = await fetch(voll(id)); if (!r.ok) throw new Error("HTTP " + r.status); if (c) try { await c.put(voll(id), r.clone()); tonSet.add(id); } catch (e) { if (nurSpeichern) throw new Error("voll"); } }
  return nurSpeichern ? null : new Blob([await entschluessle(K, await r.arrayBuffer())], {type: art || "audio/mp4"});
}
const dauer = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const eintrag = (t, l) => ({hole: () => holeTon(t.id), kennung: t.id, label: t.titel, sub: `${l.fach.titel} · ${l.titel}`});
const spiele = id => { for (const l of lektionen.values()) { const t = l.ton.find(x => x.id === id); if (t) { TON().spieleListe([eintrag(t, l)]); return; } } };
// Einmal antippen genügt: Der Wunsch bleibt gemerkt. Nach Sperrbildschirm, App-Wechsel, Update oder Funkloch lädt die App von selbst weiter, auch neue Lektionen.
const LADEWUNSCH = "kik-u-laden";
const willLaden = () => { const w = lies(LADEWUNSCH, null); return w === null ? tonSet.size >= 20 : !!w; }; // 20: wer vor dieser Änderung schon geladen hat
let speichert = null, nochmal = 0;
async function speichereAlle(selbst){
  if (speichert) { if (!selbst) { speichert.halt = true; merke(LADEWUNSCH, 0); } return; }
  const l = alleDateien().filter(t => !tonSet.has(t.id)), n = alleDateien().length; if (!speicherGeht() || !l.length) return;
  if (!selbst) merke(LADEWUNSCH, 1);
  const S = speichert = {halt: false}; TON().askPersist(); TON().bleibWach(true); if (seiteDa()) window.neuZeichnen();
  let i = 0, schlecht = 0, platz = false;
  await Promise.all([0, 1, 2, 3].map(async () => { while (i < l.length && !S.halt) { const t = l[i++];
    for (let v = 1; !S.halt; v++) try { await holeTon(t.id, true); break; } catch (e) { if (e.message === "voll") { platz = S.halt = true; schlecht++; } else if (v === 3 || navigator.onLine === false) { schlecht++; break; } else await new Promise(r => setTimeout(r, 800 * v)); }
    document.querySelectorAll("[data-u-balken]").forEach(b => { b.style.width = 100 * tonSet.size / n + "%"; }); document.querySelectorAll("[data-u-zahl]").forEach(b => { b.textContent = `${tonSet.size} von ${n} geladen`; }); } }));
  speichert = null; TON().bleibWach(false); if (seiteDa()) window.neuZeichnen();
  if (platz) { if (!selbst) TON().toast("Dein Gerät hat keinen Platz mehr."); return; }
  if (S.halt) { TON().toast("Angehalten. Was schon da ist, bleibt."); return; }
  if (schlecht) { clearTimeout(nochmal); nochmal = setTimeout(ladeWeiter, 15000); if (!selbst) TON().toast("Kein Internet. Die App lädt später von selbst weiter."); return; }
  TON().toast("Fertig. Alle Erklärungen gehen jetzt ohne Internet.");
}
const seiteDa = () => !!document.querySelector(".u-laden");
function ladeWeiter(){ if (D && offen() && !speichert && willLaden() && navigator.onLine !== false && document.visibilityState === "visible") speichereAlle(true); }
addEventListener("online", ladeWeiter); document.addEventListener("visibilitychange", () => { if (speichert && document.visibilityState === "visible") TON().bleibWach(true); ladeWeiter(); });

/* ───────── Text ───────── */
const AR = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]+(?:[\s\u00a0،]+[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]+)*/g;
const fmt = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(AR, m => `<span class="ar-i" lang="ar" dir="rtl">${m}</span>`);
const sureName = s => window.SUREN.find(x => x.n === s).name;
function verse(k){ const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(k); return {s: +m[1], von: +m[2], bis: +(m[3] || m[2]), v: window.SURATEXT[m[1]].slice(m[2] - 1, m[3] || m[2])}; }
const versKnopf = (s, v) => TON().AUDIO_OK ? `<button type="button" class="satz-ton" data-play-v="${s}:${v}" aria-label="Vers anhören">${I("spielen")}</button>` : "";
// Zeigt die Stelle im Vers. Lange Verse werden auf die Wörter rundherum gekürzt. Mit z = [von, bis] in ms spielt der Knopf nur die markierten Wörter.
function stelleHtml({k, w, z}){
  const {s, von, v} = verse(k), a = v[0].a; let innen = esc(a);
  if (w) {
    const p = a.indexOf(w), l = a.slice(0, p), r = a.slice(p + w.length);
    const kurz = (t, ende) => { const x = t.split(" "), z = w => /^[\u06D6-\u06ED]+$/.test(w); if (x.length <= 6) return t; const y = ende ? x.slice(0, 5) : x.slice(-5); while (z(y[ende ? y.length - 1 : 0])) ende ? y.pop() : y.shift(); return ende ? y.join(" ") + " …" : "… " + y.join(" "); };
    innen = `${esc(kurz(l, false))}<mark>${esc(w)}</mark>${esc(kurz(r, true))}`;
  }
  return `<div class="u-stelle"><p class="ar" lang="ar">${innen}</p><div class="u-stelle-fuss">${z && TON().AUDIO_OK ? `<button type="button" class="satz-ton" data-play-w="${s}:${von}:${z[0]}:${z[1]}" aria-label="Markierte Wörter anhören">${I("spielen")}</button>` : versKnopf(s, von)}<span>${esc(sureName(s))} ${s}:${von}</span>${z && a !== w && TON().AUDIO_OK ? `<button type="button" class="u-ganz" data-play-v="${s}:${von}">Ganzer Vers</button>` : ""}</div></div>`;
}
const liste = (art, x) => `<${art} class="u-liste">${x.map(y => `<li>${fmt(y)}</li>`).join("")}</${art}>`;
const BLOCK = {
  p: x => `<p>${fmt(x)}</p>`, h: x => `<h2>${fmt(x)}</h2>`, liste: x => liste("ul", x), nr: x => liste("ol", x),
  begriff: x => `<dl class="begriffe u-begriffe">${x.map(b => `<div><dt><span>${fmt(b.de)}</span>${b.ar ? `<span class="ar" lang="ar">${esc(b.ar)}</span>` : ""}</dt><dd>${fmt(b.erkl)}</dd></div>`).join("")}</dl>`,
  vers: (k, b) => { const {s, von, bis, v} = verse(k); return `<figure class="u-vers"><p class="ar" lang="ar">${v.map(x => esc(x.a)).join(" ۝ ")}</p><figcaption>„${v.map(x => esc(x.d)).join(" ")}“<span class="u-stelle-fuss">${v.length === 1 ? versKnopf(s, von) : ""}<cite>${esc(sureName(s))} ${s}:${von}${bis > von ? "–" + bis : ""}</cite></span></figcaption>${b.dazu ? `<p class="u-dazu">${fmt(b.dazu)}</p>` : ""}</figure>`; },
  beispiel: x => `<div class="u-bsp">${x.k ? stelleHtml(x) : `<p class="ar" lang="ar">${esc(x.ar)}</p>`}<p>${fmt(x.erkl)}</p></div>`,
  hadith: x => `<blockquote class="zitat"><p>${fmt(x.t)}</p><cite>${fmt(x.q)}</cite></blockquote>`,
  tabelle: x => `<div class="u-tabelle"><table><thead><tr>${x.kopf.map(y => `<th>${fmt(y)}</th>`).join("")}</tr></thead><tbody>${x.zeilen.map(z => `<tr>${z.map(y => `<td>${fmt(y)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,
  hinweis: x => `<p class="u-hinweis">${fmt(x)}</p>`,
  hanafi: x => `<div class="hanafibox"><h3>Nach hanafitischer Schule</h3><p>${fmt(x)}</p></div>`,
  alltag: x => `<div class="u-alltag"><h3>Beispiel aus dem Unterricht</h3><p>${fmt(x)}</p></div>`,
};
// Erklärung in Bildern: Platzhalter, bilder.js füllt ihn in bind(). Steht sie an erster Stelle, kommt sie noch vor die Aufnahmen.
const bildPlatz = i => `<section class="eb" data-eb="${i}"></section>`;
const block = (b, i) => { if (b.bild) return i ? bildPlatz(i) : ""; const k = Object.keys(BLOCK).find(x => x in b); return k ? BLOCK[k](b[k], b) : ""; };

/* ───────── Seiten ───────── */
const leiste = (titel, ziel, rechts) => `<div class="leiste"><button type="button" class="rund" data-zurueck="${ziel}" aria-label="Zurück">${I("zurueck")}</button><span class="leiste-titel">${esc(titel)}</span>${rechts || ""}</div>`;
const balken = (n, von, text) => `<div class="progress" role="img" aria-label="${text}"><div style="width:${100 * n / Math.max(1, von)}%"></div></div>`;
const minuten = n => Math.max(1, Math.round(n / 4));
function viewStart(){
  const heute = faellig(), w = weiterMit(), ton = alleDateien(), da = ton.filter(t => tonSet.has(t.id)).length;
  const lernen = w ? `<p class="z-klein">${esc(w.fach.titel)} · Lektion ${w.nr}</p><h2>${esc(w.titel)}</h2><button type="button" class="audio-btn${heute.length ? " ghost" : ""}" data-geh="lektion-${w.id}">Lektion öffnen</button>` : "";
  return `<div class="view"><h1>Unterricht</h1>
    ${heute.length ? `<section class="jetzt-lernen"><p class="z-klein">Heute wiederholen</p><h2>${heute.length === 1 ? "1 Frage" : `${heute.length} Fragen`}</h2><p class="audio-note">${heute.length > RUNDE ? `In Runden zu ${RUNDE} Fragen, je etwa ${minuten(RUNDE)} Minuten` : `Etwa ${minuten(heute.length)} ${minuten(heute.length) === 1 ? "Minute" : "Minuten"}`}</p><button type="button" class="audio-btn" data-u-heute>Los</button></section>` : ""}
    ${w ? `<section class="jetzt-lernen${heute.length ? " leiser" : ""}">${lernen}</section>` : `<p class="lead">Māschāʾ Allāh, du hast alle Lektionen geschafft. Jetzt nur noch wiederholen.</p>`}
    <h2>Fächer</h2><div class="l-liste">${D.faecher.map(F => { const s = stand(F), t = lies("kik-u-termin", {})[F.fach], b = t ? tageBis(t) : -1; return `<button type="button" class="l-zeile" data-geh="unterricht-${F.fach}"><span class="l-text"><span class="l-name">${esc(F.titel)}</span><span class="l-unter">${s.n} von ${s.von} Lektionen${b >= 0 ? ` · Prüfung ${b === 0 ? "heute" : b === 1 ? "morgen" : `in ${b} Tagen`}` : ""}</span>${balken(s.n, s.von, `${s.n} von ${s.von}`)}</span>${I("weiter")}</button>`; }).join("")}</div>
    ${speicherGeht() && ton.length ? `<section class="u-laden">${da === ton.length ? `<p class="off-status">${I("haken")}Alle Erklärungen sind auf dem Gerät</p>` : `<h2>Erklärungen ohne Internet</h2><div class="progress"><div data-u-balken style="width:${100 * da / ton.length}%"></div></div><p class="audio-note" data-u-zahl>${speichert ? `${da} von ${ton.length} geladen` : willLaden() ? `${da} von ${ton.length} geladen. Der Rest lädt von selbst weiter, sobald Internet da ist.` : da ? `${da} von ${ton.length} geladen` : "Einmal im WLAN antippen, dann gehen alle Aufnahmen auch offline."}</p><button type="button" class="audio-btn ghost" data-u-laden>${speichert ? "Anhalten" : `${I("laden")}${willLaden() ? "Jetzt laden" : `${da ? "Rest" : "Alle"} laden (≈ ${Math.max(1, Math.round(ton.reduce((a, t) => a + (tonSet.has(t.id) ? 0 : t.kb), 0) / 1000))} MB)`}`}</button>`}</section>` : ""}
    <button type="button" class="textknopf" data-u-sperren>Auf diesem Gerät sperren</button></div>`;
}
function viewFach(F){
  const s = stand(F), h = faellig(F), p = lies("kik-u-pruefung", {})[F.fach], t = lies("kik-u-termin", {})[F.fach], f = new Set(fertig()), b = t ? tageBis(t) : -1, ton = alleTon(F), rest = s.von - s.n;
  const plan = b > 0 && rest ? `Noch ${rest} ${rest === 1 ? "Lektion" : "Lektionen"} in ${b} ${b === 1 ? "Tag" : "Tagen"}. ${rest > b ? `Mach ${Math.ceil(rest / b)} am Tag.` : rest === b ? "Mach eine am Tag." : `Eine alle ${Math.floor(b / rest) === 1 ? "ein bis zwei" : Math.floor(b / rest)} Tage reicht.`}` : b > 0 ? "Alle Lektionen geschafft. Mach jetzt Probeprüfungen." : b === 0 ? "Heute ist Prüfung. Möge Allah es dir leicht machen." : "";
  return `<div class="view">${leiste("Unterricht", "unterricht")}<h1>${esc(F.titel)}</h1><p class="lead">${fmt(F.kurz)}</p>
    ${balken(s.n, s.von, `${s.n} von ${s.von} Lektionen`)}<p class="audio-note">${s.n} von ${s.von} Lektionen${plan ? `<br>${plan}` : ""}</p>
    <div class="u-knoepfe">${s.naechste ? `<button type="button" class="audio-btn" data-geh="lektion-${s.naechste.id}">${s.n ? "Weiter mit" : "Anfangen mit"} „${esc(s.naechste.titel)}“</button>` : ""}
      ${h.length ? `<button type="button" class="audio-btn ghost" data-u-heute="${F.fach}">${h.length === 1 ? "1 Frage" : `${h.length} Fragen`} wiederholen</button>` : ""}
      <button type="button" class="audio-btn ghost" data-u-pruefung="${F.fach}">Probeprüfung${p ? ` · zuletzt ${Math.round(100 * p.richtig / p.von)} %` : ""}</button></div>
    ${F.kapitel.map(k => `<h2>${esc(k.titel)}</h2><div class="l-liste">${k.lektionen.map(l => `<button type="button" class="l-zeile${f.has(l.id) ? " fertig" : ""}" data-geh="lektion-${l.id}"><span class="l-nr">${f.has(l.id) ? I("haken") : l.nr}</span><span class="l-text"><span class="l-name">${esc(l.titel)}</span>${l.ton.length ? `<span class="l-unter">Mit Erklärung zum Hören, ${dauer(l.ton.reduce((a, x) => a + x.sek, 0))} Min.</span>` : ""}</span>${I("weiter")}</button>`).join("")}</div>`).join("")}
    <h2>Mehr zu diesem Fach</h2><div class="l-liste">
      <button type="button" class="l-zeile" data-geh="unterricht-${F.fach}-begriffe"><span class="l-text"><span class="l-name">Begriffe nachschlagen</span></span>${I("weiter")}</button>
      ${ton.length ? `<button type="button" class="l-zeile" data-u-alles="${F.fach}"><span class="l-text"><span class="l-name">Alle Erklärungen nacheinander hören</span><span class="l-unter">${Math.round(ton.reduce((a, x) => a + x.sek, 0) / 60)} Minuten, zum Beispiel unterwegs</span></span>${I("spielen")}</button>` : ""}</div>
    <label class="feld">Wann ist die Prüfung?<input type="date" id="u-termin" min="${tag(0)}" value="${t || ""}"></label></div>`;
}
function begriffe(F, q){
  const g = new Map(); F.lektionen.forEach(l => l.text.forEach(b => (b.begriff || []).forEach(x => { if (!g.has(x.de)) g.set(x.de, {...x, l}); })));
  const t = [...g.values()].filter(x => !q || `${x.de} ${x.erkl} ${x.ar || ""}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.de.localeCompare(b.de, "de"));
  return t.length ? BLOCK.begriff(t) : `<p class="lead">Kein Begriff gefunden.</p>`;
}
const viewBegriffe = F => `<div class="view lesen">${leiste(F.titel, "unterricht-" + F.fach)}<h1>Begriffe</h1><label class="suche">${I("suche")}<input type="search" id="u-q" placeholder="Begriff suchen" aria-label="Begriff suchen"></label><div id="u-begriffe">${begriffe(F, "")}</div></div>`;
function tonKarte(t){
  return `<div class="u-ton" data-u-ton="${t.id}"><button type="button" class="satz-ton" data-u-spiel="${t.id}" aria-label="${esc(t.titel)} anhören">${I("spielen")}</button><div><span class="l-name">${esc(t.titel)}</span><span class="l-unter"><span class="u-zeit"></span>${dauer(t.sek)} Min.</span><input type="range" min="0" max="1000" value="0" aria-label="Stelle in der Aufnahme" disabled></div></div>`;
}
function viewLektion(l){
  const F = l.fach, vor = F.lektionen[l.nr - 2], nach = F.lektionen[l.nr], f = istFertig(l.id), n = l.karten.length + l.uebungen.length;
  return `<div class="view lesen u-lektion">${leiste(F.titel, "unterricht-" + F.fach, `<button type="button" class="leiste-knopf" data-u-ueben="${l.id}">Üben</button>`)}
    <p class="z-klein">Lektion ${l.nr} von ${F.lektionen.length}${f ? " · geübt" : ""}</p><h1>${esc(l.titel)}</h1><p class="lead">${fmt(l.kurz)}</p>
    ${l.text[0].bild ? bildPlatz(0) : ""}
    ${l.ton.length ? `<section class="u-toene"><h3>${l.ton.length > 1 ? "Erklärungen" : "Erklärung"} aus dem Unterricht</h3>${l.ton.map(tonKarte).join("")}</section>` : ""}
    <div class="u-text">${l.text.map(block).join("")}</div>
    <section class="u-merke"><h3>Das musst du wissen</h3>${liste("ul", l.merke)}</section>
    <p class="audio-note">Quelle: ${fmt(l.quelle)}</p>
    <div class="fertig-leiste"><p>${f ? "Du hast diese Lektion schon geübt." : "Alles gelesen? Dann frag dich jetzt selbst ab."}</p><button type="button" class="audio-btn" data-u-ueben="${l.id}">${f ? "Noch einmal üben" : "Üben"} (${n} Fragen)</button></div>
    <div class="blaettern">${vor ? `<button type="button" data-geh="lektion-${vor.id}">${I("zurueck")}${esc(vor.titel)}</button>` : "<span></span>"}${nach ? `<button type="button" data-geh="lektion-${nach.id}">${esc(nach.titel)}${I("weiter")}</button>` : "<span></span>"}</div></div>`;
}

/* ───────── Üben: eine Frage pro Bildschirm ───────── */
let sitzung = null; // {art, titel, zurueck, reihe, i, n, antworten: Map id→gleich beim ersten Mal gewusst, zustand}
const mische = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const SCHWER = {karte: 0, stimmt: 1, wahl: 2, luecke: 3, paare: 4, ordnen: 5, offen: 6};
function starte(art, ids, titel, zurueck, mehr){
  if (!ids.length) return;
  TON().stop(); sitzung = {art, titel, zurueck, reihe: ids, i: 0, n: ids.length, antworten: new Map(), z: null, ...mehr}; window.geh("unterricht-ueben");
}
function uebeLektion(l){
  const u = [...l.uebungen].sort((a, b) => SCHWER[a.t] - SCHWER[b.t]);
  starte("lektion", [...l.karten, ...u].map(x => x.id), l.titel, "lektion-" + l.id, {lektion: l.id});
}
function wiederhole(F){ starte("heute", mische(faellig(F).slice(0, RUNDE)), "Wiederholen", F ? "unterricht-" + F.fach : "unterricht", {fach: F ? F.fach : null}); }
// Quer durch alle Kapitel, höchstens ein Drittel offene Fragen
function pruefe(F){
  const je = F.kapitel.map(k => mische(k.lektionen.flatMap(l => l.uebungen))), aus = []; let offeneZahl = 0;
  while (aus.length < RUNDE && je.some(x => x.length)) for (const x of je) { if (aus.length >= RUNDE) break; let u = x.pop(); while (u && u.t === "offen" && offeneZahl >= RUNDE / 3) u = x.pop(); if (u) { if (u.t === "offen") offeneZahl++; aus.push(u.id); } }
  starte("pruefung", mische(aus), `Probeprüfung ${F.titel}`, "unterricht-" + F.fach, {fach: F.fach});
}
function zustand(u){
  if (sitzung.z && sitzung.z.id === u.id) return sitzung.z;
  const z = {id: u.id, fertig: false, gut: true};
  if (u.o && u.t !== "ordnen") z.o = mische(u.o.map((_, i) => i));
  if (u.t === "ordnen") { do z.o = mische(u.o.map((_, i) => i)); while (z.o.every((x, i) => x === i)); z.dran = 0; }
  if (u.t === "paare") { z.o = mische(u.p.map((_, i) => i)); z.dran = 0; }
  return sitzung.z = z;
}
function viewUeben(){
  const S = sitzung, kopf = (n, t) => `<div class="ueb-kopf"><button type="button" class="rund" data-u-zu aria-label="Schließen">${I("schliessen")}</button>${balken(n, S.n, `${n} von ${S.n}`)}<span class="ueb-nr">${t}</span></div>`;
  if (S.i >= S.reihe.length) return viewErgebnis(kopf);
  const u = fragen.get(S.reihe[S.i]), z = zustand(u), frei = u.t === "karte" || u.t === "offen", stumm = S.art === "pruefung";
  let mitte = "";
  if (u.t === "wahl" || u.t === "luecke") mitte = `<div class="u-antworten">${z.o.map(i => `<button type="button" data-u-wahl="${i}"${z.fertig ? ` disabled class="${stumm ? (i === z.wahl ? "gewaehlt" : "") : i === u.r ? "richtig" : i === z.wahl ? "daneben" : ""}"` : ""}>${fmt(u.o[i])}</button>`).join("")}</div>`;
  else if (u.t === "stimmt") mitte = `<div class="u-antworten u-zwei">${[[true, "Stimmt"], [false, "Stimmt nicht"]].map(([w, t]) => `<button type="button" data-u-stimmt="${w}"${z.fertig ? ` disabled class="${stumm ? (w === z.wahl ? "gewaehlt" : "") : w === u.r ? "richtig" : w === z.wahl ? "daneben" : ""}"` : ""}>${t}</button>`).join("")}</div>`;
  else if (u.t === "ordnen") mitte = `<ol class="u-ziel">${u.o.slice(0, z.dran).map(x => `<li>${fmt(x)}</li>`).join("")}</ol><div class="u-antworten">${z.o.filter(i => i >= z.dran).map(i => `<button type="button" data-u-ordne="${i}">${fmt(u.o[i])}</button>`).join("")}</div>`;
  else if (u.t === "paare") mitte = `<div class="u-paare">${u.p.slice(0, z.dran).map(p => `<p><b>${fmt(p[0])}</b><span>${fmt(p[1])}</span></p>`).join("")}${z.dran < u.p.length ? `<p class="dran"><b>${fmt(u.p[z.dran][0])}</b><span>Was passt dazu?</span></p>` : ""}</div><div class="u-antworten">${z.o.filter(i => i >= z.dran).map(i => `<button type="button" data-u-paar="${i}">${fmt(u.p[i][1])}</button>`).join("")}</div>`;
  const loesung = frei ? `<div class="u-loesung"${z.offen ? "" : " hidden"}><p>${fmt(u.a).replace(/\n/g, "<br>")}</p>${u.e ? `<p class="lead">${fmt(u.e)}</p>` : ""}</div>` : z.fertig && !stumm ? `<div class="u-loesung ${z.gut ? "gut" : "schlecht"}"><p><b>${z.gut ? "Richtig." : u.t === "ordnen" || u.t === "paare" ? "Nicht ganz." : "Leider nicht."}</b> ${fmt(u.e)}</p></div>` : "";
  const fuss = frei ? (z.offen ? `<button type="button" class="audio-btn ghost" data-u-note="0">Nicht gewusst</button><button type="button" class="audio-btn" data-u-note="1">Gewusst</button>` : `<button type="button" class="audio-btn" data-u-zeigen>Antwort zeigen</button>`)
    : z.fertig ? `${!stumm && !z.gut ? `<button type="button" class="audio-btn ghost" data-geh="lektion-${u.l.id}">Nachlesen</button>` : ""}<button type="button" class="audio-btn" data-u-weiter>Weiter</button>` : "";
  return `<div class="view uebung u-uebung">${kopf(Math.min(S.antworten.size, S.n), S.i < S.n ? `${S.i + 1} von ${S.n}` : "Nochmal")}
    <div class="ueb-mitte"><p class="u-woher">${esc(S.art === "lektion" ? (u.t === "karte" ? "Aus dem Kopf" : "Aufgabe") : `${u.l.fach.titel} · ${u.l.titel}`)}</p>
      <div class="u-frage"><h1>${fmt(u.f).replace("___", '<span class="u-leer"></span>')}</h1>${u.bsp ? stelleHtml(u.bsp) : ""}${frei && !z.offen ? `<p class="ueb-tipp">Sag die Antwort laut, dann vergleiche.</p>` : ""}${mitte}${loesung}</div></div>
    <div class="ueb-fuss">${fuss}</div></div>`;
}
function viewErgebnis(kopf){
  const S = sitzung, r = [...S.antworten.values()].filter(Boolean).length, falsch = [...S.antworten].filter(x => !x[1]).map(x => fragen.get(x[0])), p = Math.round(100 * r / S.n), noch = S.art === "heute" ? faellig(S.fach ? D.faecher.find(x => x.fach === S.fach) : null).length : 0;
  const l = S.lektion && lektionen.get(S.lektion), nach = l && l.fach.lektionen[l.nr];
  const loesung = u => u.t === "wahl" || u.t === "luecke" ? u.o[u.r] : u.t === "stimmt" ? (u.r ? "Stimmt." : "Stimmt nicht.") : u.t === "ordnen" ? u.o.map((x, i) => `${i + 1}. ${x}`).join(" ") : u.t === "paare" ? u.p.map(x => `${x[0]}: ${x[1]}`).join(" · ") : u.a;
  return `<div class="view uebung u-uebung u-ergebnis">${kopf(S.n, "Fertig")}<div class="ueb-mitte"><div class="u-frage">
      <h1>${S.art === "pruefung" ? `${p} %` : S.art === "lektion" ? "Lektion geschafft" : "Runde geschafft"}</h1><p class="lead">${r} von ${S.n} gleich gewusst.${S.art === "pruefung" ? (p >= 85 ? " Stark, du bist gut vorbereitet." : p >= 60 ? " Gute Grundlage. Lies die Lücken noch einmal nach." : " Geh die Lektionen unten noch einmal durch.") : falsch.length ? " Den Rest frage ich morgen noch einmal ab." : " Māschāʾ Allāh."}</p>
      ${falsch.length ? `<h2>Das sitzt noch nicht</h2><div class="u-falsch">${falsch.map(u => `<div>${u.bsp ? stelleHtml(u.bsp) : ""}<p><b>${fmt(u.f).replace("___", "…")}</b></p><p>${fmt(loesung(u))}</p>${u.e ? `<p class="lead">${fmt(u.e)}</p>` : ""}<button type="button" class="textknopf" data-geh="lektion-${u.l.id}">${esc(u.l.titel)} nachlesen</button></div>`).join("")}</div>` : ""}</div></div>
    <div class="ueb-fuss">${noch ? `<button type="button" class="audio-btn ghost" data-u-zu>Schluss</button><button type="button" class="audio-btn" data-u-runde>Noch ${Math.min(noch, RUNDE)} Fragen</button>` : nach ? `<button type="button" class="audio-btn ghost" data-u-zu>Schluss</button><button type="button" class="audio-btn" data-u-naechste="${nach.id}">Nächste Lektion</button>` : `<button type="button" class="audio-btn" data-u-zu>Fertig</button>`}</div></div>`;
}
function abschluss(){
  const S = sitzung; if (S.zu) return; S.zu = true;
  if (S.art === "lektion" && !istFertig(S.lektion)) merke("kik-u-fertig", [...fertig(), S.lektion]);
  if (S.art === "pruefung") { const p = lies("kik-u-pruefung", {}); p[S.fach] = {richtig: [...S.antworten.values()].filter(Boolean).length, von: S.n, am: tag(0)}; merke("kik-u-pruefung", p); }
}
function weiter(gut){
  const S = sitzung, id = S.reihe[S.i];
  if (!S.antworten.has(id)) { S.antworten.set(id, gut); if (S.art !== "pruefung" || !gut) werte(id, gut); }
  if (!gut && S.art !== "pruefung") S.reihe.push(id); // kommt am Ende noch einmal, bis sie sitzt
  S.i++; S.z = null; TON().stop(); if (S.i >= S.reihe.length) abschluss();
  window.render(); scrollTo(0, 0);
}
function bindUeben(root){
  const S = sitzung, u = fragen.get(S.reihe[S.i]), z = S.z, neu = () => { const y = scrollY; window.render(); scrollTo(0, y); const w = document.querySelector("[data-u-weiter]"); if (w) { const l = document.querySelector(".u-loesung"); if (l) l.scrollIntoView({block: "nearest"}); } };
  const auf = (x, f) => root.querySelectorAll(`[data-u-${x}]`).forEach(b => { b.onclick = () => f(b); });
  const fehlt = b => { z.gut = false; b.classList.remove("falsch"); void b.offsetWidth; b.classList.add("falsch"); };
  auf("zu", () => { TON().stop(); const ziel = S.zurueck; sitzung = null; window.zurueck(ziel); });
  auf("runde", () => { const F = D.faecher.find(x => x.fach === S.fach); sitzung = {...S, reihe: mische(faellig(F).slice(0, RUNDE)), i: 0, antworten: new Map(), z: null, zu: false}; sitzung.n = sitzung.reihe.length; window.render(); scrollTo(0, 0); });
  auf("naechste", b => { sitzung = null; window.ersetze("lektion-" + b.dataset.uNaechste); });
  auf("zeigen", () => { z.offen = true; neu(); });
  auf("note", b => weiter(b.dataset.uNote === "1"));
  auf("weiter", () => weiter(z.gut));
  const antwort = (w, gut) => { z.wahl = w; z.fertig = true; z.gut = gut; if (S.art === "pruefung") weiter(gut); else neu(); };
  auf("wahl", b => antwort(+b.dataset.uWahl, +b.dataset.uWahl === u.r));
  auf("stimmt", b => antwort(b.dataset.uStimmt === "true", (b.dataset.uStimmt === "true") === u.r));
  const reihum = (x, n) => b => { if (+b.dataset[x] !== z.dran) { fehlt(b); return; } if (++z.dran === n) { z.fertig = true; if (S.art === "pruefung") { weiter(z.gut); return; } } neu(); };
  auf("ordne", b => reihum("uOrdne", u.o.length)(b)); auf("paar", b => reihum("uPaar", u.p.length)(b));
}

/* ───────── Navigation ───────── */
// Versteht #unterricht, #unterricht-fach, #unterricht-fach-begriffe, #lektion-kennung, #unterricht-ueben
function ziel(h){
  if (!/^(unterricht|lektion-)/.test(h) || !offen() || !moeglich()) return null;
  return {h};
}
function seite(h){
  if (h === "unterricht-ueben" && sitzung) return "ueben";
  const l = /^lektion-(.+)$/.exec(h), f = /^unterricht-([a-z]+)(-begriffe)?$/.exec(h);
  if (l && lektionen.has(l[1])) return {l: lektionen.get(l[1])};
  const F = f && D.faecher.find(x => x.fach === f[1]); return F ? {F, b: !!f[2]} : "start";
}
const ueben = u => !!(u && D && seite(u.h) === "ueben");
function view(u){
  if (!D) { lade(); return `<div class="view"><h1>Unterricht</h1><p class="lead">${fehler ? esc(fehler) : "Wird geöffnet …"}</p>${fehler ? `<button type="button" class="audio-btn" data-geh="code">Code eingeben</button>` : ""}</div>`; }
  const s = seite(u.h); if (s === "start") return viewStart(); if (s === "ueben") return viewUeben();
  if (s.l) { merke("kik-u-letzte", s.l.id); return viewLektion(s.l); } return s.b ? viewBegriffe(s.F) : viewFach(s.F);
}
let sperrFrage = false;
function bind(root, u){
  if (!D) return; const s = seite(u.h); if (s === "ueben") { bindUeben(root); return; }
  const auf = (x, f) => root.querySelectorAll(`[data-u-${x}]`).forEach(b => { b.onclick = () => f(b); }), fach = id => D.faecher.find(x => x.fach === id);
  auf("heute", b => wiederhole(b.dataset.uHeute ? fach(b.dataset.uHeute) : null));
  auf("pruefung", b => pruefe(fach(b.dataset.uPruefung)));
  auf("ueben", b => uebeLektion(lektionen.get(b.dataset.uUeben)));
  auf("laden", () => speichereAlle());
  auf("alles", b => { const F = fach(b.dataset.uAlles); TON().spieleListe(F.lektionen.flatMap(l => l.ton.map(t => eintrag(t, l)))); });
  auf("spiel", b => { const st = TON().stand(); if (st.kennung === b.dataset.uSpiel) TON().umschalten(); else spiele(b.dataset.uSpiel); });
  auf("sperren", b => { if (!sperrFrage) { sperrFrage = true; b.textContent = "Wirklich sperren? Du brauchst danach den Code. Noch einmal tippen"; setTimeout(() => { sperrFrage = false; if (b.isConnected) b.textContent = "Auf diesem Gerät sperren"; }, 5000); return; } sperrFrage = false; sperre(); window.geh("start"); });
  root.querySelectorAll(".u-ton input").forEach(r => { r.oninput = () => TON().springe(r.value / 1000); });
  const t = root.querySelector("#u-termin"); if (t) t.onchange = () => { const x = lies("kik-u-termin", {}); if (t.value) x[s.F.fach] = t.value; else delete x[s.F.fach]; merke("kik-u-termin", x); window.neuZeichnen(); };
  const q = root.querySelector("#u-q"); if (q) q.oninput = () => { root.querySelector("#u-begriffe").innerHTML = begriffe(s.F, q.value); };
  root.querySelectorAll("[data-eb]").forEach(e => {
    const F = s.l.fach, x = s.l.text[+e.dataset.eb].bild, datei = n => F.toene[n];
    try { window.KIK_BILD.starte(e, {titel: x.titel, teile: x.teile.map(k => ({schluessel: k, ...F.bilder[k]})), woerter: F.woerter, hole: n => holeTon(datei(n).id, false, datei(n).art)}); } catch (err) { e.remove(); } // der Text der Lektion bleibt immer lesbar
  });
  zeigeTon();
}
function zeigeTon(){
  const st = window.KIK_AUDIO.stand();
  document.querySelectorAll("[data-u-ton]").forEach(x => {
    const an = st.kennung === x.dataset.uTon, r = x.querySelector("input"), b = x.querySelector("button");
    x.classList.toggle("spielt", an); b.innerHTML = an && st.laedt ? '<span class="dreher"></span>' : I(an && st.spielt ? "pause" : "spielen"); r.disabled = !an || st.laedt;
    if (an && st.dauer) { if (document.activeElement !== r || st.spielt) r.value = 1000 * st.zeit / st.dauer; r.style.setProperty("--p", 100 * st.zeit / st.dauer + "%"); x.querySelector(".u-zeit").textContent = dauer(st.zeit) + " von "; }
    else { r.value = 0; r.style.setProperty("--p", "0%"); x.querySelector(".u-zeit").textContent = ""; }
  });
}
addEventListener("kik-ton", zeigeTon);
function startZeile(){
  if (!offen() || !moeglich()) return null; if (!D) { lade(); return {klein: "Unterricht", gross: "Weiterlernen", ziel: "unterricht"}; }
  const h = faellig().length, w = weiterMit();
  return h ? {klein: "Unterricht", gross: h === 1 ? "1 Frage wiederholen" : `${h} Fragen wiederholen`, unter: "Heute dran", ziel: "unterricht"} : w ? {klein: "Unterricht", gross: w.titel, unter: `${w.fach.titel} · Lektion ${w.nr}`, ziel: "lektion-" + w.id} : {klein: "Unterricht", gross: "Alles geschafft", unter: "Heute nichts zu wiederholen", ziel: "unterricht"};
}
const viewCode = () => `<div class="view lesen">${leiste("Mehr", "mehr")}<h1>Code eingeben</h1><p class="lead">Schaltet deinen eigenen Bereich auf diesem Gerät frei. Nur einmal nötig. Bietet dein Gerät an, den Code zu sichern, sag Ja.</p>
  <form id="u-code"><input type="text" class="nur-vorlesen" name="username" autocomplete="username" value="Tadabbur" tabindex="-1" aria-hidden="true" readonly><label class="feld">Code<input type="password" id="u-code-feld" name="password" autocomplete="current-password" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="200"></label><button type="submit" class="audio-btn">Freischalten</button></form></div>`;
function bindCode(root){
  const f = root.querySelector("#u-code"); if (!f) return;
  f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector("button"), i = f.querySelector("#u-code-feld"); b.disabled = true; b.textContent = "Moment …"; if (/frei-|^[\d\s-]+$/.test(i.value.trim())) { // Code oder Link der Duʿā im falschen Feld: trotzdem öffnen
      await TON().schalteFrei("ve11", i.value, f); if (TON().hatSchluessel("ve11")) window.ersetze("dua-ve11"); else { b.disabled = false; b.textContent = "Freischalten"; } return; }
    const m = await oeffne(i.value); if (m) { b.disabled = false; b.textContent = "Freischalten"; TON().toast(m); return; } window.ersetze("unterricht"); };
}

/* ───────── Sicherung ───────── */
const MITNEHMEN = ["kik-u-karten", "kik-u-fertig", "kik-u-pruefung", "kik-u-termin", "kik-u-letzte"];
function einspielen(d){
  const kid = x => typeof x === "string" && /^[a-z]{2}-[a-z0-9-]+$/.test(x), datum = x => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x), obj = x => x && typeof x === "object" && !Array.isArray(x) ? x : {};
  if (Array.isArray(d["kik-u-fertig"])) merke("kik-u-fertig", [...new Set([...fertig(), ...d["kik-u-fertig"].filter(kid)])]);
  const k = lies("kik-u-karten", {}), n = obj(d["kik-u-karten"]);
  Object.keys(n).filter(kid).forEach(id => { const x = n[id]; if (Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 0 && x[0] < TAGE.length && datum(x[1]) && (!k[id] || x[1] > k[id][1])) k[id] = [x[0], x[1], x[2] ? 1 : 0]; });
  if (Object.keys(n).length) merke("kik-u-karten", k);
  const t = {...obj(d["kik-u-termin"])}; Object.keys(t).forEach(x => { if (!/^[a-z]+$/.test(x) || !datum(t[x])) delete t[x]; }); if (Object.keys(t).length) merke("kik-u-termin", {...t, ...lies("kik-u-termin", {})});
  const p = {...obj(d["kik-u-pruefung"])}; Object.keys(p).forEach(x => { const y = p[x]; if (!/^[a-z]+$/.test(x) || !y || !Number.isInteger(y.richtig) || !(y.von > 0)) delete p[x]; else p[x] = {richtig: y.richtig, von: +y.von, am: datum(y.am) ? y.am : ""}; }); if (Object.keys(p).length) merke("kik-u-pruefung", {...p, ...lies("kik-u-pruefung", {})});
  if (kid(d["kik-u-letzte"]) && !lies("kik-u-letzte", null)) merke("kik-u-letzte", d["kik-u-letzte"]);
}

window.KIK_UNTERRICHT = {offen: () => offen() && moeglich(), moeglich, lade, ziel, ueben, view, bind, startZeile, viewCode, bindCode, oeffne, MITNEHMEN, einspielen};
})();
