from pose import *;from pv import *;import sys
from b1 import T
def body(g):
    p=T(('macrodetails/caucasian-%s-young'%g,1),('macrodetails/universal-%s-young-averagemuscle-averageweight'%g,1));return p,Pose(p,g=='female')
def proxy(f,p,P):
    v,m,a,R,w=fit(f,p);wt=(W0[R]*w[...,None]).sum(1);wt=np.clip(wt,0,None);wt/=wt.sum(1,keepdims=True);V,U=tris(a['faceSizes'],a['faceVerts'],a['faceUVs']);return v,wt,V,U,a['uvs'].reshape(-1,2),m,a
bodyV,bodyU=tris(np.full(bm['faceCount'],4),ba['faceVerts'],ba['faceUVs']);bodyUV=ba['uvs'].reshape(-1,2)
if __name__=='__main__':
    O=sys.argv[2:];g=sys.argv[1];p,P=body(g);print('burulma',P.tw);W=Image.new('RGB',(300*len(O),620*2));sk=tex('skin_young_caucasian_%s_bare.jpg'%g)
    for i,o in enumerate(O):
        pr=proxy(o,p,P);sh=proxy('shoes_shoes04',p,P);P.foot(sh[0][:,1].min())
        dl=np.zeros(len(BASE),bool);dl[pr[6]['deleteVerts'].astype(int)]=1;dl[sh[6]['deleteVerts'].astype(int)]=1;k=~dl[bodyV].all(1)
        L=[(P(p,W0),bodyV[k],bodyUV,bodyU[k],sk,(1,1,1))]
        for q in(pr,sh): L.append((P(q[0],q[1]),q[2],q[4],q[3],tex(q[5]['material']['diffuse']),(1,1,1)))
        for r,y in((0,-.35),(1,2.4)): W.paste(draw(L,yaw=y),(300*i,620*r))
    W.save(S:='pv_%s.jpg'%g)
