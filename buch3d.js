// 3D-Koran der Startseite (three.js, lokal eingebunden). Einband, Goldprägung und Buchseiten werden im Browser
// gezeichnet, es gibt keine Bilddateien. Arabische Bindung: Der Buchrücken liegt rechts, der Deckel klappt nach rechts auf.
(function(){
"use strict";
const B = 2.1, H = 3.0, D = 0.46;
const RUHE = {x: 0.2, y: 0.52};
const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let T = null, laden = null, renderer, scene, cam, buch, deckel, schatten, seiteRechts, seiteLinks;
let canvas, box = null, aktiv = false, sichtbar = true, raf = 0, fertig = null, seitenFuer = null;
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
// Die Prägung wird dreimal gebraucht: farbig, als Relief und als Metall-Maske.
function praegung(c, w, h, farbe){
  c.strokeStyle = c.fillStyle = farbe; c.lineJoin = "round";
  const rahmen = (e, s) => { c.lineWidth = s; c.strokeRect(e, e, w - 2 * e, h - 2 * e); };
  rahmen(46, 9); rahmen(66, 3); rahmen(118, 3);
  const n1 = 15, n2 = 23;
  for (let i = 0; i < n1; i++) { const x = 118 + (w - 236) * (i + .5) / n1; for (const y of [92, h - 92]) { stern(c, x, y, 13, 4, .42, 0); c.fill(); } }
  for (let i = 0; i < n2; i++) { const y = 118 + (h - 236) * (i + .5) / n2; for (const x of [92, w - 92]) { stern(c, x, y, 13, 4, .42, 0); c.fill(); } }
  // Ecken: Viertelrosetten
  for (const [x, y, a0] of [[118, 118, Math.PI / 2], [w - 118, 118, Math.PI], [w - 118, h - 118, -Math.PI / 2], [118, h - 118, 0]]) {
    c.save(); c.beginPath(); c.rect(118, 118, w - 236, h - 236); c.clip();
    c.lineWidth = 3;
    for (const r of [150, 162]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
    for (let i = 0; i <= 6; i++) { const a = a0 + i * Math.PI / 12; blatt(c, x, y, a, 34, 146, 17); c.lineWidth = 2.5; c.stroke(); blatt(c, x, y, a + Math.PI / 24, 78, 146, 7); c.fill(); }
    c.beginPath(); c.arc(x, y, 30, 0, 7); c.fill();
    c.restore();
  }
  // Mitte: Rosette mit Schriftfeld
  const x = w / 2, y = h / 2;
  c.lineWidth = 3;
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; blatt(c, x, y, a, 214, 336, 25); c.stroke(); blatt(c, x, y, a, 250, 322, 9); c.fill(); }
  for (let i = 0; i < 24; i++) { stern(c, x + 330 * Math.sin((i + .5) * Math.PI / 12), y - 330 * Math.cos((i + .5) * Math.PI / 12), 8, 4, .4, 0); c.fill(); }
  c.lineWidth = 7; c.beginPath(); c.arc(x, y, 208, 0, 7); c.stroke();
  c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 194, 0, 7); c.stroke();
  for (const v of [-1, 1]) {
    const yy = y + v * 420;
    blatt(c, x, yy, 0, -62, 62, 46); c.lineWidth = 3; c.stroke();
    blatt(c, x, yy, 0, -38, 38, 26); c.fill();
    stern(c, x, y + v * 505, 11, 4, .4, 0); c.fill();
  }
  c.textAlign = "center"; c.direction = "rtl";
  c.font = "700 122px Amiri"; c.fillText("القرآن", x, y + 4);
  c.font = "700 92px Amiri"; c.fillText("الكريم", x, y + 104);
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
  const w = 1024, h = 1463, farbig = t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const [k1, f] = leinwand(w, h);
  f.fillStyle = "#0f5a44"; f.fillRect(0, 0, w, h); rauschen(f, w, h, 10); praegung(f, w, h, "#f0c76a");
  const [k2, r] = leinwand(w, h);
  r.fillStyle = "#808080"; r.fillRect(0, 0, w, h); rauschen(r, w, h, 70); praegung(r, w, h, "#303030");
  const [k3, m] = leinwand(w, h);
  m.fillStyle = "rgb(0,175,0)"; m.fillRect(0, 0, w, h); praegung(m, w, h, "rgb(0,96,205)");
  return {map: farbig(new T.CanvasTexture(k1)), bumpMap: new T.CanvasTexture(k2), orm: new T.CanvasTexture(k3)};
}
function schnittTextur(waagerecht){
  const [k, c] = leinwand(waagerecht ? 512 : 64, waagerecht ? 64 : 512), w = k.width, h = k.height;
  c.fillStyle = "#e9dcb8"; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 64; i++) { c.fillStyle = `rgba(120,92,40,${.10 + .22 * ((i * 37) % 11) / 11})`; waagerecht ? c.fillRect(0, i, w, .6) : c.fillRect(i, 0, .6, h); }
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return t;
}
const AR_ZIFFERN = "٠١٢٣٤٥٦٧٨٩";
function seitenPaar(s){
  // Setzt den Anfang der Sure s wie im Mushaf: rechte Seite zuerst, dann links weiter.
  const w = 900, h = 1300, verse = (window.SURATEXT || {})[s] || [], info = (window.SUREN || []).find(x => x.n === s) || {arab: ""};
  const worte = [];
  verse.slice(0, 40).forEach(v => { v.a.split(" ").filter(Boolean).forEach(x => worte.push(x)); worte.push("﴿" + String(v.n).replace(/\d/g, z => AR_ZIFFERN[z]) + "﴾"); });
  let i = 0;
  return [0, 1].map(nr => {
    const [k, c] = leinwand(w, h);
    c.fillStyle = "#fbf6e6"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#0d4b3a"; c.lineWidth = 10; c.strokeRect(52, 52, w - 104, h - 104);
    c.strokeStyle = "#c39a3f"; c.lineWidth = 3; c.strokeRect(68, 68, w - 136, h - 136); c.strokeRect(38, 38, w - 76, h - 76);
    c.direction = "rtl"; c.fillStyle = "#17211d";
    let y = 172;
    if (nr === 0) {
      c.fillStyle = "#0d4b3a"; c.fillRect(92, 96, w - 184, 112);
      c.strokeStyle = "#d8b25a"; c.lineWidth = 3; c.strokeRect(104, 108, w - 208, 88);
      c.fillStyle = "#f3dfa6"; c.textAlign = "center"; c.font = "700 58px Amiri"; c.fillText("سورة " + info.arab, w / 2, 172);
      c.fillStyle = "#17211d"; y = 296;
      if (s !== 1 && s !== 9) { c.font = "400 50px Amiri"; c.fillText("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", w / 2, y); y += 98; }
    }
    c.font = "400 58px Amiri"; c.textAlign = "right"; c.strokeStyle = "#17211d"; c.lineWidth = 1.6;
    const breit = w - 220, luecke = 15;
    while (y < h - 96 && i < worte.length) {
      const zeile = []; let l = 0;
      while (i < worte.length) {
        const b = c.measureText(worte[i]).width;
        if (zeile.length && l + b + luecke * zeile.length > breit) break;
        zeile.push([worte[i], b]); l += b; i++;
      }
      const voll = i < worte.length, ab = voll && zeile.length > 1 ? (breit - l) / (zeile.length - 1) : luecke;
      let x = voll ? w - 110 : w / 2 + (l + ab * (zeile.length - 1)) / 2;
      zeile.forEach(([t, b]) => { c.fillText(t, x, y); c.strokeText(t, x, y); x -= b + ab; });
      y += 98;
    }
    const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  });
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
function umgebung(){
  const s = new T.Scene(), g = new T.BoxGeometry();
  s.add(new T.Mesh(g, new T.MeshBasicMaterial({color: 0x59615c, side: T.BackSide})));
  s.children[0].scale.setScalar(20);
  const licht = (x, y, z, a, b, c, k) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({color: new T.Color(k, k * .97, k * .9)})); m.position.set(x, y, z); m.scale.set(a, b, c); s.add(m); };
  licht(0, 9, 3, 9, .2, 5, 9); licht(-9, 2, 4, .2, 8, 5, 10); licht(9, 3, 1, .2, 5, 3, 4); licht(-2, 2, 9.5, 6, 5, .2, 2.6);
  const p = new T.PMREMGenerator(renderer), r = p.fromScene(s, .03).texture; p.dispose(); return r;
}
function baue(){
  T = window.THREE;
  canvas = document.createElement("canvas"); canvas.className = "buch-canvas"; canvas.setAttribute("aria-hidden", "true");
  renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: "low-power"});
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  scene = new T.Scene(); scene.environment = umgebung();
  cam = new T.PerspectiveCamera(28, 1, .1, 60);
  const key = new T.DirectionalLight(0xfff4e0, 1.5); key.position.set(-3, 5, 6); scene.add(key);

  const tx = einbandTexturen();
  const leder = new T.MeshStandardMaterial({map: tx.map, bumpMap: tx.bumpMap, bumpScale: -1.1, metalness: 1, roughness: 1, metalnessMap: tx.orm, roughnessMap: tx.orm});
  const glatt = new T.MeshStandardMaterial({color: 0x0f5a44, roughness: .68});
  const papier = new T.MeshStandardMaterial({color: 0xfbf6e6, roughness: .95});
  buch = new T.Group(); scene.add(buch);

  const hinten = platte(B, H, .05, .05, glatt); hinten.position.z = -D / 2 - .05; buch.add(hinten);
  const bb = B - .11, bh = H - .13, vorn = .07, bd = D - vorn;
  const quer = new T.MeshStandardMaterial({map: schnittTextur(true), roughness: .5, metalness: .35});
  const hoch = new T.MeshStandardMaterial({map: schnittTextur(false), roughness: .5, metalness: .35});
  seiteLinks = new T.MeshBasicMaterial({color: 0xffffff, toneMapped: false});
  const block = new T.Mesh(new T.BoxGeometry(bb, bh, bd), [papier, hoch, quer, quer, seiteLinks, papier]);
  block.position.set(.045, 0, -D / 2 + bd / 2); buch.add(block);

  const bogen = new T.Shape(), r = D / 2 + .05;
  bogen.absellipse(0, 0, .17, r, -Math.PI / 2, Math.PI / 2, false);
  bogen.absellipse(0, 0, .12, r - .05, Math.PI / 2, -Math.PI / 2, true);
  const ruecken = new T.Mesh(new T.ExtrudeGeometry(bogen, {depth: H, bevelEnabled: false, curveSegments: 24}), glatt);
  ruecken.rotation.x = Math.PI / 2; ruecken.position.set(B / 2 - .01, H / 2, 0); buch.add(ruecken);
  const gold = new T.MeshStandardMaterial({color: 0xd8b25a, metalness: 1, roughness: .32});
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
  seiteRechts = new T.MeshBasicMaterial({color: 0xffffff, toneMapped: false});
  const lage = new T.Mesh(new T.BoxGeometry(bb, bh, vorn), [papier, hoch, quer, quer, papier, seiteRechts]);
  lage.position.set(-B / 2 + .045, 0, -vorn / 2); deckel.add(lage);

  const [sk, sc] = leinwand(256, 256), v = sc.createRadialGradient(128, 128, 8, 128, 128, 126);
  v.addColorStop(0, "rgba(0,0,0,.34)"); v.addColorStop(.45, "rgba(0,0,0,.10)"); v.addColorStop(1, "rgba(0,0,0,0)");
  sc.fillStyle = v; sc.fillRect(0, 0, 256, 256);
  schatten = new T.Mesh(new T.PlaneGeometry(3.1, 1.25), new T.MeshBasicMaterial({map: new T.CanvasTexture(sk), transparent: true, depthWrite: false}));
  schatten.rotation.x = -Math.PI / 2 + .12; schatten.position.y = -1.86; scene.add(schatten);
}
function setzeSeiten(s){
  if (seitenFuer === s || !T) return;
  seitenFuer = s;
  const [r, l] = seitenPaar(s);
  [[seiteRechts, r], [seiteLinks, l]].forEach(([m, t]) => { if (m.map) m.map.dispose(); m.map = t; m.needsUpdate = true; });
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
    auf = Math.min((jetzt - oeffnen.start) / 1250, 1);
    if (auf >= 1) { const f = oeffnen.fertig; oeffnen = null; zeichne(jetzt); f(); return; }
  } else if (!griff) {
    dreh.vx += (RUHE.x - dreh.x) * 7 * dt; dreh.vy += (RUHE.y - dreh.y) * 5 * dt;
    const d = Math.exp(-2.6 * dt); dreh.vx *= d; dreh.vy *= d;
    dreh.x += dreh.vx * dt; dreh.y += dreh.vy * dt;
  }
  zeichne(jetzt); lauf();
}
function zeichne(jetzt){
  const k = weich(auf), s = jetzt / 1000, still = ruhig() ? 0 : 1 - k;
  buch.rotation.set(dreh.x * (1 - k) + .1 * k, (dreh.y + Math.sin(s * .55) * .16 * still) * (1 - k), 0);
  buch.position.set(-B / 2 * k, Math.sin(s * 1.1) * .045 * still, 0);
  deckel.rotation.y = k * 2.98;
  const breite = 2.75 + 1.95 * k, hoehe = 3.75 - .35 * k + Math.sin(Math.PI * k) * .9, tan = Math.tan(cam.fov * Math.PI / 360);
  cam.position.z = Math.max(hoehe / 2 / tan, breite / 2 / tan / cam.aspect) + .6;
  schatten.material.opacity = 1 - k; schatten.scale.x = 1 + k * .6;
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

async function zeige(el, sure, tipp){
  beiTipp = tipp; box = el; aktiv = true; auf = 0; oeffnen = null;
  if (!fertig) fertig = (async () => {
    await ladeBibliothek();
    if (document.fonts) await Promise.all([document.fonts.load("700 60px Amiri", "القرآن"), document.fonts.load("400 60px Amiri", "بسم")]).catch(() => {});
    baue();
  })();
  try { await fertig; } catch (e) { fertig = null; if (box === el) el.classList.add("ohne3d"); return; }
  if (box !== el || !aktiv) return;
  setzeSeiten(sure);
  el.prepend(canvas); el.classList.add("bereit");
  ["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach(t => el.addEventListener(t, zeiger));
  if (beobachter) { beobachter.disconnect(); beobachter.observe(el); }
  groesse(); t0 = 0; lauf();
}
function verlasse(){ aktiv = false; griff = null; oeffnen = null; auf = 0; box = null; if (raf) cancelAnimationFrame(raf); raf = 0; if (beobachter) beobachter.disconnect(); }
function klappeAuf(sure, danach){
  if (!canvas || !aktiv || ruhig()) { danach(); return; }
  if (oeffnen) return;
  setzeSeiten(sure);
  oeffnen = {start: performance.now(), fertig: danach}; lauf();
}
addEventListener("resize", () => { groesse(); lauf(); });
document.addEventListener("visibilitychange", () => { t0 = 0; lauf(); });

window.KIK_BUCH = {zeige, verlasse, klappeAuf};
})();
