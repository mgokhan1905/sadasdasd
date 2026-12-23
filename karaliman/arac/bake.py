from g1 import *;from g4 import comps;from PIL import ImageDraw;import base64,random,sys
OUT=os.environ.get('CIKTI','out/');os.makedirs(OUT,exist_ok=True)
import re
GEO='geo' in sys.argv or len(sys.argv)<2;DOK='dok' in sys.argv or len(sys.argv)<2
SL=dict(ten=0,ust=1,alt=2,gomlek=3,kravat=4,sac=5,ayak=6,sapka=7,oz=8,goz=9,corap=10,cam=11)
LAY=['mg','mo','me','fg','fo','fe','mb','fb','cok','db','el','cs3','cs5','ws','fdb','fs','fm','fe1','ft','h1','h2','h4','hc','hl','hp','hb','hk','ho'];LI={n:i for i,n in enumerate(LAY)}
OUTF={'db':('male','toigo_male_double-breasted_suit'),'el':('male','male_elegantsuit01'),'cs3':('male','male_casualsuit03'),'cs5':('male','male_casualsuit05'),'ws':('male','male_worksuit01'),'fdb':('female','toigo_female_double-breasted_suit'),'fs':('female','toigo_female_suit'),'fm':('female','toigo_halter_dress_midi'),'fe1':('female','female_elegantsuit01'),'ft':('female','toigo_dress_with_tiered_skirt')}
HAIR={'h1':('male','short01'),'h2':('male','short02'),'h4':('male','short04'),'hc':('male','culturalibre_hair_02'),'hl':('female','long01'),'hp':('female','ponytail01'),'hb':('female','rehmanpolanski_hair_bun_brown'),'hk':('female','toigo_curled_under_bob'),'ho':('female','bob01')}
CROP=(.648,.175,1.,.757) # ten dokusunda yüz ve kafa derisi (x0,üst,x1,alt)
# --- vücut + yüz ağırlıkları ---
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
# parmakları birbirine yaklaştır; eklem yerlerini EKLEM'e yaz
EKLEM={}
def parmak(X,p,P):
    X=X.copy();WB=np.zeros((len(BASE),len(bm['bones'])));np.add.at(WB,(np.repeat(np.arange(len(BASE)),np.diff(ba['wOff'].astype(int))),ba['wBone']),ba['wVal']);WB/=np.maximum(WB.sum(1,keepdims=True),1e-9);ad=[b['name'] for b in bm['bones']]
    for q,sd in((1,'L'),(-1,'R')):
        J=lambda n,e='head':P.seg('hand'+sd,joint(p,n+'.'+sd+'____'+e)[None])[0]
        yz=lambda v:np.arctan2(v[2],-v[1])
        ref=yz(J('finger3-3','tail')-J('finger3-1'))
        for f in '2345':
            c=J('finger%s-1'%f);a=yz(J('finger%s-3'%f,'tail')-c);t=(ref-a)*.88
            w=WB[:,[i for i,n in enumerate(ad) if re.match('finger%s-\\d\\.%s'%(f,sd),n)]].sum(1)[:,None];R_=rot(np.array([-1.,0,0]),t);X+=w*((X-c)@R_.T+c-X)
            EKLEM[(P.fem,sd,f)]=[c.round(4).tolist(),((J('finger%s-2'%f)-c)@R_.T+c).round(4).tolist(),((J('finger%s-3'%f,'tail')-c)@R_.T+c).round(4).tolist()]
        EKLEM[(P.fem,sd,'1')]=[J('finger1-1').round(4).tolist(),J('finger1-2').round(4).tolist(),J('finger1-3').round(4).tolist(),J('finger1-3','tail').round(4).tolist()]
    return X
def faceW(p,P):
    X=parmak(P(p,W0),p,P);W=W0.copy();hd=W[:,4].copy();n=np.zeros((len(X),NB));q=lambda t:P(p+full('expression/units/caucasian/'+t),W0)-X
    cl=q('eye-left-closure')+q('eye-right-closure');dz=np.maximum(X[:,2]-.069,.004);lid=np.clip(-cl[:,1]/(.78*dz),0,1)*(np.abs(X[:,1]-1.689)<.02)*(X[:,2]>.06)
    mo=q('mouth-open');m=np.linalg.norm(mo,axis=1);arm=np.hypot(X[:,1]-1.645,X[:,2]);jaw=np.clip(m/(np.percentile(m[m>1e-4],97)),0,1)*(mo[:,1]<0)*(arm>.02)
    cp=q('mouth-corner-puller');c=np.where((X[:,0]>.004)&(X[:,2]>.06))[0];cor=X[c[np.linalg.norm(cp[c],axis=1).argmax()]]
    lipc=X[(np.abs(X[:,0])<.004)&(X[:,2]>.07)];my=cor[1];g=lambda x,y,z,s:np.exp(-((X[:,0]-x)**2+(X[:,1]-y)**2*1.4+(X[:,2]-z)**2*.6)/s**2)
    aL=.85*g(cor[0],my,cor[2],.0125);aR=.85*g(-cor[0],my,cor[2],.0125);du=.8*g(0,my+.006,cor[2]+.012,.012)*(X[:,1]>my+.0005)
    br=np.exp(-((X[:,1]-1.708)/.011)**2)*smooth(.055,.075,X[:,2])*(np.abs(X[:,0])<.06)
    for k,v in(('lid',lid),('jaw',jaw),('agizL',aL),('agizR',aR),('dudak',du),('brow',br)): n[:,BI[k]]=v*(hd>.3)
    n[:,BI['brow']]*=1-np.clip(lid*3,0,1);t=n.sum(1);k=np.where(t>1,1/np.maximum(t,1e-9),1);n*=k[:,None];W=W*(1-n.sum(1))[:,None]+n
    return X,W,cor
def q4(W):
    i=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,i,1);w[w<.012]=0;w/=w.sum(1,keepdims=True);b=np.floor(w*255+.5).astype(int);b[:,0]+=255-b.sum(1);i[b==0]=0;return i.astype('u1'),b.astype('u1')
def normals(X,V,grp=None):
    n=np.cross(X[V[:,1]]-X[V[:,0]],X[V[:,2]]-X[V[:,0]]);N=np.zeros_like(X)
    for k in range(3): np.add.at(N,V[:,k],n)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
PARTS={}
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def part(name,X,W,V,uv,U,slot,layer,tri0,tri1,extra=None,N=None):
    N=normals(X,V) if N is None else N;key=V.astype(np.int64)*1000003+U*1009+slot[:,None]*7;u,first,inv=np.unique(key.ravel(),return_index=True,return_inverse=True)
    vi=V.ravel()[first];ui=U.ravel()[first];sl=np.repeat(slot,3)[first];i,w=q4(W[vi]);t=uv[ui];t=t-np.floor(np.where(np.abs(t-1)<1e-6,0,t));
    PARTS[name]=dict(n=len(vi),pos=b64(np.round(X[vi]*1e4).astype('<i2')),nor=b64(np.round(N[vi]*127).astype('i1')),uv=b64(np.round(np.clip(t,0,1)*65535).astype('<u2')),si=b64(i),sw=b64(w),slot=b64(sl.astype('u1')),lay=layer,idx=b64(inv.reshape(-1,3).astype('<u4')),t0=tri0,t1=tri1)
    if extra: PARTS[name].update({k:b64(v[vi]) for k,v in extra.items()})
    print(name,'köşe',len(vi),'üçgen',len(V));return vi
def lathe(prof,n,sq=1.0,cx=0,cz=0):
    P=[];U=[];F=[]
    for j,(r,y,rz) in enumerate(prof):
        for i in range(n+1): a=i/n*2*np.pi;P.append((cx+np.sin(a)*r,y,cz+np.cos(a)*(rz)));U.append((i/n,j/(len(prof)-1)))
    for j in range(len(prof)-1):
        for i in range(n): a=j*(n+1)+i;F+=[(a,a+1,a+n+2),(a,a+n+2,a+n+1)]
    return np.array(P,float),np.array(F),np.array(U,float)
def one(b,n): W=np.zeros((n,NB));W[:,BI[b]]=1;return W
FACES={'male':[dict(l='mg',s=3,v=.1,t={'head/head-oval':.25,'chin/chin-prominent-incr':.25}),dict(l='mg',s=11,t={'nose/nose-hump-incr':.5,'head/head-fat-decr':.6}),dict(l='mo',s=5,t={'head/head-square':.7,'chin/chin-width-incr':.5,'nose/nose-scale-horiz-incr':.4}),dict(l='me',s=7,old=.8,t={'head/head-fat-decr':.5,'nose/nose-hump-incr':.6}),dict(l='me',s=9,old=.7,t={'head/head-fat-incr':.9,'neck/neck-double-incr':.8,'nose/nose-volume-incr':.6}),dict(l='mo',s=21,old=.25,t={'nose/nose-curve-convex':.7,'nose/nose-scale-depth-incr':.5,'chin/chin-prominent-incr':.5}),dict(l='mo',s=14,t={'head/head-round':.7,'head/head-fat-incr':.5,'nose/nose-width3-incr':.5})],
 'female':[dict(l='fg',s=2,v=.1,t={'mouth/mouth-upperlip-volume-incr':.25}),dict(l='fg',s=8,v=.25,t={'head/head-oval':.5,'nose/nose-scale-horiz-decr':.4}),dict(l='fg',s=4,v=.3,t={'head/head-diamond':.4}),dict(l='fe',s=6,old=.9,t={'head/head-fat-incr':.4,'nose/nose-volume-incr':.4}),dict(l='fo',s=12,v=.25,t={'head/head-round':.6,'head/head-fat-incr':.3})]}
VAR=['nose/nose-width1','nose/nose-width2','nose/nose-width3','nose/nose-point-width','nose/nose-scale-vert','nose/nose-flaring','nose/nose-hump','mouth/mouth-scale-horiz','mouth/mouth-lowerlip-volume','mouth/mouth-upperlip-height','chin/chin-height','chin/chin-width','chin/chin-bones','cheek/l-cheek-bones','cheek/l-cheek-volume','cheek/l-cheek-inner','forehead/forehead-nubian','head/head-fat']
def face(p,g,f):
    r=random.Random(f['s']);d=np.zeros_like(p)
    for n in VAR:
        w=r.uniform(-1,1)*f.get('v',.38);t=n+('-incr' if w>0 else '-decr')
        if n+'-incr' in TG: d+=full(t)*abs(w)
        if '/l-' in n: d+=full(t.replace('/l-','/r-'))*abs(w)
    for n,w in f['t'].items(): d+=full(n)*w
    if f.get('old'): d+=(full('macrodetails/caucasian-%s-old'%g)-full('macrodetails/caucasian-%s-young'%g))*f['old']*.75+full('head/head-age-incr')*.5*f['old']
    return d
ENV=[]
META={'yuz':{},'katman':LAY}
if GEO:
  for g in('male','female'):
    G=g[0];p,P=body(g);fem=g=='female';shp=proxy('shoes_shoes04',p,P);P.foot(shp[0][:,1].min());X,W,cor=faceW(p,P);W0b=W0;import g1
    globals()['W0_']=W0;g1.W0=W;print(g,'ağız',cor,'tepe',X[:13380][:,1].max())
    # ten: kafa ayrı katman, gövde ayrı
    c=bodyUV[bodyU].mean(1);isH=(W0[bodyV][:,:,4].mean(1)+W0[bodyV][:,:,3].mean(1)*1.0>.35)&(c[:,0]>.648)&(1-c[:,1]>.17)&(1-c[:,1]<.76);uv=bodyUV.copy();x0,t0,x1,b0=CROP
    uvH=np.stack([(uv[:,0]-x0)/(x1-x0),1-((1-uv[:,1])-t0)/(b0-t0)],1)
    ear=W0[bodyV][:,:,4].mean(1)>.6;isH=isH|False
    # yüz çeşitleri: yalnız yüzün önü, göz küresinin çevresi sabit
    msk=smooth(.0,.045,X[:,2])*smooth(1.5,1.55,X[:,1])*(1-smooth(1.735,1.775,X[:,1]))*(W0[:,4]+W0[:,3]*.6)
    for q in(1,-1): msk*=smooth(.0145,.026,np.sqrt((X[:,0]-q*.0325)**2+(X[:,1]-1.686)**2+(X[:,2]-.069)**2))
    Dl=[]
    for f in FACES[g]:
        d=P(p+face(p,g,f),W0)-X;ez=np.minimum(np.linalg.norm(X-[.0325,1.686,.069],axis=1),np.linalg.norm(X-[-.0325,1.686,.069],axis=1))<.02;d-=d[ez].mean(0)*[0,1,1];d*=np.clip(msk,0,1)[:,None];d-=0;Dl.append(d);print('  yüz',f['l'],'en çok mm',round(np.abs(d).max()*1000,1))
    META['yuz'][G]=[LI[f['l']] for f in FACES[g]]
    x,y,z=X.T;my=cor[1];mw=cor[0]
    st=smooth(my+.0062+np.abs(x)*-.05,my+.0095+np.abs(x)*-.05,y)*(1-smooth(my+.0150-np.abs(x)*.12,my+.0205-np.abs(x)*.12,y))*(1-smooth(mw*.85,mw*1.25,np.abs(x)))*smooth(.075,.085,z)
    lip=np.exp(-((y-my)/.0085)**4)*(1-smooth(mw*.9,mw*1.15,np.abs(x)))*(z>.07);jl=smooth(.02,.055,np.abs(x))
    sk=(1-smooth(my+.004+jl*.05,my+.014+jl*.065,y))*smooth(1.545,1.578,y+np.clip(z,-.02,.06)*-.1)*smooth(-.012,.012,z+(y-1.66)*-.15)*(1-lip);sk=np.maximum(sk,st*.9)
    ex={'sk':np.round(np.clip(sk,0,1)*255).astype('u1'),'st':np.round(np.clip(st,0,1)*255).astype('u1')}
    slot=np.zeros(len(bodyV),int);eyeSock=np.zeros(len(bodyV),bool)
    vi=part(G+'_kafa',X,W,bodyV[isH],uvH,bodyU[isH],slot[isH],0,6500,900,ex,normals(X,bodyV))
    for k,d in enumerate(Dl):
        PARTS[G+'_kafa']['d%d'%k]=b64(np.round(d[vi]*1e4).astype('<i2'));NN=normals(X+d,bodyV);PARTS[G+'_kafa']['n%d'%k]=b64(np.round(NN[vi]*127).astype('i1'))
    XC=X[bodyV].mean(1);ic=~isH&(XC[:,1]>1.565)&(np.abs(XC[:,0])<.036)&(XC[:,2]>-.02);print('ağız içi',ic.sum(),X[bodyV[ic]].reshape(-1,3).min(0).round(3),X[bodyV[ic]].reshape(-1,3).max(0).round(3))
    vi=part(G+'_agiz',X,W,bodyV[ic],bodyUV,bodyU[ic],slot[ic],LI[G+'b'],400,0,None,normals(X,bodyV))
    for k,d in enumerate(Dl): PARTS[G+'_agiz']['d%d'%k]=b64(np.round((d[vi]+[0,0,-.0015])*1e4).astype('<i2'))
    # gözler, kirpik, kaş, dişler
    def sub(q,r): u=q[4].copy();return np.stack([r[0]+np.clip(u[:,0],0,1)*r[2],1-(r[1]+(1-np.clip(u[:,1],0,1))*r[3])],1)
    e=proxy('eyes_low-poly',p,P);Xe=P(e[0],one('head',len(e[0])));We=np.where(Xe[:,:1]>0,one('eyeL',len(Xe)),one('eyeR',len(Xe)));part(G+'_goz',Xe,We,e[2],sub(e,(0,0,.5,.5)),e[3],np.full(len(e[2]),SL['goz']),LI['cok'],400,40)
    for nm,pf,r,sl in(('kas','eyebrows_eyebrow'+('001' if G=='m' else '006'),(.5,.5 if G=='m' else .75,.25,.25),'sac'),('kirpik','eyelashes_eyelashes01',(.75,.5,.25,.25),'oz')):
        q=proxy(pf,p,P);Xq=P(q[0],one('head',len(q[0])));Wq=np.clip((W[mh_R:=load('proxies/'+pf)[1]['refs'].reshape(-1,3).astype(int)]*load('proxies/'+pf)[1]['weights'].reshape(-1,3)[...,None]).sum(1),0,None)
        if nm=='kas': Wq=one('brow',len(Xq))*.9+one('head',len(Xq))*.1
        vi=part(G+'_'+nm,Xq,Wq/Wq.sum(1,keepdims=True),q[2],sub(q,r),q[3],np.full(len(q[2]),SL[sl]),LI['cok'],300,60 if nm=='kas' else 0)
        a=load('proxies/'+pf)[1];R=a['refs'].reshape(-1,3).astype(int);w=a['weights'].reshape(-1,3)[...,None]
        for k,d in enumerate(Dl): PARTS[G+'_'+nm]['d%d'%k]=b64(np.round((d[R]*w).sum(1)[vi]*1e4).astype('<i2'))
    # ayakkabı
    C=comps(shp[2],len(shp[0]));Xs=P(shp[0],shp[1]);
    if fem:
        for q_ in(1,-1): k=Xs[:,0]*q_>0;cx=(Xs[k,0].max()+Xs[k,0].min())/2;Xs[k,0]=cx+(Xs[k,0]-cx)*.84
    cu=shp[4][shp[3]].mean(1);so=np.where((cu[:,0]>.8)&(cu[:,1]<.26)|(cu[:,0]>.8)&(cu[:,1]>.74),SL['corap'],SL['ayak'])
    part(G+'_ayak',Xs,shp[1],shp[2],sub(shp,(.5,0,.5,.5)),shp[3],so,LI['cok'],2600,260)
    # kıyafetler ve altında kalan ten
    for o,(gg,f) in OUTF.items():
        if gg!=g: continue
        q=proxy('outfit_'+f,p,P);Xo=P(q[0],q[1]);C=comps(q[2],len(Xo));f0=C[q[2][:,0]];t=tex(q[5]['material']['diffuse'],1024);cu=q[4][q[3]].mean(1);cu=cu-np.floor(cu);col=t[np.clip(((1-cu[:,1])*1024).astype(int),0,1023),np.clip((cu[:,0]*1024).astype(int),0,1023)][:,:3];lum=col@[.3,.59,.11];cen=Xo[q[2]].mean(1);sl=np.full(len(q[2]),SL['ust']);keep=np.ones(len(q[2]),bool)
        for cc in set(f0):
            k=f0==cc;y0,y1=Xo[np.unique(q[2][k])][:,1].min(),Xo[np.unique(q[2][k])][:,1].max();n=k.sum()
            if o in('db','fdb'): sl[k]=SL['alt'] if y0<.2 else SL['ust'] if n>3000 else SL['kravat'] if n==872 else SL['gomlek'] if n in(948,208,144) else SL['oz']
            elif o=='el': sl[k]=np.where((lum[k]>.42)&((cen[k][:,1]>1.3)|(cen[k][:,1]<.97)),SL['gomlek'],SL['ust']) if n>5000 else SL['alt']
            elif o in('cs3',): sl[k]=SL['ust'] if n>2000 else SL['alt']
            elif o=='cs5': sl[k]=SL['alt'] if n==1712 else SL['gomlek'] if n==616 else SL['ust']
            elif o=='ws': sl[k]=SL['ust'] if n==4624 else SL['gomlek'] if n==2096 else SL['oz']
            elif o=='fs':
                sl[k]={12534:SL['ust'],1944:SL['alt'],1460:SL['gomlek']}.get(n,SL['oz'])
                if n==7032: keep[k]=0
            elif o=='fe1': sl[k]=SL['ust'] if n>2000 else SL['alt']
            else: sl[k]=SL['ust']
        if o=='el':
            hot=(lum>.3)|(col[:,2]-col[:,0]>.03);tu=(cu*1024).astype(int);uvt=q[4][q[3]];uvt=uvt-np.floor(uvt);bx=uvt.max(1)-uvt.min(1)
            T_=t[...,:3];HT=(T_@[.3,.59,.11]>.3);HT[:20,:140]=0
            for a in range(len(sl)):
                x0,y0=(uvt[a].min(0)*1024).astype(int);x1,y1=(uvt[a].max(0)*1024).astype(int)+1
                if sl[a]!=SL['alt'] and HT[1024-y1:1024-y0,x0:x1].any() and uvt[a][:,0].max()<.95 and uvt[a][:,1].min()>.5: sl[a]=12
                elif sl[a]==SL['gomlek']: sl[a]=12
            print('   karma üçgen',(sl==12).sum())
        if o=='fs':
            for cc in set(f0):
                k=f0==cc
                if k.sum() not in(12534,1944,1460) and (cen[k][:,1].mean()>1.28): keep[k]=0
        if o=='fs':
            k=np.unique(q[2][sl==SL['gomlek']]);NN=normals(Xo,q[2]);Xo[k]-=NN[k]*(.0055*smooth(.012,.035,np.abs(Xo[k,0])))[:,None]
        uv=q[4]
        if o in('el','fs','db','cs5','fdb'): ENV.append(Xo[np.unique(q[2][keep])])
        part(o,Xo,q[1],q[2][keep],uv,q[3][keep],sl[keep],LI[o],9000 if o not in('fs','ft') else 9500,1300)
        np.savez(OUT+'uv_'+o,uv=uv[q[3]],sl=sl)
        dl=np.zeros(len(BASE),bool);dl[q[6]['deleteVerts'].astype(int)]=1;dl[shp[6]['deleteVerts'].astype(int)]=1
        k=~isH&~ic&~dl[bodyV].all(1);k&=~((W0[bodyV][:,:,4].mean(1)>.9)&(X[bodyV].mean(1)[:,1]>1.6)&(np.abs(X[bodyV].mean(1)[:,0])<.05)&False)
        part(o+'_ten',X,W,bodyV[k],bodyUV,bodyU[k],slot[k],LI[G+'b'],5000 if o in('ws','fm','fe1','ft','fs') else 4400,520,None,normals(X,bodyV))
    for h,(gg,f) in HAIR.items():
        if gg!=g: continue
        q=proxy('hair_'+f,p,P);w=np.where((q[0][:,1:2]>P.yk-.2),one('head',len(q[0])),q[1]);w[:,[5,6,7,8,9,10]]=0;w/=np.maximum(w.sum(1,keepdims=True),1e-6);Xh=P(q[0],w);part(h,Xh,w,q[2],q[4],q[3],np.full(len(q[2]),SL['sac']),LI[h],3800,900 if h!='hp' else 1300)
    q=proxy('hat_fedora01',p,P);Xh=P(q[0],one('head',len(q[0])));part(G+'_fedora',Xh,one('head',len(Xh)),q[2],sub(q,(0,.5,.5,.5)),q[3],np.full(len(q[2]),SL['sapka']),LI['cok'],1300,260);print('fedora y',Xh[:,1].min(),Xh[:,1].max())
    # kasket, polis şapkası: kafatasının ölçüsüne göre
    kf=X[np.unique(bodyV[isH])];hz=lambda y:kf[np.abs(kf[:,1]-y)<.006];b=hz(1.738);cz=(b[:,2].max()+b[:,2].min())/2;rx=np.abs(b[:,0]).max()+.009;rz=(b[:,2].max()-b[:,2].min())/2+.010;print('kafa',rx,rz,cz)
    top=X[:13380][:,1].max()
    def cap(nm,prof,visor):
        A,F,Uu=lathe([(rx*a,y,rz*a2) for a,y,a2 in prof],28,cz=cz);A[:,1]+=np.where(A[:,1]>1.775,-(A[:,2]-cz)*(.16 if nm=='kasket' else -.13),0);A[:,1]+=(A[:,2]-cz)*.13;S_=np.full(len(F),SL['sapka'])
        n=14;vp=[];
        for j in range(3):
            for i in range(n+1): a=(i/n-.5)*2.0;e=np.cos(a*.78);r=j/2;vp.append((np.sin(a)*(rx+.002+r*.004),visor-r*.016*e-(1-e)*.004,cz+np.cos(a)*(rz+.001)+r*.052*e))
        vp=[(a_,b_+(c_-cz)*.13,c_) for a_,b_,c_ in vp];o=len(A);vf=[]
        for j in range(2):
            for i in range(n): a=o+j*(n+1)+i;vf+=[(a,a+n+1,a+n+2),(a,a+n+2,a+1)]
        A=np.vstack([A,vp]);A[:,1]-=.02;F=np.vstack([F,vf]);S_=np.concatenate([S_,np.full(len(vf),SL['sapka'] if nm=='kasket' else SL['oz'])]);Uu=np.vstack([Uu*[1,.6]*[.2,.2]+[.1,.62],np.full((len(vp),2),.2)+np.array([0,.55])]);Uu=np.clip(Uu,0,1);part(G+'_'+nm,A,one('head',len(A)),F,Uu*[.5,.5]+[0,0],F,S_,LI['cok'],900,260)
    cap('kasket',[(1.0,1.742,1.0),(1.02,1.752,1.02),(1.03,1.764,1.03),(1.2,1.778,1.14),(1.27,1.790,1.2),(1.22,1.808,1.16),(1.0,top+.022,1.0),(.5,top+.031,.5),(0.001,top+.033,.001)],1.747)
    cap('polis',[(1.0,1.744,1.0),(1.015,1.75,1.015),(1.0,1.784,1.0),(1.3,1.808,1.2),(1.38,1.822,1.27),(1.32,1.834,1.22),(.7,top+.036,.7),(.001,top+.038,.001)],1.752)
    # gözlük
    A=[];F=[];S_=[]
    def tube(pts,r,cl,sl):
        n=6;m=len(pts);o=len(A);pts=np.array(pts,float)
        for i in range(m):
            d=nrm(pts[(i+1)%m]-pts[i-1]) if cl else nrm(pts[min(i+1,m-1)]-pts[max(i-1,0)]);u=nrm(np.cross(d,[.01,.02,1] if abs(d[2])<.8 else [0,1,.01]));v=np.cross(d,u)
            for k in range(n): a=k/n*2*np.pi;A.append(pts[i]+r*(np.cos(a)*u+np.sin(a)*v))
        for i in range(m if cl else m-1):
            for k in range(n): a,b=o+i*n+k,o+i*n+(k+1)%n;c,d=o+((i+1)%m)*n+k,o+((i+1)%m)*n+(k+1)%n;F.extend([(a,c,b),(b,c,d)]);S_.extend([sl]*2)
    zg=.101
    for q_ in(1,-1):
        cx=q_*.0345;R=[(cx+np.cos(a)*.0245,1.683+np.sin(a)*.0195,zg-abs(cx+np.cos(a)*.0245)**2*1.6) for a in np.linspace(0,2*np.pi,20,endpoint=False)];tube(R,.0016,True,SL['oz'])
        o=len(A);A.append(np.array([cx,1.683,zg-cx*cx*1.6-.001]));A.extend(np.array(r)-[0,0,.001] for r in R)
        for i in range(20): F.append((o,o+1+i,o+1+(i+1)%20));S_.append(SL['cam'])
        er=np.abs(kf[(np.abs(kf[:,1]-1.69)<.008)&(np.abs(kf[:,2]-.0)<.02)][:,0]).max();tube([(q_*.0588,1.688,zg-.0056),(q_*(er*.55+.036),1.69,.075),(q_*(er+.001),1.69,.02),(q_*(er-.004),1.683,-.012)],.0015,False,SL['oz'])
    tube([(-.0105,1.687,zg),(0,1.6905,zg+.002),(.0105,1.687,zg)],.0015,False,SL['oz']);A=np.array(A);F=np.array(F);part(G+'_gozluk',A,one('head',len(A)),F,np.zeros((len(A),2))+[.02,.98],F,np.array(S_),LI['cok'],1200,300)
    # palto eteği: bütün kıyafetlerin dışından geçer
    EV=np.vstack(ENV);EV=EV[np.abs(EV[:,0])<.2];ENV=[];ew=lambda y:max(np.sort(np.abs(EV[np.abs(EV[:,1]-y)<.03][:,0]))[-6:].mean(),.1) if y>.55 else .17;ez=lambda y:(np.abs(EV[np.abs(EV[:,1]-y)<.03][:,2]-.012).max() if y>.55 else .13)
    ex_=np.maximum.accumulate([ew(y)+.014 for y in np.linspace(1.0,.47,9)]);ezz=np.maximum.accumulate([ez(y)+.012 for y in np.linspace(1.0,.47,9)]);print('etek',ex_.round(3),ezz.round(3))
    n=30;A=[];F=[];Ww=[];ys=np.linspace(1.0,.47,9);j9=len(ys);u=[]
    for j,y in enumerate(ys):
        t=j/(j9-1)
        for i in range(n+1): a=(.035+i/n*.93)*2*np.pi;wv=.006*t*np.sin(a*7);rx_=ex_[j]+.018*t+wv;rz_=ezz[j]+.02*t+wv;xx,zz=np.sin(a)*rx_,.012+np.cos(a)*rz_;A.append((xx,y,zz));k=smooth(.95,.62,np.array([y]))[0]*.93;l=smooth(-.06,.06,np.array([xx]))[0];w=np.zeros(29);w[0]=1-k;w[11]=k*l;w[14]=k*(1-l);Ww.append(w);u.append((.62+.2*(i/n),.2+.18*t))
    for j in range(j9-1):
        for i in range(n): a=j*(n+1)+i;F+=[(a,a+n+1,a+n+2),(a,a+n+2,a+1)]
    A=np.array(A);F=np.array(F);F=F[:,[0,2,1]] if np.cross(A[F[0,1]]-A[F[0,0]],A[F[0,2]]-A[F[0,0]])@(A[F[0,0]]*[1,0,1])<0 else F;part(G+'_palto',A,np.array(Ww),F,np.array(u),F,np.full(len(F),SL['ust']),LI['el' if G=='m' else 'fs'],480,120)
    g1.W0=W0
  json.dump({'meta':META,'p':PARTS},open(OUT+'ham.json','w'))
if DOK:
    AT=A=__import__('mh').A+'textures/';op=lambda f,s=1024,m='RGB':Image.open(AT+f).convert(m)
    def sv(im,n,q=88,a=False): im.save(OUT+n+('.webp' if a else '.jpg'),quality=q,**({'method':4,'exact':True} if a else {}));print(n,im.size,os.path.getsize(OUT+n+('.webp' if a else '.jpg'))//1024,'KB')
    for n,f in(('mg','young_caucasian_male'),('mo','middleage_caucasian_male'),('me','old_caucasian_male'),('fg','young_caucasian_female'),('fo','middleage_caucasian_female'),('fe','old_caucasian_female')):
        im=op('skin_'+f+'.jpg');s=im.width
        if n[0]=='m': a=np.asarray(im).astype(float).copy();e_=n=='me';a[...,1]=np.maximum(a[...,1],a[...,0]*(.74 if e_ else .65));a[...,2]=np.maximum(a[...,2],a[...,0]*(.6 if e_ else .55));im=Image.fromarray(a.astype('u1'))
        sv(im.crop([int(c*s) for c in CROP]).resize((1024,1024),3),n)
    sv(op('skin_young_caucasian_male_bare.jpg').resize((1024,1024),3),'mb',84);sv(op('skin_young_caucasian_female_bare.jpg').resize((1024,1024),3),'fb',84)
    W=Image.new('RGBA',(1024,1024),(150,150,150,255));gr=lambda f,s,k:Image.fromarray(np.clip(np.asarray(op(f).resize((s,s),3).convert('L')).astype(float)*k,0,255).astype('u1')).convert('RGBA')
    W.paste(op('eyes_brown.png').resize((512,512),3).convert('RGBA'),(0,0));W.paste(gr('outfit_shoes04.jpg',512,2.4),(512,0));W.paste(gr('outfit_fedora01.jpg',512,1.35),(0,512))
    for f,x,y in(('eyebrows_eyebrow001.png',512,512),('eyebrows_eyebrow006.png',512,768),('eyelashes_eyelashes01.png',768,512)):
        a=np.asarray(op(f,m='RGBA').resize((256,256),3)).copy();a[...,:3]=110 if 'brow' in f else 20;W.paste(Image.fromarray(a),(x,y))
    sv(W,'cok',90,True)
    for o,(g,f) in OUTF.items():
        z=np.load(OUT+'uv_'+o+'.npz');uv,sl=z['uv'],z['sl'];uv=uv-np.floor(np.where(np.abs(uv-1)<1e-6,0,uv));m=Image.new('L',(1024,1024),255);D=ImageDraw.Draw(m)
        for t,s in zip(uv,sl): D.polygon([(float(a)*1024,(1-float(b))*1024) for a,b in t],fill=int(s),outline=int(s))
        m=np.asarray(m).copy();im=op('outfit_'+f+'.jpg') if os.path.exists(AT+'outfit_'+f+'.jpg') else op('outfit_'+f+'.png');L=np.asarray(im.resize((1024,1024),3)).astype(float)/255@np.array([.3,.59,.11])
        G_=np.full((1024,1024),.6)
        for s in set(sl.tolist()):
            k=m==s
            if k.sum()<4: continue
            mu=np.median(L[k]);c=np.clip(1.15 if mu>.3 else mu*2.2+.35,0,1.2);c=.3 if o in('db','fdb') and s==1 or o in('db','fdb') and s==2 else .28 if o=='cs3' and s==1 else .8 if o=='cs3' else .45 if o=='fm' else c;G_[k]=np.clip(.6*(1+(L[k]/max(mu,.03)-1)*c),.05,1)
        nf=AT+'outfit_'+f+'_normal.jpg'
        if os.path.exists(nf): N=np.asarray(Image.open(nf).convert('RGB').resize((1024,1024),3)).astype(float);nx,ny=N[...,0],N[...,1]
        else: B=np.asarray(Image.fromarray((G_*255).astype('u1')).filter(__import__('PIL.ImageFilter',fromlist=['x']).GaussianBlur(1))).astype(float)/255;nx=128-np.gradient(B,axis=1)*420;ny=128+np.gradient(B,axis=0)*420
        MA=None
        if o=='el':
            rgb=np.asarray(im.resize((1024,1024),3)).astype(float)/255;x_=np.arange(1024)[None];y_=np.arange(1024)[:,None];kr=(x_>355)&(x_<435)&(y_>75)&(y_<190);F_=__import__('PIL.ImageFilter',fromlist=['x']);mo_=lambda M,f,n:np.asarray(Image.fromarray((M*255).astype('u1')).filter(f(n)))>127
            tie=kr&(rgb[...,2]-rgb[...,0]>.05);tie=mo_(mo_(mo_(tie,F_.MaxFilter,13),F_.MinFilter,13),F_.GaussianBlur,3);sh=(L>.3)|tie;sh[:20,:140]=0;sh=mo_(mo_(mo_(sh,F_.MaxFilter,9),F_.MinFilter,9),F_.GaussianBlur,1.2)&~tie;MA=np.where(tie,60,np.where(sh,150,255)).astype('u1');k=m!=255
            for M,mn,c in((tie,np.median(L[tie]),.8),(sh,np.median(L[sh]),1.)): G_[M]=np.clip(.6*(1+(L[M]/mn-1)*c),.3 if c==1. else .1,.72 if c==1. else 1)
            k=(MA==255)&(m!=2)&(m!=255);G_[k]=np.clip(.6*(1+(L[k]/np.median(L[k])-1)*.7),.2,1);print('kravat',tie.sum(),'gömlek',sh.sum())
        A3=np.stack([G_*255,np.clip(nx,0,255),np.clip(ny,0,255)],2);ok=m!=255
        for _ in range(10): # kenar taşırma
            for ax,d in((0,1),(0,-1),(1,1),(1,-1)):
                r=np.roll(ok,d,ax)&~ok;A3[r]=np.roll(A3,d,ax)[r];ok=ok|r
        A3[~ok]=(153,128,128);sv(Image.fromarray(A3.astype('u1') if MA is None else np.dstack([A3.astype('u1'),MA]),None),o,88,True)
    for h,(g,f) in HAIR.items():
        im=op('hair_'+f+'_dye.png',m='RGBA').resize((1024,1024),3);a=np.asarray(im).astype(float);k=a[...,3]>120;l=a[...,:3]@[.3,.59,.11];mu=np.median(l[k]);l=np.clip(l/max(mu,8)*125,12,255);ok=a[...,3]>40;l2=l.copy()
        for _ in range(12):
            for ax,d in((0,1),(0,-1),(1,1),(1,-1)): r=np.roll(ok,d,ax)&~ok;l2[r]=np.roll(l2,d,ax)[r];ok=ok|r
        sv(Image.fromarray(np.stack([l2]*3+[a[...,3]],2).astype('u1'),'RGBA'),h,80,True)

if GEO: print('EKLEM',EKLEM)
