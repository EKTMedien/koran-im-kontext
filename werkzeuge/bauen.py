"""Schreibt sw.js neu. Vor jedem Veröffentlichen ausführen: python3 werkzeuge/bauen.py

Der Service Worker hält alle App-Dateien offline bereit. Seine Versionsnummer ist ein Hash über diese Dateien;
bleibt sie gleich, bekommen installierte Apps die Änderungen nicht.
"""
import hashlib, json, os, re, shutil
import verse_pruefen

verse_pruefen.pruefe()  # bricht ab, wenn ein Vers nicht an seiner Stelle steht

# Der Name der App steht nur hier. bauen.py trägt ihn in index.html, manifest.webmanifest und app.js ein.
NAME = "Tadabbur"

wurzel = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(wurzel)
def ersetze(datei, muster, neu):
    s = open(datei, encoding="utf-8").read(); t, n = re.subn(muster, lambda m: m[1] + NAME + m[2], s)
    assert n == neu, f"Name in {datei}: {n} Stellen statt {neu}"
    if s != t: open(datei, "w", encoding="utf-8").write(t)
ersetze("index.html", r'(<title>|apple-mobile-web-app-title" content=")[^"<]*(</title>|">)', 2)
ersetze("manifest.webmanifest", r'("(?:short_)?name": ")[^"]*(")', 2)
ersetze("app.js", r'(const APP_NAME = ")[^"]*(")', 1)
endungen = (".js", ".css", ".png", ".webmanifest", ".woff2", ".m4a", ".mp3", ".bin")
dateien = ["index.html"]
for ordner in (".", "fonts", "audio", "eigen"):  # eigen/ton bleibt draußen, das lädt unterricht.js bei Bedarf
    if os.path.isdir(ordner):
        for f in sorted(os.listdir(ordner)):
            if f.endswith(endungen) and f != "sw.js":
                dateien.append(f if ordner == "." else f"{ordner}/{f}")
h = hashlib.sha256()
for f in dateien:
    h.update(f.encode()); h.update(open(f, "rb").read())
version = h.hexdigest()[:12]
vorlage = open("werkzeuge/sw.vorlage.js", encoding="utf-8").read()
open("sw.js", "w", encoding="utf-8").write(vorlage.replace("__VERSION__", version).replace("__DATEIEN__", json.dumps(["./"] + dateien)))
# Dieselben Dateien für die iPhone-App (ios/web wird nicht eingecheckt, Xcode packt den Ordner in die App)
if os.path.isdir("ios"):
    shutil.rmtree("ios/web", ignore_errors=True)
    for f in dateien:
        ziel = "ios/web/" + f; os.makedirs(os.path.dirname(ziel), exist_ok=True); shutil.copyfile(f, ziel)
    if os.path.isdir("eigen/ton"): shutil.copytree("eigen/ton", "ios/web/eigen/ton")
print(f"sw.js: Version {version}, {len(dateien)} Dateien, {sum(os.path.getsize(f) for f in dateien) / 1e6:.1f} MB")
