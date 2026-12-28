"""Schreibt sw.js neu. Vor jedem Veröffentlichen ausführen: python3 werkzeuge/bauen.py

Der Service Worker hält alle App-Dateien offline bereit. Seine Versionsnummer ist ein Hash über diese Dateien;
bleibt sie gleich, bekommen installierte Apps die Änderungen nicht.
"""
import hashlib, json, os
wurzel = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(wurzel)
endungen = (".js", ".css", ".png", ".webmanifest", ".woff2", ".m4a", ".mp3")
dateien = ["index.html"]
for ordner in (".", "fonts", "audio"):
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
print(f"sw.js: Version {version}, {len(dateien)} Dateien, {sum(os.path.getsize(f) for f in dateien) / 1e6:.1f} MB")
