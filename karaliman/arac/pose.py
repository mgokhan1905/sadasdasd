from mh import *
import re
GB=['hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','thighL','shinL','footL','thighR','shinR','footR','jaw','lid','eyeL','eyeR','brow','fingL','fin2L','fingR','fin2R','agizL','agizR','dudak','isaL','is2L','basL','ba2L','isaR','is2R','basR','ba2R'];NB=len(GB)
BI={n:i for i,n in enumerate(GB)}
def bmap(n):
    s='L' if n.endswith('.L') else 'R';b=n.split('.')[0]
    if b in('root','spine05','pelvis'): return {'hips':1}
    if b=='spine04': return {'spine':.6,'hips':.4}
    if b=='spine03': return {'spine':.8,'chest':.2}
    if b in('spine02','spine01','breast','clavicle'): return {'chest':1}
    if b=='shoulder01': return {'chest':.55,'arm'+s:.45}
    if b.startswith('upperarm'): return {'arm'+s:1}
    if b.startswith('lowerarm'): return {'fore'+s:1}
    if b=='wrist' or b.startswith('metacarpal'): return {'hand'+s:1}
    m=re.match(r'finger([1-5])-(\d)',b)
    if m: return {{'1':('bas','ba2'),'2':('isa','is2')}.get(m[1],('fing','fin2'))[m[2]!='1']+s:1}
    if b.startswith('upperleg'): return {'thigh'+s:1}
    if b.startswith('lowerleg'): return {'shin'+s:1}
    if b.startswith('foot') or b.startswith('toe'): return {'foot'+s:1}
    if b=='neck01': return {'neck':.6,'chest':.4}
    if b=='neck02': return {'neck':1}
    if b=='neck03': return {'neck':.55,'head':.45}
    return {'head':1}
M=np.zeros((len(bm['bones']),NB))
for i,b in enumerate(bm['bones']):
    for k,v in bmap(b['name']).items(): M[i,BI[k]]=v
W0=np.zeros((len(BASE),NB))
off=ba['wOff'];vi=np.repeat(np.arange(len(BASE)),np.diff(off.astype(int)));np.add.at(W0,vi,M[ba['wBone']]*ba['wVal'][:,None]);W0/=np.maximum(W0.sum(1,keepdims=True),1e-9)
nrm=lambda v:v/np.linalg.norm(v)
def arc(a,b):
    a,b=nrm(a),nrm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def rot(ax,t):
    K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
class Pose:
    def __init__(s,p,fem,foot=None):
        s.fem=fem;J=lambda n,e='head':joint(p,n+'____'+e);s.k=.1055
        eL=J('eye.L');s.sh=.0325/eL[0];s.eye=eL
        hy=lambda y:1.686+(y-eL[1])*s.sh
        yh,ys,yn,s.yk=J('upperleg01.L')[1],J('upperarm01.L')[1],J('neck01')[1],eL[1]-1.03;f=lambda t:yh+(ys-yh)*t
        s.Y=np.array([(yh,.92),(f(.294),1.058),(f(.608),1.23),(ys,1.438),(yn-.05,1.517),(s.yk,hy(s.yk))]).T;print('yn',yn,'yk',s.yk,'Y',s.Y.round(3).tolist(),'sh',s.sh)
        a=.107 if fem else .1115;s.SX=np.array([(yh-1.5,.1055),(f(.2),.1055),(f(.63),.106 if fem else .109),(ys-.27,a),(ys+.23,a),(yn-.12,.105),(s.yk-.02,s.sh)]).T
        s.ZO=np.array([(yh-1.5,-.008),(yh,-.012),(f(.52),-.032),(ys,-.034),(yn-.12,-.047),(s.yk-.02,.069-eL[2]*s.sh)]).T;s.K=np.array([(yn-.12,.1055),(s.yk-.02,s.sh)]).T
        s.L={}
        for q,sd in((1,'L'),(-1,'R')):
            n=lambda b:J(b+'.'+sd);ax=.186 if fem else .192
            A,E,Wr,K1,K3=n('upperarm01'),n('lowerarm01'),n('wrist'),n('finger3-1'),J('finger3-3.'+sd,'tail')
            gA,gE,gW,gK=[np.array(v,float) for v in((q*ax,1.435,-.012),(q*(ax+.008),1.16,-.012),(q*(ax+.013),.91,.0),(q*(ax+.014),.822,.004))]
            R1=arc(E-A,gE-gA);R2=arc(R1@(Wr-E),gW-gE)@R1
            idx=n('finger2-1')-n('finger5-1');d=nrm(K1-Wr);u=nrm(idx-d*(idx@d));g=nrm(gK-gW);gu=np.array([q*-.12,0,1.]);gu=nrm(gu-g*(gu@g));B0=np.stack([d,u,np.cross(d,u)],1);B1=np.stack([g,gu,np.cross(g,gu)],1);R3=B1@B0.T
            # ön kol burulması: bileğe göre
            f=nrm(gW-gE);x=R2@u;x=nrm(x-f*(x@f));y=R3@u;y=nrm(y-f*(y@f));tw=np.arctan2(np.cross(x,y)@f,x@y);s.tw=np.degrees(tw)
            R2=rot(f,tw*.55)@R2;R1=rot(nrm(gE-gA),tw*.18)@R1
            def seg(R,a,b,ga,gb,k):
                L=np.linalg.norm(gb-ga)/np.linalg.norm(b-a);g=nrm(gb-ga);return (R,a,ga,g,L,k)
            hk=.092 if fem else .099
            s.L['arm'+sd]=seg(R1,A,E,gA,gE,.098 if fem else .0995);s.L['fore'+sd]=seg(R2,E,Wr,gE,gW,.096 if fem else .099);s.L['hand'+sd]=seg(R3,Wr,K1,gW,gK,hk);s.L['hand'+sd]=(*s.L['hand'+sd][:4],hk*.97,hk)
            H,Kn,F,T=n('upperleg01'),n('lowerleg01'),n('foot'),J('foot.'+sd,'tail');gH,gN,gF=[np.array(v,float) for v in((q*.108,.915,0),(q*.103,.5,.004),(q*.103,.09,-.012))]
            s.L['thigh'+sd]=seg(arc(Kn-H,gN-gH),H,Kn,gH,gN,.104);s.L['shin'+sd]=seg(arc(F-Kn,gF-gN),Kn,F,gN,gF,.104)
            ft=T-F;ft[1]=0;s.L['foot'+sd]=(arc(ft,np.array([q*.10,0,1.])),F,gF,np.array([0,-1.,0]),1,.104)
        s.p=p;s.foot(p[:13380][:,1].min())
    def foot(s,ymin):
        for sd in 'LR':
            R,a,ga,g,_,k=s.L['foot'+sd];s.L['foot'+sd]=(R,a,ga,g,.088/(a[1]-ymin),k)
    def torso(s,v):
        y=v[:,1];Y=np.interp(y,*s.Y);lo=y<s.Y[0,0];Y[lo]=.92+(y[lo]-s.Y[0,0])*.1;hi=y>s.yk;Y[hi]=1.686+(y[hi]-s.eye[1])*s.sh
        return np.stack([v[:,0]*np.interp(y,*s.SX),Y,v[:,2]*np.interp(y,*s.K)+np.interp(y,*s.ZO)],1)
    def seg(s,n,v):
        R,a,ga,g,L,k=s.L[n];q=(v-a)@R.T;t=q@g;return ga+(q-t[:,None]*g)*k+t[:,None]*g*L
    def __call__(s,v,w):
        r=s.torso(v)*w[:,[0,1,2,3,4]+list(range(17,22))+[26,27,28]].sum(1,keepdims=True)
        for sd in 'LR':
            for n in('arm','fore','thigh','shin','foot'): r+=s.seg(n+sd,v)*w[:,[BI[n+sd]]]
            r+=s.seg('hand'+sd,v)*w[:,[BI['hand'+sd],BI['fing'+sd],BI['fin2'+sd],BI['isa'+sd],BI['is2'+sd],BI['bas'+sd],BI['ba2'+sd]]].sum(1,keepdims=True)
        return r
