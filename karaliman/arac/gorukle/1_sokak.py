import json,math,collections,random
import numpy as np
from shapely.geometry import *
from shapely.ops import unary_union,substring,linemerge
from shapely import set_precision, STRtree
from shapely.affinity import translate,rotate
random.seed(16)
V='veri/';L=lambda n:json.load(open(V+n))
la0,lo0=40.2305,28.8475;K=111320*math.cos(math.radians(la0));m=lambda q:((q[0]-lo0)*K+330,(la0-q[1])*110950-184)
# --- çevre yolu (kurmaca): şehri kırdan ayırır
XR,ZT,ZB=492,-364,329
def halka():
    P=[]
    n=lambda t,a:a*math.sin(t*3.1)+a*.6*math.sin(t*7.3+1)
    for x in np.arange(-XR+40,XR-39,20):P.append((x,ZT+3+n(x/300,2.4)))
    for z in np.arange(ZT+40,ZB-39,20):P.append((XR-3+n(z/300+2,2.4),z))
    for x in np.arange(XR-40,-XR+39,-20):P.append((x,ZB))
    for z in np.arange(ZB-40,ZT+39,-20):P.append((-XR+3+n(z/300+5,2.4),z))
    P.append(P[0]);
    for _ in range(2):
        Q=[]
        for a,b in zip(P,P[1:]):Q+=[(.75*a[0]+.25*b[0],.75*a[1]+.25*b[1]),(.25*a[0]+.75*b[0],.25*a[1]+.75*b[1])]
        P=Q+[Q[0]]
    return LineString(P).simplify(.08)
RING=halka();IC=Polygon(RING)
HW={'secondary':6.4,'tertiary':5.9,'residential':5,'living_street':4.6}
raw=[]
for r in L('yol.json'):
    if r['g']['type']!='LineString' or r['class'] not in HW:continue
    P=[m(q) for q in r['g']['coordinates']];l=LineString(P)
    if not l.intersects(IC):continue
    tek=0
    for a in r.get('access_restrictions') or []:
        w=a.get('when') or {}
        if a['access_type']=='denied' and w.get('heading')=='backward' and not w.get('mode') and not w.get('using'):tek=1
        if a['access_type']=='denied' and w.get('heading')=='forward' and not w.get('mode') and not w.get('using'):tek=-1
    if tek<0:l=LineString(P[::-1]);tek=1
    if r['class'] in('residential','living_street'):tek=0
    x=l.intersection(IC)
    for g in ([x] if x.geom_type=='LineString' else x.geoms):
        if g.geom_type=='LineString' and g.length>1:raw.append(dict(l=g,tek=tek,cls=r['class'],ad=(r.get('names') or {}).get('primary') or ''))
# --- özel yerler: eksene paralel dikdörtgenler
XS=[-478,-392,-300,-214,-130,-42,42,130,214,300,392,478];ZS=[-350,-264,-176,-90,-4,82,168,250,330]
oz={'3,6':('r1',68,66,0),'9,5':('n1',68,66,0),'6,1':('n2',66,64,0),'0,4':('d1',68,66,0),'2,0':('d2',66,64,0),'1,2':('fabrika',68,66,0),'7,3':('gazino',72,70,0),'9,0':('kosk',74,70,0),'4,3':('meydan',56,54,0),'7,4':('park',56,60,0),'4,1':('garaj',70,41,0),'5,3':('banka',42,34,0)}
roads=[(r['l'],HW[r['cls']] if not r['tek'] else 4.2,r) for r in raw]
sabit=unary_union([l.buffer(h+.4) for l,h,r in roads if r['cls'] in('secondary','tertiary')]+[RING.buffer(5.6)])
for r in L('alan.json'):
    g=r['g']
    for c in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else []):
        p=Polygon([m(q) for q in c[0]]).buffer(0)
        if r['class'] in('cemetery','school') and p.area<30000:sabit=sabit.union(p.buffer(1));print(r['class'],p.bounds)
from shapely.prepared import prep
sab2=prep(sabit)
res=[(l,h,r) for l,h,r in roads if r['cls'] not in('secondary','tertiary')];rt=STRtree([l.buffer(h+.3) for l,h,_ in res])
yer={};al=[]
def ara(bx,bz,w,d,x0,x1,z0,z1,boz=3.2,uz=.28,alt=1):
    best=None
    for x in np.arange(x0,x1,4):
        for z in np.arange(z0,z1,4):
            R=box(x-w/2,z-d/2,x+w/2,z+d/2)
            c=math.hypot(x-bx,z-bz)*uz
            if best and c>=best[0]:continue
            if not IC.contains(R) or sab2.intersects(R) or any(R.intersects(q) for q in al):continue
            kes=0
            for i in rt.query(R):
                if rt.geometries[i].intersects(R):kes+=res[i][0].intersection(R.buffer(4)).length+4
            c+=kes*boz
            if best and c>=best[0]:continue
            if alt: # güney kapısı yola yakın olsun
                G=box(x-6,z+d/2,x+6,z+d/2+40);h=[g for g in [sabit]+[rt.geometries[i] for i in rt.query(G) if not rt.geometries[i].intersects(R)]]
                dd=min(g.distance(LineString([(x,z+d/2),(x,z+d/2+.1)])) for g in h)
                c+=max(0,dd-2)*1.6
                if dd>30:continue
            if best is None or c<best[0]:best=(c,x,z,kes)
    return best
sira=['7,3','9,0','4,3','1,2','0,4','2,0','6,1','9,5','3,6','7,4','4,1','5,3']
BOL={'9,0':(120,440,-330,-150),'3,6':(-420,20,150,300),'0,4':(-460,-220,-120,250),'2,0':(-460,-120,-330,-60),'1,2':(-460,-200,-200,200),'4,1':(-260,120,-330,60),'9,5':(20,450,-60,290),'6,1':(20,450,-330,290)}
for k in sira:
    n,w,d,_=oz[k];i,j=map(int,k.split(','));bx=(XS[i]+XS[i+1])/2;bz=(ZS[j]+ZS[j+1])/2;b=BOL.get(k,(-450,450,-330,290))
    r=ara(bx,bz,w,d,*b);print(n,'eski',(bx,bz),'yeni',r and [round(v,1) for v in r]);
    if r:_,x,z,_=r;yer[k]=(n,x-w/2,z-d/2,x+w/2,z+d/2);al.append(box(x-w/2,z-d/2,x+w/2,z+d/2).buffer(1))
# dükkânlar: güneyi caddeye bakan dar yapılar
DUK=json.load(open('duk.json'));AL=unary_union(al)
json.dump(yer,open('yer_sec.json','w'))
import pickle;pickle.dump((raw,RING,yer,al),open('ara1.pkl','wb'))
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
f,ax=plt.subplots(figsize=(18,13))
for l,h,r in roads:ax.plot(*l.xy,color='#b33' if h!=5 else '#666',lw=h*.9,alpha=.6)
ax.plot(*RING.xy,color='#36c',lw=6,alpha=.5)
for r in L('bina.json'):
    g=r['g'];C=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    for c in C:
        p=[m(q) for q in c[0]]
        if abs(p[0][0])<520 and -390<p[0][1]<345:ax.fill(*zip(*p),color='#9ab')
for k,(n,a,b,c,d) in yer.items():ax.fill([a,c,c,a],[b,b,d,d],color='#4a4',alpha=.55);ax.text(a+3,b+20,n,fontsize=13)
ax.set_xlim(-530,530);ax.set_ylim(345,-390);ax.set_aspect('equal');ax.grid(alpha=.3);f.tight_layout();f.savefig('../uret.png',dpi=65)
