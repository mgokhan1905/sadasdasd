"""Karaköy: OSM/Overture + GlobalBuildingAtlas + Copernicus DEM + Meta kanopi -> data/.  python kprep.py <karakoy_dizini> <genis_dizin> <cikti>"""
import sys,json,base64,math,collections,os,re
import numpy as np, pyarrow.parquet as pq, shapely, shapely.ops
from shapely import STRtree
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates, maximum_filter, grey_opening
import xml.etree.ElementTree as ET
K,WD,OUT=sys.argv[1:4]; os.makedirs(OUT,exist_ok=True)
LON0,LAT0=28.9765,41.0235; MX=111320*math.cos(math.radians(LAT0)); MZ=111132.
X=lambda lo:(lo-LON0)*MX
Z=lambda la:-(la-LAT0)*MZ
PLAY=(X(28.9700),Z(41.0278),X(28.9838),Z(41.0176))      # oynanabilir alan
IN=(X(28.9680),Z(41.0290),X(28.9862),Z(41.0150))        # ayrıntılı alan
OX0,OZ0,CELL=-2400.,-2400.,10.; NW,NH=641,481; RES=2.; MW,MH=int(CELL*(NW-1)/RES),int(CELL*(NH-1)/RES)
b64=lambda a:base64.b64encode(a.tobytes()).decode()
tr=lambda g:shapely.transform(g,lambda c:np.c_[(c[:,0]-LON0)*MX,-(c[:,1]-LAT0)*MZ])
def load(d,t):
    r=pq.read_table(f'{d}/{t}.parquet').to_pylist(); return r,tr(shapely.from_wkb([x['geometry'] for x in r]))
name=lambda r:((r.get('names') or {}).get('primary'))
def log(*a): print(*a,flush=True)
def raster(geoms,vals=None,res=RES,w=MW,h=MH,mode='L'):
    im=Image.new(mode,(w,h),0); d=ImageDraw.Draw(im)
    for k,g in enumerate(geoms):
        v=255 if vals is None else float(vals[k])
        for p in getattr(g,'geoms',[g]):
            if p.geom_type!='Polygon' or p.is_empty: continue
            f=lambda r:[((x-OX0)/res,(z-OZ0)/res) for x,z in np.asarray(r.coords)[:,:2]]
            d.polygon(f(p.exterior),fill=v)
            for q in p.interiors: d.polygon(f(q),fill=0)
    return np.asarray(im)
# ---- deniz ve zemin
wr,wg=load(WD,'water'); box=shapely.box(OX0,OZ0,OX0+CELL*(NW-1),OZ0+CELL*(NH-1))
oc=shapely.union_all([shapely.intersection(shapely.make_valid(g),box) for r,g in zip(wr,wg) if r['class'] in('ocean','bay','strait') and 'Polygon' in g.geom_type and r['class']=='ocean' or r['class']=='river' and g.area>2e5])
lr,lg=load(WD,'land'); ur,ug=load(WD,'land_use'); ir,ig=load(WD,'infrastructure')
poly=lambda R,G,cl:[g for r,g in zip(R,G) if r['class'] in cl and 'Polygon' in g.geom_type]
piers=[g if 'Polygon' in g.geom_type else g.buffer(2) for r,g in zip(ir,ig) if r['class']=='pier']
sea=raster([oc])>0; pier=raster(piers)>0; sea&=~pier
green=raster(poly(ur,ug,{'park','grass','garden','cemetery','grave_yard','meadow','recreation_ground','flowerbed'})+poly(lr,lg,{'forest','wood','grass','grassland','scrub'}))>0
ped=raster(poly(ur,ug,{'pedestrian','plaza','pitch','playground'})+poly(ir,ig,{'platform','parking'}))>0
green&=~ped
sdf=lambda m,rng:np.clip(128+(distance_transform_edt(m)-distance_transform_edt(~m))*RES/rng*127,0,255).astype(np.uint8)
Image.fromarray(np.dstack([255-sdf(sea,40),sdf(green,20),sdf(ped|pier,20)])).save(f'{OUT}/ground.png',optimize=True)
land_d=distance_transform_edt(~sea)*RES; log('deniz',sea.mean())
# ---- bina yükseklikleri (GBA uydu ölçümü; yoğun dokuda kısa ölçtüğü için kat sayısı bilinen binalarla ayarlı)
CAL=1.6
ga=pq.read_table(f'{WD}/gba.parquet').to_pylist(); gg=tr(shapely.from_wkb([x['geometry'] for x in ga])); GH={x['id']:x['height'] for x in ga if x['source']=='osm'}
gh=np.array([max(3.,x['height']*CAL) for x in ga])
# ---- arazi: Copernicus yüzey modeli eksi bina hacmi
import rasterio
from rasterio.windows import from_bounds
f_=f'{WD}/cop.npz'
if not os.path.exists(f_):
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
        A=[]
        for e in('028','029'):
            d=rasterio.open(f'/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N41_00_E{e}_00_DEM/Copernicus_DSM_COG_10_N41_00_E{e}_00_DEM.tif')
            l,r=(28.93,29.0) if e=='028' else (29.0,29.04); w=from_bounds(l,40.99,r,41.06,d.transform).round_offsets().round_lengths(); A.append((d.read(1,window=w,boundless=True),np.array(d.window_transform(w))[:6] if 0 else list(d.window_transform(w))[:6]))
    h=min(a.shape[0] for a,_ in A); np.savez(f_,a=np.hstack([a[:h] for a,_ in A]),t=A[0][1])
c=np.load(f_); C,T=c['a'],c['t']; gx=OX0+np.arange(NW)*CELL; gz=OZ0+np.arange(NH)*CELL
XX,ZZ=np.meshgrid(gx,gz); D=map_coordinates(C,[(LAT0-ZZ/MZ-T[5])/T[4]-.5,(LON0+XX/MX-T[2])/T[0]-.5],order=1,mode='nearest')
vol=raster(gg,gh,5.,int(CELL*(NW-1)/5)+2,int(CELL*(NH-1)/5)+2,'F'); vol=gaussian_filter(vol,24/5/1.6)[::2,::2][:NH,:NW]
G=D-1.25*vol
ld=np.zeros((NH,NW)); q=int(CELL/RES); L=land_d[::q,::q]; ld[:L.shape[0],:L.shape[1]]=L[:NH,:NW]; ld[-1]=ld[-2]; ld[:,-1]=ld[:,-2]
w=(ld>0).astype(float); G=np.maximum(G,1.5); G=gaussian_filter(G*w,3.2)/np.maximum(gaussian_filter(w,3.2),1e-3)
Q=1.6; Hs=np.where(ld>0,Q+(np.maximum(G,Q)-Q)*np.clip(ld/80,0,1)**1.3,Q)
Hi=np.round(Hs*20).astype(np.int16); json.dump(dict(x0=OX0,z0=OZ0,cell=CELL,w=NW,h=NH,res=RES,scale=.05,data=b64(Hi)),open(f'{OUT}/terrain.json','w')); Hf=Hi*.05
def hgt(x,z):
    u=np.clip((np.asarray(x)-OX0)/CELL,0,NW-1.001); v=np.clip((np.asarray(z)-OZ0)/CELL,0,NH-1.001); i=u.astype(int); j=v.astype(int); a=u-i; b=v-j
    p,q,r,s=Hf[j,i],Hf[j,i+1],Hf[j+1,i],Hf[j+1,i+1]; return np.where(a+b<=1,p+(q-p)*a+(r-p)*b,s+(r-s)*(1-a)+(q-s)*(1-b))
for k,(a,b) in {'Galata Kulesi':(28.97413,41.02563),'Karaköy durağı':(28.97478,41.02222),'Bankalar':(28.9735,41.0240),'Kamondo üst':(28.9738,41.0243),'Şişhane':(28.9725,41.0280),'Tophane':(28.9803,41.02678),'Lüleci Hendek':(28.978,41.0262)}.items(): log(k,round(float(hgt(X(a),Z(b))),1))
sp=oc.difference(shapely.union_all(piers)); coast=[]
for p in getattr(sp,'geoms',[sp]):
    if p.geom_type=='Polygon' and p.area>200:
        for r in [p.exterior,*p.interiors]: coast.append(np.round(np.asarray(shapely.simplify(shapely.LineString(r.coords),.4).coords)*5).astype(int).ravel().tolist())
json.dump(coast,open(f'{OUT}/coast.json','w'),separators=(',',':'))
# ---- OSM ham etiketleri
R=ET.parse(f'{K}/osm.xml').getroot(); ND={};TG={}
for e in R:
    t={x.get('k'):x.get('v') for x in e.findall('tag')}
    if e.tag=='node': ND[e.get('id')]=(X(float(e.get('lon'))),Z(float(e.get('lat'))),t)
    if e.tag in('way','relation'): TG[(e.tag[0],e.get('id'))]=t
way=lambda e:np.array([ND[q.get('ref')][:2] for q in e.findall('nd')])
# ---- binalar
inn=shapely.box(*IN); br,bg=load(K,'building'); keep=[]
for r,g in zip(br,bg):
    if r['is_underground']: continue
    if g.geom_type=='MultiPolygon': g=max(g.geoms,key=lambda q:q.area)
    if g.area<12 or not inn.contains(g.centroid): continue
    s=next((x for x in r['sources'] if x['dataset']=='OpenStreetMap'),None); oid=re.match(r'([wr])(\d+)',s['record_id']) if s else None
    t=TG.get((oid[1],oid[2]),{}) if oid else {}
    keep.append((r,shapely.simplify(g,.15),oid[2] if oid else '',t))
bt=STRtree([k[1] for k in keep]); gt=STRtree(gg); hs=[];src=collections.Counter()
for r,g,oid,t in keep:
    num=lambda s:float(re.match(r'[\d.]+',s)[0]) if s and re.match(r'[\d.]+',s) else None
    h=num(t.get('height')); l=num(t.get('building:levels')); s='osm_h'
    if not h and l: h=l*3.4+.8; s='osm_kat'
    if not h:
        if oid in GH: h=GH[oid]*CAL; s='gba'
        else:
            i=gt.query(g,predicate='intersects'); i=max(i,key=lambda q:gg[q].intersection(g).area,default=None)
            if i is not None: h=gh[i]; s='gba'
    hs.append(h); src[s if h else 'yok']+=1
cen=np.array([(k[1].centroid.x,k[1].centroid.y) for k in keep]); ok=np.array([h is not None for h in hs])
for i,h in enumerate(hs):
    if h is None: d=np.hypot(*(cen-cen[i]).T); d[~ok]=1e9; hs[i]=float(np.median([hs[j] for j in np.argsort(d)[:5]]))
log('bina',len(keep),src,'ortanca',np.median(hs))
# ---- yollar
sr,sg=load(K,'segment')
WID=dict(motorway=11,trunk=10,primary=9.5,secondary=9,tertiary=7.5,unclassified=6.5,residential=6,living_street=5,service=4,unknown=5,pedestrian=6,footway=2.4,path=1.8,cycleway=2.6,steps=2.6,track=3); CLS=list(WID)
SURF={'paved':1,'asphalt':1,'paving_stones':2,'sett':3,'cobblestone':3,'gravel':4,'unpaved':4,'dirt':4,'metal':1,'concrete':1}
flag=lambda r,f:any(f in (q['values'] or []) for q in (r.get('road_flags') or []))
segs=[];deg=collections.Counter()
for r,g in zip(sr,sg):
    if r['subtype']!='road' or g.geom_type!='LineString' or not g.intersects(inn) or flag(r,'is_tunnel') or r['class'] not in WID: continue
    ow=any(a['access_type']=='denied' and (a.get('when') or {}).get('heading')=='backward' for a in (r.get('access_restrictions') or []))
    brg=[q['between'] or [0,1] for q in (r.get('road_flags') or []) if 'is_bridge' in (q['values'] or [])]
    su=next((SURF.get(q['value'],0) for q in (r.get('road_surface') or [])),0); wv=next((q['value'] for q in (r.get('width_rules') or []) if q.get('value')),0)
    oi={re.match(r'w(\d+)',q['record_id'] or '')[1] for q in r['sources'] if q.get('dataset')=='OpenStreetMap' and re.match(r'w(\d+)',q['record_id'] or '')}; lit=int(any(TG.get(('w',o),{}).get('lit') in('yes','automatic') for o in oi)); su=next((SURF[q] for q in (TG.get(('w',o),{}).get('surface','').split(':')[0] for o in oi) if q in SURF),su)
    segs.append((r,g,ow,brg,su,wv,lit)); cs=r['connectors']
    for k,c in enumerate(cs): deg[c['connector_id']]+=1 if k in(0,len(cs)-1) else 2
nodes={};npos=[];edges=[];names={};nl=lambda s:names.setdefault(s,len(names)) if s else -1
def node(cid,p):
    if cid not in nodes: nodes[cid]=len(npos); npos.append(p)
    return nodes[cid]
for r,g,ow,brg,su,wv,lit in segs:
    cs=[c for k,c in enumerate(r['connectors']) if k in(0,len(r['connectors'])-1) or deg[c['connector_id']]>=3]; Ln=g.length; cuts=sorted({(c['at'],c['connector_id']) for c in cs})
    for (a,ca),(b,cb) in zip(cuts,cuts[1:]):
        if (b-a)*Ln<.8: nodes.setdefault(cb,node(ca,g.interpolate(a*Ln).coords[0])); continue
        e=shapely.ops.substring(g,a*Ln,b*Ln); m=(a+b)/2
        edges.append(dict(g=e,c=r['class'],ow=ow,br=any(q[0]<=m<=q[1] for q in brg),n=nl(name(r)),nm=name(r),a=node(ca,e.coords[0]),b=node(cb,e.coords[-1]),su=su,wv=wv,lit=lit))
P=np.array(npos); nh=hgt(P[:,0],P[:,1]).astype(float)
inc=collections.defaultdict(list); solid=set()
for e in edges:
    if e['br']: inc[e['a']].append((e['b'],e['g'].length)); inc[e['b']].append((e['a'],e['g'].length))
    else: solid|={e['a'],e['b']}
gal=[e for e in edges if e['br'] and (e['nm'] or '').startswith('Galata Köp')]; gz_=np.concatenate([np.asarray(e['g'].coords)[:,:2] for e in gal]); c0=gz_.mean(0); dv=np.linalg.svd(gz_-c0,full_matrices=False)[2][0]; tt=(gz_-c0)@dv; tmn,tmx=tt.min(),tt.max()
deck=lambda p:3.4+4.2*np.clip(1-((2*((np.asarray(p)[...,:2]-c0)@dv-tmn)/(tmx-tmn)-1)**2),0,1)**.8   # güverte sudan ~7,5 m
near=lambda p:abs((np.asarray(p)[:2]-c0)@np.array([-dv[1],dv[0]]))<32 and tmn-3<(np.asarray(p)[:2]-c0)@dv<tmx+3
for k in inc:
    if near(npos[k]): nh[k]=float(deck(np.array(npos[k])))
for _ in range(400):
    for k,v in inc.items():
        if not near(npos[k]) and k not in solid: nh[k]=sum(nh[o]/max(l,1) for o,l in v)/sum(1/max(l,1) for o,l in v)
recs=[]
for e in edges:
    c=np.asarray(shapely.segmentize(shapely.simplify(e['g'],.12),5 if e['c']!='steps' else 2).coords)[:,:2]
    w=e['wv'] or WID[e['c']]*(.8 if e['ow'] and e['c'] in('primary','secondary') else 1); sw=0
    if not e['br']:
        smp=shapely.points(shapely.get_coordinates(shapely.segmentize(e['g'],4))); ix,d=bt.query_nearest(smp,max_distance=9,return_distance=True,all_matches=False); dd=np.full(len(smp),9.); dd[ix[0]]=d; q=max(np.percentile(dd,20),.9)
        if not e['wv']: w=min(w,max(2*q-1.4,1.6 if e['c'] in('footway','steps','path') else 2.4))
        sw=0 if e['c'] in('footway','steps','pedestrian','service','path','cycleway') else float(np.clip(q-w/2-.05,.4,3.4))
    elif e['c'] in('primary','secondary'): sw=.5
    if e['br']:
        if near(c[len(c)//2]): y=deck(c)
        else: s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; t=s/s[-1]; y=nh[e['a']]*(1-t)+nh[e['b']]*t
        y=np.maximum(y,hgt(c[:,0],c[:,1])+.02)
    else: y=hgt(c[:,0],c[:,1])
    e['w'],e['sw']=w,sw
    recs+=[len(c),CLS.index(e['c']),round(w*10),round(sw*10),(1 if e['ow'] else 0)|(2 if e['br'] else 0)|e['su']<<2|e['lit']<<5,e['n'],e['a'],0,e['b'],0]
    for (x,z),yy in zip(c,y): recs+=[round(x*10),round(z*10),round(float(yy)*20)]
json.dump(dict(cls=CLS,names=list(names),nodes=len(npos),n=len(edges),data=b64(np.array(recs,np.int16))),open(f'{OUT}/roads.json','w'),ensure_ascii=False); log('yol',len(edges),'düğüm',len(npos))
# ---- çatı rengi: Sentinel-2 (2024-25 yaz ortancası, bulutsuz)
from pyproj import Transformer
s2=np.load(f'{K}/s2.npz'); SA,ST,SC=s2['a'].astype(float),s2['t'],str(s2['crs']); tf=Transformer.from_crs('EPSG:4326',SC,always_xy=True)
def s2rgb(g):
    x0,z0,x1,z1=g.bounds; q=[(x,z) for x in np.arange(x0+2,x1,4) for z in np.arange(z0+2,z1,4) if g.contains(shapely.Point(x,z))][:60] or [(g.centroid.x,g.centroid.y)]; q=np.array(q)
    e,n=tf.transform(LON0+q[:,0]/MX,LAT0-q[:,1]/MZ); i=(e-ST[2])/ST[0]-.5; j=(n-ST[5])/ST[4]-.5
    if i.min()<0 or j.min()<0 or i.max()>SA.shape[2]-2 or j.max()>SA.shape[1]-2: return [140,110,95]
    return [int(np.clip(map_coordinates(SA[c],[j,i],order=1).mean(),0,255)) for c in range(3)]
roof=[s2rgb(k[1]) for k in keep]
TYPE=dict(apt=0,mosque=3,church=4,office=5,shed=6,station=7,school=9); out=[];meta={}; cnt=collections.Counter()
for i,((r,g,oid,t),h) in enumerate(zip(keep,hs)):
    nm=t.get('name') or name(r) or ''; b=t.get('building','yes'); ty='apt'
    if b=='mosque' or t.get('religion')=='muslim' or re.search(r'Cami[i]?$|Mescidi$',nm): ty='mosque'
    elif b in('church','synagogue','cathedral') or t.get('amenity')=='place_of_worship': ty='church'
    elif b in('roof','shed','kiosk','garage'): ty='shed'
    p=np.asarray(shapely.geometry.polygon.orient(shapely.Polygon(g.exterior)).exterior.coords)[:-1,:2]; ys=hgt(p[:,0],p[:,1])
    out+=[len(p),TYPE[ty],round(h*20),round(ys.min()*20),round(ys.max()*20)]+np.round(p*10).astype(int).ravel().tolist(); cnt[ty]+=1
    m={k:v for k,v in dict(ad=nm,id=oid,renk=t.get('building:colour'),cat=t.get('roof:shape'),yil=t.get('start_date'),kat=t.get('building:levels')).items() if v}
    if m: meta[i]=m
json.dump(dict(n=len(keep),data=b64(np.array(out,np.int16)),meta=meta,cati=b64(np.array(roof,np.uint8))),open(f'{OUT}/buildings.json','w'),ensure_ascii=False,separators=(',',':')); log(cnt)
json.dump([dict(id=k[2],p=[[round((x/MX)+LON0,6),round(LAT0-z/MZ,6)] for x,z in np.asarray(k[1].exterior.coords)[:,:2]]) for k in keep],open(f'{K}/keep.json','w'))
# ---- uzak siluet: ölçülmüş yükseklikli kutular
F=[];FC=[]
for g,h in zip(gg,gh):
    c=g.centroid
    if inn.contains(c) or g.area<45: continue
    if not (OX0<c.x<OX0+CELL*(NW-1) and OZ0<c.y<OZ0+CELL*(NH-1)) or land_d[int((c.y-OZ0)/RES),int((c.x-OX0)/RES)]<1: continue
    FC.append(s2rgb(g)); mr=np.asarray(shapely.minimum_rotated_rectangle(g).exterior.coords)[:4]; a=mr[1]-mr[0]; b=mr[2]-mr[1]; k=math.sqrt(min(1,g.area/max(1,np.hypot(*a)*np.hypot(*b)))); m=mr.mean(0)
    F+=[round(m[0]*5),round(m[1]*5),round(np.hypot(*a)*k*5),round(np.hypot(*b)*k*5),round(math.atan2(a[1],a[0])*1000),round(h*20),round(float(hgt(c.x,c.y))*20)]
json.dump(dict(n=len(F)//7,data=b64(np.array(F,np.int16)),cati=b64(np.array(FC,np.uint8))),open(f'{OUT}/far.json','w')); log('uzak',len(F)//7)
# ---- ağaçlar: 1 m kanopi haritasındaki gerçek tepe noktaları
cz=np.load(f'{K}/chm.npz'); A,T=cz['a'].astype(float),cz['t']; R0=6378137.; S=gaussian_filter(A,.8); pk=(S==maximum_filter(S,size=7))&(A>=3.5); jj,ii=np.nonzero(pk)
lon=np.degrees((T[2]+(ii+.5)*T[0])/R0); lat=np.degrees(2*np.arctan(np.exp((T[5]+(jj+.5)*T[4])/R0))-math.pi/2); tx,tz=X(lon),Z(lat)
pts=shapely.points(tx,tz); bad=np.zeros(len(tx),bool); bad[np.unique(bt.query(pts,predicate='dwithin',distance=.6)[0])]=1
rt=STRtree([e['g'].buffer(e['w']/2-.2) for e in edges if e['c'] not in('footway','path','pedestrian','steps')]); bad[np.unique(rt.query(pts,predicate='intersects')[0])]=1
bad|=~shapely.contains(inn,pts); mi=((np.c_[tx,tz]-[OX0,OZ0])/RES).astype(int); mi=np.clip(mi,0,[MW-1,MH-1]); bad|=land_d[mi[:,1],mi[:,0]]<2
TR=[(round(a*10),round(b*10),round(h*10)) for a,b,h,x in zip(tx,tz,A[jj,ii],bad) if not x]
for n in ND.values():
    if n[2].get('natural')=='tree' and inn.contains(shapely.Point(n[:2])) and not any(abs(a/10-n[0])<4 and abs(b/10-n[1])<4 for a,b,_ in TR): TR.append((round(n[0]*10),round(n[1]*10),70))
log('ağaç',len(TR))
# ---- nokta eşyalar
KEY=[('amenity','bench'),('highway','street_lamp'),('highway','traffic_signals'),('highway','bus_stop'),('highway','crossing'),('barrier','bollard'),('amenity','drinking_water'),('amenity','fountain'),('amenity','waste_basket'),('amenity','recycling'),('amenity','waste_disposal'),('amenity','atm'),('emergency','fire_hydrant'),('amenity','bicycle_parking'),('barrier','gate'),('railway','tram_crossing'),('man_made','flagpole'),('amenity','telephone'),('amenity','post_box'),('advertising','billboard')]
pt=collections.defaultdict(list)
for x,z,t in ND.values():
    for a,b in KEY:
        if t.get(a)==b and inn.contains(shapely.Point(x,z)): pt[b].append([round(x,1),round(z,1),t.get('name') or t.get('crossing') or ''])
log({k:len(v) for k,v in pt.items()},collections.Counter(q[2] for q in pt['crossing']))
# ---- tramvay, peron, köprü dış hattı, surlar
tram=[];plat=[];wall=[];brg=None;fence=[]
for e in R.findall('way'):
    t=TG[('w',e.get('id'))]
    if t.get('railway')=='tram':
        l=shapely.LineString(way(e)); l=l.intersection(shapely.box(IN[0]-200,IN[1]-300,IN[2]+400,IN[3]+100))
        for q in getattr(l,'geoms',[l]):
            c=np.asarray(shapely.segmentize(q,4).coords); y=np.where([near(p) for p in c],np.maximum(deck(c),hgt(c[:,0],c[:,1])),hgt(c[:,0],c[:,1])); tram.append(dict(id=e.get('id'),br=int('bridge' in t),p=[[round(a,2),round(float(h),2),round(b,2)] for (a,b),h in zip(c,y)]))
    if t.get('railway')=='platform': plat.append([[round(a,2),round(b,2)] for a,b in way(e)])
    if t.get('historic')=='citywalls' or t.get('barrier')=='city_wall': wall.append([[round(a,2),round(b,2)] for a,b in way(e)])
    if t.get('barrier') in('fence','hedge','wall','retaining_wall'): fence.append([t['barrier'],[[round(a,2),round(b,2)] for a,b in way(e)]])
    if t.get('man_made')=='bridge' and t.get('name')=='Galata Köprüsü': brg=[[round(a,2),round(b,2)] for a,b in way(e)]
# ---- işletmeler: gerçek ad, gerçek yer, en yakın sokak duvarı
rs=STRtree([e['g'] for e in edges if not e['br']]); POI=[]
CAT=dict(restaurant='yemek',cafe='kafe',fast_food='yemek',bar='kafe',pub='kafe',bank='banka',pharmacy='eczane',bureau_de_change='banka',ice_cream='kafe',hotel='otel',hostel='otel',guest_house='otel',gallery='sanat',bakery='firin',confectionery='firin',pastry='firin')
def add(x,z,nm,cat,q):
    if not nm or len(nm)>34 or not inn.contains(shapely.Point(x,z)): return
    POI.append((q,x,z,nm.strip(),cat))
for (x,z,t) in list(ND.values()):
    k=t.get('shop') or t.get('amenity') or t.get('tourism')
    if k and t.get('name') and k not in('atm','bench','ferry_terminal','artwork','viewpoint','toilets','parking','information','place_of_worship','taxi','attraction','fountain','drinking_water','bicycle_rental','charging_station','apartment','school','museum') and (t.get('level') or '0').split(';')[0] in('0','0.0'): add(x,z,t['name'],CAT.get(k,'dukkan'),0)
pr,pg=load(K,'place')
for r,g in zip(pr,pg):
    c=((r.get('categories') or {}).get('primary') or (r.get('taxonomy') or {}).get('primary') or r.get('basic_category') or ''); 
    if r['confidence']<.82 or (r.get('operating_status') or 'open')!='open': continue
    if re.search(r'restaurant|cafe|coffee|bakery|shop|store|retail|pharmacy|bank$|hotel|hardware|light|electr|jewel|optic|market|grocery|dessert|bar$|pub$',c): add(g.x,g.y,name(r),'otel' if 'hotel' in c else 'eczane' if 'pharm' in c else 'kafe' if re.search('cafe|coffee|bar$',c) else 'yemek' if 'restaurant' in c else 'firin' if 'bakery' in c else 'dukkan',1+1-r['confidence'])
POI.sort(); W=[]; used=collections.defaultdict(list); seen=[]
nrm=lambda s:re.sub(r'\W+','',s.lower().replace('ı','i').replace('̇',''))
gm=[k[1] for k in keep]
for q,x,z,nm,cat in POI:
    n=nrm(nm)
    if any(abs(a-x)<60 and abs(b-z)<60 and (n in m or m in n) for a,b,m in seen) or not n: continue
    best=None
    for i in bt.query(shapely.Point(x,z).buffer(14)):
        c=np.asarray(shapely.geometry.polygon.orient(shapely.Polygon(gm[i].exterior)).exterior.coords)[:,:2]; ins=gm[i].distance(shapely.Point(x,z))
        for k in range(len(c)-1):
            a,b=c[k],c[k+1]; L_=np.hypot(*(b-a))
            if L_<2.4: continue
            t=np.clip(((np.array([x,z])-a)@(b-a))/L_**2,0,1); pnt=a+(b-a)*t; d=np.hypot(*(pnt-[x,z])); m=(a+b)/2; nn=np.array([(b-a)[1],-(b-a)[0]])/L_; o=pnt+nn*1.2
            if bt.query(shapely.Point(*o),predicate='within').size: continue
            rd=gm[i].exterior.distance(shapely.Point(*o)); j,ds=rs.query_nearest(shapely.Point(*(pnt+nn*2.5)),return_distance=True,all_matches=False); s=d+ins*3+float(ds[0])*1.2
            if float(ds[0])<11 and (best is None or s<best[0]): best=(s,int(i),k,float(t*L_),float(L_))
    if not best: continue
    _,i,k,o,L_=best; w=min(L_-.3,4.4 if cat=='otel' else 3.8); lo,hi=w/2+.1,L_-w/2-.1; o=min(max(o,lo),max(lo,hi)); bz=used[(i,k)]
    def free(o,w): return all(abs(o-a)>=(w+b)/2+.12 for a,b in bz)
    if not free(o,w):
        C_=[(abs(p-o),p,ww) for ww in(w,3.,2.3) if ww<=L_-.2 for p in np.arange(ww/2+.1,L_-ww/2,.35) if free(p,ww)]
        if not C_: continue
        _,o,w=min(C_,key=lambda q:q[0]-q[2]*.8)
    bz.append((o,w)); seen.append((x,z,n)); W.append([i,k,round(float(o),2),round(float(w),2),nm,cat])
log('işletme tabelası',len(W),collections.Counter(w[5] for w in W)); log([w[4] for w in W][:60])
fer=[[round(x,1),round(z,1),t['name']] for x,z,t in ND.values() if t.get('amenity')=='ferry_terminal' and t.get('name') and inn.contains(shapely.Point(x,z))]
json.dump(dict(origin=[LON0,LAT0],trees=b64(np.array(TR,np.int16)),pts=pt,inner=PLAY,detail=IN,tram=tram,platform=plat,wall=wall,fence=fence,bridge=dict(o=brg,c=c0.tolist(),d=dv.tolist(),t=[float(tmn),float(tmx)]),shops=W,ferry=fer),open(f'{OUT}/props.json','w'),ensure_ascii=False,separators=(',',':'))
log('tram',len(tram),'peron',len(plat),'sur',len(wall),'iskele',fer); os.system(f'ls -la {OUT}')
