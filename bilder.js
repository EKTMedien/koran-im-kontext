// Erklärung in Bildern: Buchstaben leuchten auf, ein Strahl zählt die Dehnung mit der Rezitation mit, dazu Hör-Vergleich, Quiz und Clip.
// Die Inhalte stehen verschlüsselt im Unterricht (bilder, woerter, toene je Fach), hier ist nur der Ablauf.
// Fehlt der Ton (kein Netz, vom Gerät blockiert), läuft die Animation stumm weiter. Beim Verlassen der Seite endet alles von selbst.
(function(){
"use strict";
const A = new Audio(); A.preload = "auto";
let frei = false, aktiv = null; // aktiv: die Erklärung, die gerade läuft
const TON = () => window.KIK_AUDIO, urls = new Map();
// 0,1 s Stille. Das iPhone erlaubt Ton erst, wenn dasselbe Element einmal direkt beim Tippen gespielt hat.
const STILLE = (() => { const n = 800, b = new DataView(new ArrayBuffer(44 + n)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  t(0, "RIFF"); b.setUint32(4, 36 + n, true); t(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); t(36, "data"); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b.buffer], {type: "audio/wav"})); })();
function entsperre(){ if (frei) return; A.src = STILLE; const p = A.play(); if (p) p.then(() => { frei = true; }, () => {}); }
const warte = (p, ms) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Error("zeit")), ms))]);
const PFEIL = r => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${r ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"}"/></svg>`;

// d: {titel, teile: [{schluessel, name, s | vgl | quiz | clip}], woerter, hole(name) → Blob}
function starte(el, d){
  const T = d.teile; let S = 0, I = 0, an = false, uhr = 0, raf = 0, wort = null, lauf = 0, qi = 0, qr = 0, clipUrl = null;
  el.innerHTML = `<h2>${d.titel}</h2>${T.length > 1 ? `<div class="eb-wahl">${T.map((t, i) => `<button type="button" data-teil="${i}">${t.name}</button>`).join("")}</div>` : ""}
    <div class="eb-buehne"><div class="eb-strich"></div><div class="eb-bild"></div><p class="eb-text" aria-live="polite"></p>
    <div class="eb-knoepfe"><button type="button" data-vor aria-label="Zurück">${PFEIL(0)}</button><button type="button" class="haupt" data-los></button><button type="button" data-nach aria-label="Weiter">${PFEIL(1)}</button></div></div>`;
  const q = s => el.querySelector(s), B = q(".eb-bild"), X = q(".eb-text"), K = q(".eb-strich"), los = q("[data-los]"), wahl = q(".eb-wahl");
  const tonUrl = n => { if (!urls.has(n)) urls.set(n, d.hole(n).then(b => URL.createObjectURL(b)).catch(e => { urls.delete(n); throw e; })); return urls.get(n); };
  const vorab = t => { (t.s || []).forEach(s => s.ton && tonUrl(s.ton[0]).catch(() => {})); [...(t.vgl || []), ...(t.quiz || [])].forEach(x => tonUrl(x.ton[0]).catch(() => {})); };
  const wortHtml = (w, nur) => d.woerter[w].teile.map(x => `<span>${x.map(([k, t]) => `<span data-k="${k}"${nur && k === "a" ? ' class="g"' : ""}>${t}</span>`).join("")}</span>`).join(nur ? " " : "");

  function baum(s){
    return `<div class="eb-baum"><p class="kopf">${s.frage}</p>${s.baum.map((a, i) => { const zu = T.findIndex(t => t.schluessel === a.zu), n = zu < 0 ? "div" : "button";
      return `<${n}${zu < 0 ? "" : ` type="button" data-zu="${zu}"`} class="ast" style="animation-delay:${.4 + i * .65}s"><span class="z${a.z.startsWith("ـ") ? " hoch" : ""}" lang="ar">${a.z}</span><span><b>${a.b}</b><small>${a.k}</small></span><span class="l">${a.l}</span></${n}>`; }).join("")}</div>`;
  }
  function zeigeWort(s){
    const basis = S + "|" + (s.wie || s.w);
    if (wort !== basis || !q(".eb-wort")) { B.innerHTML = '<div class="eb-wort" lang="ar" dir="rtl"></div><div class="eb-klammer"></div><div class="eb-takte"></div>'; wort = basis; }
    const w = q(".eb-wort"), roh = d.woerter[s.w].teile;
    if (w.children.length !== roh.length) w.innerHTML = wortHtml(s.w);
    else roh.forEach((x, i) => x.forEach(([k, t], j) => { const e = w.children[i].children[j]; if (e.textContent !== t) e.textContent = t; }));
    w.className = `eb-wort${s.dim ? " dim" : ""}${s.weg ? " weg" : ""}${roh.flat().map(x => x[1]).join("").length > 7 ? " lang" : ""}`;
    w.querySelectorAll("[data-k]").forEach(e => { const k = e.dataset.k; e.className = !k ? "" : (s.g || []).includes(k) ? "g" : (s.m || []).includes(k) ? "m" + (s.blitz ? " blitz" : "") : ""; });
    const kl = q(".eb-klammer"); kl.classList.toggle("da", !!s.kl); kl.innerHTML = (s.kl || []).map(x => `<span>${x}</span>`).join("");
    q(".eb-takte").innerHTML = s.bahn ? `<div class="eb-bahn" dir="rtl"><span class="ba" lang="ar">${s.bahn[0]}</span><div class="bs"><b></b>${"<i></i>".repeat(s.bahn[1])}<strong></strong></div><span class="bm${s.bahn[2] === "ء" ? " klein" : ""}" lang="ar">${s.bahn[2]}</span></div>`
      : s.reihen ? `<div class="eb-reihen">${s.reihen.map(n => `<p data-n="${n}">${Array.from({length: n}, (_, i) => `<i style="animation-delay:${.9 + i * .3}s"></i>`).join("")}</p>`).join("")}</div>`
      : s.zerl ? `<div class="eb-zerlegt" dir="rtl"><span lang="ar">${s.zerl[0]}</span><em>=</em><span lang="ar">${s.zerl[1]}</span><em>+</em><span lang="ar">${s.zerl[2]}</span></div>` : "";
  }
  function zeigeClip(t){
    B.innerHTML = '<div class="eb-clip"><span class="dreher"></span></div>'; X.innerHTML = t.text; const hier = S;
    warte(d.hole(t.clip), 60000).then(b => {
      if (!el.isConnected || S !== hier) return; if (clipUrl) URL.revokeObjectURL(clipUrl);
      clipUrl = URL.createObjectURL(b); B.innerHTML = '<div class="eb-clip"><video controls playsinline preload="metadata"></video></div>';
      const v = q("video"); v.src = clipUrl; v.onplay = () => { TON().stop(); };
    }).catch(() => { if (el.isConnected && S === hier) B.innerHTML = '<div class="eb-clip"><button type="button" class="nochmal" data-clip>Clip laden</button></div>'; });
  }
  function zeig(){
    const t = T[S]; if (wahl) [...wahl.children].forEach((b, i) => { b.setAttribute("aria-pressed", i === S); if (i === S && wahl.scrollWidth > wahl.clientWidth) wahl.scrollTo({left: b.offsetLeft - wahl.offsetLeft - 60, behavior: "smooth"}); });
    K.hidden = q(".eb-knoepfe").hidden = !t.s; X.classList.remove("gut", "schlecht");
    if (!t.s) wort = null;
    if (t.clip) return zeigeClip(t);
    if (t.vgl) { B.innerHTML = `<div class="eb-vgl">${t.vgl.map((v, i) => `<button type="button" data-hoer="${i}"><span class="vw" lang="ar" dir="rtl">${wortHtml(v.w, true)}</span><span class="vr"><b>${v.name}</b><small>${v.l} Ḥarakāt</small><i><b></b></i></span></button>`).join("")}</div>`; X.innerHTML = t.text; return; }
    if (t.quiz) {
      if (qi >= t.quiz.length) { B.innerHTML = `<div class="eb-quiz"><p class="erg">${qr} von ${t.quiz.length}</p><button type="button" class="nochmal" data-neu>Noch einmal</button></div>`; X.innerHTML = qr === t.quiz.length ? "Alles richtig. Du hast es verstanden." : "Schau dir die Beispiele noch einmal an, dann sitzt es."; return; }
      const f = t.quiz[qi]; B.innerHTML = `<div class="eb-quiz"><p class="qn">Frage ${qi + 1} von ${t.quiz.length}</p><p class="qw" lang="ar" dir="rtl">${f.w}</p><div class="qa">${t.arten.map((a, i) => `<button type="button" data-ant="${i}">${a}</button>`).join("")}</div></div>`; X.innerHTML = `${f.vor ? f.vor + " " : ""}${t.frage}`; return;
    }
    const s = t.s[I]; K.innerHTML = t.s.map((_, i) => `<i class="${i < I ? "war" : ""}"><b></b></i>`).join(""); X.innerHTML = s.t;
    q("[data-vor]").disabled = I === 0; q("[data-nach]").disabled = I === t.s.length - 1;
    if (s.w) zeigeWort(s); else { wort = null; B.innerHTML = s.gross ? `<div class="eb-gross" lang="ar" dir="rtl">${s.gross.split(" ").map(x => `<span>${x}</span>`).join("")}</div>` : baum(s); }
  }
  const durch = () => { const t = T[S].s; return !!t && I === t.length - 1 && K.children[I].firstChild.style.width === "100%"; };
  function knopf(){ const t = T[S].s; if (t) los.textContent = an ? "Pause" : durch() ? (S < T.length - 1 ? "Nächstes Beispiel" : "Noch einmal") : I ? "Weiter" : "Start"; }
  function halt(){
    an = false; lauf++; clearTimeout(uhr); cancelAnimationFrame(raf); A.pause(); if (aktiv === halt) aktiv = null;
    el.querySelectorAll(".puls,.blitz").forEach(e => e.classList.remove("puls", "blitz")); el.querySelectorAll(".eb-vgl .an").forEach(e => { e.classList.remove("an"); e.querySelector("i b").style.width = 0; }); knopf();
  }
  const insBild = () => q(".eb-buehne").scrollIntoView({block: "nearest", behavior: "smooth"}); // auf dem iPhone läge der Knopf sonst unter dem Menü
  function beginne(){ const x = halt; if (aktiv && aktiv !== x) aktiv(); if (TON().stand().spielt || TON().stand().laedt) TON().stop(); aktiv = x; entsperre(); vorab(T[S]); }
  // Spielt einen Ton und meldet je Bild die Stelle. Ohne Ton zählt eine Uhr weiter, damit die Animation nie hängen bleibt.
  function spiele(n, dauer, bild, ende){
    const m = ++lauf; let stumm = false, los0 = 0, da = false;
    const uhrwerk = () => { stumm = true; da = true; los0 = performance.now(); };
    warte(tonUrl(n), 4000).then(u => { if (m !== lauf) return; A.src = u; return warte(A.play(), 3000); }).then(() => { if (m === lauf) { frei = true; da = true; } }).catch(() => { if (m === lauf) { A.pause(); uhrwerk(); } });
    const f = () => {
      if (m !== lauf) return; if (!el.isConnected) { halt(); return; }
      if (da && !stumm && A.paused && !A.ended) { halt(); return; } // Anruf, Kopfhörer gezogen, anderer Ton
      const t = !da ? 0 : stumm ? (performance.now() - los0) / 1000 : A.currentTime, g = !stumm && A.duration ? A.duration : dauer; bild(t, g);
      if (da && (stumm ? t >= dauer : A.ended)) { ende(); return; } raf = requestAnimationFrame(f);
    }; raf = requestAnimationFrame(f);
  }
  function weiter(){
    clearTimeout(uhr); cancelAnimationFrame(raf); an = true; knopf(); const t = T[S], s = t.s[I], strich = K.children[I].firstChild, letzter = I === t.s.length - 1;
    const fertig = () => { if (!an) return; if (letzter) { strich.style.width = "100%"; halt(); } else { I++; zeig(); weiter(); } };
    if (s.ton) {
      const [n, von, bis, dauer] = s.ton, k = s.bahn ? s.bahn[1] : 0, a = q('.eb-wort [data-k="a"]'), h = q('.eb-wort [data-k="h"]'), bahn = q(".eb-bahn"); let vorher = -1;
      uhr = setTimeout(() => spiele(n, dauer, (z, g) => {
        const p = z >= von && z <= bis; if (a) a.classList.toggle("puls", p); if (h && k) h.classList.toggle("blitz", z > bis && z < bis + .6);
        if (bahn) { const x = Math.max(0, Math.min(1, (z - von) / (bis - von))), c = x > 0 ? Math.min(k, Math.floor(x * k) + 1) : 0, st = bahn.querySelector("strong"); bahn.querySelector(".bs>b").style.transform = `scaleX(${x})`;
          if (c !== vorher) { vorher = c; st.textContent = c || ""; st.classList.remove("pop"); void st.offsetWidth; st.classList.add("pop"); } bahn.classList.toggle("an", p); if (x >= 1) bahn.classList.add("treffer"); }
        strich.style.width = Math.min(100, 100 * z / g) + "%";
      }, () => { uhr = setTimeout(fertig, 1300); }), 900);
    } else {
      const m = ++lauf, d0 = s.ms || Math.max(2600, 1300 + X.textContent.length * 46), t0 = performance.now();
      const f = () => { if (m !== lauf) return; if (!el.isConnected) { halt(); return; } const p = (performance.now() - t0) / d0; strich.style.width = Math.min(100, p * 100) + "%"; if (p < 1) raf = requestAnimationFrame(f); else fertig(); }; raf = requestAnimationFrame(f);
    }
  }
  function geh(s, i, start){ halt(); if (s !== S && T[s].quiz) qi = qr = 0; S = s; I = i; zeig(); knopf(); if (start) { insBild(); beginne(); if (T[S].s) weiter(); } }
  function hoer(i){
    halt(); beginne(); const v = T[S].vgl[i], b = B.querySelectorAll("[data-hoer]")[i], l = b.querySelector("i b"), [n, von, bis, dauer] = v.ton, max = Math.max(...T[S].vgl.map(x => x.ton[2] - x.ton[1])); b.classList.add("an");
    spiele(n, dauer, z => { l.style.width = Math.max(0, Math.min(1, (z - von) / (bis - von))) * (bis - von) / max * 100 + "%"; }, () => { b.classList.remove("an"); if (aktiv === halt) aktiv = null; });
  }
  function antwort(i){
    const t = T[S], f = t.quiz[qi], ok = i === f.r; if (ok) qr++; beginne();
    B.querySelectorAll("[data-ant]").forEach((b, j) => { b.disabled = true; if (j === f.r) b.className = "ok"; else if (j === i) b.className = "nein"; });
    X.innerHTML = `<b>${ok ? "Richtig." : "Fast."}</b> ${f.e}`; q(".eb-quiz").insertAdjacentHTML("beforeend", `<button type="button" class="nochmal" data-frage>${qi < t.quiz.length - 1 ? "Nächste Frage" : "Ergebnis"}</button>`);
    spiele(f.ton[0], f.ton[3], () => {}, () => { if (aktiv === halt) aktiv = null; });
  }
  el.onclick = e => {
    const x = n => { const b = e.target.closest(`[data-${n}]`); return b && el.contains(b) ? b : null; }; let b;
    if (b = x("teil")) return geh(+b.dataset.teil, 0, true);
    if (x("los")) { if (an) return halt(); if (durch()) return geh((S + 1) % T.length, 0, true); insBild(); beginne(); return weiter(); }
    if (x("vor")) return geh(S, I - 1, true); if (x("nach")) return geh(S, I + 1, true); if (b = x("zu")) return geh(+b.dataset.zu, 0, true);
    if (b = x("hoer")) return b.classList.contains("an") ? halt() : hoer(+b.dataset.hoer); if (b = x("ant")) return antwort(+b.dataset.ant);
    if (x("frage")) { halt(); qi++; return zeig(); } if (x("neu")) { halt(); qi = qr = 0; return zeig(); } if (x("clip")) return zeig();
    if (e.target.closest(".eb-wort") && !an && T[S].s[I].ton) { zeig(); beginne(); weiter(); }
  };
  zeig(); knopf();
}
const alleAus = () => { if (aktiv) aktiv(); };
addEventListener("hashchange", alleAus); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") alleAus(); });
addEventListener("kik-ton", () => { const s = TON().stand(); if (s.spielt || s.laedt) alleAus(); });
window.KIK_BILD = {starte};
})();
