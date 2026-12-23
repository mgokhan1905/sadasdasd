# önizleme: basit z-tamponlu çizici (yalnız benim bakmam için)
import numpy as np
from PIL import Image
def draw(meshes,W=300,H=620,yaw=0,cx=0,cy=.92,sc=330,bg=(70,72,80)):
    im=np.zeros((H,W,3))+np.array(bg)/255;zb=np.full((H,W),-1e9);c,s=np.cos(yaw),np.sin(yaw);Lg=np.array([.4,.5,.77])
    for P,F,UV,FU,tex,tint in meshes:
        X=P[:,0]*c+P[:,2]*-s;Z=P[:,0]*s+P[:,2]*c;sx=W/2+(X-cx)*sc;sy=H/2-(P[:,1]-cy)*sc
        A,B,C=[np.stack([sx[F[:,k]],sy[F[:,k]],Z[F[:,k]]],1) for k in range(3)]
        n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N=np.zeros_like(P)
        for k in range(3): np.add.at(N,F[:,k],n)
        N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;NR=np.stack([N[:,0]*c-N[:,2]*s,N[:,1],N[:,0]*s+N[:,2]*c],1);li=.35+.75*np.clip(NR@Lg,0,1)
        ar=(B[:,0]-A[:,0])*(C[:,1]-A[:,1])-(C[:,0]-A[:,0])*(B[:,1]-A[:,1]);th,tw=tex.shape[:2]
        for i in np.where(np.abs(ar)>1e-6)[0]:
            a,b,q=A[i],B[i],C[i];x0,x1=int(max(0,np.floor(min(a[0],b[0],q[0])))),int(min(W-1,np.ceil(max(a[0],b[0],q[0]))));y0,y1=int(max(0,np.floor(min(a[1],b[1],q[1])))),int(min(H-1,np.ceil(max(a[1],b[1],q[1]))))
            if x1<x0 or y1<y0: continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));w1=((gx-a[0])*(q[1]-a[1])-(q[0]-a[0])*(gy-a[1]))/ar[i];w2=((b[0]-a[0])*(gy-a[1])-(gx-a[0])*(b[1]-a[1]))/ar[i];w0=1-w1-w2;m=(w0>=-1e-4)&(w1>=-1e-4)&(w2>=-1e-4)
            if not m.any(): continue
            z=w0*a[2]+w1*b[2]+w2*q[2];m&=z>zb[y0:y1+1,x0:x1+1]
            if not m.any(): continue
            u=w0[m]*UV[FU[i,0],0]+w1[m]*UV[FU[i,1],0]+w2[m]*UV[FU[i,2],0];v=w0[m]*UV[FU[i,0],1]+w1[m]*UV[FU[i,1],1]+w2[m]*UV[FU[i,2],1]
            t=tex[np.clip(((1-v)*th).astype(int),0,th-1),np.clip((u*tw).astype(int),0,tw-1)];l=w0[m]*li[F[i,0]]+w1[m]*li[F[i,1]]+w2[m]*li[F[i,2]]
            yy,xx=gy[m],gx[m]
            if t.shape[1]==4: k=t[:,3]>.4;t,l,yy,xx,zz=t[k],l[k],yy[k],xx[k],z[m][k]
            else: zz=z[m]
            im[yy,xx]=t[:,:3]*np.array(tint)*l[:,None];zb[yy,xx]=zz
    return Image.fromarray((np.clip(im,0,1)*255).astype('u1'))
def tex(f,s=512):
    from mh import A
    im=Image.open(A+'textures/'+f);im=im.convert('RGBA' if im.mode in('RGBA','P','LA') else 'RGB').resize((s,s));return np.asarray(im)/255.
