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
  [...LISTEN, "kik-dua-satz", "kik-dua-stufe", "kik-dua-wdh", "kik-koran-seite", "kik-lesestelle", "kik-hifz-sure", "kik-letzte", ...window.KIK_UNTERRICHT.MITNEHMEN].forEach(k => { const v = lies(k, null); if (v !== null) o.daten[k] = v; });
  return o;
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
  return `<h1>Fortschritt sichern</h1>
    <p>Die App merkt sich alles von selbst: deine Koran-Seite, was du auswendig lernst und deine Lektionen. Du kannst sie schließen und machst später genau dort weiter. Ein Konto oder ein Claude-Projekt brauchst du dafür nicht.</p>
    <p>Der Stand liegt nur auf diesem Gerät. Mit einer Sicherung nimmst du ihn auf ein anderes Gerät mit oder holst ihn zurück, falls du die App löschst.</p>
    <h2>Sichern</h2><div class="knoepfe"><button type="button" class="audio-btn" data-sich="datei">${I("laden")}Als Datei sichern</button><button type="button" class="audio-btn ghost" data-sich="code">Als Text kopieren</button></div>
    <h2>Zurückholen</h2><div class="knoepfe"><label class="audio-btn ghost">Datei auswählen<input type="file" accept=".json,application/json" class="nur-vorlesen" id="sich-datei"></label></div>
    <label class="feld">Oder kopierten Text einfügen<textarea id="sich-text" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></label>
    <button type="button" class="audio-btn ghost" data-sich="text">Text übernehmen</button>
    <p class="audio-note">Nicht dabei sind gespeicherte Suren und eigene Aufnahmen. Die lädst du auf dem neuen Gerät noch einmal.</p>`;
}
function bindSichern(root, neu){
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
window.KIK_FORTSCHRITT = {stand, setze, info, kurz, block, weiter, bind, view, bindSichern, code, einspielen};
})();
