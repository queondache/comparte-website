# Ricostruisce src/data/percorso.json (mappa della staffetta).
# Strade in ordine: strade.txt, dalla guida ufficiale 2026 di Run Rome The Marathon.
# Geometrie: OpenStreetMap (ODbL). Prima si scaricano da Overpass, nella cartella corrente:
#   roads.json: [out:json];way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|service)(_link)?$"](41.855,12.438,41.950,12.512);out body geom;
#   river.json: [out:json];way[waterway=river][name="Tevere"](41.84,12.42,41.96,12.53);out geom;
# Uso: python3 percorso.py strade.txt  ->  percorso.json. Controllo: il totale deve stare vicino a 42,195 km.
import sys
import bisect,json,re,heapq,math,unicodedata
from collections import defaultdict
els=json.load(open('roads.json'))['elements']
def norm(s): return re.sub(r"[^a-z0-9 ]","",unicodedata.normalize('NFD',s.lower().replace("'"," ").replace("’"," ")).encode('ascii','ignore').decode())
pos={};adj=defaultdict(list);names=defaultdict(set)
def xy(n):
    la,lo=pos[n]; return ((lo-12.475)*111320*math.cos(math.radians(41.9)),(la-41.9)*110950)
for w in els:
    nm=norm(w.get('tags',{}).get('name','')); nm=re.sub(' +',' ',nm)
    if w['tags'].get('tunnel')=='yes' and 'arnaldo' not in nm: continue
    for n,g in zip(w['nodes'],w['geometry']): pos[n]=(g['lat'],g['lon'])
    pen=2 if w['tags']['highway'] in('service','motorway','trunk') else 1
    for a,b in zip(w['nodes'],w['nodes'][1:]):
        (x,y),(u,v)=xy(a),xy(b); d=math.hypot(x-u,y-v)
        adj[a].append((b,d,nm,pen));adj[b].append((a,d,nm,pen))
    if nm:
        for n in w['nodes']: names[nm].add(n)
seq=[s for s in open(sys.argv[1]).read().split('\n') if s.strip()]
layers=[]
for s in seq:
    r=re.compile(s); m=[n for n in names if r.search(n)]
    if not m: print('MANCA',s); continue
    layers.append((s,set(m),set().union(*(names[n] for n in m))))
start=min(names['via dei fori imperiali'],key=lambda n:(pos[n][0]-41.8926)**2+(pos[n][1]-12.4868)**2)
cost={start:0}; back=[]; prev=set()
for i,(s,ms,ns) in enumerate(layers):
    ok=ms|prev; dist=dict(cost); par={}; h=[(c,n) for n,c in cost.items()]; heapq.heapify(h); done=set(); base=min(cost.values()); tgt=set()
    while h:
        c,n=heapq.heappop(h)
        if n in done: continue
        if c>base+6000: break
        done.add(n)
        if n in ns: tgt.add(n)
        for m,d,nm,pen in adj[n]:
            k=c+d*(1 if nm in ok else 2.2*pen)
            if k<dist.get(m,1e18): dist[m]=k;par[m]=n;heapq.heappush(h,(k,m))
    cost={n:dist[n] for n in tgt}; back.append(par); prev=ms
    if not cost: raise SystemExit('stop '+s)
end=min(cost,key=lambda n:cost[n]); path=[end]; n=end
for par in reversed(back):
    while n in par: n=par[n]; path.append(n)
path=path[::-1]; P=[pos[n] for n in path]+[(41.8868,12.4838)]
M=[((p[1]-12.475)*111320*math.cos(math.radians(41.9)),(p[0]-41.9)*110950) for p in P]; cum=[0]
for a,b in zip(M,M[1:]): cum.append(cum[-1]+math.dist(a,b))
print('km',cum[-1]/1000,len(P))
for k in range(1,43):
    i=bisect.bisect(cum,k*1000)
    if i<len(path): print(k,next((nm for x,d,nm,pn in adj[path[i-1]] if x==path[i]),'?'),end=' | ')
json.dump({'P':P,'cum':cum},open('route.json','w'))


r=json.load(open('route.json'));P=r['P'];cum=r['cum'];T=cum[-1];K=math.cos(math.radians(41.9))
# unita' = 10 m, origine a nord-ovest
def xy(la,lo): return ((lo-12.440)*111320*K/10,(41.945-la)*110950/10)
Q=[xy(*p) for p in P]; km=[c/T*42.195 for c in cum]
def cut(a,b):
    out=[]
    for i in range(len(Q)-1):
        k0,k1=km[i],km[i+1]
        for k in (a,b):
            if k0<k<=k1 and k1>k0:
                t=(k-k0)/(k1-k0); pt=(Q[i][0]+t*(Q[i+1][0]-Q[i][0]),Q[i][1]+t*(Q[i+1][1]-Q[i][1])); out.append((k,pt))
        if a<k1<b: out.append((k1,Q[i+1]))
    if a==0: out.insert(0,(0,Q[0]))
    out.sort(key=lambda x:x[0]); return [p for _,p in out]
def dp(p,e):
    if len(p)<3: return p
    (x,y),(u,v)=p[0],p[-1]; L=math.hypot(u-x,v-y)
    m,j=max(((abs((u-x)*(y-b)-(x-a)*(v-y))/L if L else math.hypot(a-x,b-y)),i) for i,(a,b) in enumerate(p[1:-1],1))
    return dp(p[:j+1],e)[:-1]+dp(p[j:],e) if m>e else [p[0],p[-1]]
d=lambda p:'M'+' '.join(f'{x:.1f},{y:.1f}' for x,y in p)
cuts=[0,11,23.5,31.5,42.195]
legs=[dp(cut(a,b),.7) for a,b in zip(cuts,cuts[1:])]
riv=[d(dp([xy(g['lat'],g['lon']) for g in w['geometry']],.8)) for w in json.load(open('river.json'))['elements']]
allp=sum(legs,[]); xs=[p[0] for p in allp]; ys=[p[1] for p in allp]
json.dump({'box':[round(min(xs)),round(min(ys)),round(max(xs)-min(xs)),round(max(ys)-min(ys))],'river':riv,'legs':[d(l) for l in legs]},open('percorso.json','w'),indent=1)
print([len(l) for l in legs],min(xs),min(ys),max(xs),max(ys))
