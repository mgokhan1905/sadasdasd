import pickle,json,math,collections,random
import numpy as np
from shapely.geometry import *
from shapely.ops import unary_union,substring,polygonize
from shapely import STRtree
from shapely.affinity import rotate,translate
import sys;random.seed(16)
exec(open('1_sokak.py').read().split('# --- çevre')[0].split('random.seed(16)')[1])
raw,RING,yer,al=pickle.load(open('ara1.pkl','rb'));IC=Polygon(RING)
HW={'secondary':6.4,'tertiary':5.9,'residential':5,'living_street':4.6,'cevre':5.2,'kapi':4.4}
SP=unary_union([box(a,b,c,d) for _,a,b,c,d in yer.values()])
# 1) özel yerlerin içinden geçen ara sokakları çıkar
R0=[]
for r in raw:
    l=r['l']
    if r['cls'] in('residential','living_street') and l.intersects(SP.buffer(5.2)):l=l.difference(SP.buffer(5.6))
    for g in ([l] if l.geom_type=='LineString' else l.geoms):
        if g.length>2:R0.append({**r,'l':g})
R0.append(dict(l=RING,tek=0,cls='cevre',ad='Çevre Yolu'))
KAPI=[(-524,-4),(-524,168),(-524,250),(524,-4),(524,250),(-42,-390),(300,-390)]
for x,z in KAPI:
    d=(1,0) if x<-500 else (-1,0) if x>500 else (0,1);l=LineString([(x,z),(x+d[0]*80,z+d[1]*80)]);q=l.intersection(RING);q=q if q.geom_type=='Point' else min(q.geoms,key=lambda g:g.distance(Point(x,z)))
    R0.append(dict(l=LineString([(x,z),(q.x,q.y)]),tek=0,cls='kapi',ad=''))
# 2) düğümler
def dugum(R):
    U=unary_union([r['l'] for r in R]);c=set()
    for g in U.geoms:c|={tuple(np.round(g.coords[0],2)),tuple(np.round(g.coords[-1],2))}
    return [Point(p) for p in c]
def kes(R):
    N=dugum(R);T=STRtree(N);E=[]
    for r in R:
        l=r['l'];s=sorted({0.,l.length}|{l.project(N[i]) for i in T.query(l.buffer(.1)) if N[i].distance(l)<.08})
        for a,b in zip(s,s[1:]):
            if b-a>.15:E.append({**r,'l':substring(l,a,b)})
    return E
E=kes(R0)
# yakın düğümleri birleştir
def birlestir(E,tol):
    P=[];par=[]
    def f(p):
        for i,q in enumerate(P):
            if math.dist(p,q[0])<.3:return i
        P.append([p,0]);return len(P)-1
    for e in E:e['a']=f(e['l'].coords[0]);e['b']=f(e['l'].coords[-1])
    par=list(range(len(P)))
    def k(i):
        while par[i]!=i:i=par[i]
        return i
    for e in E:
        if e['l'].length<tol and e['cls']!='kapi' and e['tek']==0 and e['a']!=e['b']:par[k(e['a'])]=k(e['b'])
    G=collections.defaultdict(list);[G[k(i)].append(P[i][0]) for i in range(len(P))]
    C={i:tuple(np.mean(v,0)) for i,v in G.items()};O=[]
    for e in E:
        a,b=k(e['a']),k(e['b'])
        if a==b and e['l'].length<tol*1.5:continue
        c=list(e['l'].coords);c[0]=C[a];c[-1]=C[b];O.append({**e,'l':LineString(c),'a':a,'b':b})
    return O,C
E,C=birlestir(E,9)
# derece-2 düğümleri kaldır, çıkmazları buda
def sade(E):
    while 1:
        I=collections.defaultdict(list)
        for i,e in enumerate(E):I[e['a']].append(i);I[e['b']].append(i)
        d=[i for i,e in enumerate(E) if (len(I[e['a']])==1 or len(I[e['b']])==1) and e['l'].length<34 and e['cls']!='kapi']
        if d:E=[e for i,e in enumerate(E) if i not in set(d)];continue
        for n,L_ in I.items():
            if len(L_)!=2 or L_[0]==L_[1]:continue
            p,q=E[L_[0]],E[L_[1]]
            if p['tek']!=q['tek'] or 'kapi' in(p['cls'],q['cls']) or (p['cls']!=q['cls'] and p['l'].length>30 and q['l'].length>30):continue
            if p['tek']:
                if p['b']!=n:p,q=q,p
                if p['b']!=n or q['a']!=n:continue
                c=list(p['l'].coords)+list(q['l'].coords)[1:];a,b=p['a'],q['b']
            else:
                cp=list(p['l'].coords);cq=list(q['l'].coords);a,b=p['a'],q['b']
                if p['b']!=n:cp=cp[::-1];a=p['b']
                if q['a']!=n:cq=cq[::-1];b=q['a']
                c=cp+cq[1:]
            if a==b:continue
            w=p if p['l'].length>=q['l'].length else q
            E=[e for i,e in enumerate(E) if i not in L_]+[{**w,'l':LineString(c),'a':a,'b':b}];break
        else:return E
E=sade(E)
# en büyük bağlı parça
I=collections.defaultdict(set)
for e in E:I[e['a']].add(e['b']);I[e['b']].add(e['a'])
s=max(I,key=lambda n:len(I[n]));g={s};st=[s]
while st:
    for v in I[st.pop()]:
        if v not in g:g.add(v);st.append(v)
E=[e for e in E if e['a'] in g]
ids={n:i for i,n in enumerate(sorted({x for e in E for x in(e['a'],e['b'])}))}
# 3) eğriler: köşeleri yuvarla
def yumusat(l,n=2):
    P=[np.array(p) for p in l.simplify(.35).coords]
    if len(P)<3:return l.simplify(.35)
    Q=[P[0]]
    for a,b,c in zip(P,P[1:],P[2:]):
        la,lc=np.linalg.norm(a-b),np.linalg.norm(c-b);t=min(9,la*.45,lc*.45);u=b+(a-b)/la*t;v=b+(c-b)/lc*t
        for s in(0,.25,.5,.75,1):Q.append((1-s)**2*u+2*s*(1-s)*b+s*s*v)
    Q.append(P[-1]);return LineString(Q).simplify(.05)
for e in E:
    e['l']=yumusat(e['l']);e['a']=ids[e['a']];e['b']=ids[e['b']];e['hw']=3.9 if e['tek'] else HW[e['cls']]
print('dugum',len(ids),'kenar',len(E),'km',round(sum(e['l'].length for e in E)/1000,1),'tek',sum(e['tek'] for e in E))
# 4) yol yüzeyi, ada köşeleri yuvarlak
DIS=box(-520,-386,520,341)
Y=unary_union([e['l'].buffer(e['hw'],quad_segs=6) for e in E]).buffer(4.5,quad_segs=5).buffer(-4.5,quad_segs=5).simplify(.04)
Y=Y.intersection(DIS)
# çok ince adacıkları asfaltla
Y=Polygon(Y.exterior,[h for h in Y.interiors if Polygon(h).buffer(-.55).area>4]) if Y.geom_type=='Polygon' else Y
YA=[q for q in (DIS.difference(Y).geoms) if q.area>3]
# kavşakta kesilen şeritler
NP={}
for e in E:NP[e['a']]=Point(e['l'].coords[0]);NP[e['b']]=Point(e['l'].coords[-1])
for e in E:e['g']=e['l'].buffer(e['hw'],cap_style='flat')
T=STRtree([e['g'] for e in E]);serit=[]
def sinir(e,uc):
    l=e['l'] if not uc else LineString(list(e['l'].coords)[::-1]);n=e['b'] if uc else e['a'];L_=l.length;o=[E[i] for i in T.query(l.buffer(e['hw'])) if E[i] is not e]
    ko=[q for q in o if n in(q['a'],q['b'])]
    if not ko:return 0.
    U=unary_union([q['g'] for q in ko]+[NP[n].buffer(.5)]);t=0
    for s in np.arange(0,min(L_*.48,60),.5):
        p=l.interpolate(s);q=l.interpolate(min(s+.3,L_));d=np.array([q.x-p.x,q.y-p.y]);d/=np.linalg.norm(d)+1e-9;h=e['hw']-.05
        if LineString([(p.x-d[1]*h,p.y+d[0]*h),(p.x+d[1]*h,p.y-d[0]*h)]).distance(U)<.05:t=s+.5
        elif s>t+7:break
    return min(t+ (0 if e['tek'] else 1.2),L_*.48)
for e in E:
    e['t0'],e['t1']=sinir(e,0),sinir(e,1);L_=e['l'].length;e['s']=substring(e['l'],e['t0'],L_-e['t1']).buffer(e['hw'],cap_style='flat',join_style='round') if L_-e['t0']-e['t1']>1 else None
KV=Y.difference(unary_union([e['s'].buffer(.004) for e in E if e['s']])).buffer(-.05).buffer(.08,join_style='mitre')
pickle.dump(dict(E=E,Y=Y,YA=YA,KV=KV,NP=NP,yer=yer),open('ara2.pkl','wb'))
print('ada',len(YA),'kavşak parça',len(KV.geoms),'alan',round(KV.area),round(Y.area),[round(q.area) for q in sorted(YA,key=lambda q:q.area)[:30]])
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
f,ax=plt.subplots(figsize=(22,16))
def ciz(p,**k):
    for q in getattr(p,'geoms',[p]):
        if q.geom_type=='Polygon':ax.fill(*q.exterior.xy,**k)
for q in YA:ciz(q,color='#cb8')
ciz(KV,color='#e77')
for e in E:
    if e['s']:ciz(e['s'],color='#99a')
    ax.plot(*e['l'].xy,color='#c00' if e['tek'] else '#fff',lw=.8)
for k,(n,a,b,c,d) in yer.items():ax.fill([a,c,c,a],[b,b,d,d],color='#4a4',alpha=.55);ax.text(a+3,b+20,n)
for n,p in NP.items():ax.text(p.x,p.y,str(n),fontsize=7)
ax.set_xlim(-525,525);ax.set_ylim(345,-390);ax.set_aspect('equal');f.tight_layout();f.savefig('../uret2.png',dpi=65)
