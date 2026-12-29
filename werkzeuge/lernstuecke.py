"""Teilt den Koran in Lernstücke und schreibt lernstuecke.js. Nur nötig, wenn sich die Teilung ändern soll.

ACHTUNG: Der Lernstand hängt an der Reihenfolge der Abschnitte. Ändert sich die Teilung, passt gespeicherter Fortschritt nicht mehr.

Aufruf: python3 werkzeuge/lernstuecke.py Alafasy_128kbps.json
Von Hand geändert: 78:40 (Schnitt bei 18000 ms), weil everyayah.com dort inzwischen eine längere Aufnahme hat.
Zeitmarken: github.com/cpfair/quran-align (CC BY 4.0), Datei Alafasy_128kbps.json aus dem Release 2016-11-24.

Stück     = ein Bildschirm: mehrere kurze Verse, ein Vers oder ein Teil eines langen Verses (etwa 5 bis 10 Wörter)
Abschnitt = 3 bis 7 Stücke, wird zusammen gelernt und wiederholt
Format je Stück: [erster Vers, letzter Vers] oder [Vers, von Wort, bis Wort, von ms, bis ms, Teil, Teile]; bis ms 0 = Versende.
Wort zählt die durch Leerzeichen getrennten Teile des Verstextes, Pausenzeichen eingeschlossen.
"""
import json, os, re, subprocess, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
JS = 'ObjC.import("Foundation"); var window = this; (0, eval)(ObjC.unwrap($.NSString.stringWithContentsOfFileEncodingError("suratext.js", 4, null))); JSON.stringify(window.SURATEXT)'
TEXT = json.loads(subprocess.check_output(["osascript", "-l", "JavaScript", "-e", JS], text=True))
ZEIT = {(x["surah"], x["ayah"]): x["segments"] for x in json.load(open(sys.argv[1]))}
WORT = re.compile("[\u0621-\u064a\u0671]"); PAUSE = set("ۖۗۚۘۛ"); INF = 10 ** 9

# Wörter, die zum nächsten gehören: danach nicht trennen
NACKT = lambda x: re.sub("[أإآٱ]", "ا", re.sub("[^\u0621-\u064a\u0671]", "", x)).replace("ى", "ي")
BINDET = set("من عن في الي علي حتي ان انما لا ما لم لن لو لولا اذا اذ ثم او ام بل قد لقد هل كل بعض غير بين عند مع الذي الذين التي يايها ايها يا كان كانوا كما كلما مما عما فيما بما لما الا سوي دون بعد قبل تحت فوق ذلك هذا هذه تلك اولئك هو هي هم انا انت انتم نحن قال قل قالوا ليس كيف اين متي يوم ذي ذو ذات".split())
BINDET |= {v + w for w in list(BINDET) for v in ("و", "ف")}

def beste(n, kosten, weit):
    """Teilt 0..n so, dass die Summe kosten(i, j) am kleinsten ist."""
    b = [0] + [INF] * n; vor = [0] * (n + 1)
    for j in range(1, n + 1):
        for i in range(max(0, j - weit), j):
            k = b[i] + kosten(i, j)
            if k < b[j]: b[j], vor[j] = k, i
    aus = []; j = n
    while j: aus.append((vor[j], j)); j = vor[j]
    return aus[::-1] if b[n] < INF else None

def teile(s, v):
    t = v["a"].split(); w = [i for i, x in enumerate(t) if WORT.search(x)]; n = len(w); z = ZEIT.get((s, v["n"])) or []
    if n <= 10: return None
    start, ende = {}, {}
    for a, b, x, y in z: start[a] = x; ende[b] = y
    if max((q[1] for q in z), default=0) != n: return None
    def stelle(k):  # Kosten für einen Schnitt vor Wort k
        if k in (0, n): return 0
        if k not in start or k not in ende: return INF
        zeichen = "".join(t[w[k - 1]:w[k]]); nackt = re.sub("[^\u0621-\u064a\u0671]", "", t[w[k]])
        if "ۙ" in zeichen: return 60
        if PAUSE & set(zeichen): return 0
        return (12 if nackt[:1] in "وف" else 30) + (45 if NACKT(t[w[k - 1]]) in BINDET else 0)
    kosten = lambda i, j: (j - i - 7) ** 2 + (12 if j - i < 4 else 0) + stelle(j)
    p = beste(n, kosten, 13)
    if not p or len(p) < 2: return None
    grenze = lambda k: 0 if k == 0 else len(t) if k == n else w[k]
    schnitt = lambda k: 0 if k in (0, n) else (ende[k] + start[k]) // 2
    return [[v["n"], grenze(i), grenze(j), schnitt(i), schnitt(j), x + 1, len(p)] for x, (i, j) in enumerate(p)]

aus = {}; 
for s in range(1, 115):
    V = TEXT[str(s)]; zahl = [len([x for x in v["a"].split() if WORT.search(x)]) for v in V]; stuecke = []; kurz = []
    def leeren():
        if not kurz: return
        g = beste(len(kurz), lambda i, j: (lambda m: INF if j - i > 1 and m > 11 else (m - 7) ** 2 if m < 7 or j - i > 1 else 0)(sum(zahl[x] for x in kurz[i:j])) + (3 if j - i > 3 else 0), 4)
        for i, j in g: stuecke.append(([V[kurz[i]]["n"], V[kurz[j - 1]]["n"]], sum(zahl[x] for x in kurz[i:j]), True))
        kurz.clear()
    for x, v in enumerate(V):
        p = teile(s, v)
        if p is None: kurz.append(x); continue
        leeren()
        for q in p: stuecke.append((q, len([y for y in v["a"].split()[q[1]:q[2]] if WORT.search(y)]), q[5] == q[6]))
    leeren()
    n = len(stuecke)
    if n <= 7: grenzen = [(0, n)]
    else: grenzen = beste(n, lambda i, j: 4 * (j - i - 5) ** 2 + (sum(q[1] for q in stuecke[i:j]) - 38) ** 2 / 40 + (0 if stuecke[j - 1][2] else 14) + (40 if j - i < 3 else 0), 8)
    aus[s] = [[q[0] for q in stuecke[i:j]] for i, j in grenzen]
kopf = "// Erzeugt von werkzeuge/lernstuecke.py. Zeitmarken: quran-align von Colin Fair, github.com/cpfair/quran-align, CC BY 4.0 (gekürzt).\n"
open("lernstuecke.js", "w").write(kopf + "window.LERNSTUECKE = " + json.dumps(aus, separators=(",", ":")) + ";\n")
alle = [q for a in aus.values() for b in a for q in b]
print(len(alle), "Stücke,", sum(len(a) for a in aus.values()), "Abschnitte,", sum(len(q) > 2 for q in alle), "Versteile,", round(os.path.getsize("lernstuecke.js") / 1e3), "kB")
