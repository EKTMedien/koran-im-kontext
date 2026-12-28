# Koran im Kontext

Deutschsprachige Koran-Lern-App als statische Web-App, ohne Framework und ohne Build-Schritt. Muss vollständig offline laufen (iPhone-Home-Bildschirm, Mac-Dock).

- Live: https://ektmedien.github.io/koran-im-kontext/ (GitHub Pages, Branch `main`, Repo `EKTMedien/koran-im-kontext`)
- Lese-Vorschau: https://claude.ai/artifact/GCSuK2GYN73Z4jXs1WHEab (gleiche Dateien ohne `sw.js`, `manifest.webmanifest`, `werkzeuge/`). Dort sind fremder Ton, Sensoren und Service Worker blockiert; `audio.js` erkennt das am Hostnamen und verlinkt in die Live-App.

## Ansehen, bauen, veröffentlichen

```bash
python3 -m http.server 8750        # dann http://localhost:8750
python3 werkzeuge/bauen.py         # Pflicht nach jeder Änderung: neue Version in sw.js
git push                           # nach 1–2 Minuten live
```

Ohne `bauen.py` bleibt die Versionsnummer gleich und installierte Apps bekommen die Änderung nie. Installierte Apps zeigen nach dem Update oben „Neue Version verfügbar“.

## Dateien

| Datei | Inhalt |
|---|---|
| `app.js` | Ansichten, Navigation (Hash-Ziele, Zurück-Geste), Fortschritt |
| `styles.css` | Gestaltung, Farben als Variablen, Dunkelmodus über das System |
| `buch3d.js` | 3D-Koran der Startseite (three.js), alle Texturen im Browser gezeichnet |
| `lernen.js` | Liste „Noch zu lernen“ und Übung Schritt für Schritt |
| `audio.js` | Rezitation, Duʿā-Aufnahmen, Offline-Speicher, Abspielleiste |
| `qibla.js`, `gebetszeiten.js` | Kompass; Gebetszeiten Köln nach DITIB/Diyanet |
| `update.js`, `sw.js` | Service Worker (`sw.js` wird erzeugt, Vorlage: `werkzeuge/sw.vorlage.js`) |
| `lektionen1–13.js` | 114 Lektionen, sortiert über `offb` (Kairoer Chronologie) |
| `duas.js` | 220 Duʿās in 12 Kategorien, mit `teile` für die Übung |
| `suratext.js`, `data-suren.js` | alle 6236 Verse (Uthmani + Bubenheim/Elyas); Suren-Übersicht |
| `brennpunkte.js`, `glossar.js`, `icons.js` | umstrittene Verse; Begriffe und Quellen; Symbole |
| `three.min.js`, `fonts/` | three.js r160 (MIT), Reddit Sans und Amiri (OFL), lokal wegen offline |

## Regeln

- Nichts von fremden Servern nachladen, was die App zum Starten braucht. Nur Ton kommt von außen (everyayah.com, hisnmuslim.com).
- Diese Speicher-Namen nie umbenennen, daran hängen Fortschritt und bis zu 900 MB gespeicherter Ton: `kik-done`, `kik-dua-learned`, `kik-dua-liste`, `kik-dua-schritt`, `kik-letzte`, `kik-qibla-ort`, Cache `kik-audio-alafasy64-v1`.
- Hash-Ziele bleiben gültig: `#l-112`, `#dua-ko22`, `#ueben-ve11`, `#qibla`, `#offline`.
- Koranverse nie abtippen, sondern aus `suratext.js` nehmen. Hadithe mit Werk und Nummer; umstrittene oder schwache Überlieferungen offen kennzeichnen.
- Gestaltung: weißer Grund, feine Linien, eine Akzentfarbe, keine Kästen in Kästen. Gold nur auf dem 3D-Koran. Keine Emojis, Symbole aus `icons.js`.
- Arabische Bindung: Der Buchrücken liegt rechts, der Deckel klappt nach rechts auf, die rechte Seite wird zuerst gelesen.

## Häufige Aufgaben

**Neue Duʿā:** Eintrag in `duas.js` (`id`, `titel`, `arab`, `laut`, `de`, `quelle`, optional `nutzen`, `wdh`, `ref`, `hisn`). Lautschrift deutsch und einfach (sch, dsch, ch, ‘ für ʿAin, ’ für Hamza). `teile` sind Wortgrenzen `[Ende arabisch, Ende Lautschrift]`; `python3 werkzeuge/duas_teilen.py duas.js /tmp/teile.json <id>` schlägt sie vor. Kommt sie auf die Lernliste, `VORGABE` in `lernen.js` ergänzen (gilt nur für neue Nutzer).

**Eigene Aufnahme zu einer Duʿā:** Datei als MP3 nach `audio/<id>.mp3`, im Eintrag `"audio": "audio/<id>.mp3"` setzen und `aufnahme_folgt` entfernen. Offen für `ve11`.

**Gebetszeiten verlängern:** gespeichert bis 31.12.2027. Anleitung oben in `werkzeuge/gebetszeiten_holen.py`.
