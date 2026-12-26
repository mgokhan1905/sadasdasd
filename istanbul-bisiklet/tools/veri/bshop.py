# Galata Köprüsü alt katındaki gerçek işletmeler -> props.bshops (Karaköy ucundan Eminönü'ne sıralı)
import sys,json,math,re,numpy as np,pyarrow.parquet as pq,shapely,xml.etree.ElementTree as ET
K,O=sys.argv[1:3];MX=111320*math.cos(math.radians(41.0235));MZ=111132;P=json.load(open(f'{O}/props.json'));c=np.array(P['bridge']['c']);d=np.array(P['bridge']['d']);n=np.array([-d[1],d[0]])
a=c+d*-287+n*.25;e=c+d*171+n*25.9;u=(e-a)/np.linalg.norm(e-a);L=np.linalg.norm(e-a);R=[]
def add(lo,la,nm,cat,cf):
    q=np.array([(lo-28.9765)*MX,-(la-41.0235)*MZ])-a;s=q@u;v=-q[0]*u[1]+q[1]*u[0]
    if 25<s<L-20 and abs(v)<30 and nm:R.append((round(float(s),1),round(float(v),1),nm,cat,cf))
for r in pq.read_table(f'{K}/place.parquet').to_pylist():
    if (r['operating_status'] or 'open')!='open':continue
    g=shapely.from_wkb(r['geometry']);add(g.x,g.y,r['names']['primary'],r['basic_category'] or '',r['confidence'])
for w in ET.parse(f'{K}/osm.xml').getroot().findall('node'):
    t={x.get('k'):x.get('v') for x in w.findall('tag')}
    if t.get('amenity') in('restaurant','cafe','bar','fast_food'):add(float(w.get('lon')),float(w.get('lat')),t.get('name'),t['amenity'],1)
food=re.compile('rest|cafe|caf|bar|food|coffee|hookah|fish|kebab|eat|pub|lounge',re.I);S=[r for r in sorted(R) if food.search(r[3]) and r[4]>.4];o=[];seen=set()
for r in S:
    k=re.sub(r'[^a-z]','',r[2].lower().translate(str.maketrans('ığüşöçİ','igusoci')))[:7]
    if k in seen:continue
    seen.add(k);o.append([r[0],r[1],r[2]])
P['bshops']=o;json.dump(P,open(f'{O}/props.json','w'),ensure_ascii=False,separators=(',',':'));print(len(R),len(o),o)
