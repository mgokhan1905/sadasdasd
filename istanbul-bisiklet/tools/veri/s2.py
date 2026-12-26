import urllib.request,re,rasterio,json,numpy as np,math
from concurrent.futures import ThreadPoolExecutor as TP
from rasterio.warp import transform_bounds
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
def ls(p):
    s=urllib.request.urlopen(B+f'?list-type=2&prefix={p}&delimiter=/',timeout=20).read().decode();return re.findall(r'<Prefix>([^<]+/)</Prefix>',s)[0:]
P=[p for y,m in((2025,6),(2025,7),(2025,8),(2024,7),(2024,8)) for t in('35/T/PF',) for p in ls(f'sentinel-s2-l2a-cogs/{t}/{y}/{m}/') if p.count('/')>6]
print(len(P))
def rd(p):
    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
            d=rasterio.open('/vsicurl/'+B+p+'TCI.tif');b=transform_bounds('EPSG:4326',d.crs,28.960,41.012,28.992,41.034);w=d.window(*b).round_offsets().round_lengths();a=d.read(window=w,boundless=True);return p,a,list(d.window_transform(w))[:6],str(d.crs)
    except Exception as e:return p,None,str(e)[:80],0
with TP(12) as e:R=list(e.map(rd,P))
G=[r for r in R if r[1] is not None and r[1].min(0).mean()>5];S=[(float((r[1].min(0)>215).mean()),r) for r in G];S.sort(key=lambda q:(q[0]+(q[1][1].max(0)<3).mean()));print([(round(s,3),r[0][-28:],r[1].shape) for s,r in S[:8]])
A=np.median(np.stack([r[1] for _,r in S[:9] if r[1].shape==S[0][1][1].shape]),0).astype(np.uint8);np.savez('karakoy/s2.npz',a=A,t=S[0][1][2],crs=S[0][1][3])
from PIL import Image
Image.fromarray(A.transpose(1,2,0)).resize((A.shape[2]*4,A.shape[1]*4),1).save('work/s2.png')
