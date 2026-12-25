import sys,json,time,pyarrow.fs as fs,pyarrow.dataset as ds,pyarrow.compute as pc
from shapely import wkb
from shapely.geometry import mapping
th,ty,cols,out=sys.argv[1],sys.argv[2],sys.argv[3].split(','),sys.argv[4]
B=(28.80,40.205,28.895,40.255);t=time.time()
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=__import__('os').environ.get('HTTPS_PROXY'),tls_ca_file_path='/root/.ccr/ca-bundle.crt') if 0 else None
fs.initialize_s3() if 0 else None
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=__import__('os').environ.get('HTTPS_PROXY'))
d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={th}/type={ty}/',filesystem=s,format='parquet')
f=lambda *a:pc.field('bbox',*a)
q=(f('xmin')<B[2])&(f('xmax')>B[0])&(f('ymin')<B[3])&(f('ymax')>B[1])
T=d.to_table(columns=cols+['geometry'],filter=q).to_pylist();R=[]
for r in T:
    g=r.pop('geometry');r['g']=mapping(wkb.loads(g));R.append(r)
json.dump(R,open(out,'w'),default=str,ensure_ascii=False);print(ty,len(R),round(time.time()-t),'sn')
