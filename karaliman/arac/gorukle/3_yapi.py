import pickle,json,math,collections,random
import numpy as np
from shapely.geometry import *
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely import STRtree
from shapely.affinity import rotate,translate
random.seed(1974)
exec(open('1_sokak.py').read().split('# --- çevre')[0].split('random.seed(16)')[1])
D=pickle.load(open('ara2.pkl','rb'));E,Y,YA,KV,NP,yer=(D[k] for k in('E','Y','YA','KV','NP','yer'))
SW=2.8;Yk=Y.buffer(SW,quad_segs=4);YB=Y.boundary
def semt(x,z):
    if z>232:return 'rihtim'
    if x>95 and z<-150:return 'camlitepe'
    if x<-170 and z<-128:return 'eskicarsi'
    if x<-215:return 'dumanli'
    return 'neonluk'
SP={k:box(a,b,c,d) for k,(n,a,b,c,d) in yer.items()}
kor=[]
for k,g in SP.items():
    x0,z0,x1,z1=g.bounds;gx=(x0+x1)/2+(8 if yer[k][0] in('r1','n1','n2','d1','d2','fabrika','garaj') else 0)
    kor.append(box(gx-6,z1-.1,gx+6,z1+min(34,max(1,Y.distance(Point(gx,z1))+2))))
    if yer[k][0] in('r1','n1','n2','d1','d2','fabrika'):kor.append(box(gx-6,z0-min(30,Y.distance(Point(gx,z0))+2) if Y.distance(Point(gx,z0))<28 else z0-3,gx+6,z0+.1))
DOLU=unary_union(list(SP.values())+kor)
# dükkânlar
LOT=box(-520,-386,520,341).difference(Yk);LP=prep(LOT.buffer(.05))
DUK={'kahve':(-250,-75),'berber':(-120,-60),'lokanta':(30,-20),'terzi':(-330,-190),'sahaf':(70,120)}
dk={};DR=[]
for k,(bx,bz) in DUK.items():
    best=None
    for x in np.arange(bx-170,bx+170,2.):
        for z in np.arange(bz-150,bz+150,1.):
            c=math.hypot(x-bx,z-bz)*.05
            if best and c>best[0]:continue
            r=box(x,z-10.7,x+12.7,z)
            if not LP.contains(r) or r.intersects(DOLU) or any(r.distance(q)<18 for q in DR):continue
            u=[Y.distance(Point(x+t,z)) for t in(0,6.3,12.7)];gu=Y.distance(LineString([(x,z+u[1]+.5),(x+12.7,z+u[1]+.5)]))
            if gu>1.5:continue
            c+=max(u)*1.4+abs(u[0]-u[2])*1.2
            if best is None or c<best[0]:best=(c,x,z,[round(float(q),1) for q in u])
    dk[k]=(best[1],best[2]);DR.append(box(best[1]-.3,best[2]-11,best[1]+13,best[2]+3.2));print(k,best,semt(*dk[k]))
DOLU=unary_union([DOLU]+DR);DOLUb=DOLU.buffer(.6)
# binalar
raw=[]
for r in L('bina.json'):
    g=r['g']
    for c in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates']):
        p=Polygon([m(q) for q in c[0]])
        if p.is_valid and p.area>28 and abs(p.centroid.x)<508 and -384<p.centroid.y<339:raw.append((p,r['num_floors'] or 0,r['class']))
def dik(p): # en küçük dikdörtgen: merkez, eksen, boy
    c=list(p.minimum_rotated_rectangle.exterior.coords)[:4];a,b,d=[np.array(q) for q in(c[0],c[1],c[3])];u=b-a;v=d-a;lu,lv=np.linalg.norm(u),np.linalg.norm(v);return (a+(u+v)/2,u/lu,v/lv,lu,lv)
def kare(o,u,v,lu,lv):return Polygon([o+u*a*lu/2+v*b*lv/2 for a,b in((-1,-1),(1,-1),(1,1),(-1,1))])
B=[];BP=[];LOTb=prep(LOT)
def oturt(p,kat,cls,dr=0):
    if p.is_empty or p.area<30:return
    if p.geom_type!='Polygon':
        for q in p.geoms:oturt(q,kat,cls,dr)
        return
    o,u,v,lu,lv=dik(p);R=kare(o,u,v,lu,lv);dol=p.area/R.area
    if dol<.76 and dr<3 and p.area>110:
        if lu<lv:u,v,lu,lv=v,u,lv,lu
        for s in(-1,1):oturt(p.intersection(kare(o+u*s*lu/4,u,v,lu/2,lv)),kat,cls,dr+1)
        return
    if dol<.9:k=math.sqrt(max(dol,.6));lu*=k;lv*=k
    # bölünme: iri yapılar yan yana apartmanlara ayrılır
    yanlar=[]
    for a,b,la,lb in((v,u,lu,lv),(-v,-u,lu,lv),(u,v,lv,lu),(-u,-v,lv,lu)):
        q=o+a*(lb/2);yanlar.append((Y.distance(Point(q))-min(la,24)*.12,a,la,lb,Y.distance(Point(q))))
    yanlar.sort(key=lambda t:t[0]);_,f,w,d,uz=yanlar[0];t=np.array([f[1],-f[0]]) # f: ön yön; yerel +x yönü
    ang=math.atan2(f[0],f[1]);t=np.array([math.cos(ang),-math.sin(ang)])
    iri=w*d>950 and min(w,d)>24
    n=1 if w<=27 or (iri and semt(*o) in('dumanli','rihtim')) else max(1,round(w/19));nd=1 if d<=25 or n==1 and iri else max(1,round(d/16))
    for i in range(n):
        for j in range(nd):
            ww,dd=w/n,d/nd;q=o+t*((i+.5)*ww-w/2)+f*(d/2-(j+.5)*dd);fr=f;a2=ang
            if nd>1 and j==nd-1:a2=ang+math.pi
            koy(q,a2,ww,dd,kat,cls,uz if j==0 else 30,(i==0)*1+(i==n-1)*2,iri)
def koy(q,a,w,d,kat,cls,uz,ac,iri):
    if w<5.5 or d<5.5:return
    f=np.array([math.sin(a),math.cos(a)]);t=np.array([math.cos(a),-math.sin(a)])
    for k in range(9):
        R=kare(q,t,f,w,d)
        if LOTb.contains(R) and not R.intersects(DOLUb):break
        w*=.94;d*=.94
        if k in(2,5):q=q-f*.8
    else:return
    if w<5.5 or d<5.5 or w*d<34:return
    for i in BT_q(R):
        if BP[i].intersection(R).area>.12*R.area:return
    uz=Y.distance(Point(q+f*d/2));s=semt(*q);r=random.random()
    if iri:tip=3;kt=2
    elif s=='eskicarsi' and w*d<230:tip=1;kt=1 if r<.35 else 2
    elif s=='camlitepe' and w*d<260 and r<.6:tip=1;kt=2
    elif w*d<75:tip=1;kt=1 if r<.5 else 2
    elif min(w,d)<8:tip=1;kt=2
    elif s=='dumanli' and r<.22 and w>11:tip=3;kt=2
    else:tip=2;kt={'eskicarsi':random.randint(2,3),'camlitepe':random.randint(2,4),'neonluk':random.randint(3,7),'dumanli':random.randint(2,4),'rihtim':random.randint(3,5)}[s]
    if kat and tip==2:kt=max(2,min(9,int(kat)))
    if tip==2 and s=='neonluk' and random.random()<.05:kt=random.randint(9,12)
    B.append([q[0],q[1],a,w,d,kt,tip,ac,1 if uz<6.5 else 0]);BP.append(R);GR[(int(q[0]//60),int(q[1]//60))].append(len(BP)-1)
GR=collections.defaultdict(list)
def BT_q(R):
    c=R.centroid;i,j=int(c.x//60),int(c.y//60);return [k for a in(-1,0,1) for b in(-1,0,1) for k in GR[(i+a,j+b)]]
for p,k,c in sorted(raw,key=lambda t:-t[0].area):
    p=p.buffer(0).simplify(.6).difference(Yk.buffer(.25)).difference(DOLU.buffer(.7));oturt(p,k,c)
n0=len(B)
YES=[]
for r in L('alan.json'):
    g=r['g']
    for c in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else []):
        p=Polygon([m(q) for q in c[0]]).buffer(0)
        if r['class'] in('park','playground','cemetery','pitch','garden'):YES.append(p)
YES=unary_union(YES);DOLUb=unary_union([DOLUb,YES])
# gerçek veride eksik kalan cepheler: sokağa bakan evlerle tamamlanır
for e in sorted(E,key=lambda e:-e['l'].length):
    if e['cls']=='kapi':continue
    l=e['l']
    for yn in((1,-1) if not e['tek'] else (1,)):
        s0=random.uniform(9,16)
        while s0<l.length-8:
            p,q=l.interpolate(s0),l.interpolate(min(l.length,s0+1));t=np.array([q.x-p.x,q.y-p.y]);t/=np.linalg.norm(t)+1e-9;nn=np.array([-t[1],t[0]])*yn;st=semt(p.x+nn[0]*12,p.y+nn[1]*12)
            koyk=st in('eskicarsi','camlitepe') or e['cls']=='cevre';w=random.uniform(8.5,12.5) if koyk else random.uniform(13,19);d=random.uniform(8,11) if koyk else random.uniform(11,15);geri=random.uniform(.4,3.5) if koyk else random.uniform(.3,1)
            if e['cls']=='cevre' and (yn*((p.x*nn[0]+p.y*nn[1]))>0)==0 and False:pass
            if random.random()<{'eskicarsi':.78,'neonluk':.8,'dumanli':.62,'rihtim':.6,'camlitepe':.5}[st]:
                o=np.array([p.x,p.y])+nn*(e['hw']+SW+geri+d/2);n1_=len(B)
                if abs(o[0])<484 and -355<o[1]<322:koy(o,math.atan2(-nn[0],-nn[1]),w,d,0,None,0,3,False)
                if len(B)>n1_ and (B[-1][3]<w*.8 or BP[-1].distance(unary_union([BP[i] for i in BT_q(BP[-1]) if i!=len(BP)-1]) if len(BT_q(BP[-1]))>1 else Point(9e4,0))<.8 and random.random()<.0):
                    B.pop();BP.pop();[v.remove(len(BP)) for v in GR.values() if len(BP) in v]
            s0+=w+random.choice([.6,2.5,5]) if not koyk else w+random.uniform(2,8)
print('ek',len(B)-n0)
print('bina',len(B),collections.Counter(b[6] for b in B),'dükkanlı',sum(b[8] for b in B))
# parklar, mezarlık, saha
AL=[]
for r in L('alan.json'):
    g=r['g']
    for c in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else []):
        p=Polygon([m(q) for q in c[0]]).buffer(0)
        if p.area>60 and r['class'] in('park','playground','grass','garden','cemetery','pitch','recreation_ground'):AL.append((p,r['class'],(r.get('names') or {}).get('primary') or ''))
# yüzeyler
U=unary_union(BP);out=dict(A=[],N=[],E=[],K=[],F=[],B=[],Y={},D={},P=[])
c1=lambda v:int(round(v*100));hal=lambda r:[c1(v) for p in list(r.coords)[:-1] for v in p]
def pol(p,sim=.03,mn=.3):
    o=[]
    for q in getattr(p,'geoms',[p]):
        if q.geom_type!='Polygon':continue
        q=q.simplify(sim)
        if q.area>mn and q.geom_type=='Polygon':o.append([hal(q.exterior)]+[hal(h) for h in q.interiors if Polygon(h).area>.05])
    return o
ads=['']
for e in E:
    if e['ad'] not in ads:ads.append(e['ad'])
out['A']=ads;out['N']=[[c1(NP[i].x),c1(NP[i].y)] for i in range(len(NP))]
CL=['secondary','tertiary','residential','living_street','cevre','kapi']
for e in E:out['E'].append([e['a'],e['b'],c1(e['hw']),e['tek'],ads.index(e['ad']),CL.index(e['cls']),c1(e['t0']),c1(e['t1']),[c1(v) for p in e['l'].coords for v in p]])
out['K']=pol(KV,.02,.02)
SPU=unary_union([box(x0,z0,x1,z1) for x0,z0,x1,z1 in(g.bounds for g in SP.values())]+[box(k.bounds[0]+1,k.bounds[1]-.2,k.bounds[2]-1,k.bounds[3]+.2) for k in kor])
for q in YA:
    dis=q.bounds[0]<-519 or q.bounds[2]>519 or q.bounds[1]<-385 or q.bounds[3]>340
    kal=q.intersection(Yk);ic=q.difference(Yk).difference(SPU.intersection(q));c=q.representative_point();s=semt(c.x,c.y);kucuk=q.area<330
    oran=U.intersection(q).area/q.area
    # iç zemin: 1 kaldırım 2 çimen 3 beton
    parca=[]
    if kucuk:parca+=[[2,t] for t in pol(q.buffer(-.45),.05)];kalan=[] ;kl=pol(q,.03)
    else:
        yes=unary_union([p.intersection(ic) for p,cc,_ in AL if p.intersects(ic)]) if not dis else Polygon()
        tur=2 if dis or oran<.22 or s in('camlitepe','eskicarsi') and oran<.45 else 1 if s=='neonluk' else 3
        cev=U.buffer(1.5,join_style='mitre').intersection(ic) # yapı çevresi betonu
        if tur==2:parca+=[[1,t] for t in pol(cev,.08)]+[[2,t] for t in pol(ic.difference(cev),.08)]
        else:
            ye2=yes.difference(cev) if not yes.is_empty else Polygon();parca+=[[tur,t] for t in pol(ic.difference(ye2),.08)]+([[2,t] for t in pol(ye2,.08)] if not ye2.is_empty else [])
        parca+=[[1,t] for t in pol(SPU.intersection(q).difference(Yk).difference(unary_union(list(SP.values()))),.05)]
        kl=pol(q.difference(ic).difference(unary_union(list(SP.values()))).intersection(Yk),.03)
    w=[] 
    if not kucuk and not dis:
        t=q.buffer(-1.5,quad_segs=3)
        t=max(getattr(t,'geoms',[t]),key=lambda g:g.area);w=hal(t.simplify(.12).exterior)
    out['F'].append([['rihtim','dumanli','neonluk','camlitepe','eskicarsi'].index(s),0 if not dis else 2,round(oran*100),kl,parca,w,pol(q,.05)[0]] if not kucuk else [2,1,0,kl,parca,[],pol(q,.05)[0]])
out['B']=[[c1(b[0]),c1(b[1]),round(b[2]*1000),c1(b[3]),c1(b[4])]+[int(v) for v in b[5:]] for b in B]
for k,g in SP.items():out['Y'][k]=[c1(v) for v in g.bounds]
out['D']={k:[c1(v[0]),c1(v[1])] for k,v in dk.items()}
out['P']=[[n,c1(p.centroid.x),c1(p.centroid.y),cc] for p,cc,n in AL if n and abs(p.centroid.x)<515 and -380<p.centroid.y<335]
js='// Görükle: sokaklar, adalar ve yapı izleri (santimetre). arac/gorukle.py üretir\n// Harita verisi © OpenStreetMap katkıcıları (ODbL), Overture Maps Foundation 2026-12-16.0\nexport default '+json.dumps(out,ensure_ascii=False,separators=(',',':')).replace('"A":','\n"A":').replace('"N":','\n"N":').replace('"E":','\n"E":').replace('"K":','\n"K":').replace('"F":','\n"F":').replace('"B":','\n"B":').replace('"Y":','\n"Y":')+';\n'
open('gorukle.js','w').write(js);print('KB',len(js)//1024,{k:len(v) for k,v in out.items()},{k:len(json.dumps(v))//1024 for k,v in out.items()},out['P'])
pickle.dump((B,BP,out),open('ara3.pkl','wb'))
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
f,ax=plt.subplots(figsize=(22,16))
ren={1:'#bbb',2:'#9c6',3:'#cba'}
for F in out['F']:
    for p in F[3]:ax.fill(p[0][::2],p[0][1::2],color='#eee')
    for t,p in F[4]:ax.fill(p[0][::2],p[0][1::2],color=ren[t])
for p in out['K']:ax.fill(p[0][::2],p[0][1::2],color='#555')
for e in E:
    if e['s']:ax.fill(*[np.array(v)*100 for v in e['s'].exterior.xy],color='#666')
for b,R in zip(B,BP):ax.fill(*[np.array(v)*100 for v in R.exterior.xy],color={1:'#c63',2:'#37a',3:'#749'}[b[6]]);ax.plot([b[0]*100,(b[0]+math.sin(b[2])*b[4]/2)*100],[b[1]*100,(b[1]+math.cos(b[2])*b[4]/2)*100],color='#fff',lw=1)
for k,g in SP.items():ax.plot(*[np.array(v)*100 for v in g.exterior.xy],color='#0a0',lw=2)
for k,g in dk.items():ax.fill([g[0]*100,g[0]*100+1260]*1+[g[0]*100+1260,g[0]*100],[g[1]*100]*2+[g[1]*100-1060]*2,color='red')
ax.set_xlim(-52500,52500);ax.set_ylim(34500,-39000);ax.set_aspect('equal');f.tight_layout();f.savefig('../uret3.png',dpi=65)
