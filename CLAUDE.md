# Tadabbur (früher „Koran im Kontext“)

Name: steht nur in `werkzeuge/bauen.py` (`NAME`). Repo, Adresse und alle `kik-`Speichernamen bleiben beim alten Namen, sonst geht der Fortschritt verloren.

Deutschsprachige Koran-Lern-App als statische Web-App, ohne Framework und ohne Build-Schritt. Muss vollständig offline laufen (iPhone-Home-Bildschirm, Mac-Dock).

- Live: https://ektmedien.github.io/koran-im-kontext/ (GitHub Pages, Branch `main`, Repo `EKTMedien/koran-im-kontext`)
- Lese-Vorschau: https://claude.ai/artifact/GCSuK2GYN73Z4jXs1WHEab (gleiche Dateien ohne `sw.js`, `manifest.webmanifest`, `werkzeuge/`). Dort sind fremder Ton, Sensoren und Service Worker blockiert; `audio.js` erkennt das am Hostnamen und verlinkt in die Live-App.

## Ansehen, bauen, veröffentlichen

```bash
python3 -m http.server 8750        # dann http://localhost:8750
python3 werkzeuge/bauen.py         # Pflicht nach jeder Änderung: neue Version in sw.js
git push                           # nach 1–2 Minuten live
```

`bauen.py` prüft zuerst alle 6236 Verse (`werkzeuge/verse_pruefen.py`) und bricht ab, wenn ein Vers, eine Übersetzung oder ein Lernstück nicht an seiner Stelle steht. Diese Prüfung nie umgehen oder abschwächen: Ein verrutschter Koranvers darf auf keinen Fall veröffentlicht werden. Ist `suratext.js` absichtlich geändert, gibt `python3 werkzeuge/verse_pruefen.py --freigeben` den Stand frei, aber nur wenn er mit QuranEnc.com übereinstimmt.

**Vor jeder Veröffentlichung mit Änderungen am Aussehen:** Überlappungen suchen (Text am Balken, Text auf Text, klebende Knöpfe, Text außerhalb), in allen drei Formaten und mit echtem Lernstand (Zustand 0, 1, 2). Die Skripte liegen nur lokal: `python3 privat/pruefung/scripts/ueberlapp.py "$PWD/privat/pruefung" 9101 820 1180 ipad 2` (ebenso `393 760 iphone`, `320 640 auto`, `1440 900 mac`). Jede einzelne Seite: `TEIL=0/4 … ueberlapp_alles.py` mit denselben Angaben, vier Teile. Es darf nichts gemeldet werden.

Ohne `bauen.py` bleibt die Versionsnummer gleich und installierte Apps bekommen die Änderung nie. Installierte Apps zeigen nach dem Update oben „Neue Version verfügbar“.

## Dateien

| Datei | Inhalt |
|---|---|
| `app.js` | Ansichten, Navigation (Hash-Ziele, Zurück-Geste), Fortschritt |
| `styles.css` | Gestaltung, Farben als Variablen, Dunkelmodus über das System |
| `mushaf.js` | Seitenanfänge des Medina-Mushafs (604 Seiten, Suren, Dschuzʾ) |
| `fortschritt.js` | Koran-Seite merken, Fortschritt sichern und zurückholen |
| `abgleich.js` | Cloud-Abgleich über Firebase (Projekt `meine-apps-sync`, Belgien), dieselbe Datei wie in „Meine Ziele“ (Repo `meine-ziele`): Änderungen immer in beiden. Der Teil für diese App (`ADAPTER`) steht in `fortschritt.js`. Abgeglichen wird genau, was in `NAMEN` steht. Eigene Speicher: `abgleich-konto`, `abgleich-koran`. Die Schlüssel für Unterricht und private Duʿā gehen mit (`FREI` in `fortschritt.js`) |
| `lernstuecke.js` | Koran in Lernstücke und Abschnitte geteilt, erzeugt von `werkzeuge/lernstuecke.py`. Teilung nicht mehr ändern, daran hängt der Lernstand (`h114000` = Sure 114, Abschnitt 0) |
| `lernen.js` | Liste „Noch zu lernen“, Auswendiglernen mit einer Aufgabe pro Bildschirm (hören, Lücken, ordnen, aus dem Kopf, verbinden) und Wiederholung nach 1 bis 60 Tagen |
| `audio.js` | Rezitation, einzelne Sätze aus Duʿā-Aufnahmen schneiden, eigene Aufnahmen, Offline-Speicher, Abspielleiste |
| `qibla.js`, `gebetszeiten.js` | Kompass; Gebetszeiten Köln nach DITIB/Diyanet |
| `update.js`, `sw.js` | Service Worker (`sw.js` wird erzeugt, Vorlage: `werkzeuge/sw.vorlage.js`) |
| `lektionen1–13.js` | 114 Lektionen, sortiert über `offb` (Kairoer Chronologie) |
| `duas.js` | 220 Duʿās in 12 Kategorien, mit `teile` (Sätze) und `ton` (Schnittzeiten) |
| `styles.css` | ein Look für alles: tiefes Grün und Gold, Zeilen auf runden Flächen, schwebendes Menü. Kein 3D-Buch, keine Sterne, keine Schmuck-Animationen (ausdrücklich nicht gewünscht) |
| `ios/` | iPhone-App für Xcode: zeigt dieselben Dateien aus dem Paket (`tadabbur://app`), keine Internetseite. `bauen.py` füllt `ios/web` neu, danach in Xcode bauen |
| `suratext.js`, `data-suren.js` | alle 6236 Verse (Uthmani + Bubenheim/Elyas); Suren-Übersicht |
| `brennpunkte.js`, `glossar.js`, `icons.js` | umstrittene Verse; Begriffe und Quellen; Symbole |
| `format.js` | Drei Formate, gleicher Inhalt: iPhone (Menü unten), iPad (`html.pad`: breit, Menü unten) und Mac (`html.mac`: Seitenleiste). `html.weit` = iPad oder Mac, `html.handy` = iPhone von Hand gewählt. Auswahl unter „Mehr“, gespeichert als `kik-format`. Formate nur über diese Klassen trennen, nicht über `min-width:900px`. Änderungen immer in allen drei prüfen |
| `unterricht.js`, `eigen/` | Eigener Lernbereich „Unterricht“ (Lektionen, Erklärungen zum Anhören, Übungen, Probeprüfung). Ohne Anmeldung nicht sichtbar. `eigen/daten.js` (Inhalt) und `eigen/ton/*.bin` sind mit AES-256-GCM verschlüsselt |
| `bilder.js` | Erklärung in Bildern im Unterricht: Wort, Buchstabenfeld, Lautwechsel, Nasenton, Echo, Lippen und Zunge, hell und dunkel, richtig und falsch, Dehnung mit Strahl, Hör-Vergleich, Quiz, Clip. Zeichen in Kreisen und Zeilen richtet `mittig` selbst aus, lange Wörter verkleinert `passe`. Nur der Ablauf; Inhalte liegen verschlüsselt je Fach (`bilder`, `woerter`, `toene`). Muss auch ohne Ton und ohne Netz durchlaufen |
| `fonts/` | Reddit Sans und Amiri (OFL), lokal wegen offline |

## Regeln

- Nichts von fremden Servern nachladen, was die App zum Starten braucht. Nur Ton kommt von außen (everyayah.com, hisnmuslim.com).
- Diese Speicher-Namen nie umbenennen, daran hängen Fortschritt und bis zu 900 MB gespeicherter Ton: `kik-done`, `kik-dua-learned`, `kik-dua-schluessel`, `kik-dua-liste`, `kik-dua-satz`, `kik-dua-stufe`, `kik-dua-wdh`, `kik-koran-seite`, `kik-lesestelle`, `kik-lese-art`, `kik-hifz-sure`, `kik-tempo`, `kik-letzte`, `kik-qibla-ort`, Cache `kik-audio-alafasy64-v1`, Cache `kik-eigene-ton-v1`, `kik-u-schluessel`, `kik-u-karten`, `kik-u-fertig`, `kik-u-pruefung`, `kik-u-termin`, `kik-u-letzte`, `kik-u-tempo`, Cache `kik-unterricht-ton-v1`. Neue Lernstände auch in `fortschritt.js` (`NAMEN`, `einspielen`) aufnehmen, dann gehen sie auch in Sicherung und Cloud-Abgleich.
- Hash-Ziele bleiben gültig: `#sure-2` (nur Verse lesen, Vorbild quran.com), `#l-112` (Lektion mit Erklärung), `#dua-ko22` (ganze Duʿā lesen), `#ueben-ve11`, `#wieder-ve11`, `#auswendig`, `#ueben-h114000`, `#duas-koran`, `#suren`, `#qibla`, `#kompass`, `#offline`, `#sichern`, `#code`, `#unterricht`, `#unterricht-tajwid`, `#lektion-…`.
- Koranverse nie abtippen, sondern aus `suratext.js` nehmen. Die Basmala gehört nur in 1:1 und 27:30 zum Vers, sonst steht sie als eigene Zeile darüber. Hadithe mit Werk und Nummer; umstrittene oder schwache Überlieferungen offen kennzeichnen.
- Gestaltung: tiefgrüner Grund, Gold als einzige Akzentfarbe, Listen auf runden Flächen, keine Kästen in Kästen. Lesetext ruhig und groß. Keine Emojis, Symbole aus `icons.js`.

## Häufige Aufgaben

**Neue Duʿā:** Eintrag in `duas.js` (`id`, `titel`, `arab`, `laut`, `de`, `quelle`, optional `nutzen`, `wdh`, `ref`, `hisn`). Lautschrift deutsch und einfach (sch, dsch, ch, ‘ für ʿAin, ’ für Hamza). `teile` legt die Sätze fest, je Satz `[Wortende arabisch, Wortende Lautschrift, Wortende deutsch]`, gezählt ab 1 über den ganzen Text. Jeder Satz soll in einem Atemzug sprechbar sein. Kommt sie auf die Lernliste, `VORGABE` in `lernen.js` ergänzen (gilt nur für neue Nutzer).

**Schnittzeiten (`ton`):** je Satz `[von, bis]` in Sekunden der Ḥiṣn-Aufnahme, `[von, bis, i, j]` wenn die Sätze i bis j ohne Pause gesprochen sind, bei Koran-Duʿās `[Vers, von, bis, …]`. Fehlt `ton`, spielt jeder Satz die ganze Aufnahme und die App sagt das dazu. Die Zeiten stammen aus einem Abgleich mit einer Computerstimme, geprüft mit zwei Verfahren; nur wo beide dieselbe Sprechpause trafen, ist getrennt.

**Eigene Aufnahmen:** lädt jeder selbst in der App (Knopf „Aufnahme laden“ bei Duʿās ohne Ton), gespeichert nur auf dem Gerät. Fremde Aufnahmen ohne Erlaubnis nie offen ins Repo legen. `ve11` liegt nur verschlüsselt in `audio/ve11.bin`, der Code dazu nie im Repo (lokal in `privat/code.txt`). Für `ve11` passen die Schnittzeiten zu einer bestimmten Aufnahme (`eigen`, 35,2 s).

**Gebetszeiten verlängern:** gespeichert bis 31.12.2027. Anleitung oben in `werkzeuge/gebetszeiten_holen.py`.

**Bereich „Unterricht“:** Die lesbaren Quellen liegen nur lokal in `privat/unterricht/` (Anleitung dort: `AUFTRAG.md`). Ändern: `inhalt/<fach>.json` bearbeiten, `python3 pruefen.py <fach>`, `python3 packen.py`, danach im Hauptordner `python3 werkzeuge/bauen.py`. Ins Repo kommt ausschließlich der verschlüsselte Ordner `eigen/`, nie Klartext, Ton, Code oder Namen. In die claude.ai-Vorschau kommt `eigen/` nicht. `schloss.json` nie neu erzeugen, sonst müssen alle Geräte neu freigeschaltet werden. Kennungen von Lektionen und Fragen nie ändern, daran hängt der Lernstand.

**Freischaltungen dürfen nie verloren gehen:** Der Schlüssel der privaten Duʿā liegt in `kik-dua-schluessel`. Fehlt die Aufnahme, holt `audio.js` sie damit selbst zurück. Der Code vom Unterricht öffnet die Duʿā mit (Schlüssel steckt im verschlüsselten Paket). Neues Gerät: Der Link aus „Auf anderem Gerät freischalten“ (`#frei-ve11-…`) öffnet die Duʿā ohne Tippen; so einen Link nie ins Repo. Mit Anmeldung kommt der Schlüssel über den Abgleich (`FREI` in `fortschritt.js`). Test: `privat/pruefung/scripts/dua_link.py`. **Es gibt keinen Code mehr in der App (ausdrücklicher Wunsch): Die Anmeldung schaltet Unterricht und Duʿā frei, Abmelden macht den Unterricht auf dem Gerät zu.** Nie wieder ein Code-Feld zeigen. Nur für den Notfall gibt es noch `#code` ohne Knopf. Vor Änderungen an Anmeldung, Abgleich oder Schlüsseln: `privat/pruefung/scripts/dua_konto.py` (mehrere Geräte, auch mit alter Fassung). Nach Änderungen an Ton, Speicher oder Service Worker prüfen: Update, geräumter Ton, voller Koran-Speicher. Einmal gestartetes Laden der Erklärungen (`kik-u-laden`) setzt sich nach Neustart, Update und Funkloch selbst fort; der Nutzer soll nie zweimal tippen müssen.
