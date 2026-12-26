import sys,os
from fac import F
from big import p
from sr import SR
from PIL import Image
k,n=int(sys.argv[1]),int(sys.argv[2]);s=SR(th=1)
for i,(ad,ph,q,nf,W,t) in enumerate(F):
    if i%n!=k or os.path.exists(f'fac/{ad}.png'):continue
    im=Image.open(p(ph)).convert('RGB');x0=max(0,int(min(a for a,_ in q))-6);y0=max(0,int(min(b for _,b in q))-6);x1=min(im.width,int(max(a for a,_ in q))+6);y1=min(im.height,int(max(b for _,b in q))+6)
    c=im.crop((x0,y0,x1,y1));z=4;o=s.run(c,T=96)
    if c.width*c.height<12000:o=s.run(o,T=96);z=16
    o.save(f'fac/{ad}.png');open(f'fac/{ad}.txt','w').write(f'{x0} {y0} {z}');print(ad,o.size,flush=True)
print('bitti',k,flush=True)
