// 3D-Koran der Startseite (three.js, lokal eingebunden). Einband, Goldprägung und Buchseiten werden im Browser
// gezeichnet, es gibt keine Bilddateien. Vorbild ist der Medina-Mushaf: dunkelgrüner Einband mit Goldrahmen und
// Mandelmedaillon, innen die beiden Schmuckseiten in der echten Seitenschrift (mushaf.js). Arabische Bindung: Der Buchrücken liegt rechts, der Deckel klappt nach rechts auf.
(function(){
"use strict";
const B = 2.1, H = 3.0, D = 0.46;
const RUHE = {x: 0.2, y: 0.52};
const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let T = null, laden = null, renderer, scene, cam, buch, deckel, schatten, seiteRechts, seiteLinks;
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
// Mandelform mit gezacktem Rand (Schamsa), wie auf klassischen Koran-Einbänden
function mandel(c, x, y, rx, ry, zacken, tief){
  const n = 360; c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = i / n * 2 * Math.PI, sp = Math.pow(Math.abs(Math.cos(a)), 6) * .16, z = 1 - tief * Math.abs(Math.sin(a * zacken / 2));
    c[i ? "lineTo" : "moveTo"](x + rx * Math.sin(a) * z, y - ry * Math.cos(a) * (z + sp));
  }
  c.closePath();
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
// Die Prägung wird dreimal gebraucht: farbig, als Relief und als Metall-Maske.
function praegung(c, w, h, farbe){
  c.strokeStyle = c.fillStyle = farbe; c.lineJoin = "round";
  const rahmen = (e, s) => { c.lineWidth = s; c.strokeRect(e, e, w - 2 * e, h - 2 * e); };
  rahmen(34, 10); rahmen(52, 3); rahmen(140, 3); rahmen(154, 8);
  const m = 96;
  ranke(c, 150, m, w - 150, m, 10, 27); ranke(c, w - 150, h - m, 150, h - m, 10, 27);
  ranke(c, w - m, 150, w - m, h - 150, 16, 27); ranke(c, m, h - 150, m, 150, 16, 27);
  for (const [x, y] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) { stern(c, x, y, 38, 8, .7, 0); c.lineWidth = 3; c.stroke(); stern(c, x, y, 22, 8, .55, 0); c.fill(); }
  // Ecken: Viertel der Mandel, zur Mitte hin gezackt
  c.save(); c.beginPath(); c.rect(158, 158, w - 316, h - 316); c.clip();
  for (const [x, y, a0] of [[158, 158, Math.PI / 2], [w - 158, 158, Math.PI], [w - 158, h - 158, -Math.PI / 2], [158, h - 158, 0]]) {
    c.lineWidth = 5; mandel(c, x, y, 232, 262, 24, .09); c.stroke(); c.lineWidth = 2; mandel(c, x, y, 212, 240, 24, .09); c.stroke();
    for (let i = 0; i <= 4; i++) { const a = a0 + (i + 0) * Math.PI / 8; blatt(c, x, y, a, 70, 196, 20); c.lineWidth = 2.5; c.stroke(); blatt(c, x, y, a, 96, 172, 8); c.fill(); }
    for (let i = 0; i < 4; i++) { const a = a0 + (i + .5) * Math.PI / 8; blatt(c, x, y, a, 40, 142, 13); c.fill(); stern(c, x + 176 * Math.sin(a), y - 176 * Math.cos(a), 11, 4, .4, a); c.fill(); }
    c.beginPath(); c.arc(x, y, 34, 0, 7); c.fill();
  }
  c.restore();
  // Mitte: Mandelmedaillon mit Schriftfeld und zwei Anhängern
  const x = w / 2, y = h / 2;
  c.lineWidth = 7; mandel(c, x, y, 268, 330, 28, .07); c.stroke();
  c.lineWidth = 2.5; mandel(c, x, y, 250, 310, 28, .07); c.stroke();
  for (let i = 0; i < 28; i++) {
    const a = (i + .5) * Math.PI / 14, rx = 212, ry = 262 * (1 + .1 * Math.pow(Math.abs(Math.cos(a)), 6)), bx = x + rx * Math.sin(a), by = y - ry * Math.cos(a), r = Math.atan2(rx * Math.sin(a), ry * Math.cos(a));
    blatt(c, bx, by, r, -26, 26, 13); c.fill();
  }
  c.lineWidth = 5; mandel(c, x, y, 182, 222, 2, 0); c.stroke();
  for (const v of [-1, 1]) {
    const yy = y + v * 432;
    c.lineWidth = 4; mandel(c, x, yy, 52, 58, 12, .1); c.stroke(); stern(c, x, yy, 27, 8, .5, 0); c.fill();
    stern(c, x, yy + v * 84, 12, 4, .4, 0); c.fill(); stern(c, x, y + v * 362, 9, 4, .4, 0); c.fill();
  }
  c.textAlign = "center"; c.direction = "rtl";
  c.font = "700 118px Amiri"; c.fillText("القرآن", x, y - 2);
  c.font = "700 96px Amiri"; c.fillText("الكريم", x, y + 108);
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
  f.fillStyle = "#0a4a37"; f.fillRect(0, 0, w, h); rauschen(f, w, h, 10); praegung(f, w, h, "#f0c76a");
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
// Die beiden Schmuckseiten am Anfang: rechts al-Fātiḥa, links der Beginn von al-Baqara
function schmuckseite(nr){
  const w = 900, h = 1300, [k, c] = leinwand(w, h), gold = "#c9a24a", blau = "#1d4f7c", gruen = "#1f6b56", creme = "#fdf9ec";
  const feld = (e, f) => { c.fillStyle = f; c.fillRect(e, e, w - 2 * e, h - 2 * e); };
  feld(0, creme); feld(34, gold); feld(40, blau); feld(128, gold); feld(136, gruen); feld(150, gold);
  c.fillStyle = c.strokeStyle = "#ecd08a";
  ranke(c, 126, 84, w - 126, 84, 9, 26); ranke(c, w - 126, h - 84, 126, h - 84, 9, 26); ranke(c, w - 84, 126, w - 84, h - 126, 15, 26); ranke(c, 84, h - 126, 84, 126, 15, 26);
  for (const [x, y] of [[84, 84], [w - 84, 84], [84, h - 84], [w - 84, h - 84]]) { c.fillStyle = gold; stern(c, x, y, 38, 8, .72, 0); c.fill(); c.fillStyle = "#9b3b2e"; stern(c, x, y, 20, 8, .6, 0); c.fill(); }
  const x = w / 2, y = h / 2, oben = 156, hoehe = 128;
  // Felder für Name und Seitenzahl
  for (const [y0, t, gr] of [[oben, nr ? "سُورَةُ البَقَرَةِ" : "سُورَةُ الفَاتِحَةِ", 60], [h - oben - hoehe, nr ? "٢" : "١", 54]]) {
    c.fillStyle = blau; c.fillRect(156, y0, w - 312, hoehe);
    c.fillStyle = "#ecd08a"; for (const v of [-1, 1]) for (const d of [-1, -.5, 0, .5, 1]) { blatt(c, x + v * 206, y0 + hoehe / 2, v * Math.PI / 2 + d, 8, 62, 12); c.fill(); }
    c.fillStyle = creme; c.strokeStyle = gold; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y0 + hoehe / 2, 192, 48, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = "#17211d"; c.textAlign = "center"; c.direction = "rtl"; c.font = `700 ${gr}px Amiri`; c.fillText(t, x, y0 + hoehe / 2 + gr * .3);
  }
  // Textfeld: Mandelform auf blauem Grund mit Blüten in den Ecken
  const y1 = oben + hoehe + 8, h1 = h - 2 * y1;
  c.fillStyle = gruen; c.fillRect(156, y1, w - 312, h1);
  c.fillStyle = "#ecd08a";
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
  const glatt = new T.MeshStandardMaterial({color: 0x0a4a37, roughness: .68});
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
  seiteRechts = new T.MeshBasicMaterial({map: schmuckseite(0), toneMapped: false});
  const lage = new T.Mesh(new T.BoxGeometry(bb, bh, vorn), [papier, hoch, quer, quer, papier, seiteRechts]);
  lage.position.set(-B / 2 + .045, 0, -vorn / 2); deckel.add(lage);

  const [sk, sc] = leinwand(256, 256), v = sc.createRadialGradient(128, 128, 8, 128, 128, 126);
  v.addColorStop(0, "rgba(0,0,0,.34)"); v.addColorStop(.45, "rgba(0,0,0,.10)"); v.addColorStop(1, "rgba(0,0,0,0)");
  sc.fillStyle = v; sc.fillRect(0, 0, 256, 256);
  schatten = new T.Mesh(new T.PlaneGeometry(3.1, 1.25), new T.MeshBasicMaterial({map: new T.CanvasTexture(sk), transparent: true, depthWrite: false}));
  schatten.rotation.x = -Math.PI / 2 + .12; schatten.position.y = -1.86; scene.add(schatten);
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
