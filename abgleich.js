/* Cloud-Abgleich für „Meine Ziele“ und „Tadabbur“ (gleiche Datei in beiden Apps).
   Firebase nur über normale Netzanfragen, ohne fremde Bibliothek: Die App startet und läuft auch ganz ohne Netz.
   Jeder Eintrag liegt einzeln in der Cloud: Name -> {v: Inhalt als JSON-Text, t: Zeitpunkt}. Gelöschtes hat nur t. Der neuere Zeitpunkt gewinnt.
   Der Schlüssel unten ist bei Firebase öffentlich und kein Geheimnis. Geschützt sind die Daten durch die Anmeldung und die Regeln der Datenbank. */
window.ABGLEICH = function (app) {
  "use strict";
  const KEY = "AIzaSyDlgiNoxAc7yGOxsw8FjmXUCgZ-aor9_uU";
  let ID = "https://identitytoolkit.googleapis.com/v1", TOKEN = "https://securetoken.googleapis.com/v1", DB = "https://meine-apps-sync-default-rtdb.europe-west1.firebasedatabase.app";
  const ls = {get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }};
  const test = location.hostname === "localhost" && ls.get("abgleich-test"); // nur für Tests auf dem eigenen Rechner
  if (test) ID = TOKEN = DB = test;
  const ZK = "abgleich-" + app.name, KK = "abgleich-konto";
  // Firebase erlaubt in Namen kein . # $ [ ] / und kein Zeichen, das in Adressen etwas bedeutet
  const enc = k => k.replace(/[^\w|-]/gu, c => "~" + c.codePointAt(0).toString(16) + "~"), dec = k => k.replace(/~([0-9a-f]+)~/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));
  const konto = () => ls.get(KK);
  let Z = ls.get(ZK), ausweis = null, laeuft = false, nochmal = false, fehler = "", zeit = 0, strom = null, uhr = 0, eigen = null;
  const sichern = () => ls.set(ZK, Z), melde = () => app.status && app.status();

  /* ───── Anmeldung ───── */
  const TEXTE = [[/INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL|MISSING/, "E-Mail oder Passwort stimmt nicht."], [/TOO_MANY/, "Zu viele Versuche. Warte ein paar Minuten."], [/DISABLED/, "Dieses Konto ist gesperrt."]];
  async function post(url, daten) {
    let r; try { r = await fetch(url + "?key=" + KEY, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(daten)}); } catch (e) { throw Object.assign(new Error("Keine Verbindung. Versuch es mit Internet noch mal."), {netz: true}); }
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    const c = (j.error && j.error.message) || "", t = TEXTE.find(x => x[0].test(c));
    throw Object.assign(new Error(t ? t[1] : "Das hat nicht geklappt. Versuch es gleich noch mal."), {code: c, netz: r.status >= 500});
  }
  async function anmelden(mail, wort) {
    const j = await post(ID + "/accounts:signInWithPassword", {email: mail.trim(), password: wort, returnSecureToken: true});
    if (!ls.set(KK, {uid: j.localId, mail: j.email, neu: j.refreshToken})) throw new Error("Der Speicher dieses Browsers ist gesperrt oder voll.");
    ausweis = {t: j.idToken, uid: j.localId, bis: Date.now() + (j.expiresIn - 120) * 1000}; fehler = "";
    return sync();
  }
  const vergessen = mail => post(ID + "/accounts:sendOobCode", {requestType: "PASSWORD_RESET", email: mail.trim()});
  function abmelden() { scan(); ls.set(KK, null); ausweis = null; zu(); fehler = ""; melde(); }
  async function schein() {
    const k = konto(); if (!k) throw new Error("Nicht angemeldet.");
    if (ausweis && ausweis.uid === k.uid && ausweis.bis > Date.now()) return ausweis.t;
    let j; try { j = await post(TOKEN + "/token", {grant_type: "refresh_token", refresh_token: k.neu}); }
    catch (e) { if (/TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH/.test(e.code || "")) { ls.set(KK, null); zu(); throw new Error("Bitte melde dich neu an."); } throw e; }
    if (!konto()) throw new Error("Nicht angemeldet.");
    ls.set(KK, {...konto(), neu: j.refresh_token});
    ausweis = {t: j.id_token, uid: k.uid, bis: Date.now() + (j.expires_in - 120) * 1000};
    return ausweis.t;
  }
  async function db(pfad, extra) {
    const t = await schein();
    let r; try { r = await fetch(`${DB}/users/${ausweis.uid}${pfad}.json?auth=${t}`, {cache: "no-store", ...extra}); } catch (e) { throw Object.assign(new Error("Keine Verbindung."), {netz: true}); }
    if (r.status === 401) ausweis = null;
    if (!r.ok) throw Object.assign(new Error("Die Cloud antwortet gerade nicht."), {netz: true});
    return r.json();
  }

  /* ───── Abgleich ───── */
  // Vergleicht den Stand der App mit dem letzten bekannten und merkt sich jede Änderung mit Zeitpunkt
  function scan() {
    const k = konto(); if (!k || !Z || Z.uid !== k.uid) return false;
    const ist = app.lies(), r = Z.r, namen = Object.keys(ist); let neu = false;
    // Leerer Speicher ist nie eine Löschung: dann holt sich das Gerät alles wieder aus der Cloud
    if (!namen.length && Object.values(r).some(x => x[1] !== null)) { Z.r = {}; Z.s = null; sichern(); return true; }
    const jetzt = n => Math.max(Date.now(), (r[n] ? r[n][0] : 0) + 1);
    for (const n of namen) if (!r[n] || r[n][1] !== ist[n]) { r[n] = [jetzt(n), ist[n], 1]; neu = true; }
    for (const n in r) if (r[n][1] !== null && !(n in ist)) { r[n] = [jetzt(n), null, 1]; neu = true; }
    if (neu) sichern();
    return neu;
  }
  const offen = () => Z ? Object.keys(Z.r).filter(n => Z.r[n][2]) : [];
  async function runde() {
    const uid = konto().uid, erst = !Z || Z.uid !== uid;
    if (!erst) scan();
    const s = await db("/stand/" + app.name);
    if (erst || s !== Z.s) {
      const roh = await db("/" + app.name) || {}, R = {};
      for (const n in roh) R[dec(n)] = [roh[n].t || 0, roh[n].v === undefined ? null : roh[n].v];
      if (erst) {
        const da = {}; for (const n in R) if (R[n][1] !== null) da[n] = R[n][1];
        if (Object.keys(da).length) await app.erst(da);
        if (!konto() || konto().uid !== uid) return;
        const ist = app.lies(), r = {}, holen = {}; let t = Date.now();
        for (const n in R) { const v = R[n][1]; if (n in ist ? ist[n] === v : true) { r[n] = [R[n][0], v, 0]; if (!(n in ist) && v !== null) holen[n] = v; } else r[n] = [Math.max(t, R[n][0] + 1), ist[n], 1]; }
        for (const n in ist) if (!r[n]) r[n] = [t, ist[n], 1];
        Z = {uid, s, r}; if (Object.keys(holen).length) app.setze(holen);
      } else {
        scan(); const r = Z.r, holen = {};
        for (const n in R) { const [t, v] = R[n], l = r[n]; if (!l || t > l[0]) { if (!l || l[1] !== v) holen[n] = v; r[n] = [t, v, 0]; } else if (l[0] > t) l[2] = 1; }
        for (const n in r) if (!R[n]) { if (r[n][1] === null) delete r[n]; else r[n][2] = 1; }
        Z.s = s; if (Object.keys(holen).length) app.setze(holen);
      }
      sichern();
    }
    const liste = offen(); if (!liste.length) return;
    const raus = {}, zeiten = {};
    for (const n of liste) { const [t, v] = Z.r[n]; zeiten[n] = t; raus[app.name + "/" + enc(n)] = v === null ? {t} : {v, t}; }
    raus["stand/" + app.name] = eigen = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const body = JSON.stringify(raus);
    await db("", {method: "PATCH", body, keepalive: body.length < 6e4});
    for (const n of liste) if (Z.r[n] && Z.r[n][0] === zeiten[n]) Z.r[n][2] = 0;
    if (Z.s === s) Z.s = eigen; // sonst hat inzwischen ein anderes Gerät geschrieben, dann wird alles neu geholt
    sichern();
  }
  async function sync() {
    if (!konto()) return;
    if (laeuft) { nochmal = true; return; }
    laeuft = true; melde();
    try { do { nochmal = false; await runde(); } while (nochmal && konto()); fehler = ""; zeit = Date.now(); hoere(); }
    catch (e) { fehler = e.message || "Der Abgleich hat nicht geklappt."; if (!e.netz) console.warn("Abgleich:", e); }
    laeuft = false; melde();
  }
  const bald = ms => { clearTimeout(uhr); uhr = setTimeout(sync, ms); };
  // Offene Leitung: meldet sofort, wenn ein anderes Gerät etwas geändert hat
  function zu() { if (strom) { strom.close(); strom = null; } }
  function hoere() {
    if (!ausweis || document.hidden || (strom && strom.readyState !== 2)) return;
    zu(); const e = strom = new EventSource(`${DB}/users/${ausweis.uid}/stand/${app.name}.json?auth=${ausweis.t}`);
    e.addEventListener("put", x => { let w; try { w = JSON.parse(x.data).data; } catch (y) { return; } if (Z && w && w !== Z.s && w !== eigen) { Z.s = null; bald(300); } });
    e.addEventListener("auth_revoked", () => { ausweis = null; zu(); bald(500); });
    e.addEventListener("cancel", zu);
  }
  addEventListener("visibilitychange", () => { if (document.hidden) { if (scan() || offen().length) sync(); zu(); } else sync(); });
  addEventListener("online", () => sync());
  addEventListener("pagehide", () => { scan(); });
  // Geänderte Einträge finden und wegschicken; ohne Netz bleibt alles vorgemerkt
  setInterval(() => { if (!document.hidden && scan()) bald(Date.now() - zeit < 8000 ? 5000 : 500); }, 2000);
  setInterval(() => { if (!document.hidden && konto()) { if (strom && strom.readyState === 2) zu(); if (!strom || offen().length || fehler) sync(); } }, 30000);
  sync();
  return {anmelden, abmelden, vergessen, sync, konto, stand: () => ({an: !!konto(), mail: konto() ? konto().mail : "", laeuft, fehler, zeit, offen: offen().length})};
};
