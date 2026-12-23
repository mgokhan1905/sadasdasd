# Hareket yakalama (CMU, mocap.cs.cmu.edu; ara3d paketinin MIT lisanslı dist/index.js dosyasındaki hazır hali) -> js/hareket.js
# Her döngü, evreye bağlı Fourier katsayılarına indirilir: ayak bileği yolu, kalça, gövde ve kol açıları.
import sys,re,json,base64,numpy as np
src=open(sys.argv[1]).read();NH=8;L1,L2,HY=.42,.41,.95
def al(ad):
    i=re.search(r'[{,]'+ad+r':\{duration:',src).end();s=src[i-9:i+60000];fr=int(re.search(r'frames:(\d+)',s)[1]);tr=[float(v) for v in re.search(r'travel:\[([^\]]+)',s)[1].split(',')]
    bn=re.findall(r'`(\w+)`',re.search(r'bones:\[([^\]]+)',s)[1]);q=np.frombuffer(base64.b64decode(re.search(r'rot:`([^`]+)',s)[1]),'<i2').reshape(fr,len(bn),4)/32767.;h=np.frombuffer(base64.b64decode(re.search(r'hips:`([^`]+)',s)[1]),'<i2').reshape(fr,3)/1e4
    v=lambda nm:{k:[float(x) for x in w.split(',')] for k,w in re.findall(r'(\w+):\[([^\]]+)\]',re.search(nm+r':\{([^}]+)\}',s)[1])}
    return dict(T=float(re.search(r'duration:([\d.]+)',s)[1]),tr=tr,q={b:q[:,k]/np.linalg.norm(q[:,k],axis=1,keepdims=True) for k,b in enumerate(bn)},h=h,dir=v('dir'),bias=v('bias'),n=fr)
def mt(q):
    x,y,z,w=np.moveaxis(np.asarray(q,float),-1,0);return np.moveaxis(np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]),(0,1),(-2,-1))
def yay(d): # -y'yi d'ye götüren, z ekseni çevresinde dönüş
    a=np.arctan2(d[0],-d[1]);c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def yxz(M): # three.js 'YXZ' Euler
    x=np.arcsin(-np.clip(M[...,1,2],-1,1));y=np.arctan2(M[...,0,2],M[...,2,2]);z=np.arctan2(M[...,1,0],M[...,1,1]);return np.stack([x,y,z],-1)
def dok(ad):
    c=al(ad);q=c['q'];n=c['n']-1;W=lambda b:mt(q[b])@(mt(c['bias'][b]) if b in c['bias'] else np.eye(3))@(yay(c['dir'][b]) if b in c['dir'] else np.eye(3))
    boy=L1+L2+.09;tz=c['tr'][2]*boy;t=np.arange(c['n'])/n;yon=np.arctan2(c['tr'][0],c['tr'][2]) if abs(c['tr'][2])>.3 else 0;Rz=np.array([[np.cos(yon),0,-np.sin(yon)],[0,1,0],[np.sin(yon),0,np.cos(yon)]])
    H=Rz@mt(q['Hips']);h=(c['h']*boy)@Rz.T;h[:,0]-=h[:-1,0].mean();h[:,2]-=h[:-1,2].mean()
    ank={};alt=[]
    for sd,g in(('Left',1),('Right',-1)):
        U,Lw,F=[Rz@W(sd+b) for b in('UpLeg','Leg','Foot')];o=h+H@np.array([g*.095,-.03,0]);A=o+U@np.array([0,-L1,0])+Lw@np.array([0,-L2,0]);p=np.arctan2(-F[...,1,2],F[...,2,2]);ya=np.arctan2(F[...,0,2],F[...,2,2]);ya=np.full(len(p),np.median(ya[np.abs(p)<.35]));ank[g]=(A,p,ya)
        alt.append(np.minimum((A+F@np.array([0,-.09,-.055]))[:,1],(A+F@np.array([0,-.09,.125]))[:,1]))
    lo=np.sort(np.min(alt,0)[:-1])[:max(4,n//6)].mean();h[:,1]-=lo
    K={'hx':h[:,0],'hy':h[:,1]-HY,'hz':h[:,2]}
    for g,k in((1,'l'),(-1,'r')): A,p,ya=ank[g];K.update({k+'x':A[:,0],k+'y':A[:,1]-lo-.09,k+'z':A[:,2],k+'p':p,k+'a':ya})
    G={'hips':H,'spine':Rz@mt(q['Spine1']),'chest':Rz@mt(q['Spine2']),'neck':Rz@mt(q['Neck']),'head':Rz@mt(q['Head'])};inv=lambda M:np.swapaxes(M,-1,-2);par=None
    for b,M in G.items(): e=yxz(M if par is None else inv(par)@M);par=M;[K.__setitem__(b+str(i),e[:,i]) for i in range(3)]
    for sd,s in(('Left','L'),('Right','R')):
        # dirsek yalnız x ekseninde bükülsün: burulma üst kola ve bileğe dağıtılır
        U,Lw,Hn=[Rz@W(sd+b) for b in('Arm','ForeArm','Hand')];u1,u2=-U[...,1],-Lw[...,1];d=(u1*u2).sum(1,keepdims=True);fl=np.arccos(np.clip(d[:,0],-1,1));z=(u2-u1*d)+U[...,2]*.22;z-=u1*(z*u1).sum(1,keepdims=True);z/=np.linalg.norm(z,axis=1,keepdims=True)
        Q=np.stack([np.cross(-u1,z),-u1,z],-1);e=yxz(inv(G['chest'])@Q);[K.__setitem__('arm'+s+str(i),np.unwrap(e[:,i])) for i in range(3)];K['fore'+s]=-fl
        c_,s_=np.cos(-fl),np.sin(-fl);X=np.zeros((len(fl),3,3));X[:,0,0]=1;X[:,1,1]=c_;X[:,1,2]=-s_;X[:,2,1]=s_;X[:,2,2]=c_;E=inv(Q@X)@Hn;K['hand'+s]=np.clip(np.arctan2(E[:,0,2],E[:,2,2]),-.7,.7)
    # evre: sol topuk vuruşu = 0 (sol bileğin en önde olduğu an)
    k0=int(np.argmax(ank[1][0][:-1,2])) if abs(tz)>.3 else int(np.argmin(ank[1][0][:-1,1]));f=np.arange(n)/n;out={};err=0
    for k,a in K.items():
        a=np.asarray(a);drift=a[-1]-a[0];a=a[:-1]-drift*(f-.5) if abs(drift)<.2 else a[:-1];a=np.roll(a,-k0);co=[a.mean()]
        for m in range(1,NH+1): co+=[2*(a*np.cos(2*np.pi*m*f)).mean(),2*(a*np.sin(2*np.pi*m*f)).mean()]
        r=co[0]+sum(co[2*m-1]*np.cos(2*np.pi*m*f)+co[2*m]*np.sin(2*np.pi*m*f) for m in range(1,NH+1));err=max(err,np.abs(r-a).max()) if len(k)==2 else err;out[k]=[round(float(x),4)+0. for x in co]
    print(ad,'süre',c['T'],'yol',round(tz,3),'hız',round(tz/c['T'],2),'en büyük sapma',round(err,4),'hy',np.round([K['hy'].min(),K['hy'].max()],3),file=sys.stderr);return out,abs(tz),c['T']
if __name__=='__main__':
    R={};A=None
    for ad,k in(('walk','yuru'),('walk_slouch','kambur'),('run','kos')):
        o,yol,T=dok(ad);A=A or list(o);R[k]=dict(yol=round(yol,3),sure=T,k=[o[a] for a in A])
    s='// Hareket yakalama verisi (CMU Graphics Lab, mocap.cs.cmu.edu; NSF EIA-0196217). arac/hareket.py üretir, elle değiştirme.\nexport const KANAL = '+json.dumps(A).replace('"',"'")+';\nexport const HAREKET = '+json.dumps(R,separators=(',',':'))+';\n'
    open(sys.argv[2],'w').write(re.sub(r'(?<=[\[,-])0\.','.',s).replace('-.0,','0,'))
