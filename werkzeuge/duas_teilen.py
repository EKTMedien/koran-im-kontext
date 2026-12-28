"""Schneidet jede Duʿā in Lernteile: Grenzen aus der Zeichensetzung der Lautschrift, auf arabische Wortgrenzen
übertragen über das Konsonantengerüst beider Texte. Ausgabe: {id: [[arab_wort_ende, laut_wort_ende], …]}"""
import json,re,sys,unicodedata
raw=open(sys.argv[1],encoding='utf-8').read(); d=json.loads(raw[raw.index('{'):raw.rindex('}')+1])
AR={'ب':'b','ت':'t','ث':'8','ج':'j','ح':'h','خ':'x','د':'d','ذ':'8','ر':'r','ز':'z','س':'s','ش':'S','ص':'s','ض':'d','ط':'t','ظ':'z','غ':'g','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','و':'w','ي':'y','ى':'','ة':'t','ا':'','أ':'','إ':'','آ':'','ء':'','ؤ':'','ئ':'','ع':'','ٱ':''}
def ska(w):
    o=''
    for c in w:
        o+=AR.get(c,'')
    return o
def skl(w):
    w=w.lower().replace('allah','llh')
    for a,b in (('dsch','j'),('sch','S'),('ch','x'),('gh','g'),('th','8'),('dh','8')): w=w.replace(a,b)
    w=unicodedata.normalize('NFD',w)
    w=''.join(c for c in w if c.isalpha() and c not in 'aeiou')
    return re.sub(r'(.)\1',r'\1',w)
def align(A,L):
    n,m=len(A),len(L)
    D=[[0]*(m+1) for _ in range(n+1)]; B=[['']*(m+1) for _ in range(n+1)]
    for i in range(1,n+1): D[i][0]=i; B[i][0]='u'
    for j in range(1,m+1): D[0][j]=j; B[0][j]='l'
    for i in range(1,n+1):
        for j in range(1,m+1):
            a,b=A[i-1],L[j-1]
            c=0 if a==b else (.6 if {a,b}=={'y','j'} else 1.2)
            D[i][j],B[i][j]=min((D[i-1][j-1]+c,'d'),(D[i-1][j]+(.4 if a in 'wyt' else 1),'u'),(D[i][j-1]+.7,'l'))
    i,j=n,m; mp={m:n}
    while i or j:
        x=B[i][j]
        if x=='d': i-=1;j-=1
        elif x=='u': i-=1
        else: j-=1
        mp[j]=i
    return mp,D[n][m]/max(n,1)
out={}; schlecht=[]
for k in d['kategorien']:
  for it in k['items']:
    aw=it['arab'].split(); lw=it['laut'].split()
    sa=[ska(w) for w in aw]; sl=[skl(w) for w in lw]
    A=''.join(sa); L=''.join(sl); mp,cost=align(A,L)
    ae=[0]; [ae.append(ae[-1]+len(x)) for x in sa]
    le=[0]; [le.append(le[-1]+len(x)) for x in sl]
    # echte arabische Wörter (Satzzeichen zählen nicht)
    real=lambda a,b: sum(1 for w in aw[a:b] if re.search('[\u0621-\u064a\u0671]',w))
    cuts=[]; pa=pl=0
    for j,w in enumerate(lw[:-1]):
        if not re.search(r'[,.;:!?]["“”]?$',w): continue
        pos=mp[le[j+1]]
        best=min(range(1,len(aw)),key=lambda q:(abs(ae[q]-pos),-q)) if len(aw)>1 else None
        if best is None or abs(ae[best]-pos)>1 or best<=pa: continue
        while best<len(aw) and not real(best,best+1): best+=1   # Satzzeichen beim vorigen Teil lassen
        if best>=len(aw): continue
        if real(pa,best)<3 or real(best,len(aw))<3: continue
        cuts.append([best,j+1]); pa,pl=best,j+1
    cuts.append([len(aw),len(lw)])
    # Teile zusammenfassen, bis höchstens 8 übrig sind
    while len(cuts)>8:
        g=[(real(cuts[i-1][0] if i else 0,cuts[i+1][0]),i) for i in range(len(cuts)-1)]
        cuts.pop(min(g)[1])
    out[it['id']]=cuts
    if cost>.33: schlecht.append((it['id'],round(cost,2)))
json.dump(out,open(sys.argv[2],'w'))
from collections import Counter
print('Duʿās',len(out),'Teileverteilung',sorted(Counter(len(v) for v in out.values()).items()))
print('schwache Ausrichtung:',schlecht)
al={i['id']:i for k in d['kategorien'] for i in k['items']}
for x in sys.argv[3:]:
    i=al[x]; aw=i['arab'].split(); lw=i['laut'].split(); a=l=0; print('■',x,i['titel'])
    for p,q in out[x]: print('   ',' '.join(aw[a:p]),' ⇔ ',' '.join(lw[l:q])); a,l=p,q
