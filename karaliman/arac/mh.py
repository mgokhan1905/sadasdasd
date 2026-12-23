import gzip,struct,json,numpy as np,os
A=__import__('os').environ['MH_DATA'] # ara3d-data paketinin assets/ klasörü
def load(f):
    d=gzip.decompress(open(A+f+('' if f.endswith('.pack') else '.pack'),'rb').read());n=struct.unpack_from('<I',d,4)[0];j=json.loads(d[8:8+n]);o=8+n;r={}
    for a in j['arrays']: r[a['name']]=np.frombuffer(d,dtype={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2'}[a['type']],count=a['length'],offset=o+a['offset'])
    return j['meta'],r
bm,ba=load('base');BASE=ba['positions'].reshape(-1,3).astype(float)
_tm,_ta=load('targets');TG=_tm['targets']
_sh=lambda a,b:((_ta[a].astype(np.uint16)|(_ta[b].astype(np.uint16)<<8)).astype(np.int16)).astype(float)
_D=np.stack([_sh('xlo','xhi'),_sh('ylo','yhi'),_sh('zlo','zhi')],1);_I=_ta['idx']
def tgt(n):
    o,c,s=TG[n];i=np.cumsum(_I[o:o+c].astype(int));return i,((np.cumsum(_D[o:o+c],0)+32768)%65536-32768)*s
def full(n):
    r=np.zeros_like(BASE);i,d=tgt(n);r[i]+=d;return r
def joint(p,n): return p[bm['joints'][n]].mean(0)
def fit(name,p):
    m,a=load('proxies/'+name);R=a['refs'].reshape(-1,3).astype(int);W=a['weights'].reshape(-1,3);O=a['offsets'].reshape(-1,3)
    sc=np.array([abs(p[s[0]][i]-p[s[1]][i])/s[2] if s else .1 for i,s in enumerate(m['scale'])]) if m.get('scale') else np.ones(3)
    return (p[R]*W[...,None]).sum(1)+O*sc,m,a,R,W
def tris(sz,fv,fu):
    o=0;V=[];U=[]
    for n in sz.tolist():
        for k in range(1,n-1): V.append((fv[o],fv[o+k],fv[o+k+1]));U.append((fu[o],fu[o+k],fu[o+k+1]))
        o+=n
    return np.array(V,int),np.array(U,int)
