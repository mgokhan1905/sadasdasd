"""Overture (OpenStreetMap) + Terrarium yükseklik -> oyunun data/ dosyaları.  Kullanım: python 2_prep.py <parquet_dizini> <cikti_dizini>"""
import sys,io,json,base64,math,collections,urllib.request,os,time
import numpy as np, pyarrow.parquet as pq, shapely
import shapely.ops
from shapely import STRtree
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree
SRC,OUT=sys.argv[1],sys.argv[2]
LON0,LAT0=29.015,41.014
MX=111320*math.cos(math.radians(LAT0)); MZ=111132.
X=lambda lo:(lo-LON0)*MX
Z=lambda la:-(la-LAT0)*MZ
IN=(X(28.966),Z(41.0585),X(29.0615),Z(40.9695))       # oynanabilir: x0,z0,x1,z1
OX0,OZ0,CELL=-7000.,-8000.,25.; NW,NH=561,641          # arazi ızgarası
T0=time.time()
def log(*a): print(round(time.time()-T0,1),*a,flush=True)
def load(t,cols=None):
    r=pq.read_table(f'{SRC}/{t}.parquet',columns=cols).to_pylist()
    g=shapely.from_wkb([x['geometry'] for x in r])
    g=shapely.transform(g,lambda c:np.c_[(c[:,0]-LON0)*MX,-(c[:,1]-LAT0)*MZ])
    return r,g
name=lambda r:((r.get('names') or {}).get('primary'))
b64=lambda a:base64.b64encode(a.tobytes()).decode()
# ---------- arazi
zz=13;n=2**zz
fx=lambda lo:(lo+180)/360*n
fy=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
lo=lambda x:LON0+x/MX
la=lambda z:LAT0-z/MZ
tx0,tx1=int(fx(lo(OX0))),int(fx(lo(OX0+CELL*NW))); ty0,ty1=int(fy(la(OZ0))),int(fy(la(OZ0+CELL*NH)))
mos=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
for ty in range(ty0,ty1+1):
    for tx in range(tx0,tx1+1):
        d=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zz}/{tx}/{ty}.png').read()
        a=np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(float)
        mos[(ty-ty0)*256:(ty-ty0+1)*256,(tx-tx0)*256:(tx-tx0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
gx=np.array([fx(lo(OX0+i*CELL)) for i in range(NW)]); gz=np.array([fy(la(OZ0+j*CELL)) for j in range(NH)])
H=map_coordinates(mos,[np.repeat(((gz-ty0)*256-.5)[:,None],NW,1),np.repeat(((gx-tx0)*256-.5)[None],NH,0)],order=1)
log('terrain',H.min(),H.max())
# ---------- maske
RES=2.5; MW,MH=int(CELL*(NW-1)/RES),int(CELL*(NH-1)/RES)
def raster(geoms,holes=True):
    im=Image.new('L',(MW,MH),0); d=ImageDraw.Draw(im)
    for g in geoms:
        for p in (g.geoms if hasattr(g,'geoms') else [g]):
            if p.geom_type!='Polygon' or p.is_empty: continue
            f=lambda r:[((x-OX0)/RES,(z-OZ0)/RES) for x,z in np.asarray(r.coords)[:,:2]]
            d.polygon(f(p.exterior),fill=255)
            for h in p.interiors: d.polygon(f(h),fill=0)
    return np.asarray(im)>0
wr,wg=load('water'); box=shapely.box(OX0,OZ0,OX0+CELL*NW,OZ0+CELL*NH)
oc=shapely.union_all([shapely.intersection(shapely.make_valid(g),box) for r,g in zip(wr,wg) if r['class']=='ocean' or (r['class']=='river' and g.area>2e5)])
sea=raster([oc]); log('sea frac',sea.mean())
def sdf(m,rng):
    s=(distance_transform_edt(m)-distance_transform_edt(~m))*RES
    return np.clip(128+s/rng*127,0,255).astype(np.uint8)
lr,lg=load('land'); ur,ug=load('land_use'); ir,ig=load('infrastructure')
poly=lambda R,G,cl:[g for r,g in zip(R,G) if r['class'] in cl and 'Polygon' in g.geom_type]
green=raster(poly(ur,ug,{'park','grass','garden','cemetery','grave_yard','meadow','dog_park','recreation_ground','nature_reserve','flowerbed','allotments','orchard','military'})+poly(lr,lg,{'forest','wood','grass','grassland','scrub','heath'}))
paved=raster(poly(ur,ug,{'pedestrian','plaza','pitch','playground','schoolyard'})+poly(ir,ig,{'pier','platform','parking'}))
ped=raster(poly(ur,ug,{'pedestrian','plaza'}))
piers=[g for r,g in zip(ir,ig) if r['class']=='pier']
pier=raster([g if 'Polygon' in g.geom_type else g.buffer(2) for g in piers])
sea&=~pier; green&=~ped; paved|=pier
Image.fromarray(np.dstack([255-sdf(sea,40),sdf(green,20),sdf(paved,20)])).save(f'{OUT}/ground.png',optimize=True)
log('ground.png',os.path.getsize(f'{OUT}/ground.png')/1e6)
ds=int(CELL/RES)
land_d=(distance_transform_edt(~sea)*RES)
ld=np.zeros((NH,NW)); ld[:-1,:-1]=land_d[::ds,::ds][:NH-1,:NW-1]; ld[-1]=ld[-2]; ld[:,-1]=ld[:,-2]
w=(ld>0).astype(float)
Hs=gaussian_filter(np.maximum(H,1)*w,1.7)/np.maximum(gaussian_filter(w,1.7),1e-3)
QUAY=1.6
Hs=np.where(ld>0,QUAY+(np.maximum(Hs,QUAY)-QUAY)*np.clip(ld/90,0.0,1),QUAY)
Hi=np.round(Hs*20).astype(np.int16)
json.dump(dict(x0=OX0,z0=OZ0,cell=CELL,w=NW,h=NH,scale=.05,data=b64(Hi)),open(f'{OUT}/terrain.json','w'))
Hf=Hi*.05
def hgt(x,z):
    """oyundaki üçgenlemeyle birebir aynı enterpolasyon"""
    u=np.clip((np.asarray(x)-OX0)/CELL,0,NW-1.001); v=np.clip((np.asarray(z)-OZ0)/CELL,0,NH-1.001)
    i=u.astype(int);j=v.astype(int);a=u-i;b=v-j
    p,q,r,s=Hf[j,i],Hf[j,i+1],Hf[j+1,i],Hf[j+1,i+1]
    return np.where(a+b<=1,p+(q-p)*a+(r-p)*b,s+(r-s)*(1-a)+(q-s)*(1-b))
# kıyı duvarı: deniz maskesinin vektör sınırı
seapoly=oc.difference(shapely.union_all([g if 'Polygon' in g.geom_type else g.buffer(2) for g in piers]))
coast=[]
for p in getattr(seapoly,'geoms',[seapoly]):
    if p.geom_type!='Polygon' or p.area<200: continue
    for r in [p.exterior,*p.interiors]:
        for l in [shapely.simplify(shapely.LineString(r.coords),.6)]:
            coast.append(np.round(np.asarray(l.coords)*2).astype(np.int16).ravel().tolist())
json.dump(coast,open(f'{OUT}/coast.json','w'),separators=(',',':')); log('coast',len(coast))
# ---------- binalar
br,bg=load('building',['id','names','sources','height','num_floors','subtype','class','is_underground','geometry'])
inn=shapely.box(*IN); keep=[]
for i,(r,g) in enumerate(zip(br,bg)):
    if r['is_underground'] or r['class'] in('roof','shed') and g.area<25: continue
    if g.geom_type=='MultiPolygon': g=max(g.geoms,key=lambda q:q.area)
    if g.area<14 or not inn.contains(g.centroid): continue
    keep.append((r,shapely.simplify(g,.35)))
log('bld',len(keep))
# ---------- yollar
sr,sg=load('segment')
WID=dict(motorway=11,trunk=10,primary=9.5,secondary=9,tertiary=7.5,unclassified=6.5,residential=6,living_street=5,service=4,unknown=5,pedestrian=6,footway=2.4,path=1.8,cycleway=2.6,steps=2.6,track=3)
CLS=list(WID)
def flag(r,f): return any(f in (q['values'] or []) for q in (r.get('road_flags') or []))
segs=[];deg=collections.Counter()
for r,g in zip(sr,sg):
    if r['subtype']!='road' or g.geom_type!='LineString' or not g.intersects(inn) or flag(r,'is_tunnel'): continue
    if r['class'] not in WID: continue
    ow=any(a['access_type']=='denied' and (a.get('when') or {}).get('heading')=='backward' for a in (r.get('access_restrictions') or []))
    br_=[q['between'] or [0,1] for q in (r.get('road_flags') or []) if 'is_bridge' in (q['values'] or [])]
    segs.append((r,g,ow,br_))
    cs=r['connectors']
    for k,c in enumerate(cs): deg[c['connector_id']]+=1 if k in(0,len(cs)-1) else 2
bt=STRtree([g for _,g in keep])
nodes={};npos=[];edges=[]
def node(cid,p):
    if cid not in nodes: nodes[cid]=len(npos); npos.append(p)
    return nodes[cid]
names={};nl=lambda s:names.setdefault(s,len(names)) if s else -1
for r,g,ow,br_ in segs:
    cs=[c for k,c in enumerate(r['connectors']) if k in(0,len(r['connectors'])-1) or deg[c['connector_id']]>=3]
    L=g.length
    cuts=sorted({(c['at'],c['connector_id']) for c in cs})
    for (a,ca),(b,cb) in zip(cuts,cuts[1:]):
        if (b-a)*L<.8: 
            nodes.setdefault(cb,node(ca,g.interpolate(a*L).coords[0])); continue
        e=shapely.ops.substring(g,a*L,b*L) if hasattr(shapely,'ops') else None
        m=(a+b)/2
        edges.append(dict(g=e,c=r['class'],ow=ow,br=any(q[0]<=m<=q[1] for q in br_),n=nl(name(r)),a=node(ca,e.coords[0]),b=node(cb,e.coords[-1])))
log('edges',len(edges),'nodes',len(npos))
nh=hgt(np.array([p[0] for p in npos]),np.array([p[1] for p in npos])).astype(float)
# köprüler: iç düğümler harmonik; Boğaz üstü 64 m
bedge=[e for e in edges if e['br']]; inc=collections.defaultdict(list); solid=set()
for e in edges:
    if e['br']: inc[e['a']].append((e['b'],e['g'].length)); inc[e['b']].append((e['a'],e['g'].length))
    else: solid.add(e['a']);solid.add(e['b'])
bi=names.get('15 Temmuz Şehitler Köprüsü')
_p=np.concatenate([np.asarray(shapely.segmentize(e['g'],10).coords)[:,:2] for e in edges if e['br'] and e['n']==bi])
_m=((_p-[OX0,OZ0])/RES).astype(int); _s=_p[sea[_m[:,1],_m[:,0]]]            # yalnız deniz üstündeki noktalar
_c=_s.mean(0); _d=np.linalg.svd(_s-_c,full_matrices=False)[2][0]; _d=_d if _d[0]>0 else -_d; _t=(_s-_c)@_d
_c=_c+_d*(_t.min()+_t.max())/2; A,B=_c-_d*537,_c+_d*537; log('kopru',_c,_d,_t.min(),_t.max(),np.abs((_s-_c)@[-_d[1],_d[0]]).max())
def span(p):
    d=B-A;t=np.dot(np.array(p[:2])-A,d)/np.dot(d,d); q=A+d*t
    return t if np.hypot(*(np.array(p[:2])-q))<40 else None
fixed={}
for nid in inc:
    t=span(npos[nid])
    if t is not None and -.02<t<1.02: fixed[nid]=64+3*(1-(2*t-1)**2)
for _ in range(600):
    for k,v in inc.items():
        if k in fixed: nh[k]=fixed[k]
        elif k not in solid: nh[k]=sum(nh[o]/max(l,1) for o,l in v)/sum(1/max(l,1) for o,l in v)
recs=[];ex=[]
for e in edges:
    g=shapely.simplify(e['g'],.25); st=10.
    c=np.asarray(shapely.segmentize(g,st).coords)[:,:2]
    w=WID[e['c']]*(.8 if e['ow'] and e['c'] in('primary','trunk','secondary') else 1); sw=0
    if e['c'] in('residential','living_street','service','unknown','tertiary','secondary','primary','unclassified','pedestrian','footway','steps'):
        smp=shapely.points(shapely.get_coordinates(shapely.segmentize(e['g'],5)))
        ix,d=bt.query_nearest(smp,max_distance=9,return_distance=True,all_matches=False)
        dd=np.full(len(smp),9.); dd[ix[0]]=d; q=max(np.percentile(dd,20),1.2)
        if not e['br']:
            w=min(w,max(2*q-1.6,2.6 if e['c'] not in('footway','steps') else 1.6))
            sw=0 if e['c'] in('footway','steps','pedestrian','service') else float(np.clip(q-w/2-.1,.6,3.2))
    if e['br'] and sw==0 and e['c'] in('trunk','primary','secondary','motorway'): sw=.6
    if e['br']:
        s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; t=s/s[-1]
        y=nh[e['a']]*(1-t)+nh[e['b']]*t
        for k,p in enumerate(c):
            q=span(p)
            if q is not None and 0<q<1: y[k]=64+3*(1-(2*q-1)**2)
        y=np.maximum(y,hgt(c[:,0],c[:,1])+.02)
    else: y=hgt(c[:,0],c[:,1])
    e['w'],e['sw'],e['pts']=w,sw,c
    recs+= [len(c),CLS.index(e['c']),round(w*10),round(sw*10),(1 if e['ow'] else 0)|(2 if e['br'] else 0),e['n'],e['a']&0x7fff,e['a']>>15,e['b']&0x7fff,e['b']>>15]
    for (x,z),yy in zip(c,y): recs+=[round(np.clip(x*5,-32767,32767)),round(np.clip(z*5,-32767,32767)),round(float(yy)*20)]
json.dump(dict(cls=CLS,names=list(names),nodes=len(npos),n=len(edges),data=b64(np.array(recs,np.int16))),open(f'{OUT}/roads.json','w'),ensure_ascii=False)
log('roads',len(recs))
# ---------- bina yükseklikleri ve tipleri
rt=STRtree([e['g'].buffer(e['w']/2) for e in edges if e['c'] not in('footway','path','steps','service') and not e['br']]); rg=rt.geometries
kn=[(g.centroid.x,g.centroid.y,(r['num_floors'] or r['height']/3.1)) for r,g in keep if (r['num_floors'] or r['height']) and r['class'] not in('mosque','stadium') and (r['num_floors'] or 9)<16]
kt=cKDTree([(a,b) for a,b,_ in kn]); kv=np.array([c for *_,c in kn])
rng=np.random.default_rng(7); out=[];cnt=collections.Counter();lm={};nb=0
TYPE=dict(apt=0,wood=1,palace=2,mosque=3,church=4,office=5,shed=6,station=7,stadium=8,school=9)
import re
PAL=re.compile('Dolmabahçe|Çırağan|Beylerbeyi Sar|Topkapı|Haydarpaşa Tren|Selimiye Kış|Süreyya Op|Haydarpaşa Lis|Deniz Müzesi|Harem')
WOODQ=[(X(29.0295),Z(41.0355),420),(X(29.0125),Z(41.0215),330),(X(29.0255),Z(41.0480),150),(X(29.051),Z(41.051),350)]
for r,g in keep:
    c=g.centroid; nm=name(r) or ''; a=g.area; cl=r['class']
    ov=[rg[i] for i in rt.query(g,predicate='intersects')]
    if ov and cl not in('mosque','station'):
        f=sum(g.intersection(o).area for o in ov)/a
        if f>.3: cnt['road overlap']+=1; continue
        if f>.02:
            g2=g.difference(shapely.union_all(ov).buffer(.4))
            if g2.geom_type=='MultiPolygon': g2=max(g2.geoms,key=lambda q:q.area)
            if g2.is_empty or g2.area<14: continue
            g=shapely.simplify(g2,.35); a=g.area
    if math.hypot(c.x-X(29.0041),c.y-Z(41.0211))<60: continue   # Kız Kulesi elle modellendi
    d,ix=kt.query((c.x,c.y),k=6); wt=1/(d+40); est=(kv[ix]*wt).sum()/wt.sum()
    wood=any(math.hypot(c.x-x,c.y-z)<q for x,z,q in WOODQ)
    if r['num_floors']: h=r['num_floors']*3.1
    elif r['height']: h=r['height']
    elif a<35: h=3.1
    elif a<70: h=3.1*rng.integers(2,4)
    else: h=3.1*float(np.clip(round(est+rng.normal(0,.9)),2,12))
    t='apt'
    if cl=='mosque' or re.search(r'Cami[i]?$|Mescidi$|Ayasofya$',nm): t='mosque'
    elif cl in('church','synagogue'): t='church'; h=max(h,9)
    elif PAL.search(nm): t='palace'; h=16 if a>600 else 9
    elif cl=='stadium': t='stadium'; h=30
    elif cl in('train_station','transportation') or 'İskele' in nm: t='station'; h=6
    elif cl in('office','commercial','hotel') and h>18: t='office'
    elif cl in('school','university','hospital','government','public'): t='school'; h=max(min(h,18),9)
    elif a<35: t='shed'
    elif wood and h<14 and a<260 and not r['num_floors']: t='wood'; h=min(h,9.3)
    if t=='mosque': h=min(max(5,math.sqrt(a)*.42),17)
    if 'Kız Kul' in nm or 'Galata Kul' in nm: lm[nm]=(c.x,c.y); continue
    if t=='apt' and g.length**2/a>90 and a>800: t='shed'; h=2.6   # dalgakıran
    p=np.asarray(shapely.get_coordinates(shapely.geometry.polygon.orient(shapely.Polygon(g.exterior)).exterior))[:-1]
    if len(p)<3 or len(p)>250: continue
    ys=hgt(p[:,0],p[:,1])
    if abs(c.x)>6500 or abs(c.y)>6500: continue
    out+=[len(p),TYPE[t],round(h*20),round(ys.min()*20),round(ys.max()*20)]+np.round(p*5).astype(int).ravel().tolist()
    cnt[t]+=1;nb+=1
json.dump(dict(n=nb,data=b64(np.array(out,np.int16))),open(f'{OUT}/buildings.json','w')); log('buildings',nb,cnt)
# ---------- ağaçlar ve sokak eşyası
bt2=STRtree([g for _,g in keep]); rt2=STRtree([e['g'].buffer(e['w']/2+.4) for e in edges if not e['br']])
cand=[] # x,z,tür(0 çınar,1 servi,2 çam,3 erguvan)
for r,g in zip(lr,lg):
    if r['class']=='tree': cand.append((g.x,g.y,0,1))
    if r['class']=='tree_row' and g.geom_type=='LineString':
        for s in np.arange(0,g.length,8): q=g.interpolate(s);cand.append((q.x,q.y,0,1))
def scatter(g,dens,f,mx=1500):
    g=shapely.make_valid(g).intersection(inn)
    if g.is_empty: return
    x0,z0,x1,z1=g.bounds; k=int(min((x1-x0)*(z1-z0)*dens,mx*max(1,(x1-x0)*(z1-z0)/max(g.area,1))))
    p=np.c_[rng.uniform(x0,x1,k),rng.uniform(z0,z1,k)]
    for (x,z),ok in zip(p,shapely.contains_xy(g,p[:,0],p[:,1])):
        if ok: cand.append((x,z,f(),0))
for r,g in zip(ur,ug):
    if 'Polygon' not in g.geom_type: continue
    if r['class'] in('cemetery','grave_yard'): scatter(g,1/85,lambda:rng.choice([1,1,1,0]),3500)
    elif r['class'] in('park','garden'): scatter(g,1/170,lambda:rng.choice([0,0,2,3,2]))
    elif r['class'] in('residential','grass','military'): scatter(g,1/520,lambda:rng.choice([0,0,2,3]),500)
for r,g in zip(lr,lg):
    if r['class'] in('forest','wood') and 'Polygon' in g.geom_type: scatter(g,1/75,lambda:rng.choice([0,2,2,3,0]),3000)
for e in edges:
    if e['c'] in('primary','secondary','tertiary','pedestrian') and not e['br'] and (e['sw']>1.3 or e['c']=='pedestrian'):
        off=e['w']/2+.75 if e['c']!='pedestrian' else e['w']/2-.4
        for sd in(1,-1):
            l=e['g'].parallel_offset(off,'left' if sd>0 else 'right') if e['g'].length>25 else None
            if l is None or l.is_empty or l.geom_type!='LineString': continue
            for s in np.arange(9,l.length-9,rng.uniform(13,22)): q=l.interpolate(s);cand.append((q.x,q.y,0 if rng.random()<.85 else 3,2))
c=np.array([(a,b) for a,b,*_ in cand]); P=shapely.points(c)
bad=np.zeros(len(c),bool)
bad[np.unique(bt2.query(P,predicate='dwithin',distance=1.3)[0])]=1; bad[np.unique(rt2.query(P,predicate='intersects')[0])]=1
mi=((c-[OX0,OZ0])/RES).astype(int); ok=(mi[:,0]>=0)&(mi[:,0]<MW)&(mi[:,1]>=0)&(mi[:,1]<MH)&(np.abs(c)<6500).all(1); mi=np.clip(mi,0,[MW-1,MH-1])
bad|=~ok|(land_d[mi[:,1],mi[:,0]]<3)
tr=[(round(a*5),round(b*5),int(t)) for (a,b,t,_),x in zip(cand,bad) if not x]; log('trees',len(tr))
pts={}
for r,g in zip(ir,ig):
    if g.geom_type=='Point' and r['class'] in('bench','bus_stop','traffic_signals') and inn.contains(g): pts.setdefault(r['class'],[]).append([round(g.x,1),round(g.y,1)])
hc=[]
for r,g in zip(ur,ug):
    if r['class'] in ('stadium','pitch') and g.area>5000: hc.append([r['class'],name(r),round(g.centroid.x),round(g.centroid.y)])
json.dump(dict(bridge=[*map(float,(*_c,*_d))],trees=b64(np.array(tr,np.int16)),pts=pts,lm=lm,inner=IN,pitch=hc),open(f'{OUT}/props.json','w'),ensure_ascii=False)
lm['Kız Kulesi']=(X(29.0041),Z(41.0211))
json.dump(dict(bridge=[*map(float,(*_c,*_d))],trees=b64(np.array(tr,np.int16)),pts=pts,lm=lm,inner=IN,pitch=hc),open(f'{OUT}/props.json','w'),ensure_ascii=False)
log('bitti',lm)
