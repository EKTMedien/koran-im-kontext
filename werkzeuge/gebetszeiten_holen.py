"""Übernimmt offizielle Gebetszeiten für Köln in gebetszeiten.js.

1. Seite speichern: curl -A "Mozilla/5.0" -o koln.html https://namazvakitleri.diyanet.gov.tr/de-DE/11019/koln-gebetszeiten
2. python3 werkzeuge/gebetszeiten_holen.py koln.html
Offizielle Tage ersetzen berechnete. Die letzte Spalte (ʿAṣr nach Abū Ḥanīfa) ist immer berechnet.
"""
import datetime as dt, json, math, os, re, sys
from zoneinfo import ZoneInfo
LAT, LON, TZ = 50.9375, 6.9603, ZoneInfo("Europe/Berlin")
ziel = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "gebetszeiten.js")
minuten = lambda t: int(t[:2]) * 60 + int(t[3:])

def asr(tag, faktor):
    d = tag.toordinal() + 1721425 - LON / 360 - 2451545.0
    g = math.radians((357.529 + .98560028 * d) % 360); q = (280.459 + .98564736 * d) % 360
    L = math.radians((q + 1.915 * math.sin(g) + .020 * math.sin(2 * g)) % 360); e = math.radians(23.439 - .00000036 * d)
    dekl = math.asin(math.sin(e) * math.sin(L)); ra = math.degrees(math.atan2(math.cos(e) * math.sin(L), math.cos(L))) / 15
    eqt = (q / 15 - ra % 24 + 12) % 24 - 12; phi = math.radians(LAT)
    alt = math.atan(1 / (faktor + math.tan(abs(phi - dekl))))
    ha = math.degrees(math.acos((math.sin(alt) - math.sin(phi) * math.sin(dekl)) / (math.cos(phi) * math.cos(dekl)))) / 15
    t = (dt.datetime(tag.year, tag.month, tag.day, tzinfo=dt.timezone.utc) + dt.timedelta(hours=12 - eqt - LON / 15 + ha)).astimezone(TZ)
    return t.hour * 60 + t.minute + t.second / 60

roh = open(ziel, encoding="utf-8").read(); kopf = roh[:roh.index("window.GEBETSZEITEN")]
daten = json.loads(roh[roh.index("{"):roh.rindex("}") + 1]); tage, berechnet = daten["tage"], set(daten.get("berechnet", []))
html = open(sys.argv[1], encoding="utf-8", errors="replace").read(); neu = {}
for z in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S):
    c = [re.sub(r"<[^>]+>|\s+", " ", x).strip() for x in re.findall(r"<td[^>]*>(.*?)</td>", z, re.S)]
    if len(c) == 8 and re.fullmatch(r"\d\d\.\d\d\.\d{4}", c[0]) and all(re.fullmatch(r"\d\d:\d\d", t) for t in c[2:]):
        t, m, j = c[0].split("."); neu[f"{j}-{m}-{t}"] = c[1:]
if not neu: sys.exit("Keine Zeiten in der Seite gefunden, nichts geändert.")
diff = sorted(minuten(v[4]) - asr(dt.date.fromisoformat(k), 1) for k, v in neu.items()); temkin = diff[len(diff) // 2]
ersetzt = abw = 0
for k, v in neu.items():
    if k in berechnet: ersetzt += 1; abw = max([abw] + [abs(minuten(a) - minuten(b)) for a, b in zip(v[1:], tage[k][1:7])]); berechnet.discard(k)
    m = round(asr(dt.date.fromisoformat(k), 2) + temkin); tage[k] = v + [f"{m // 60:02d}:{m % 60:02d}"]
s = sorted(tage); luecken = [d for i in range((dt.date.fromisoformat(s[-1]) - dt.date.fromisoformat(s[0])).days + 1) if (d := (dt.date.fromisoformat(s[0]) + dt.timedelta(i)).isoformat()) not in tage]
daten.update(tage=dict(sorted(tage.items())), von=s[0], bis=s[-1], berechnet=sorted(berechnet))
open(ziel, "w", encoding="utf-8").write(kopf + "window.GEBETSZEITEN = " + json.dumps(daten, ensure_ascii=False, separators=(",", ":")) + ";\n")
print(f"{len(neu)} offizielle Tage ({min(neu)} bis {max(neu)}), {ersetzt} berechnete ersetzt (größte Abweichung {abw} Min.), noch berechnet: {len(berechnet)}, gespeichert bis {s[-1]}, Lücken: {luecken}")
