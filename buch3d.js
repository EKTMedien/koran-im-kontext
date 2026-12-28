// 3D-Koran der Startseite (three.js, lokal eingebunden). Einband, Prägung und Buchseiten werden im Browser gezeichnet,
// es gibt keine Bilddateien. Stil: tiefgrüner Ledereinband mit erhabener Goldprägung, Licht wandert darüber, Sterne schweben
// davor. Unten auf dem Deckel leuchtet die Moschee des Propheten in Medina, innen liegen die beiden Schmuckseiten in der
// echten Seitenschrift (mushaf.js). Arabische Bindung: Der Buchrücken liegt rechts, der Deckel klappt nach rechts auf.
(function(){
"use strict";
const B = 2.1, H = 3.0, D = 0.46;
const RUHE = {x: 0.1, y: 0.44, z: -.2}, OFFEN = 2.98, BLAETTER = 4;
const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let T = null, laden = null, renderer, scene, cam, buch, deckel, schein, key, glut, sterne = [], staub, leder, blaetter = [], eintritt = null, schonDa = false, seiteRechts, seiteLinks;
let canvas, box = null, aktiv = false, sichtbar = true, raf = 0, fertig = null;
let dreh = {x: RUHE.x, y: RUHE.y, vx: 0, vy: 0}, griff = null, auf = 0, oeffnen = null, t0 = 0, beiTipp = () => {};
const beobachter = "IntersectionObserver" in window ? new IntersectionObserver(e => { sichtbar = e[0].isIntersecting; if (sichtbar) lauf(); }) : null;

function ladeBibliothek(){
  if (window.THREE) return Promise.resolve();
  if (!laden) laden = new Promise((ok, nein) => {
    const s = document.createElement("script");
    s.src = "three.min.js"; s.onload = ok;
    s.onerror = () => { laden = null; nein(new Error("three.min.js nicht geladen")); };
    document.head.appendChild(s);
  });
  return laden;
}

/* ───────── Zeichnungen ───────── */
function leinwand(w, h){ const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function stern(c, x, y, r, n, tiefe, dreh0){
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = dreh0 + i * Math.PI / n, q = i % 2 ? r * tiefe : r;
    c[i ? "lineTo" : "moveTo"](x + q * Math.sin(a), y - q * Math.cos(a));
  }
  c.closePath();
}
function blatt(c, x, y, a, r1, r2, breite){
  const p = (r, w) => [x + r * Math.sin(a) + w * Math.cos(a), y - r * Math.cos(a) + w * Math.sin(a)];
  const m = (r1 + r2) / 2;
  c.beginPath(); c.moveTo(...p(r1, 0));
  c.quadraticCurveTo(...p(m, breite), ...p(r2, 0));
  c.quadraticCurveTo(...p(m, -breite), ...p(r1, 0));
}
// Ranke: Welle mit Blättern und Blüten, füllt die Zierleiste
function ranke(c, x0, y0, x1, y1, n, hub){
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, p = (t, q) => [x0 + ux * t - uy * q, y0 + uy * t + ux * q], b = L / n;
  c.lineWidth = 3; c.beginPath();
  for (let i = 0; i <= n * 16; i++) { const t = i / 16 * b; c[i ? "lineTo" : "moveTo"](...p(t, hub * Math.sin(i / 16 * Math.PI))); }
  c.stroke();
  for (let i = 0; i < n; i++) {
    const v = i % 2 ? -1 : 1, [mx, my] = p((i + .5) * b, -v * hub * .1), w = Math.atan2(uy, ux);
    for (const d of [-1.05, -.5, 0, .5, 1.05]) { blatt(c, mx, my, w + (v > 0 ? Math.PI : 0) + d, 3, hub * (d ? .95 : 1.12), hub * .26); c.fill(); }
    const [kx, ky] = p(i * b, 0); c.beginPath(); c.arc(kx, ky, hub * .2, 0, 7); c.fill();
  }
}
// Spitzbogen mit der Spitze oben, unten offen auf Höhe y1
function bogen(c, x, y0, y1, r){ const s = y0 + r * 1.15; c.beginPath(); c.moveTo(x - r, y1); c.lineTo(x - r, s); c.bezierCurveTo(x - r, s - r * .62, x - r * .42, s - r * .86, x, y0); c.bezierCurveTo(x + r * .42, s - r * .86, x + r, s - r * .62, x + r, s); c.lineTo(x + r, y1); }
const MITTE = {x: 512, y: 668, r: 262}, STADT = {x: 512, y: 1306, r: 262};
// Alles, was erhaben und golden ist. Farbe, Relief und Metall entstehen aus derselben Zeichnung.
function praegung(c, w, h){
  c.strokeStyle = c.fillStyle = "#fff"; c.lineJoin = c.lineCap = "round";
  const rahmen = (e, s) => { c.lineWidth = s; c.strokeRect(e, e, w - 2 * e, h - 2 * e); };
  // Rand aus kleinen Bögen, dann Ranke
  for (const [n, laenge, setz] of [[20, w - 60, (t, v) => [30 + t, v < 0 ? 30 : h - 30]], [29, h - 60, (t, v) => [v < 0 ? 30 : w - 30, 30 + t]]])
    for (const v of [-1, 1]) for (let i = 0; i < n; i++) { const [x, y] = setz((i + .5) * laenge / n, v), a = n === 20 ? (v < 0 ? 0 : Math.PI) : (v < 0 ? -Math.PI / 2 : Math.PI / 2); c.beginPath(); c.arc(x, y, laenge / n / 2 - 1, a, a + Math.PI); c.closePath(); c.fill(); }
  rahmen(26, 8); rahmen(66, 5); rahmen(148, 9);
  const m = 107;
  ranke(c, 152, m, w - 152, m, 10, 23); ranke(c, w - 152, h - m, 152, h - m, 10, 23);
  ranke(c, w - m, 152, w - m, h - 152, 16, 23); ranke(c, m, h - 152, m, 152, 16, 23);
  for (const [x, y] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) { stern(c, x, y, 52, 8, .5, 0); c.fill(); }
  // Spitzbogen und Zwickel
  c.lineWidth = 13; bogen(c, 512, 172, h - 150, 322); c.stroke(); c.lineWidth = 4; bogen(c, 512, 204, h - 150, 298); c.stroke();
  for (const v of [-1, 1]) {
    const x = 512 + v * 344, y = 172, a0 = v < 0 ? Math.PI / 2 : Math.PI;
    for (let i = 0; i <= 5; i++) { blatt(c, x, y, a0 + i * Math.PI / 10, 34, [150, 128, 118, 128, 168, 196][v < 0 ? i : 5 - i], 14); c.fill(); }
    c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill(); stern(c, 512 + v * 218, 214, 21, 8, .45, 0); c.fill(); stern(c, 512 + v * 318, 398, 16, 8, .45, 0); c.fill();
  }
  // Große Rosette mit dem Schriftfeld
  const {x, y, r} = MITTE;
  c.lineWidth = 12; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, b = a + Math.PI / 16;
    blatt(c, x, y, a, r + 4, r + (i % 2 ? 34 : 58), 15); c.fill(); c.beginPath(); c.arc(x + (r + 17) * Math.sin(b), y - (r + 17) * Math.cos(b), 7, 0, 7); c.fill();
    c.lineWidth = 6; blatt(c, x, y, a, 182, r - 4, 38); c.stroke(); blatt(c, x, y, a, 200, r - 20, 13); c.fill();
    c.beginPath(); c.arc(x + 236 * Math.sin(b), y - 236 * Math.cos(b), 9, 0, 7); c.fill();
  }
  c.lineWidth = 9; c.beginPath(); c.arc(x, y, 180, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(x, y, 166, 0, 7); c.stroke();
  c.textAlign = "center"; c.direction = "rtl"; c.lineWidth = 3;
  c.font = "700 128px Amiri"; c.fillText("القرآن", x, y + 2); c.strokeText("القرآن", x, y + 2); c.font = "700 104px Amiri"; c.fillText("الكريم", x, y + 112); c.strokeText("الكريم", x, y + 112);
  // Lampe unter der Bogenspitze
  c.lineWidth = 4; c.beginPath(); c.moveTo(512, 210); c.lineTo(512, 262); c.stroke(); stern(c, 512, 304, 40, 8, .5, 0); c.fill();
  // Moschee des Propheten in Medina im Halbkreis
  const st = STADT; c.lineWidth = 12; c.beginPath(); c.arc(st.x, st.y, st.r, Math.PI, 0); c.closePath(); c.stroke();
  for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + (i + .5) * Math.PI / 13; blatt(c, st.x, st.y, a, st.r + 5, st.r + 36, 13); c.fill(); }
  // Schwebende Sterne im Bogenfeld
  for (const [a, b, g] of [[258, 452, 17], [766, 452, 17], [236, 548, 9], [788, 548, 9], [262, 930, 22], [762, 930, 22], [232, 1030, 11], [792, 1030, 11], [330, 1012, 10], [694, 1012, 10], [236, 1150, 17], [788, 1150, 17], [372, 356, 11], [652, 356, 11]]) { stern(c, a, b, g, 8, .42, 0); c.fill(); }
}
function moschee(c, licht){
  const {x, y, r} = STADT; c.save(); c.beginPath(); c.arc(x, y, r - 6, Math.PI, 0); c.closePath(); c.clip();
  const g = c.createRadialGradient(x, y - 20, 20, x, y - 20, r); g.addColorStop(0, "#fff4d2"); g.addColorStop(.45, "#f2c273"); g.addColorStop(1, "#6b4a18"); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, r);
  const f = licht ? "#0c0f08" : "#22301f"; c.fillStyle = f;
  const kuppel = (a, b, q, k) => { c.fillStyle = k; c.fillRect(a - q, b, 2 * q, 26); c.beginPath(); c.moveTo(a - q, b); c.bezierCurveTo(a - q * 1.14, b - q * .9, a - q * .4, b - q * 1.12, a, b - q * 1.5); c.bezierCurveTo(a + q * .4, b - q * 1.12, a + q * 1.14, b - q * .9, a + q, b); c.fill(); c.fillRect(a - 2, b - q * 1.5 - 18, 4, 20); };
  const turm = (a, b, q) => { c.fillStyle = f; c.fillRect(a - q, b, 2 * q, y - b); c.fillRect(a - q * 1.7, b + 34, q * 3.4, 7); c.fillRect(a - q * 1.7, b + 78, q * 3.4, 7); c.beginPath(); c.moveTo(a - q, b); c.quadraticCurveTo(a - q, b - 14, a, b - 32); c.quadraticCurveTo(a + q, b - 14, a + q, b); c.fill(); };
  turm(x - 128, y - 184, 9); turm(x + 128, y - 184, 9); turm(x - 196, y - 124, 7); turm(x + 196, y - 124, 7);
  kuppel(x - 82, y - 84, 25, f); kuppel(x + 82, y - 84, 25, f); kuppel(x, y - 104, 52, licht ? "#0a3a26" : "#14724f");
  c.fillStyle = f; c.fillRect(x - r, y - 80, 2 * r, 80);
  c.fillStyle = "#ffe2a6"; for (let i = -6; i <= 6; i++) { bogen(c, x + i * 38, y - 62, y, 11); c.fill(); }
  c.restore();
}
function rauschen(c, w, h, staerke){
  const d = c.getImageData(0, 0, w, h), p = d.data;
  let s = 7;
  for (let i = 0; i < p.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const n = (s / 2147483647 - .5) * staerke;
    p[i] += n; p[i + 1] += n; p[i + 2] += n;
  }
  c.putImageData(d, 0, 0);
}
function einbandTexturen(){
  // Gezeichnet wird in 1024 × 1463, die Leinwand ist Q-mal so fein, damit das Gold auch auf dem iPhone scharf bleibt
  const w = 1024, h = 1463, Q = 1.5, farbig = t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }, neu = () => { const l = leinwand(w * Q, h * Q); l[1].scale(Q, Q); return l; };
  const lege = (c, k, x = 0, y = 0) => c.drawImage(k, x, y, w, h), koernig = (c, s) => rauschen(c, c.canvas.width, c.canvas.height, s);
  let z = 11; const zufall = () => (z = z * 16807 % 2147483647) / 2147483647;
  const [m, mc] = neu(); praegung(mc, w, h);
  // Gold mit heller Kante oben links und dunkler unten rechts
  const kante = (dx, dy, farbe) => { const [k, c] = neu(); lege(c, m); c.globalCompositeOperation = "destination-out"; lege(c, m, dx, dy); c.globalCompositeOperation = "source-in"; c.fillStyle = farbe; c.fillRect(0, 0, w, h); return k; };
  const [ku, kc] = neu(); lege(kc, m); kc.globalCompositeOperation = "source-in";
  const g = kc.createLinearGradient(0, 0, w * .5, h); ["#f8dfa4", "#dcae5c", "#f1cf8a", "#c8964a", "#eac47c", "#cf9f52"].forEach((f, i) => g.addColorStop(i / 5, f)); kc.fillStyle = g; kc.fillRect(0, 0, w, h);
  const [k1, f] = neu(), feld = f.createRadialGradient(512, 640, 200, 512, 731, 960);
  feld.addColorStop(0, "#0f6046"); feld.addColorStop(.6, "#0a4633"); feld.addColorStop(1, "#052c20"); f.fillStyle = feld; f.fillRect(0, 0, w, h);
  f.fillStyle = "rgba(2,24,17,.62)"; f.fillRect(66, 66, w - 132, 82); f.fillRect(66, h - 148, w - 132, 82); f.fillRect(66, 148, 82, h - 296); f.fillRect(w - 148, 148, 82, h - 296);
  const nacht = f.createRadialGradient(512, 668, 120, 512, 668, 700); nacht.addColorStop(0, "#0d5a42"); nacht.addColorStop(.45, "#063827"); nacht.addColorStop(1, "#021a12"); f.fillStyle = nacht; bogen(f, 512, 172, h - 150, 322); f.fill();
  for (let i = 0; i < 200; i++) { f.fillStyle = `rgba(250,226,170,${.2 + zufall() * .5})`; f.beginPath(); f.arc(210 + zufall() * 604, 420 + zufall() * 880, .6 + zufall() * 1.3, 0, 7); f.fill(); }
  f.fillStyle = "#03251a"; f.beginPath(); f.arc(MITTE.x, MITTE.y, 180, 0, 7); f.fill();
  moschee(f); koernig(f, 9);
  f.save(); f.shadowColor = "rgba(0,10,6,.95)"; f.shadowBlur = 15 * Q; f.shadowOffsetX = 3 * Q; f.shadowOffsetY = 7 * Q; lege(f, ku); f.restore();
  lege(f, kante(2.2, 3, "rgba(255,248,224,.85)")); lege(f, kante(-2.2, -3, "rgba(84,52,12,.8)"));
  // Relief: Ledernarbung und eine weiche Kante, damit die Prägung rund wirkt
  const [k2, r] = neu(); r.fillStyle = "#3c3c3c"; r.fillRect(0, 0, w, h);
  for (let i = 0; i < 15000; i++) { const q = 2 + zufall() * 4.5; r.strokeStyle = `rgba(${zufall() < .5 ? "20,20,20" : "104,104,104"},.4)`; r.lineWidth = 1.1; r.beginPath(); r.arc(zufall() * w, zufall() * h, q, zufall() * 6, zufall() * 6 + 2); r.stroke(); }
  r.shadowColor = "#fff"; r.shadowOffsetX = 3 * w * Q; r.shadowBlur = 10 * Q; lege(r, m, -3 * w); r.shadowBlur = 3.5 * Q; r.globalAlpha = .75; lege(r, m, -3 * w);
  const [k3, o] = neu(), [km, oc] = neu(); lege(oc, m); oc.globalCompositeOperation = "source-in"; oc.fillStyle = "rgb(0,88,205)"; oc.fillRect(0, 0, w, h);
  o.fillStyle = "rgb(0,142,10)"; o.fillRect(0, 0, w, h); lege(o, km);
  // Was von selbst leuchtet: Moschee und Lampe
  const [k4, e] = neu(); e.fillStyle = "#000"; e.fillRect(0, 0, w, h);
  const schimmer = (x, y, q, a) => { const v = e.createRadialGradient(x, y, 4, x, y, q); v.addColorStop(0, `rgba(255,206,120,${a})`); v.addColorStop(1, "rgba(220,160,70,0)"); e.fillStyle = v; e.fillRect(x - q, y - q, 2 * q, 2 * q); };
  schimmer(512, 304, 150, .6); schimmer(STADT.x, STADT.y - 100, 380, .3); schimmer(MITTE.x, MITTE.y, 320, .16); moschee(e, true);
  return {map: farbig(new T.CanvasTexture(k1)), bumpMap: new T.CanvasTexture(k2), orm: new T.CanvasTexture(k3), licht: farbig(new T.CanvasTexture(k4))};
}
function schnittTextur(waagerecht){
  const [k, c] = leinwand(waagerecht ? 512 : 64, waagerecht ? 64 : 512), w = k.width, h = k.height;
  c.fillStyle = "#e2c07a"; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 64; i++) { c.fillStyle = `rgba(104,72,18,${.10 + .22 * ((i * 37) % 11) / 11})`; waagerecht ? c.fillRect(0, i, w, .6) : c.fillRect(i, 0, .6, h); }
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return t;
}
// Die beiden Schmuckseiten am Anfang: rechts al-Fātiḥa, links der Beginn von al-Baqara
function schmuckseite(nr){
  const w = 900, h = 1300, [k, c] = leinwand(w, h), gold = "#c39a4c", rand = "#0c4a37", gruen = "#06301f", creme = "#fdf8ea";
  const feld = (e, f) => { c.fillStyle = f; c.fillRect(e, e, w - 2 * e, h - 2 * e); };
  feld(0, creme); feld(34, gold); feld(40, rand); feld(128, gold); feld(136, gruen); feld(150, gold);
  c.fillStyle = c.strokeStyle = "#e9cd8d";
  ranke(c, 126, 84, w - 126, 84, 9, 26); ranke(c, w - 126, h - 84, 126, h - 84, 9, 26); ranke(c, w - 84, 126, w - 84, h - 126, 15, 26); ranke(c, 84, h - 126, 84, 126, 15, 26);
  for (const [x, y] of [[84, 84], [w - 84, 84], [84, h - 84], [w - 84, h - 84]]) { c.fillStyle = gold; stern(c, x, y, 38, 8, .72, 0); c.fill(); c.fillStyle = "#fdf6e8"; stern(c, x, y, 20, 8, .6, 0); c.fill(); }
  const x = w / 2, y = h / 2, oben = 156, hoehe = 128;
  // Felder für Name und Seitenzahl
  for (const [y0, t, gr] of [[oben, nr ? "سُورَةُ البَقَرَةِ" : "سُورَةُ الفَاتِحَةِ", 60], [h - oben - hoehe, nr ? "٢" : "١", 54]]) {
    c.fillStyle = rand; c.fillRect(156, y0, w - 312, hoehe);
    c.fillStyle = "#e9cd8d"; for (const v of [-1, 1]) for (const d of [-1, -.5, 0, .5, 1]) { blatt(c, x + v * 206, y0 + hoehe / 2, v * Math.PI / 2 + d, 8, 62, 12); c.fill(); }
    c.fillStyle = creme; c.strokeStyle = gold; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y0 + hoehe / 2, 192, 48, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = "#17211d"; c.textAlign = "center"; c.direction = "rtl"; c.font = `700 ${gr}px Amiri`; c.fillText(t, x, y0 + hoehe / 2 + gr * .3);
  }
  // Textfeld: ovales Feld auf grünem Grund mit Blüten in den Ecken
  const y1 = oben + hoehe + 8, h1 = h - 2 * y1;
  c.fillStyle = gruen; c.fillRect(156, y1, w - 312, h1);
  c.fillStyle = "#e9cd8d";
  for (const [ex, ey, a0] of [[156, y1, Math.PI / 2], [w - 156, y1, Math.PI], [w - 156, y1 + h1, -Math.PI / 2], [156, y1 + h1, 0]]) for (let i = 0; i <= 4; i++) { blatt(c, ex, ey, a0 + i * Math.PI / 8, 14, 120, 15); c.fill(); }
  c.fillStyle = gold; c.beginPath(); c.ellipse(x, y, 292, 356, 0, 0, 7); c.fill();
  c.fillStyle = creme; c.beginPath(); c.ellipse(x, y, 282, 346, 0, 0, 7); c.fill();
  c.fillStyle = "#17211d"; c.textAlign = "center"; c.direction = "rtl";
  const z = window.MUSHAF.BLATT[nr], n = z.length + nr, schritt = nr ? 82 : 84;
  let yy = y - (n - 1) * schritt / 2 + 18;
  if (nr) { c.font = "400 44px Amiri"; c.fillText("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", x, yy); yy += schritt; }
  c.font = `54px Mushaf${nr + 1}`;
  z.forEach(t => { c.fillText(t, x, yy); yy += schritt; });
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ───────── Modell ───────── */
function platte(b, h, d, r, mat){
  const s = new T.Shape(), x = b / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new T.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 3, curveSegments: 8});
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + x) / b, (p.getY(i) + y) / h);
  return new T.Mesh(g, mat);
}
// Dunkler Raum mit wenigen Lichtflächen: warm von links oben, kühl von rechts
function umgebung(){
  const s = new T.Scene(), g = new T.BoxGeometry();
  s.add(new T.Mesh(g, new T.MeshBasicMaterial({color: 0x4a4a38, side: T.BackSide})));
  s.children[0].scale.setScalar(20);
  const licht = (x, y, z, a, b, c, k, f) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({color: new T.Color(...f).multiplyScalar(k)})); m.position.set(x, y, z); m.scale.set(a, b, c); s.add(m); };
  const warm = [1, .92, .78], kuehl = [.72, .95, .86];
  licht(0, 9, 3, 9, .2, 5, 9, warm); licht(-9, 2, 4, .2, 8, 4, 10, warm); licht(9, 3, 1, .2, 6, 3, 7, kuehl); licht(-3, 3, 9.5, 5, 4, .2, 3, warm); licht(4, -5, 9, 5, 2, .2, 1.4, kuehl);
  const p = new T.PMREMGenerator(renderer), r = p.fromScene(s, .03).texture; p.dispose(); return r;
}
function schwebendes(){
  const s = new T.Shape(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? .4 : 1; s[i ? "lineTo" : "moveTo"](q * Math.sin(a), q * Math.cos(a)); }
  const form = new T.ExtrudeGeometry(s, {depth: .02, bevelEnabled: true, bevelThickness: .2, bevelSize: .24, bevelSegments: 1});
  const stern3d = new T.MeshStandardMaterial({color: 0xe2b562, metalness: 1, roughness: .26, flatShading: true});
  for (const [x, y, z, g] of [[-1.55, 1.45, .3, .1], [1.62, 1.62, -.5, .15], [-1.75, -.55, -.8, .08], [1.6, -1.4, .5, .11], [-1.35, -1.62, .4, .07], [1.95, .15, -1.2, .07], [-2.8, .8, -1, .13], [2.9, -.6, -.6, .15], [-3.4, -1.1, .2, .11], [3.7, 1.2, -1.4, .12]]) {
    const m = new T.Mesh(form, stern3d); m.scale.setScalar(g); m.position.set(x, y, z); m.userData = {x, y, p: x * 3 + y}; scene.add(m); sterne.push(m);
  }
  const n = 170, p = new Float32Array(n * 3); let z = 5; const f = () => (z = z * 16807 % 2147483647) / 2147483647 - .5;
  for (let i = 0; i < n; i++) { p[i * 3] = f() * 11; p[i * 3 + 1] = f() * 6; p[i * 3 + 2] = f() * 4 - .6; }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3));
  staub = new T.Points(g, new T.PointsMaterial({color: 0xf6dfae, size: .018, transparent: true, opacity: .75, depthWrite: false})); scene.add(staub);
}
// Ein Blatt, das sich beim Umschlagen biegt. u läuft vom freien Rand (0) zum Rücken (1).
function baueBlatt(b, h, vorn, hinten){
  const g = new T.PlaneGeometry(b, h, 18, 1), m = new T.Group();
  m.add(new T.Mesh(g, vorn), new T.Mesh(g, hinten)); m.userData = {g, b}; return m;
}
function biege(m, a, versatz){
  const {g, b} = m.userData, p = g.attributes.position, n = 18, d = b / n, c = Math.sin(a) * 1.15;
  let x = -versatz * Math.sin(a), z = -versatz * Math.cos(a);
  for (let i = n; i >= 0; i--) { p.setX(i, x); p.setX(i + n + 1, x); p.setZ(i, z); p.setZ(i + n + 1, z); const w = a - c * (n - i) / n; x -= Math.cos(w) * d; z += Math.sin(w) * d; }
  p.needsUpdate = true; g.computeBoundingSphere();
}
function baue(){
  T = window.THREE;
  canvas = document.createElement("canvas"); canvas.className = "buch-canvas"; canvas.setAttribute("aria-hidden", "true");
  renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: "low-power"});
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  scene = new T.Scene(); scene.environment = umgebung();
  cam = new T.PerspectiveCamera(28, 1, .1, 60);
  key = new T.DirectionalLight(0xffeccb, 3); scene.add(key);
  glut = new T.PointLight(0xffcf86, 0, 9, 1.6); scene.add(glut);

  const tx = einbandTexturen();
  leder = new T.MeshPhysicalMaterial({clearcoat: .22, clearcoatRoughness: .38, map: tx.map, bumpMap: tx.bumpMap, bumpScale: 3, metalness: 1, roughness: 1, metalnessMap: tx.orm, roughnessMap: tx.orm, emissive: 0xffffff, emissiveMap: tx.licht, emissiveIntensity: .8});
  const glatt = new T.MeshStandardMaterial({color: 0x0a4a36, roughness: .5, metalness: .08});
  const papier = new T.MeshStandardMaterial({color: 0xfbf6e6, roughness: .95});
  buch = new T.Group(); scene.add(buch);

  const hinten = platte(B, H, .05, .05, glatt); hinten.position.z = -D / 2 - .05; buch.add(hinten);
  const bb = B - .11, bh = H - .13, vorn = .07, bd = D - vorn;
  const quer = new T.MeshStandardMaterial({map: schnittTextur(true), roughness: .5, metalness: .35});
  const hoch = new T.MeshStandardMaterial({map: schnittTextur(false), roughness: .5, metalness: .35});
  seiteLinks = new T.MeshBasicMaterial({map: schmuckseite(1), toneMapped: false});
  const block = new T.Mesh(new T.BoxGeometry(bb, bh, bd), [papier, hoch, quer, quer, seiteLinks, papier]);
  block.position.set(.045, 0, -D / 2 + bd / 2); buch.add(block);

  const bogen = new T.Shape(), r = D / 2 + .05;
  bogen.absellipse(0, 0, .17, r, -Math.PI / 2, Math.PI / 2, false);
  bogen.absellipse(0, 0, .12, r - .05, Math.PI / 2, -Math.PI / 2, true);
  const ruecken = new T.Mesh(new T.ExtrudeGeometry(bogen, {depth: H, bevelEnabled: false, curveSegments: 24}), glatt);
  ruecken.rotation.x = Math.PI / 2; ruecken.position.set(B / 2 - .01, H / 2, 0); buch.add(ruecken);
  const gold = new T.MeshStandardMaterial({color: 0xdcae5c, metalness: 1, roughness: .32});
  const reif = new T.Shape();
  reif.absellipse(0, 0, .176, r + .001, -Math.PI / 2, Math.PI / 2, false);
  reif.absellipse(0, 0, .15, r - .02, Math.PI / 2, -Math.PI / 2, true);
  const reifForm = new T.ExtrudeGeometry(reif, {depth: .02, bevelEnabled: false, curveSegments: 24});
  for (const y of [-1.2, -1.14, -.45, .45, 1.14, 1.2]) {
    const m = new T.Mesh(reifForm, gold); m.rotation.x = Math.PI / 2; m.position.set(B / 2 - .01, y, 0); buch.add(m);
  }

  // Vorderdeckel mit den ersten Blättern, drehbar um die Kante am Rücken
  deckel = new T.Group(); deckel.position.set(B / 2, 0, D / 2); buch.add(deckel);
  const vd = platte(B, H, .05, .05, [leder, glatt]); vd.position.set(-B / 2, 0, 0); deckel.add(vd);
  seiteRechts = new T.MeshBasicMaterial({map: schmuckseite(0), toneMapped: false});
  const lage = new T.Mesh(new T.BoxGeometry(bb, bh, vorn), [papier, hoch, quer, quer, papier, papier]);
  lage.position.set(-B / 2 + .045, 0, -vorn / 2); deckel.add(lage);

  // Lose Blätter: das letzte trägt auf der Rückseite die rechte Schmuckseite
  const leer = new T.MeshBasicMaterial({color: 0xf6ead6, toneMapped: false}), leerHinten = new T.MeshBasicMaterial({color: 0xeadcc4, toneMapped: false, side: T.BackSide});
  const rm = seiteRechts.map; rm.wrapS = T.RepeatWrapping; rm.repeat.x = -1; rm.offset.x = 1; seiteRechts.side = T.BackSide;
  for (let i = 0; i < BLAETTER; i++) { const b = baueBlatt(bb - .05, bh - .02, leer, i === BLAETTER - 1 ? seiteRechts : leerHinten); b.position.set(B / 2 - .04, 0, D / 2); b.visible = false; buch.add(b); blaetter.push(b); }

  const [sk, sc] = leinwand(256, 256), v = sc.createRadialGradient(128, 128, 6, 128, 128, 127);
  v.addColorStop(0, "rgba(244,202,122,.5)"); v.addColorStop(.35, "rgba(52,140,100,.26)"); v.addColorStop(1, "rgba(10,70,48,0)");
  sc.fillStyle = v; sc.fillRect(0, 0, 256, 256);
  schein = new T.Mesh(new T.PlaneGeometry(8.4, 7.4), new T.MeshBasicMaterial({map: new T.CanvasTexture(sk), transparent: true, depthWrite: false, toneMapped: false}));
  schein.position.z = -2; scene.add(schein);
  schwebendes();
}

/* ───────── Ablauf ───────── */
function groesse(){
  if (!box || !renderer) return;
  const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix();
}
const weich = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
function bild(jetzt){
  raf = 0;
  if (!aktiv || !sichtbar || document.hidden) return;
  const dt = Math.min((jetzt - (t0 || jetzt)) / 1000, .05); t0 = jetzt;
  if (oeffnen) {
    auf = Math.min((jetzt - oeffnen.start) / 1900, 1);
    if (auf >= 1) { const f = oeffnen.fertig; oeffnen = null; zeichne(jetzt); f(); return; }
  } else if (!griff) {
    dreh.vx += (RUHE.x - dreh.x) * 7 * dt; dreh.vy += (RUHE.y - dreh.y) * 5 * dt;
    const d = Math.exp(-2.6 * dt); dreh.vx *= d; dreh.vy *= d;
    dreh.x += dreh.vx * dt; dreh.y += dreh.vy * dt;
  }
  zeichne(jetzt); lauf();
}
const teil = (x, von, dauer) => weich(Math.max(0, Math.min(1, (x - von) / dauer)));
function zeichne(jetzt){
  const k = teil(auf, 0, .75), s = jetzt / 1000, still = ruhig() ? 0 : 1 - k;
  // Auftritt beim ersten Öffnen: nah am Einband im Dunkeln, dann zieht die Kamera zurück und das Licht geht an
  let e = 1; if (eintritt !== null) { e = Math.min((jetzt - eintritt) / 2600, 1); e = 1 - Math.pow(1 - e, 3); if (e >= 1) eintritt = null; }
  const nah = (1 - e) * (1 - k);
  buch.rotation.set((dreh.x + nah * .35) * (1 - k) + .1 * k, (dreh.y + Math.sin(s * .5) * .2 * still - nah * 1.1) * (1 - k), (RUHE.z + Math.sin(s * .37) * .03 * still + nah * .5) * (1 - k));
  buch.position.set(-B / 2 * k, Math.sin(s * .9) * .05 * still, 0);
  deckel.rotation.y = teil(auf, 0, .62) * OFFEN;
  blaetter.forEach((b, i) => { b.visible = auf > 0; if (auf > 0) biege(b, teil(auf, .1 + i * .1, .58) * OFFEN, .076 + i * .004); });
  const breite = 2.7 + 2 * k, hoehe = 3.86 - .46 * k + Math.sin(Math.PI * k) * .7, tan = Math.tan(cam.fov * Math.PI / 360);
  cam.position.z = (Math.max(hoehe / 2 / tan, breite / 2 / tan / cam.aspect) + .6) * (1 - .5 * nah);
  // Das Licht wandert über das Gold
  key.position.set(Math.sin(s * .55) * 6, 3.5 + Math.cos(s * .4) * 2, 5); key.intensity = 3.2 * e;
  glut.position.set(Math.sin(s * .8) * 1.6, Math.cos(s * .6) * 1.8, 1.7); glut.intensity = 5 * e + 9 * Math.sin(Math.PI * Math.min(1, auf * 1.2));
  leder.envMapIntensity = .12 + 1.25 * e; leder.emissiveIntensity = (.75 + Math.sin(s * 1.3) * .2) * (.35 + .65 * e);
  schein.material.opacity = (.5 + Math.sin(s * .8) * .08) * e + .5 * k; schein.position.y = -.1;
  sterne.forEach(m => { const u = m.userData; m.position.set(u.x * (1 + 1.5 * k) + Math.sin(s * .3 + u.p) * .08, u.y * (1 + .5 * k) + Math.sin(s * .45 + u.p) * .1, m.position.z); m.rotation.set(Math.sin(s * .4 + u.p) * .5, Math.sin(s * .5 + u.p * 2) * .8, s * .12 + u.p); });
  staub.rotation.y = Math.sin(s * .05) * .3; staub.position.y = Math.sin(s * .12) * .3;
  renderer.render(scene, cam);
}
function lauf(){
  if (!aktiv || raf) return;
  if (ruhig() && !griff && !oeffnen) { zeichne(performance.now()); return; }
  raf = requestAnimationFrame(bild);
}
function zeiger(e){
  if (e.type === "pointerdown") { griff = {id: e.pointerId, x: e.clientX, y: e.clientY, weg: 0, t: performance.now()}; try { box.setPointerCapture(e.pointerId); } catch (x) {} lauf(); return; }
  if (!griff || e.pointerId !== griff.id) return;
  if (e.type === "pointermove") {
    const dx = e.clientX - griff.x, dy = e.clientY - griff.y, jetzt = performance.now(), dt = Math.max(jetzt - griff.t, 8) / 1000;
    griff.x = e.clientX; griff.y = e.clientY; griff.t = jetzt; griff.weg += Math.abs(dx) + Math.abs(dy);
    dreh.y += dx * .009; dreh.x = Math.max(-.6, Math.min(.9, dreh.x + dy * .005));
    dreh.vy = dx * .009 / dt * .6; dreh.vx = dy * .005 / dt * .6;
    lauf();
  } else { const tipp = e.type === "pointerup" && griff.weg < 8; griff = null; if (tipp) beiTipp(); lauf(); }
}

async function zeige(el, tipp){
  beiTipp = tipp; box = el; aktiv = true; auf = 0; oeffnen = null;
  if (!fertig) fertig = (async () => {
    await ladeBibliothek();
    if (document.fonts) await Promise.all([document.fonts.load("700 60px Amiri", "القرآن"), document.fonts.load("400 60px Amiri", "بسم"), ...[0, 1].map(i => document.fonts.load(`54px Mushaf${i + 1}`, window.MUSHAF.BLATT[i][0]))]).catch(() => {});
    baue();
  })();
  try { await fertig; } catch (e) { fertig = null; if (box === el) el.classList.add("ohne3d"); return; }
  if (box !== el || !aktiv) return;
  el.prepend(canvas); el.classList.add("bereit");
  ["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach(t => el.addEventListener(t, zeiger));
  if (beobachter) { beobachter.disconnect(); beobachter.observe(el); }
  if (!schonDa) { schonDa = true; if (!ruhig()) eintritt = performance.now(); }
  groesse(); t0 = 0; lauf();
}
function verlasse(){ aktiv = false; griff = null; oeffnen = null; auf = 0; box = null; if (raf) cancelAnimationFrame(raf); raf = 0; if (beobachter) beobachter.disconnect(); }
function klappeAuf(danach){
  if (!canvas || !aktiv || ruhig()) { danach(); return; }
  if (oeffnen) return;
  oeffnen = {start: performance.now(), fertig: danach}; lauf();
}
addEventListener("resize", () => { groesse(); lauf(); });
document.addEventListener("visibilitychange", () => { t0 = 0; lauf(); });

window.KIK_BUCH = {zeige, verlasse, klappeAuf};
})();
