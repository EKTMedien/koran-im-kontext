// Rezitation Vers für Vers (Mishary Alafasy, everyayah.com), Duʿā-Aufnahmen (Ḥiṣn al-Muslim, hisnmuslim.com)
// und Offline-Speicher. Auf claude.ai blockiert die Plattform fremdes Audio – dort führen die Knöpfe in die Web-App.
(function(){
"use strict";
const RECITER_NAME = "Mishary Alafasy";
const PAGES_URL = "https://ektmedien.github.io/koran-im-kontext/";
const BASE = "https://everyayah.com/data/Alafasy_64kbps/";
const HISN_BASE = "https://www.hisnmuslim.com/audio/ar/";
const CACHE = "kik-audio-alafasy64-v1";
const BYTES_PER_CHAR = 1207;
const DUA_MB = 80;
const host = location.hostname;
const APP = location.protocol === "tadabbur:"; // echte iPhone-App, siehe ios/
const AUDIO_OK = APP || location.protocol === "file:" || host === "localhost" || host === "127.0.0.1" || host.endsWith("github.io");
const OFFLINE_OK = AUDIO_OK && (APP || location.protocol.startsWith("http")) && "caches" in window;

const pad = n => String(n).padStart(3, "0");
const urlFor = (s, v) => BASE + pad(s) + pad(v) + ".mp3";
const hisnUrl = id => HISN_BASE + id + ".mp3";
const itemUrl = it => it.url || urlFor(it.s, it.v);
const quranCom = (s, v) => "https://quran.com/" + s + (v ? "/" + v : "");
const sure = s => window.SUREN.find(x => x.n === s) || {v: 0, name: "Sure " + s};
const I = n => window.ICON ? window.ICON(n) : "";
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

function suraUrls(s){
  const out = [];
  if (s !== 1 && s !== 9) out.push(urlFor(1, 1));
  for (let v = 1; v <= sure(s).v; v++) out.push(urlFor(s, v));
  return out;
}
function koranUrls(){ const all = []; for (let s = 1; s <= 114; s++) all.push(...suraUrls(s)); return [...new Set(all)]; }
function parseRef(ref){
  const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(ref || ""); if (!m) return null;
  return {s: +m[1], a: +m[2], b: +(m[3] || m[2])};
}
function duaUrls(){
  const out = [];
  ((window.DUAS || {}).kategorien || []).forEach(k => k.items.forEach(d => {
    if (d.hisn) out.push(hisnUrl(d.hisn));
    const r = parseRef(d.ref); if (r) for (let v = r.a; v <= r.b; v++) out.push(urlFor(r.s, v));
  }));
  return [...new Set(out)];
}
function suraMB(s){
  const t = (window.SURATEXT || {})[s];
  if (!t) return 0;
  return t.reduce((a, v) => a + v.a.length, 0) * BYTES_PER_CHAR / 1e6;
}
function koranMB(){ let t = 0; for (let s = 1; s <= 114; s++) t += suraMB(s); return t; }
function fmtMB(mb){ return mb >= 1000 ? (mb/1000).toFixed(1).replace(".", ",") + " GB" : (mb < 1 ? "<1" : Math.round(mb)) + " MB"; }

/* ───────── Cache-Status ───────── */
const EIGEN = "kik-eigene-ton-v1"; // selbst geladene Aufnahmen, bleiben nur auf diesem Gerät
let cachedSet = new Set(), eigenSet = new Set();
let cacheLoaded = false, eigenGeladen = !OFFLINE_OK;
// Eigene Aufnahmen zuerst und für sich: Die Liste des ganzen Korans kann auf dem Handy Sekunden dauern oder fehlschlagen
const eigenLaden = OFFLINE_OK ? caches.open(EIGEN).then(c => c.keys()).then(k => { k.forEach(r => eigenSet.add(r.url.split("/").pop())); }).catch(() => {}).then(() => { eigenGeladen = true; }) : Promise.resolve();
async function loadCached(){
  if (!OFFLINE_OK) { cacheLoaded = true; return cachedSet; }
  await eigenLaden;
  try {
    const c = await caches.open(CACHE);
    cachedSet = new Set((await c.keys()).map(r => r.url));
  } catch (e) { cachedSet = new Set(); }
  cacheLoaded = true;
  return cachedSet;
}
function suraSaved(s){ return suraUrls(s).every(u => cachedSet.has(u)); }
function savedSuraCount(){ let n = 0; for (let s = 1; s <= 114; s++) if (suraSaved(s)) n++; return n; }
function savedCount(urls){ return urls.filter(u => cachedSet.has(u)).length; }

/* ───────── Player ───────── */
const audio = new Audio();
audio.preload = "auto";
let queue = [], qi = -1, blobUrl = null, repeatOne = false, playing = false, laedt = false, lauf = 0;

/* ───────── Einzelne Sätze ─────────
   Ein Satz wird aus der Aufnahme geschnitten und als eigene kleine Datei abgespielt. So startet und endet er genau,
   und er läuft über das normale Audio-Element, das auf dem iPhone auch bei stummgeschaltetem Klingelton zu hören ist. */
// Der Zwischenspeicher nimmt nur https-Adressen an, in der iPhone-App dient deshalb die Web-Adresse als Name
let tempo = 1; try { const t = +localStorage.getItem("kik-tempo"); if ([.75, .5].includes(t)) tempo = t; } catch (e) {}
const tempoZahl = () => String(tempo).replace(".", ",") + "×", tempoText = () => `<b>${tempoZahl()}</b><span>Tempo</span>`;
// Erklärungen aus dem Unterricht haben ihr eigenes Tempo, das auch schneller geht
let rede = 1; try { const t = +localStorage.getItem("kik-u-tempo"); if ([1.25, 1.5, .75].includes(t)) rede = t; } catch (e) {}
const istRede = () => !!(queue[qi] && queue[qi].hole);
function naechstesRedeTempo(){ rede = rede === 1 ? 1.25 : rede === 1.25 ? 1.5 : rede === 1.5 ? .75 : 1; try { localStorage.setItem("kik-u-tempo", rede); } catch (e) {} setzeTempo(); updateUI(false); }
function setzeTempo(){ audio.defaultPlaybackRate = audio.playbackRate = istRede() ? rede : tempo; audio.preservesPitch = audio.webkitPreservesPitch = true; }
function naechstesTempo(){ tempo = tempo === 1 ? .75 : tempo === .75 ? .5 : 1; try { localStorage.setItem("kik-tempo", tempo); } catch (e) {} setzeTempo(); updateUI(false); }
const eigenUrl = id => new URL("eigener-ton/" + id, APP ? PAGES_URL : location.href.split("#")[0]).href;
const istEigen = d => eigenSet.has(d.id);
const hatTon = d => AUDIO_OK && !!(d.koran || istEigen(d) || d.hisn || parseRef(d.ref));
function zusammen(d, i){
  if (d.koran || d.teile.length < 2 || !hatTon(d)) return null;
  const t = !istEigen(d) || d.eigen ? d.ton : null;
  if (!t) return [0, d.teile.length - 1];
  return !d.ref || d.hisn ? (t[i].length > 2 ? [t[i][2], t[i][3]] : null) : null;
}
// Stellen [Adresse, von, bis] für den Satz i, ohne i für die ganze Duʿā
function stuecke(d, i){
  if (d.koran) { // Teile desselben Verses, die aneinander anschließen, in einem Stück abspielen
    const aus = [];
    (i === null ? d.saetze.flatMap(x => x.ton) : d.saetze[i].ton).forEach(([s, v, a, b]) => {
      const u = urlFor(s, v), l = aus[aus.length - 1];
      if (l && l[0] === u) l[2] = b ? b / 1000 : null; else aus.push([u, a / 1000, b ? b / 1000 : null, true]);
    });
    return aus;
  }
  const r = parseRef(d.ref), t = d.ton;
  if (istEigen(d)) return [d.eigen && t ? [eigenUrl(d.id), i === null ? t[0][0] : t[i][0], i === null ? t[t.length - 1][1] : t[i][1]] : [eigenUrl(d.id), 0, null]];
  if (d.hisn) return [i === null || !t ? [hisnUrl(d.hisn), 0, null] : [hisnUrl(d.hisn), t[i][0], t[i][1]]];
  const aus = [];
  if (!t) for (let v = r.a; v <= r.b; v++) aus.push([urlFor(r.s, v), 0, null]);
  else (i === null ? t.flat() : t[i]).forEach((x, k, l) => {
    if (k % 3) return;
    const u = urlFor(r.s, x), v = aus[aus.length - 1];
    if (v && v[0] === u) v[2] = l[k + 2]; else aus.push([u, l[k + 1], l[k + 2]]);
  });
  return aus;
}
const dekodiert = new Map();
async function bytes(url){
  if ("caches" in window && OFFLINE_OK) {
    const t = await (await caches.open(url.includes("/eigener-ton/") ? EIGEN : CACHE)).match(url);
    if (t) return t.arrayBuffer();
  }
  const r = await fetch(url, {mode: "cors"});
  if (!r.ok) throw new Error("HTTP " + r.status);
  if (OFFLINE_OK) try { await (await caches.open(CACHE)).put(url, r.clone()); cachedSet.add(url); } catch (e) {}
  return r.arrayBuffer();
}
async function dekodiere(ab){
  const K = window.OfflineAudioContext || window.webkitOfflineAudioContext; let k;
  try { k = new K(1, 1, 24000); } catch (e) { k = new K(1, 1, 44100); }
  const b = await new Promise((ok, nein) => { const p = k.decodeAudioData(ab, ok, nein); if (p && p.catch) p.catch(nein); });
  const mono = new Float32Array(b.length);
  for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < x.length; i++) mono[i] += x[i] / b.numberOfChannels; }
  return {rate: b.sampleRate, daten: mono};
}
function ton(url){
  if (!dekodiert.has(url)) {
    const p = bytes(url).then(dekodiere); dekodiert.set(url, p); p.catch(() => dekodiert.delete(url));
    if (dekodiert.size > 16) dekodiert.delete(dekodiert.keys().next().value);
  }
  return dekodiert.get(url);
}
function wav(teile, rate, pause){
  const n = teile.reduce((a, t) => a + t.length, 0), still = pause ? Math.round(Math.min(Math.max(n, rate), rate * 12)) : 0;
  const v = new DataView(new ArrayBuffer(44 + 2 * (n + still))), str = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + 2 * (n + still), true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, 2 * (n + still), true);
  let o = 44; const blende = Math.round(rate * .012);
  teile.forEach(t => { for (let i = 0; i < t.length; i++, o += 2) v.setInt16(o, 32767 * Math.max(-1, Math.min(1, t[i] * Math.min(1, i / blende, (t.length - 1 - i) / blende))), true); });
  return new Blob([v], {type: "audio/wav"});
}
// Zeitmarken liegen manchmal knapp neben der Wortgrenze: Schnitt an die leiseste Stelle in der Nähe legen
function leise(x, sek){
  const b = Math.round(.02 * x.rate), mitte = Math.round(sek * x.rate); let am = mitte, wert = Infinity;
  for (let o = -12; o <= 12; o++) {
    const p = mitte + o * Math.round(.01 * x.rate); if (p < b || p + b > x.daten.length) continue;
    let e = 0; for (let i = p - b; i < p + b; i++) e += x.daten[i] * x.daten[i];
    if (e < wert) { wert = e; am = p; }
  }
  return am / x.rate;
}
// pause: danach so lange Stille wie der Satz selbst, damit man beim Wiederholen nachsprechen kann
async function schnitt(st, pause){
  const t = await Promise.all(st.map(x => ton(x[0])));
  st = st.map((x, i) => x[3] ? [x[0], x[1] ? leise(t[i], x[1]) : 0, x[2] ? leise(t[i], x[2]) : null] : x);
  return wav(t.map((x, i) => x.daten.subarray(Math.round(st[i][1] * x.rate), st[i][2] === null ? undefined : Math.round(st[i][2] * x.rate))), t[0].rate, pause);
}
const STILLE = URL.createObjectURL(wav([new Float32Array(2400)], 24000, false));
function vorbereiten(d, i){ if (hatTon(d)) stuecke(d, d.koran ? i : null).forEach(x => ton(x[0]).catch(() => {})); }
const quelleName = d => istEigen(d) ? "Deine Aufnahme" : d.hisn ? "Aufnahme: Ḥiṣn al-Muslim" : RECITER_NAME;
function spieleSatz(d, i, wdh){
  const z = i !== null && zusammen(d, i), nr = i === null || d.teile.length < 2 ? "" : z ? (z[1] - z[0] + 1 === d.teile.length ? "" : ` · Satz ${z[0] + 1} bis ${z[1] + 1}`) : ` · ${d.koran ? d.saetze[i].ort : `Satz ${i + 1}`}`;
  repeatOne = false;
  queue = [{stuecke: stuecke(d, i), wdh, label: d.titel + nr, dua: d.id, satz: i, sub: quelleName(d)}]; playIndex(0);
}
function spieleListe(l){ repeatOne = false; queue = l; playIndex(0); }
function springe(anteil){ if (istRede() && audio.duration) { audio.currentTime = Math.min(anteil * audio.duration, audio.duration - .2); updateUI(false); } }
function spule(sek){ if (audio.duration) { audio.currentTime = Math.max(0, Math.min(audio.duration - .2, audio.currentTime + sek)); updateUI(false); } }
audio.addEventListener("timeupdate", () => { if (istRede() && !laedt) dispatchEvent(new Event("kik-ton")); });
function stand(){ const it = queue[qi]; return {kennung: it && it.hole ? it.kennung : null, zeit: audio.currentTime || 0, dauer: laedt ? 0 : audio.duration || 0, dua: it ? it.dua : null, satz: it && it.satz !== undefined ? it.satz : null, spielt: playing, laedt}; }

/* ───────── Eigene Aufnahme ───────── */
async function ladeEigene(id, datei, still){
  const d = findDua(id); if (!d || !datei || !OFFLINE_OK) return;
  if (!still) toast("Aufnahme wird vorbereitet …");
  try {
    const t = await dekodiere(await datei.arrayBuffer()), sek = t.daten.length / t.rate;
    if (sek < 1) throw new Error("leer");
    // Die Aufnahme zu ve11 läuft in Schleife, gebraucht wird nur der erste Durchgang.
    const passt = !d.eigen || Math.abs(sek - 35.2) < 1.5 || Math.abs(sek - 492.96) < 3;
    if (!passt) { toast("Das ist eine andere Aufnahme als erwartet. Nimm bitte die Datei „dua-allahs-liebe“."); return; }
    const b = wav([d.eigen ? t.daten.subarray(0, Math.round(35.2 * t.rate)) : t.daten], t.rate, false);
    askPersist();
    await (await caches.open(EIGEN)).put(eigenUrl(id), new Response(b, {headers: {"Content-Type": "audio/wav"}}));
    eigenSet.add(id); dekodiert.delete(eigenUrl(id)); rerender(); if (!still) toast("Aufnahme gespeichert. Sie liegt nur auf diesem Gerät.");
  } catch (e) { if (!still) toast("Diese Datei konnte nicht gelesen werden. Nimm eine MP3- oder M4A-Datei."); }
}
/* Private Aufnahme: liegt verschlüsselt in audio/<id>.bin (16 Byte Salz, 12 Byte Nonce, AES-GCM) und spielt nur mit dem Code.
   Der Schlüssel bleibt auf dem Gerät. Fehlt die Aufnahme einmal, holt die App sie damit selbst zurück und fragt nie wieder nach dem Code. */
const DUA_SCHLUESSEL = "kik-dua-schluessel";
const schluessel = () => { try { return JSON.parse(localStorage.getItem(DUA_SCHLUESSEL)) || {}; } catch (e) { return {}; } };
const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
/* Freischalt-Link: …#frei-ve11-<Schlüssel>. Der Teil nach # verlässt das Gerät nicht. */
let linkLaeuft = false;
const freiLink = id => `${PAGES_URL}#frei-${id}-${schluessel()[id].replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
async function mitLink(t){
  const m = /frei-([a-z]+\d+)-([\w-]{43})(?![\w-])/.exec(t), d = m && findDua(m[1]); if (!d || !d.eigen) return "Der Link ist nicht vollständig. Kopier ihn bitte noch einmal ganz.";
  const k = m[2].replace(/-/g, "+").replace(/_/g, "/") + "="; linkLaeuft = true;
  try { await holeEigene(d.id, b64(k), true); }
  catch (e) { return e.name === "OperationError" ? "Der Link stimmt nicht." : "Die Aufnahme konnte nicht geladen werden. Prüf deine Verbindung und öffne den Link noch einmal."; }
  finally { linkLaeuft = false; }
  await merkeSchluessel({[d.id]: k}); return "";
}
async function teileLink(id){
  const url = freiLink(id);
  if (navigator.share) try { await navigator.share({url}); return; } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); toast("Link kopiert. Öffne ihn auf dem anderen Gerät."); } catch (e) { prompt("Kopier diesen Link:", url); }
}
async function holeEigene(id, roh, still){
  const r = await fetch(`audio/${id}.bin`); if (!r.ok) throw new Error("netz"); const b = await r.arrayBuffer();
  const s = await crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["decrypt"]);
  await ladeEigene(id, new Blob([await crypto.subtle.decrypt({name: "AES-GCM", iv: b.slice(16, 28)}, s, b.slice(28))]), still);
}
// Beim Start und nach dem Freischalten des Unterrichts (der bringt den Schlüssel mit): fehlende Aufnahmen still wiederherstellen
async function merkeSchluessel(neu){
  const k = {...schluessel(), ...neu}; try { localStorage.setItem(DUA_SCHLUESSEL, JSON.stringify(k)); } catch (e) {}
  await eigenLaden;
  for (const id of Object.keys(k)) if (!eigenSet.has(id)) try { await holeEigene(id, b64(k[id]), true); } catch (e) {}
}
async function schalteFrei(id, code, form){
  code = code.trim(); if (!code) return;
  const knopf = form.querySelector("[type=submit]"); knopf.disabled = true; knopf.textContent = "Moment …";
  const fertig = t => { knopf.disabled = false; knopf.textContent = "Fertig"; toast(t); };
  if (/frei-/.test(code)) { const m = await mitLink(code); if (m) fertig(m); else window.neuZeichnen(); return; }
  if (/[a-z]/i.test(code)) { // Der Code vom Unterricht öffnet auch die Duʿā
    const m = await window.KIK_UNTERRICHT.oeffne(code); if (m) { fertig(m); return; }
    await merkeSchluessel({}); window.neuZeichnen(); return;
  }
  code = code.replace(/\D/g, "");
  let b;
  try { const r = await fetch(`audio/${id}.bin`); if (!r.ok) throw 0; b = await r.arrayBuffer(); } catch (e) { fertig("Die Aufnahme konnte nicht geladen werden. Prüf deine Verbindung."); return; }
  try {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]);
    const roh = new Uint8Array(await crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt: b.slice(0, 16), iterations: 1000000}, k, 256));
    const s = await crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["decrypt"]);
    b = await crypto.subtle.decrypt({name: "AES-GCM", iv: b.slice(16, 28)}, s, b.slice(28));
    try { localStorage.setItem(DUA_SCHLUESSEL, JSON.stringify({...schluessel(), [id]: btoa(String.fromCharCode(...roh))})); } catch (e) {}
  } catch (e) { fertig("Der Code stimmt nicht."); return; }
  await ladeEigene(id, new Blob([b])); knopf.disabled = false; knopf.textContent = "Fertig";
}
async function loescheEigene(id){ await (await caches.open(EIGEN)).delete(eigenUrl(id)); eigenSet.delete(id); dekodiert.delete(eigenUrl(id)); stop(); rerender(); toast("Aufnahme von diesem Gerät entfernt."); }
function tonFehlt(d){
  if (!AUDIO_OK) return d.koran || d.hisn || d.ref || d.eigen ? `<a class="audio-btn ghost" href="${PAGES_URL}#ueben-${d.id}" target="_blank" rel="noopener">${I("spielen")}In der App anhören</a>` : `<span class="audio-note">Ohne Aufnahme</span>`;
  if (!OFFLINE_OK) return `<span class="audio-note">Ohne Aufnahme</span>`;
  if (d.eigen && (!eigenGeladen || linkLaeuft)) return `<span class="audio-note" data-eigen-wartet>Aufnahme wird geladen …</span>`;
  if (d.eigen && schluessel()[d.id]) return `<button type="button" class="audio-btn ghost" data-eigen-holen="${d.id}">${I("spielen")}Aufnahme laden</button>`;
  if (d.eigen) return `<div class="code-box"><button type="button" class="audio-btn ghost" data-code-auf>${I("spielen")}Anhören</button>
    <form data-code="${d.id}" hidden><label><span>Einmal den Code eingeben, danach spielt sie immer. Der Code vom Unterricht geht auch.</span><input type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="200" aria-label="Code"></label><button type="submit" class="audio-btn">Fertig</button></form></div>`;
  return `<label class="audio-btn ghost">${I("laden")}Aufnahme laden<input type="file" accept="audio/*,.mp3,.m4a" class="nur-vorlesen" data-eigen="${d.id}"></label>`;
}

async function srcFor(url){
  if (OFFLINE_OK && cachedSet.has(url)) {
    try {
      const r = await (await caches.open(CACHE)).match(url);
      if (r) {
        const b = await r.blob();
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        blobUrl = URL.createObjectURL(b);
        return blobUrl;
      }
    } catch (e) {}
  }
  return url;
}
async function playIndex(i){
  if (i < 0 || i >= queue.length) { stop(); return; }
  qi = i;
  const it = queue[i], nr = ++lauf;
  audio.loop = !!it.wdh;
  if (it.stuecke || it.hole) {
    // Das iPhone erlaubt Ton nur direkt beim Tippen, deshalb startet sofort Stille und der Satz folgt.
    laedt = true; audio.loop = false; audio.src = STILLE; audio.play().catch(() => {}); updateUI(false);
    let b; try { b = await (it.hole ? it.hole() : schnitt(it.stuecke, it.wdh)); } catch (e) { b = null; }
    if (nr !== lauf) return;
    laedt = false;
    if (!b) { stop(); toast(navigator.onLine === false ? "Du bist offline und diese Aufnahme ist noch nicht gespeichert." : "Die Aufnahme konnte nicht geladen werden. Prüf deine Verbindung."); return; }
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(b); audio.src = blobUrl; audio.loop = !!it.wdh;
  } else { const u = await srcFor(itemUrl(it)); if (nr !== lauf) return; audio.src = u; }
  setzeTempo();
  try { await audio.play(); playing = true; }
  catch (e) { if (nr !== lauf) return; playing = false; toast("Wiedergabe nicht möglich. Tippe noch einmal auf Abspielen."); }
  updateUI(true);
}
audio.addEventListener("ended", () => {
  if (laedt) return;
  if (repeatOne) { audio.currentTime = 0; audio.play().catch(()=>{}); return; }
  if (qi < queue.length - 1) { playIndex(qi + 1); return; }
  // Einzelner Vers: Leiste stehen lassen, damit man ihn noch einmal hören, verlangsamen oder wiederholen kann
  if (queue.length === 1 && queue[0].v) { audio.currentTime = 0; playing = false; updateUI(false); } else stop();
});
audio.addEventListener("error", () => {
  if (!audio.src || laedt || !queue.length) return;
  toast(navigator.onLine === false
    ? "Du bist offline und diese Aufnahme ist noch nicht gespeichert. Speichere sie vorher unter „Mehr“, „Offline und Ton“."
    : "Die Aufnahme konnte nicht geladen werden. Prüfe deine Internetverbindung.");
  playing = false; updateUI(false);
});
audio.addEventListener("pause", () => { if (laedt || !audio.paused) return; playing = false; updateUI(false); });
audio.addEventListener("play", () => { if (laedt) return; playing = true; updateUI(false); });

function playVerses(list, start){ queue = list; playIndex(start || 0); }
function playSura(s, fromV){
  fromV = fromV || 1; repeatOne = false;
  const list = [];
  if (fromV === 1 && s !== 1 && s !== 9) list.push({s: 1, v: 1, basmalaFor: s});
  for (let v = fromV; v <= sure(s).v; v++) list.push({s, v});
  playVerses(list, 0);
}
function playOne(s, v, schleife){ if (schleife) repeatOne = true; queue = [{s, v}]; playIndex(0); }
// Nur einzelne Wörter eines Verses, Zeiten in ms
function spieleWorte(s, v, von, bis){ repeatOne = false; queue = [{s, v, worte: true, stuecke: [[urlFor(s, v), von / 1000, bis / 1000]], label: sure(s).name + " " + s + ":" + v}]; playIndex(0); }
function findDua(id){
  for (const k of ((window.DUAS || {}).kategorien || [])) for (const d of k.items) if (d.id === id) return d;
  return null;
}
function playDua(id){ const d = findDua(id); if (d && hatTon(d)) spieleSatz(d, null, false); }
function toggle(){
  if (!queue.length) return;
  if (audio.paused) audio.play().catch(()=>{}); else audio.pause();
}
function stop(){
  queue = []; qi = -1; playing = false; laedt = false; repeatOne = false; lauf++;
  audio.loop = false; audio.pause(); audio.removeAttribute("src"); audio.load();
  if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
  updateUI(false);
}
function next(){ if (qi < queue.length - 1) playIndex(qi + 1); }
function prev(){ if (qi > 0) playIndex(qi - 1); else if (qi === 0) { audio.currentTime = 0; } }

/* ───────── Mini-Player & Toast ───────── */
let player, toastEl, toastTimer;
function ensurePlayer(){
  if (player) return;
  player = document.createElement("div");
  player.id = "kik-player";
  player.hidden = true;
  player.innerHTML = `<div class="kp-info"><span class="kp-title"></span><span class="kp-sub"></span></div>
    <div class="kp-ctrl">
      <button type="button" data-kp="tempo" class="kp-tempo" aria-label="Geschwindigkeit"></button>
      <button type="button" data-kp="prev" aria-label="Zurück">${I("zurueckspulen")}</button>
      <button type="button" data-kp="toggle" aria-label="Pause oder Weiter" class="kp-main">${I("pause")}</button>
      <button type="button" data-kp="next" aria-label="Weiter">${I("vorspulen")}</button>
      <button type="button" data-kp="repeat" aria-label="Wiederholen" class="kp-repeat">${I("wiederholen")}</button>
      <button type="button" data-kp="stop" aria-label="Stoppen">${I("schliessen")}</button>
    </div>`;
  document.body.appendChild(player);
  player.addEventListener("click", e => {
    const b = e.target.closest("[data-kp]"); if (!b) return;
    const k = b.dataset.kp;
    if (k === "prev") { if (istRede()) spule(-15); else prev(); } else if (k === "next") { if (istRede()) spule(15); else next(); } else if (k === "toggle") toggle();
    else if (k === "tempo") { if (istRede()) naechstesRedeTempo(); else naechstesTempo(); }
    else if (k === "stop") stop();
    else if (k === "repeat") { repeatOne = !repeatOne; audio.loop = false; if (queue[qi]) queue[qi].wdh = false; updateUI(false); toast(repeatOne ? (istRede() ? "Die Erklärung läuft jetzt in Schleife." : queue[qi] && queue[qi].worte ? "Das Wort läuft jetzt in Schleife." : "Der Vers läuft jetzt in Schleife.") : "Wiederholen aus."); }
  });
  toastEl = document.createElement("div");
  toastEl.id = "kik-toast"; toastEl.hidden = true; toastEl.setAttribute("role", "status");
  document.body.appendChild(toastEl);
}
function toast(msg){
  ensurePlayer();
  toastEl.textContent = msg; toastEl.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4200);
}
function updateUI(scroll){
  ensurePlayer();
  document.querySelectorAll("[data-vk].playing").forEach(x => x.classList.remove("playing"));
  const it = queue[qi];
  dispatchEvent(new Event("kik-ton"));
  if (!it) { player.hidden = true; document.body.classList.remove("kp-open"); return; }
  player.hidden = false; document.body.classList.add("kp-open");
  let title;
  if (it.label) title = it.label;
  else if (it.basmalaFor) title = sure(it.basmalaFor).name + " · Basmala";
  else title = sure(it.s).name + " " + it.s + ":" + it.v;
  player.querySelector(".kp-title").textContent = title;
  player.querySelector(".kp-sub").textContent = (it.sub || RECITER_NAME) + (queue.length > 1 ? ` · ${qi + 1}/${queue.length}` : "") + (!it.stuecke && !it.hole && cachedSet.has(itemUrl(it)) ? " · offline" : "");
  player.querySelector(".kp-main").innerHTML = I(playing ? "pause" : "spielen");
  player.querySelector(".kp-repeat").classList.toggle("on", repeatOne); player.querySelector(".kp-repeat").setAttribute("aria-pressed", repeatOne);
  player.querySelector(".kp-tempo").textContent = istRede() ? String(rede).replace(".", ",") + "×" : tempoZahl(); player.querySelector(".kp-tempo").classList.toggle("on", (istRede() ? rede : tempo) !== 1);
  [["prev", istRede() ? "<b>−15</b>" : I("zurueckspulen"), istRede() ? "15 Sekunden zurück" : "Zurück"], ["next", istRede() ? "<b>+15</b>" : I("vorspulen"), istRede() ? "15 Sekunden vor" : "Weiter"]].forEach(([k, h, l]) => { const b = player.querySelector(`[data-kp="${k}"]`); if (b.getAttribute("aria-label") !== l || !b.dataset.da) { b.innerHTML = h; b.setAttribute("aria-label", l); b.dataset.da = 1; } });
  let target = null;
  if (!it.dua && !it.hole && !it.basmalaFor) target = document.querySelector(`[data-vk="${it.s}:${it.v}"]`);
  if (target) {
    target.classList.add("playing");
    if (scroll && queue.length > 1) target.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center"});
  }
}

/* ───────── Offline speichern ───────── */
let job = null;
// Lädt alles Fehlende, sechs Aufnahmen gleichzeitig. Was an einem Aussetzer scheitert, kommt bis zu dreimal noch mal dran.
async function saveUrls(urls, onProgress){
  const c = await caches.open(CACHE);
  if (!cacheLoaded) await loadCached();
  let offen = urls.filter(u => !cachedSet.has(u)), da = urls.length - offen.length;
  const halt = () => job && (job.cancel || job.voll);
  onProgress(da, urls.length);
  for (let runde = 0; offen.length && runde < 4 && !halt(); runde++) {
    for (let w = 0; w < 10 * runde && !halt(); w++) await new Promise(r => setTimeout(r, 200));
    const liste = offen; let i = 0, serie = 0; offen = [];
    const lader = async () => {
      while (i < liste.length && serie < 20 && !halt()) {
        const u = liste[i++];
        try {
          const r = await fetch(u, {mode: "cors"}); if (!r.ok) throw new Error("HTTP " + r.status);
          await c.put(u, r); cachedSet.add(u); serie = 0; onProgress(++da, urls.length);
        } catch (e) { offen.push(u); serie++; if (e && e.name === "QuotaExceededError" && job) job.voll = true; }
      }
    };
    await Promise.all([1, 2, 3, 4, 5, 6].map(lader)); offen.push(...liste.slice(i));
  }
  return offen.length;
}
// Bildschirm anlassen, solange geladen wird: Das iPhone hält die App sonst beim Sperren an.
let wach = null;
async function bleibWach(an){
  try { if (an) { if (navigator.wakeLock) wach = await navigator.wakeLock.request("screen"); } else if (wach) { const w = wach; wach = null; await w.release(); } } catch (e) {}
}
document.addEventListener("visibilitychange", () => { if (job && document.visibilityState === "visible") bleibWach(true); });
async function askPersist(){
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
}
async function saveSura(s){
  if (!OFFLINE_OK || job) return;
  job = {s, cancel: false};
  await askPersist();
  const failed = await saveUrls(suraUrls(s), (d, t) => setSuraState(s, `Speichert … ${d}/${t}`));
  job = null;
  setSuraState(s);
  if (failed) toast(`${failed} Verse konnten nicht gespeichert werden. Versuch es mit stabiler Verbindung noch einmal.`);
  else toast(`${sure(s).name} ist jetzt offline verfügbar.`);
  rerender();
}
const SETS = {
  alles: {urls: () => [...new Set([...duaUrls(), ...koranUrls()])], name: "Alles", done: "Fertig. Koran und Duʿās sind jetzt komplett auf deinem Gerät."},
  koran: {urls: koranUrls, name: "Koran", done: "Der ganze Koran ist offline gespeichert. Māschāʾ Allāh!"},
  duas: {urls: duaUrls, name: "Duʿās", done: "Alle Duʿā-Aufnahmen sind offline gespeichert."},
};
async function saveSet(kind){
  if (!OFFLINE_OK || job) return;
  job = {s: kind, cancel: false};
  rerender(); askPersist(); bleibWach(true);
  const failed = await saveUrls(SETS[kind].urls(), (d, t) => setSetState(kind, d, t));
  const cancelled = job && job.cancel, voll = job && job.voll;
  job = null; bleibWach(false);
  rerender();
  if (cancelled) toast("Speichern angehalten. Bereits Gespeichertes bleibt erhalten.");
  else if (voll) toast("Dein Gerät hat keinen Platz mehr. Mach Speicher frei und tippe auf „Weiter laden“.");
  else if (failed) toast(`${failed} Aufnahmen fehlen noch. Prüf dein Internet und tippe auf „Weiter laden“.`);
  else toast(SETS[kind].done);
}
function cancelJob(){ if (job) job.cancel = true; }
async function deleteAll(){
  if (!OFFLINE_OK) return;
  await caches.delete(CACHE);
  cachedSet = new Set();
  rerender();
  toast("Gespeicherte Aufnahmen wurden gelöscht.");
}
function setSuraState(s, text){
  document.querySelectorAll(`[data-sura-state="${s}"]`).forEach(x => {
    x.textContent = text || (suraSaved(s) ? "Gespeichert" : "");
  });
  document.querySelectorAll(`[data-save-sura="${s}"]`).forEach(b => {
    b.hidden = !text && suraSaved(s);
    b.disabled = !!text;
  });
}
function setSetState(kind, d, t){
  const pct = Math.round(100 * d / t);
  document.querySelectorAll(`[data-set-bar="${kind}"]`).forEach(b => b.style.width = pct + "%");
  document.querySelectorAll(`[data-set-progress="${kind}"]`).forEach(x => x.textContent = `Speichert … ${d} von ${t} Aufnahmen (${pct} %). Lass die App offen.`);
}
function rerender(){
  if (typeof window.render === "function") { const y = window.scrollY; window.render(); window.scrollTo(0, y); }
}

/* ───────── HTML-Bausteine für index.html ───────── */
function offlineWidget(kind){
  if (!OFFLINE_OK) return "";
  const urls = SETS[kind].urls();
  const n = savedCount(urls), all = n === urls.length, running = job && job.s === kind;
  const label = n && kind === "alles" ? "Weiter laden" : kind === "alles" ? `Alles laden (≈ ${fmtMB(koranMB() + DUA_MB)})` : kind === "koran" ? `Ganzen Koran speichern (≈ ${fmtMB(koranMB())})` : `Alle Duʿā-Aufnahmen speichern (≈ ${DUA_MB} MB)`;
  const status = kind === "alles" ? (all ? "Koran und Duʿās sind komplett gespeichert" : `${n} von ${urls.length} Aufnahmen gespeichert`) : kind === "koran" ? `${savedSuraCount()} von 114 Suren offline gespeichert` : `${n} von ${urls.length} Duʿā-Aufnahmen offline gespeichert`;
  return `<div class="off-widget">
    <p class="off-status">${all ? I("haken") : ""}${status}</p>
    <div class="progress"><div data-set-bar="${kind}" style="width:${Math.round(100 * n / Math.max(1, urls.length))}%"></div></div>
    <p class="audio-note" data-set-progress="${kind}">${running ? "Speichert …" : ""}</p>
    ${running ? `<button type="button" class="audio-btn ghost" data-off="cancel">Anhalten</button>`
      : all ? "" : `<button type="button" class="audio-btn" data-off="${kind}" ${job ? "disabled" : ""}>${label}</button>`}
  </div>`;
}
// Startseite: ein Knopf für alles. Verschwindet, sobald alles gespeichert ist.
function startOffline(){
  if (!OFFLINE_OK) return "";
  const urls = cacheLoaded ? SETS.alles.urls() : [], n = savedCount(urls), t = urls.length, laeuft = job && job.s === "alles";
  if (!cacheLoaded || n === t) return `<div class="off-start" hidden></div>`;
  return `<section class="off-start"><h2>Alles offline laden</h2>
    ${laeuft || n ? `<div class="progress"><div data-set-bar="alles" style="width:${Math.round(100 * n / t)}%"></div></div>` : ""}
    <p class="audio-note" data-set-progress="alles">${laeuft ? "Speichert …" : n ? `${n} von ${t} Aufnahmen sind schon da.` : "Ganzer Koran und alle Duʿās mit Ton. Nur einmal nötig, danach brauchst du kein Internet mehr."}</p>
    ${laeuft ? `<button type="button" class="audio-btn ghost" data-off="cancel">Anhalten</button>` : `<button type="button" class="audio-btn" data-off="alles"${job ? " disabled" : ""}>${I("laden")}${n ? "Weiter laden" : `Alles laden (≈ ${fmtMB(koranMB() + DUA_MB)})`}</button><p class="audio-note">Am besten im WLAN. Lass die App dabei offen.</p>`}</section>`;
}
// Stand für die Startseite: null, wenn hier nicht offline gespeichert werden kann.
function offlineStand(){ return OFFLINE_OK && cacheLoaded ? {suren: savedSuraCount(), laeuft: !!job} : null; }
function suraToolbar(s){
  if (!AUDIO_OK) {
    return `<div class="audio-bar"><a class="audio-btn" href="${PAGES_URL}#sure-${s}" target="_blank" rel="noopener">${I("spielen")}In der App anhören</a></div>`;
  }
  return `<div class="audio-bar">
    <button type="button" class="audio-btn" data-play-sura="${s}">${I("spielen")}Ganze Sure anhören</button>
    <button type="button" class="audio-btn ghost" data-hifz="${s}">Auswendig lernen</button>
    ${OFFLINE_OK ? `<button type="button" class="audio-btn ghost" data-save-sura="${s}">${I("laden")}Speichern (${fmtMB(suraMB(s))})</button>` : ""}
    <span class="audio-note" data-sura-state="${s}"></span></div>`;
}
function verseActions(s, v){
  if (!AUDIO_OK) return "";
  return `<div class="v-actions"><button type="button" class="v-play" data-play-v="${s}:${v}" aria-label="Vers ${s}:${v} anhören">${I("spielen")}</button><button type="button" class="v-play v-wdh" data-wdh-v="${s}:${v}" aria-label="Vers ${s}:${v} immer wieder abspielen">${I("wiederholen")}</button><a class="v-link" href="${quranCom(s, v)}" target="_blank" rel="noopener" aria-label="Vers ${s}:${v} auf quran.com">quran.com</a></div>`;
}
function duaActions(d){
  if (!hatTon(d)) return tonFehlt(d);
  return `<button type="button" class="audio-btn ghost" data-play-dua="${d.id}">${I("spielen")}Anhören</button>${istEigen(d) && !d.eigen ? `<button type="button" class="textknopf" data-eigen-weg="${d.id}">Aufnahme entfernen</button>` : ""}${d.eigen && schluessel()[d.id] ? `<button type="button" class="textknopf" data-eigen-link="${d.id}">Auf anderem Gerät freischalten</button>` : ""}`;
}
function banner(){
  if (AUDIO_OK) return "";
  return `<div class="app-banner"><p>Das ist die Lese-Vorschau. Hören und offline speichern kannst du in der Koran-App.</p>
    <a class="audio-btn" href="${PAGES_URL}" target="_blank" rel="noopener">Koran-App öffnen</a></div>`;
}
function bind(root){
  ensurePlayer();
  root.querySelectorAll("[data-play-sura]").forEach(b => b.onclick = () => playSura(+b.dataset.playSura));
  root.querySelectorAll("[data-play-v]").forEach(b => b.onclick = () => { const [s, v] = b.dataset.playV.split(":").map(Number); playOne(s, v); });
  root.querySelectorAll("[data-play-w]").forEach(b => b.onclick = () => spieleWorte(...b.dataset.playW.split(":").map(Number)));
  root.querySelectorAll("[data-wdh-v]").forEach(b => b.onclick = () => { const [s, v] = b.dataset.wdhV.split(":").map(Number); playOne(s, v, true); toast("Der Vers läuft jetzt in Schleife."); });
  root.querySelectorAll("[data-play-dua]").forEach(b => b.onclick = () => playDua(b.dataset.playDua));
  root.querySelectorAll("[data-ton-satz]").forEach(b => b.onclick = () => {
    const [id, k] = b.dataset.tonSatz.split(":"), st = stand();
    if (st.dua === id && st.satz === +k) toggle(); else spieleSatz(findDua(id), +k, false);
  });
  root.querySelectorAll("[data-eigen]").forEach(x => x.onchange = () => ladeEigene(x.dataset.eigen, x.files[0]));
  root.querySelectorAll("[data-code-auf]").forEach(b => b.onclick = () => { const f = b.nextElementSibling; b.hidden = true; f.hidden = false; f.querySelector("input").focus(); });
  root.querySelectorAll("[data-code]").forEach(f => f.onsubmit = e => { e.preventDefault(); schalteFrei(f.dataset.code, f.querySelector("input").value, f); });
  root.querySelectorAll("[data-eigen-holen]").forEach(b => b.onclick = async () => { b.disabled = true; try { await holeEigene(b.dataset.eigenHolen, b64(schluessel()[b.dataset.eigenHolen])); } catch (e) { b.disabled = false; toast("Die Aufnahme konnte nicht geladen werden. Prüf deine Verbindung."); } });
  root.querySelectorAll("[data-eigen-link]").forEach(b => b.onclick = () => teileLink(b.dataset.eigenLink));
  root.querySelectorAll("[data-eigen-weg]").forEach(b => b.onclick = () => loescheEigene(b.dataset.eigenWeg));
  root.querySelectorAll("[data-save-sura]").forEach(b => b.onclick = () => saveSura(+b.dataset.saveSura));
  const after = () => root.querySelectorAll("[data-sura-state]").forEach(x => setSuraState(+x.dataset.suraState, job && job.s === +x.dataset.suraState ? "Speichert …" : ""));
  if (!eigenGeladen) eigenLaden.then(() => { if (document.querySelector("[data-eigen-wartet]")) rerender(); });
  if (cacheLoaded) after(); else loadCached().then(() => { after(); if (root.querySelector(".off-widget, .off-start, [data-eigen], [data-code]")) rerender(); });
  updateUI(false);
  root.querySelectorAll("[data-off]").forEach(b => b.onclick = () => {
    const k = b.dataset.off;
    if (SETS[k]) saveSet(k);
    else if (k === "cancel") cancelJob();
    else if (k === "delete") {
      if (b.dataset.confirm === "1") deleteAll();
      else { b.dataset.confirm = "1"; b.textContent = "Wirklich löschen? Nochmal tippen"; setTimeout(() => { b.dataset.confirm = ""; b.textContent = "Alle gespeicherten Aufnahmen löschen"; }, 4000); }
    }
  });
  const st = root.querySelector("#off-storage");
  if (st && navigator.storage && navigator.storage.estimate) {
    navigator.storage.estimate().then(e => {
      if (e && e.usage != null) st.textContent = `Belegter Speicher dieser App: ${fmtMB(e.usage / 1e6)}` + (e.quota ? ` · verfügbar: ${fmtMB(e.quota / 1e6)}` : "");
    }).catch(() => {});
  }
}

/* ───────── Ansicht „Offline & Audio“ ───────── */
function viewOffline(){
  if (!AUDIO_OK) {
    return `<div class="view"><h1>Offline und Ton</h1>
      <p class="lead">Diese claude.ai-Vorschau kann technisch weder Audio abspielen noch offline laufen. Beides kann die Koran-App:</p>
      <div class="card"><p style="margin-top:0"><a class="audio-btn" href="${PAGES_URL}" target="_blank" rel="noopener">Koran-App öffnen</a></p>
      <p class="copy-url"><code>${PAGES_URL}</code></p>
      <p><b>iPhone:</b> Adresse in Safari öffnen → Teilen-Symbol → „Zum Home-Bildschirm“. Danach immer über das neue Symbol starten.</p>
      <p style="margin-bottom:0"><b>Mac:</b> Adresse in Safari öffnen → Menü „Ablage“ → „Zum Dock hinzufügen“.</p></div></div>`;
  }
  let html = `<div class="view"><h1>Offline und Ton</h1>
    <p class="lead">Die Koran-Rezitation von <b>${RECITER_NAME}</b> läuft Vers für Vers, die Duʿās haben Original-Aufnahmen aus dem Ḥiṣn al-Muslim. Online wird direkt abgespielt; Gespeichertes spielt auch ohne Internet – im Flugzeug, in der Moschee, unterwegs.</p>`;
  if (!OFFLINE_OK) {
    html += `<div class="hinweis">Offline-Speichern funktioniert nur, wenn die App über ihre Web-Adresse geöffnet wird (nicht als lokale Datei).</div></div>`;
    return html;
  }
  html += `<div class="card off-card">
      <h3 style="margin-top:0">Alles auf einmal</h3>${offlineWidget("alles")}
      <h3>Ganzer Koran</h3>${offlineWidget("koran")}
      <h3>Alle Duʿās</h3>${offlineWidget("duas")}
      <p class="audio-note" id="off-storage"></p>
      <div class="off-actions"><button type="button" class="audio-btn ghost" data-off="delete">Alle gespeicherten Aufnahmen löschen</button></div>
      <p class="audio-note">Tipp: Speichere im WLAN und lass die App dabei geöffnet. Der ganze Koran dauert je nach Verbindung 20–60 Minuten. Abgebrochenes Speichern setzt beim nächsten Tippen dort fort, wo es aufgehört hat.</p>
    </div>
    <h3>Einzelne Suren speichern</h3>
    <div class="card off-list">`;
  for (let s = 1; s <= 114; s++) {
    html += `<div class="off-row"><span class="off-name">${s}. ${esc(sure(s).name)}</span>
      <span class="audio-note" data-sura-state="${s}"></span>
      <button type="button" class="audio-btn ghost small" data-save-sura="${s}" aria-label="${esc(sure(s).name)} speichern">${I("laden")}${fmtMB(suraMB(s))}</button></div>`;
  }
  html += `</div>${APP ? "" : `
    <h3>So nutzt du die App offline</h3>
    <div class="card"><p style="margin-top:0"><b>iPhone:</b> Öffne die App in Safari → Teilen-Symbol → „Zum Home-Bildschirm“. Starte sie dann immer über das neue Symbol und speichere dort (gespeicherte Daten gehören zu diesem Symbol, nicht zu Safari).</p>
    <p style="margin-bottom:0"><b>Mac:</b> Öffne die App in Safari → Menü „Ablage“ → „Zum Dock hinzufügen“ (oder in Chrome: Installieren-Symbol in der Adresszeile). Danach startet sie wie ein Programm, auch ohne Internet.</p></div>`}
  </div>`;
  return html;
}

window.KIK_AUDIO = {duaSchluessel: () => schluessel().ve11 || null, merkeSchluessel, mitLink, schalteFrei, bleibWach: an => { if (an || !job) bleibWach(an); }, hatSchluessel: id => !!schluessel()[id], AUDIO_OK, OFFLINE_OK, PAGES_URL, suraToolbar, verseActions, duaActions, hatTon, zusammen, spieleSatz, spieleListe, springe, umschalten: toggle, naechstesTempo, tempoText, vorbereiten, stand, tonFehlt, toast, askPersist, offlineWidget, startOffline, offlineStand, banner, bind, viewOffline, playSura, stop};
})();
