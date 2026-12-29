// Koran-Fortschritt (Seite im Medina-Mushaf) und Sicherung aller Lernstände. Alles liegt im Speicher dieses Geräts.
(function(){
"use strict";
const lies = (k, leer) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? leer : v; } catch (e) { return leer; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const M = window.MUSHAF, esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const I = n => window.ICON(n);
const gueltig = n => Number.isInteger(n) && n >= 1 && n <= M.SEITEN;

function stand(){ const s = lies("kik-koran-seite", null); return s && gueltig(s.seite) ? {seite: s.seite, zeit: +s.zeit || 0, khatm: Number.isInteger(s.khatm) && s.khatm > 0 ? s.khatm : 0} : null; }
function setze(seite, khatm){
  const alt = stand(), neu = {seite: Math.max(1, Math.min(M.SEITEN, Math.round(seite))), zeit: Date.now(), khatm: khatm === undefined ? (alt ? alt.khatm : 0) : khatm};
  if (!merke("kik-koran-seite", neu)) window.KIK_AUDIO.toast("Konnte nicht gespeichert werden. Der Speicher dieses Browsers ist gesperrt oder voll.");
  if (!alt) window.KIK_AUDIO.askPersist();
}
function info(seite){
  const [s, v] = M.START[seite - 1].split(":").map(Number), dsch = M.DSCHUZ.filter(p => p <= seite).length;
  const sure = window.SUREN.find(x => x.n === s), start = M.SURE[s - 1] === seite && v === 1;
  return {s, v, dschuz: dsch, name: sure.name, ab: start ? "Anfang der Sure" : `ab Vers ${v}`, prozent: Math.round(100 * (seite - 1) / M.SEITEN)};
}
function kurz(){
  const s = stand(); if (!s) return null;
  const i = info(s.seite); return {seite: s.seite, unter: `${i.name} · Dschuzʾ ${i.dschuz} · ${i.prozent} %`};
}

/* ───────── Block oben im Koran-Bereich ───────── */
function block(){
  const s = stand(), n = s ? s.seite : 1, i = info(n);
  const sprung = `<div class="seite-sprung"><label>Seite<input type="number" inputmode="numeric" min="1" max="${M.SEITEN}" id="k-seite" value="${s ? n : ""}" placeholder="1 bis ${M.SEITEN}"></label>
    <label>oder Sure<select id="k-sure"><option value="">Auswählen</option>${window.SUREN.slice().sort((a, b) => a.n - b.n).map(x => `<option value="${M.SURE[x.n - 1]}">${x.n}. ${esc(x.name)}</option>`).join("")}</select></label></div>`;
  if (!s) return `<section class="seite-block"><p class="z-klein">Mein Stand</p><p class="seite-frage">Auf welcher Seite bist du gerade?</p>${sprung}<button type="button" class="audio-btn seite-merken" data-merken>Merken</button>
    <p class="audio-note">Gezählt wird nach dem Medina-Mushaf mit 604 Seiten. Steht in deinem Koran eine andere Seitenzahl, wähl einfach die Sure.</p></section>`;
  return `<section class="seite-block"><p class="z-klein">Ich bin auf</p>
    <div class="seite-zeile"><button type="button" class="seite-knopf" data-seite="-1" aria-label="Eine Seite zurück"${n === 1 ? " disabled" : ""}>${I("minus")}</button>
      <p class="seite-zahl" aria-live="polite">Seite <b>${n}</b></p>
      <button type="button" class="seite-knopf voll" data-seite="1" aria-label="${n === M.SEITEN ? "Koran beendet" : "Eine Seite weiter"}">${I(n === M.SEITEN ? "haken" : "plus")}</button></div>
    <p class="seite-info">${esc(i.name)}, ${i.ab} · Dschuzʾ ${i.dschuz}</p>
    <div class="progress" role="img" aria-label="${i.prozent} Prozent gelesen"><div style="width:${100 * (n - 1) / M.SEITEN}%"></div></div>
    <p class="audio-note">${i.prozent} % gelesen, noch ${M.SEITEN - n + 1} Seiten${s.khatm ? ` · ${s.khatm}-mal ganz gelesen` : ""}</p>
    <div class="knoepfe"><button type="button" class="audio-btn ghost" data-geh="l${i.s}">Worum geht es in ${esc(i.name)}?</button></div>
    <details class="seite-mehr"><summary>Andere Seite eintragen${I("plus")}</summary>${sprung}<p class="audio-note">Gezählt wird nach dem Medina-Mushaf mit 604 Seiten.</p></details></section>`;
}
function weiter(d){
  const s = stand(); if (!s) return;
  if (d > 0 && s.seite === M.SEITEN) { setze(1, s.khatm + 1); window.KIK_AUDIO.toast("Māschāʾ Allāh, du hast den ganzen Koran gelesen. Es geht wieder bei Seite 1 los."); }
  else setze(s.seite + d);
}
function bind(root, neu){
  root.querySelectorAll("[data-seite]").forEach(b => { b.onclick = () => { const d = +b.dataset.seite; weiter(d); neu(); const x = document.querySelector(`[data-seite="${d}"]`); if (x) x.focus({preventScroll: true}); }; });
  const z = root.querySelector("#k-seite"), s = root.querySelector("#k-sure");
  if (z) z.onchange = () => { const n = Number(z.value); if (gueltig(n)) { setze(n); neu(); } else if (z.value) { window.KIK_AUDIO.toast(`Bitte eine Seite von 1 bis ${M.SEITEN} eintragen.`); } };
  // Das Feld speichert schon beim Verlassen, der Knopf muss nur noch auf ein leeres Feld hinweisen
  root.querySelectorAll("[data-merken]").forEach(b => { b.onclick = () => { if (z.value) z.onchange(); else z.focus(); }; });
  if (s) s.onchange = () => { if (s.value) { setze(+s.value); neu(); } };
}

/* ───────── Sicherung ───────── */
const LISTEN = ["kik-done", "kik-dua-learned", "kik-dua-liste"], VORSATZ = "KORANSTAND1.";
function sammle(){
  const o = {art: "koran-lernstand", version: 1, zeit: Date.now(), daten: {}};
  NAMEN.forEach(k => { const v = lies(k, null); if (v !== null) o.daten[k] = v; });
  return o;
}
/* ───────── Abgleich über die Cloud (abgleich.js) ─────────
   Listen und Sammlungen gehen Eintrag für Eintrag, damit sich zwei Geräte nicht überschreiben. Als Ganzes geht, was zusammengehört oder eine Reihenfolge hat.
   Die Anmeldung ersetzt jeden Code: Die Schlüssel für Unterricht und private Duʿā liegen im Konto und kommen auf jedes angemeldete Gerät. */
const FREI = {
  "kik-dua-schluessel|ve11": {da: () => window.KIK_AUDIO.duaSchluessel(), nimm: k => window.KIK_AUDIO.merkeSchluessel({ve11: k})},
  "kik-u-schluessel": {da: () => window.KIK_UNTERRICHT.schluessel(), nimm: k => window.KIK_UNTERRICHT.nimmSchluessel(k)}
};
const ruht = new Set(); // Ältere Fassungen der App kennen diese Einträge nicht und löschen sie. Dann erst beim nächsten Start wieder senden, sonst ginge es endlos hin und her.
const NAMEN = [...LISTEN, "kik-dua-satz", "kik-dua-stufe", "kik-dua-wdh", "kik-koran-seite", "kik-lesestelle", "kik-hifz-sure", "kik-letzte", ...window.KIK_UNTERRICHT.MITNEHMEN];
const ALS_GANZES = ["kik-dua-liste", "kik-koran-seite"];
function zerlege(daten){
  const o = {};
  Object.keys(daten).forEach(k => {
    const v = daten[k], teile = v && typeof v === "object" && !ALS_GANZES.includes(k);
    if (!teile) o[k] = JSON.stringify(v);
    else if (Array.isArray(v)) { o[k] = "[]"; v.forEach(x => { o[k + "|" + x] = "1"; }); }
    else { o[k] = "{}"; Object.keys(v).forEach(x => { o[k + "|" + x] = JSON.stringify(v[x]); }); }
  });
  return o;
}
function baue(teile, daten){
  Object.keys(teile).sort().forEach(n => {
    const i = n.indexOf("|"), k = i < 0 ? n : n.slice(0, i), x = n.slice(i + 1), v = teile[n] === null ? null : JSON.parse(teile[n]);
    if (!NAMEN.includes(k)) return;
    if (i < 0) { if (v === null) delete daten[k]; else if (ALS_GANZES.includes(k) || typeof v !== "object" || !daten[k]) daten[k] = v; }
    else if (Array.isArray(daten[k])) { daten[k] = daten[k].filter(y => y !== x); if (v !== null) daten[k].push(x); }
    else if (daten[k] && typeof daten[k] === "object") { if (v === null) delete daten[k][x]; else daten[k][x] = v; }
  });
  return daten;
}
let cloud = null;
const lage = () => { const s = cloud.stand(); return !s.an ? s.fehler || "Dein Stand liegt nur auf diesem Gerät." : s.fehler ? (s.offen ? "Offline. Neues wird später abgeglichen." : s.fehler) : s.laeuft && !s.zeit ? "Gleicht ab …" : "Auf allen Geräten gleich."; };
const ADAPTER = {
  name: "koran",
  lies(){ const o = zerlege(sammle().daten); Object.keys(FREI).forEach(n => { const k = FREI[n].da(); if (k && !ruht.has(n)) o[n] = JSON.stringify(k); }); return o; },
  setze(teile){
    Object.keys(FREI).filter(n => n in teile).forEach(n => {
      let k = null; try { k = JSON.parse(teile[n]); } catch (e) {}
      if (typeof k === "string" && /^[\w+/]{43}=$/.test(k)) { ruht.delete(n); if (k !== FREI[n].da()) FREI[n].nimm(k); } else ruht.add(n);
    });
    const neu = baue(teile, sammle().daten);
    new Set(Object.keys(teile).map(n => n.split("|")[0])).forEach(k => { if (!NAMEN.includes(k)) return; if (k in neu) merke(k, neu[k]); else try { localStorage.removeItem(k); } catch (e) {} });
    // Neu zeichnen, aber nie mitten in einer Übung, beim Lesen einer Sure oder beim Tippen
    const a = document.activeElement;
    if (window.neuZeichnen && !document.body.classList.contains("im-ueben") && !document.querySelector(".lesesure,dialog[open]") && !(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))) window.neuZeichnen();
  },
  // Erste Anmeldung auf diesem Gerät: zusammenfügen wie bei einer Sicherung, Geschafftes bleibt geschafft
  async erst(teile){ einspielen(JSON.stringify({art: "koran-lernstand", version: 1, daten: baue(teile, {})})); },
  status(){ const e = document.getElementById("cloud-lage"); if (e && cloud) e.textContent = lage(); }
};
if (window.ABGLEICH && (/(^|\.)github\.io$|^localhost$/.test(location.hostname) || location.protocol === "tadabbur:")) cloud = window.ABGLEICH(ADAPTER);
// Nach dem Abmelden ist der Unterricht auf diesem Gerät zu. Nur wenn der Schlüssel sicher im Konto liegt, sonst wäre er verloren.
// Der Eintrag muss auch aus dem Merkzettel von abgleich.js, sonst gälte er beim nächsten Anmelden als gelöscht.
function riegelAb(){
  const n = "kik-u-schluessel", Z = lies("abgleich-koran", null), r = Z && Z.r && Z.r[n];
  if (!r || r[1] === null || r[2] || !window.KIK_UNTERRICHT.schluessel()) return false;
  delete Z.r[n]; Z.s = null; if (!merke("abgleich-koran", Z)) return false;
  window.KIK_UNTERRICHT.vergiss(); return true;
}
const allesFrei = () => Object.values(FREI).every(x => x.da());
function cloudBlock(){
  if (!cloud) return "";
  const s = cloud.stand();
  return `<h2>${s.an ? "Auf allen Geräten" : "Anmelden"}</h2>` + (s.an
    ? `<p>Angemeldet als ${esc(s.mail)}. <span id="cloud-lage" role="status">${esc(lage())}</span></p>${allesFrei() ? "" : `<p class="audio-note">Unterricht oder private Duʿā fehlen hier noch. Öffne Tadabbur einmal auf dem Gerät, auf dem sie schon gehen. Danach kommen sie von selbst.</p>`}<div id="cloud-ab"><div class="knoepfe"><button type="button" class="audio-btn ghost" data-cloud="ab">Auf diesem Gerät abmelden</button></div></div>`
    : `<p>Melde dich auf iPhone, iPad und Mac einmal an, dann ist dein Fortschritt überall gleich und alles freigeschaltet. Es ist dieselbe Anmeldung wie in „Meine Ziele“.</p>
    <form id="cloud-form"><label class="feld">E-Mail<input type="email" id="cloud-mail" name="username" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
    <label class="feld">Passwort<input type="password" id="cloud-wort" name="password" autocomplete="current-password"></label>
    <p class="audio-note" id="cloud-lage" role="status">${esc(lage())}</p><div class="knoepfe"><button type="submit" class="audio-btn">Anmelden</button><button type="button" class="audio-btn ghost" data-cloud="neu">Passwort vergessen</button></div></form>`);
}
function bindCloud(root, neu){
  if (!cloud) return;
  const t = window.KIK_AUDIO.toast, f = root.querySelector("#cloud-form"), ab = root.querySelector('[data-cloud="ab"]');
  // Erst fragen. Die Knöpfe sitzen tiefer als „abmelden“ eben, damit ein Doppeltipp nichts auslöst.
  if (ab) ab.onclick = () => {
    const k = root.querySelector("#cloud-ab");
    k.innerHTML = `<p role="alert"><b>Bist du sicher, dass du dich abmelden willst?</b>${window.KIK_UNTERRICHT.offen() ? " Der Unterricht ist dann auf diesem Gerät nicht mehr zu sehen." : ""}</p><div class="knoepfe" style="margin-top:26px"><button type="button" class="audio-btn" data-ab="nein">Nein</button><button type="button" class="audio-btn ghost" data-ab="ja">Ja, abmelden</button></div>`;
    k.querySelector('[data-ab="nein"]').onclick = neu;
    k.querySelector('[data-ab="ja"]').onclick = () => { cloud.abmelden(); if (riegelAb()) { location.reload(); return; } neu(); t("Abgemeldet. Dein Fortschritt bleibt auf dem Gerät."); };
    k.querySelector('[data-ab="nein"]').focus({preventScroll: true});
  };
  if (!f) return;
  const mail = f.querySelector("#cloud-mail"), wort = f.querySelector("#cloud-wort"), b = f.querySelector('[type="submit"]');
  const sag = x => { const e = document.getElementById("cloud-lage"); if (e) e.textContent = x; };
  f.onsubmit = async e => {
    e.preventDefault(); if (!mail.value || !wort.value) { sag("Trag beides ein."); return; }
    b.disabled = true; b.textContent = "Moment …";
    try { await cloud.anmelden(mail.value, wort.value); if (document.activeElement) document.activeElement.blur(); neu(); t(cloud.stand().fehler || "Angemeldet. Dein Fortschritt ist gesichert."); }
    catch (x) { b.disabled = false; b.textContent = "Anmelden"; sag(x.message); }
  };
  f.querySelector('[data-cloud="neu"]').onclick = async () => { if (!mail.value) { sag("Trag zuerst deine E-Mail ein."); return; } try { await cloud.vergessen(mail.value); sag("Schau in dein Postfach, da ist ein Link zum Zurücksetzen."); } catch (x) { sag(x.message); } };
}
const code = () => VORSATZ + btoa(unescape(encodeURIComponent(JSON.stringify(sammle()))));
function lesen(text){
  text = text.trim();
  if (text.startsWith(VORSATZ)) text = decodeURIComponent(escape(atob(text.slice(VORSATZ.length).replace(/\s+/g, ""))));
  const o = JSON.parse(text);
  if (!o || o.art !== "koran-lernstand" || typeof o.daten !== "object" || !o.daten) throw new Error("fremd");
  return o.daten;
}
// Fügt zusammen statt zu überschreiben: Geschafftes bleibt geschafft, bei der Koran-Seite gilt der neuere Eintrag.
function einspielen(text){
  const d = lesen(text), id = x => typeof x === "string" && /^[a-z]+\d*$/.test(x);
  const liste = k => Array.isArray(d[k]) ? d[k].filter(id) : [];
  const vereint = k => [...new Set([...lies(k, []), ...liste(k)])];
  const gel = vereint("kik-dua-learned"), hatListe = localStorage.getItem("kik-dua-liste") !== null;
  merke("kik-done", vereint("kik-done")); merke("kik-dua-learned", gel);
  if (Array.isArray(d["kik-dua-liste"])) merke("kik-dua-liste", (hatListe ? vereint("kik-dua-liste") : liste("kik-dua-liste")).filter(x => !gel.includes(x)));
  const satz = d["kik-dua-satz"], hier = lies("kik-dua-satz", {});
  if (satz && typeof satz === "object") { Object.keys(satz).filter(id).forEach(k => { if (Number.isInteger(satz[k]) && satz[k] > (hier[k] || 0)) { hier[k] = satz[k]; const j = (d["kik-dua-stufe"] || {})[k], st = lies("kik-dua-stufe", {}); if (Number.isInteger(j) && j > 0) st[k] = j; else delete st[k]; merke("kik-dua-stufe", st); } }); merke("kik-dua-satz", hier); }
  const w = d["kik-dua-wdh"], wh = lies("kik-dua-wdh", {});
  if (w && typeof w === "object") { Object.keys(w).filter(id).forEach(k => { const x = w[k]; if (x && Number.isInteger(x.stufe) && /^\d{4}-\d\d-\d\d$/.test(x.faellig) && (!wh[k] || x.stufe > wh[k].stufe)) wh[k] = {stufe: x.stufe, faellig: x.faellig}; }); merke("kik-dua-wdh", wh); }
  const lese = d["kik-lesestelle"], da = lies("kik-lesestelle", {});
  if (lese && typeof lese === "object") { Object.keys(lese).forEach(k => { if (/^\d{1,3}$/.test(k) && Number.isInteger(lese[k]) && !da[k]) da[k] = lese[k]; }); merke("kik-lesestelle", da); }
  const s = d["kik-koran-seite"], h = stand();
  if (s && gueltig(s.seite) && (!h || (+s.zeit || 0) > h.zeit)) merke("kik-koran-seite", {seite: s.seite, zeit: +s.zeit || 0, khatm: Number.isInteger(s.khatm) ? s.khatm : 0});
  const hs = d["kik-hifz-sure"]; if (Number.isInteger(hs) && hs >= 1 && hs <= 114 && !lies("kik-hifz-sure", 0)) merke("kik-hifz-sure", hs);
  window.KIK_UNTERRICHT.einspielen(d);
  if (id(d["kik-letzte"]) && !lies("kik-letzte", null)) merke("kik-letzte", d["kik-letzte"]);
}
function view(){
  return `<h1>Konto und Fortschritt</h1>${cloudBlock()}
    <h2>Sicherung von Hand</h2><p>Die App merkt sich alles von selbst, auch ohne Konto und ohne Internet. Mit einer Sicherung nimmst du deinen Stand ohne Anmeldung auf ein anderes Gerät mit oder holst ihn zurück, falls du die App löschst.</p><div class="knoepfe"><button type="button" class="audio-btn" data-sich="datei">${I("laden")}Als Datei sichern</button><button type="button" class="audio-btn ghost" data-sich="code">Als Text kopieren</button></div>
    <h2>Zurückholen</h2><div class="knoepfe"><label class="audio-btn ghost">Datei auswählen<input type="file" accept=".json,application/json" class="nur-vorlesen" id="sich-datei"></label></div>
    <label class="feld">Oder kopierten Text einfügen<textarea id="sich-text" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></label>
    <button type="button" class="audio-btn ghost" data-sich="text">Text übernehmen</button>
    <p class="audio-note">Nicht dabei, auch nicht beim Abgleich, sind gespeicherte Suren und eigene Aufnahmen. Die lädst du auf dem neuen Gerät noch einmal.</p>`;
}
function bindSichern(root, neu){
  bindCloud(root, neu);
  const t = window.KIK_AUDIO.toast;
  const rein = x => { try { einspielen(x); t("Dein Stand ist übernommen."); neu(); } catch (e) { t("Das ist keine Sicherung aus dieser App."); } };
  const datei = async () => {
    const f = new File([JSON.stringify(sammle())], `koran-fortschritt-${new Date().toISOString().slice(0, 10)}.json`, {type: "application/json"});
    if (navigator.maxTouchPoints > 0 && navigator.canShare && navigator.canShare({files: [f]})) {
      try { await navigator.share({files: [f]}); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a"), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); t("Sicherung gespeichert.");
  };
  root.querySelectorAll("[data-sich]").forEach(b => { b.onclick = () => {
    if (b.dataset.sich === "datei") datei();
    else if (b.dataset.sich === "text") rein(root.querySelector("#sich-text").value);
    else { const c = code(), hand = () => { const x = root.querySelector("#sich-text"); x.value = c; x.select(); t("Kopier den markierten Text von Hand."); }; navigator.clipboard ? navigator.clipboard.writeText(c).then(() => t("Kopiert. Füg den Text zum Beispiel in deine Notizen ein."), hand) : hand(); }
  }; });
  const f = root.querySelector("#sich-datei"); if (f) f.onchange = async () => { if (f.files[0]) rein(await f.files[0].text()); };
}
window.KIK_FORTSCHRITT = {ohneKonto: () => !!cloud && !cloud.stand().an, stand, setze, info, kurz, block, weiter, bind, view, bindSichern, code, einspielen};
})();
