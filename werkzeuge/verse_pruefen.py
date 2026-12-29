"""Prüft, ob jeder Koranvers an der richtigen Stelle steht. bauen.py ruft das bei jedem Bauen auf und bricht bei einem Fehler ab.

python3 werkzeuge/verse_pruefen.py               ohne Internet: alle 6236 Verse gegen den geprüften Stand, dazu die Lernstücke
python3 werkzeuge/verse_pruefen.py --quelle      vergleicht zusätzlich Arabisch und Übersetzung mit QuranEnc.com (Bubenheim/Elyas)
python3 werkzeuge/verse_pruefen.py --freigeben   wie --quelle und speichert den Stand als geprüft, aber nur wenn alles übereinstimmt

Anlass (29.12.2026): In 95:1 und 97:1 stand die Basmala mit im Vers, in einigen Übersetzungen fehlten Sätze oder standen beim Nachbarvers.
"""
import hashlib, json, os, re, subprocess, sys, unicodedata
from concurrent.futures import ThreadPoolExecutor
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STAND = "werkzeuge/verse_geprueft.json"
JS = 'ObjC.import("Foundation"); var window = this; ["suratext.js", "lernstuecke.js"].forEach(f => (0, eval)(ObjC.unwrap($.NSString.stringWithContentsOfFileEncodingError(f, 4, null)))); JSON.stringify([window.SURATEXT, window.LERNSTUECKE])'
WORT = re.compile("[\u0621-\u064a\u0671]")
# Tippfehler und Umschrift bei QuranEnc, die in der App bewusst anders stehen
ANDERS = {"10:87": ("Müsä", "Musa"), "26:63": ("Mūsā", "Musa"), "57:25": ("herabgsandt", "herabgesandt"), "38:48": ("-Kifls", "l-Kifls"), "8:29": ("(snorm)", "")}

def buchstaben(t):
    t = re.sub("[أإآٱٲٳ]", "ا", unicodedata.normalize("NFC", t)).replace("ى", "ي").replace("ئ", "ي").replace("ؤ", "و")
    return re.sub("[^\u0621-\u063a\u0641-\u064a]", "", t).replace("ء", "")
def deutsch(t):
    t = re.sub(r"<sup.*?</sup>|<[^>]+>|\[\d+\]|\(\d+\)", "", t)
    return re.sub("[^a-zäöüß]", "", t.lower()).replace("ß", "ss")
BASMALA = buchstaben("بسم الله الرحمن الرحيم")
kurz = lambda v: hashlib.sha256((v["a"] + "\n" + v["d"]).encode()).hexdigest()[:10]

def aufbau(text, stuecke):
    f = []
    if list(text) != [str(s) for s in range(1, 115)]: f.append("Es sind nicht genau 114 Suren in der richtigen Reihenfolge")
    if sum(map(len, text.values())) != 6236: f.append("Es sind nicht 6236 Verse")
    for s, verse in text.items():
        if [v["n"] for v in verse] != list(range(1, len(verse) + 1)): f.append(f"Sure {s}: Versnummern haben eine Lücke")
        for v in verse:
            k = f"{s}:{v['n']}"
            if not WORT.search(v["a"]) or not v["d"].strip(): f.append(f"{k}: Text oder Übersetzung fehlt")
            if BASMALA in buchstaben(v["a"]) and k not in ("1:1", "27:30"): f.append(f"{k}: Die Basmala steht im Vers")
        # Lernstücke: jeder Vers genau einmal, geteilte Verse ohne Lücke bei Wörtern und Ton
        soll, wort, zeit = 1, 0, 0
        for q in [q for a in stuecke.get(s, []) for q in a]:
            if q[0] != soll or (len(q) == 2 and (wort or q[1] < q[0])): f.append(f"{s}:{q[0]}: Lernstück an falscher Stelle"); break
            if len(q) == 2: soll = q[1] + 1; continue
            if q[0] > len(verse) or q[1] != wort or q[3] != zeit or q[2] <= q[1] or (q[4] and q[4] <= q[3]): f.append(f"{s}:{q[0]}: Teil {q[5]} schließt nicht an"); break
            wort, zeit = q[2], q[4]
            if q[5] == q[6]:
                if wort != len(verse[q[0] - 1]["a"].split(" ")) or zeit: f.append(f"{s}:{q[0]}: letzter Teil endet nicht am Versende"); break
                soll, wort, zeit = soll + 1, 0, 0
        else:
            if soll != len(verse) + 1: f.append(f"Sure {s}: Lernstücke enden bei Vers {soll - 1} statt {len(verse)}")
    return f

def quelle(text):
    def hole(s):
        return s, json.loads(subprocess.check_output(["curl", "-sSf", "-m", "40", "--retry", "3", f"https://quranenc.com/api/v1/translation/sura/german_bubenheim/{s}"], text=True))["result"]
    f = []
    with ThreadPoolExecutor(8) as p:
        for s, zeilen in p.map(hole, range(1, 115)):
            verse = text[str(s)]
            if len(zeilen) != len(verse): f.append(f"Sure {s}: {len(verse)} Verse statt {len(zeilen)}"); continue
            for v, z in zip(verse, zeilen):
                k = f"{s}:{v['n']}"; d = z["translation"].replace(*ANDERS[k]) if k in ANDERS else z["translation"]
                if f"{z['sura']}:{z['aya']}" != k: f.append(f"{k}: Quelle liefert {z['sura']}:{z['aya']}")
                if buchstaben(v["a"]) != buchstaben(z["arabic_text"]): f.append(f"{k}: arabischer Text weicht ab")
                if deutsch(v["d"]) != deutsch(d): f.append(f"{k}: Übersetzung weicht ab")
    return f

def pruefe(online=False, freigeben=False):
    text, stuecke = json.loads(subprocess.check_output(["osascript", "-l", "JavaScript", "-e", JS], text=True))
    f = aufbau(text, stuecke)
    if online: f += quelle(text)
    ist = {s: [kurz(v) for v in verse] for s, verse in text.items()}
    if freigeben and not f:
        with open(STAND, "w") as d: d.write("{\n" + ",\n".join(f'"{s}": {json.dumps(h, separators=(",", ":"))}' for s, h in ist.items()) + "\n}\n")
    elif not freigeben:
        soll = json.load(open(STAND))
        for s in soll:
            a, b = soll[s], ist.get(s, [])
            f += [f"{s}:{i + 1}: anders als der geprüfte Stand" for i in range(max(len(a), len(b))) if a[i:i + 1] != b[i:i + 1]]
    if f:
        print("\n".join(f[:40])); sys.exit(f"FEHLER: {len(f)} Stellen im Korantext stimmen nicht. Nicht veröffentlichen.")
    print("Koranverse: alle 6236 geprüft" + (", auch gegen QuranEnc" if online else "") + (", Stand gespeichert" if freigeben else ""))

if __name__ == "__main__":
    pruefe("--quelle" in sys.argv or "--freigeben" in sys.argv, "--freigeben" in sys.argv)
