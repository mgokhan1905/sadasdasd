import sys,json,os,re,urllib.parse
import cv2,numpy as np
from fac import F
from rect import rect
OUT=''+os.environ.get('OYUN','.')+'/data/cephe/';os.makedirs(OUT,exist_ok=True)
C={ # v kesitleri (üstten), u modülleri, tek=tüm yükseklik tek parça
'anemon':([.0,.345,.675,1],[[0,1],[.29,.79]]),'bej':([.0,.15,.32,.52,.71,.9],[[0,.98]]),'gri':([0,.29,.5,.78,1],[[0,1]]),'cumba':([0,.23,.71,.97],[[.01,.97]]),
'sari_harap':([.1,.33,.68,.93],[[.02,.98]]),'eski_balkon':([0,1],[[0,.97]]),'kemer_z':([0,.98],[[.38,.95]]),'cinili_z':([.45,1],[[.2,.78]]),'kose_tas':([.05,.42,.97],[[.1,.95]]),
'leylak':([0,.5,1],[[.02,.97]]),'leylak_z':([.1,.95],[[.17,.95]]),'harap':([.02,.36,.68,1],[[0,1]]),'krem_neo':([.03,.48,.95],[[0,.665]]),'krem_sade':([.02,.76],[[.15,.9]]),
'pembe':([.03,.28,.52,.75],[[0,1]]),'nordstern':([.03,.4,.93],[[0,.98]]),'terra':([.04,.27,.52,.78,1],[[.2,.72]]),'ziraat':([.02,.33,.6,1],[[.16,.98]]),'beton':([0,.26,.52,.78,1],[[0,.97]]),
'turuncu':([.24,.5,.78],[[.08,.93]]),'gri_ofis':([0,.36],[[0,1]]),'krem_ofis':([0,.34,.66,1],[[0,.98]]),'nettie':([.02,.18,.345,.51,.675],[[.02,.98]]),'dar_beyaz':([.05,.33,.53,.76,.98],[[.02,.88]]),
'cam':([0,.165,.33,.5,.665],[[0,1]]),'sari_balkon':([0,.28,.6,.92],[[0,.97]]),'mansart':([0,.22,.5,.76],[[0,1]]),'beyaz_kemer':([0,.275,.51,.75,.97],[[0,1]]),'liman':([0,.335,.655,1],[[.02,.98]]),
'arap':([.12,1],[[.33,1]]),'minerva':([.02,.42,.82],[[.05,1]]),'dere':([.4,1],[[0,1]]),'kule':([0,1],[[0,1]]),
'nus_on':([.02,.5,.97],[[.02,.43]]),'kap':([.01,.98],[[.12,.98]]),'cesme':([.02,.98],[[.03,.97]])}
OWN={'165516439':'anemon','569933319':'gri','569917205':'cumba','569707960':'krem_sade','569936660':'krem_sade','225989425':'nordstern','1544835555':'ziraat','165484711':'beton','225989423':'nettie','225989381':'dar_beyaz','225989405':'cam','225989379':'krem_ofis','225989439':'sari_balkon','165483864':'beyaz_kemer','1312476857':'liman','165517438':'minerva','175518809':'arap','498861882':'nus_on','165574748':'kap'}
NOREUSE={'nus_on','kap','cesme','arap','minerva','kule','ziraat'}
G=json.load(open('gl/ok.json'));Y=json.load(open('yf/ok.json'))
def cred(k):
    i=int(k[1:])
    if k[0]=='g':g=G[i];return dict(yazar=g[3],lisans=g[4],url=g[2],ad=g[5])
    y=Y[i];return dict(yazar=(lambda m:urllib.parse.unquote_plus(m[-1]) if m else 'Flickr kullanıcısı')(re.findall(r'@N\d\d([^/\x00-\x1f]*?)(?:19|20)\d\d-\d\d-\d\d',y['pre'])),lisans=y['lic'],url=y['page'],ad='')
def g(xs,ys):return [(a,c,b,d) for c,d in ys for a,b in xs]
P={'anemon':g([(27,62),(108,125),(153,183),(205,223),(240,262)],[(12,72),(112,172),(214,272)]),
'bej':g([(45,78),(132,165),(222,255)],[(12,38)])+g([(38,75),(222,252)],[(62,88)])+g([(35,67),(115,128),(160,194),(222,247)],[(115,147),(175,207),(238,268)]),
'gri':[(130,30,200,60),(140,97,205,128),(145,172,215,205),(150,250,218,290)],
'cumba':g([(15,40),(100,132),(162,185),(210,238),(258,275)],[(8,55)])+[(42,98,130,172),(190,100,272,175),(8,115,30,180),(158,115,180,180)]+g([(12,35),(58,80),(108,155),(192,214),(238,260)],[(252,288)]),
'sari_harap':g([(22,45),(60,80),(95,115),(250,275)],[(35,80)])+g([(22,45),(58,80),(97,115),(180,200),(208,230),(235,250),(260,280)],[(118,165)])+g([(50,75),(92,115),(138,165),(185,228),(235,252),(262,282)],[(220,275)]),
'eski_balkon':[(10,85,88,205),(155,90,230,205)],'kemer_z':[(130,60,280,290),(0,60,75,280)],'cinili_z':[],'leylak_z':[],'kule':[],
'kose_tas':[(72,40,132,115),(182,38,245,110),(75,195,130,275),(190,198,248,275)],'leylak':[(64,64,132,132),(190,57,248,128),(78,195,142,255),(207,195,273,258)],
'harap':[(12,30,55,85),(185,32,222,100),(10,130,55,195),(182,132,222,198),(10,222,50,270),(175,225,225,268)],
'krem_neo':[(30,55,50,125),(135,30,162,105),(218,28,248,105),(20,190,47,270),(128,178,155,258),(217,175,245,255)],'krem_sade':[(58,45,92,210),(203,65,230,215)],
'pembe':[(35,12,72,40),(183,30,228,60),(22,85,55,118),(10,165,45,205)],'nordstern':g([(15,35),(62,85),(140,165),(198,220),(255,280)],[(40,100)])+g([(5,45),(55,95),(130,165),(190,225),(245,282)],[(175,255)]),
'terra':[(92,25,205,55),(88,95,205,125),(108,170,205,215),(95,250,200,290)],'ziraat':g([(60,85),(115,140),(172,195),(228,250)],[(25,70),(110,160),(205,275)]),
'beton':g([(17,75),(111,168),(204,263)],[(12,60),(90,138),(168,215),(248,292)]),'turuncu':g([(48,85),(100,130),(148,178),(195,222),(243,270)],[(20,55),(95,135),(170,212)]),
'gri_ofis':g([(5,60),(90,150),(162,220),(237,292)],[(22,65)]),'krem_ofis':g([(20,120),(160,258)],[(35,72),(130,172),(225,265)]),'nettie':g([(25,75),(90,145),(165,215),(230,280)],[(15,40),(65,90),(113,138),(162,188),(212,237)]),
'dar_beyaz':[(75,38,195,70),(65,105,205,140),(65,168,208,210),(68,238,208,278)],'cam':g([(0,42),(62,100),(110,145),(152,185),(190,222)],[(8,35),(58,85),(108,135),(158,185),(208,235)]),
'sari_balkon':[(22,10,268,50),(30,105,265,148),(28,195,265,240)],'beyaz_kemer':g([(15,42),(68,102),(126,160),(185,215),(248,272)],[(20,55),(88,135),(162,205),(235,278)]),
'liman':g([(15,30),(52,70),(100,118),(148,163),(180,198),(220,236),(258,275)],[(20,85),(118,180),(222,290)]),
'mansart':g([(15,110),(160,182),(205,232),(248,268)],[(15,58)])+g([(20,42),(57,80),(95,118),(170,191),(214,234),(259,281)],[(88,138),(168,212)]),
'arap':[(60,135,78,180),(130,118,150,172),(212,105,238,160),(55,235,78,290),(125,235,155,290),(212,232,245,290)],'minerva':[(85,20,205,75),(85,145,210,200)],'nus_on':[(8,52,46,142),(82,56,118,140),(0,205,50,292),(77,200,124,280)],'kap':[(42,64,102,102),(140,60,198,98),(82,232,175,296),(228,230,296,290)],'cesme':[],'dere':[(20,180,78,285),(182,212,250,295)]}
L=[];M=[]
for ad,ph,q,nf,W,t in F:
    if ad not in C or not os.path.exists(f'fac/{ad}.txt'):continue
    im=rect(ad,q).astype(np.float32);
    if ad=='cam': im[338:512,460:700]=im[169:343,460:700]
    v,u=C[ad];x0,x1=int(min(a for a,_ in u)*1024),int(max(b for _,b in u)*1024);y0,y1=int(v[0]*1024),int(v[-1]*1024)
    r=im[y0:y1,x0:x1];lab=cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_BGR2LAB).astype(np.float32);l=lab[y0:y1,x0:x1]
    # duvar rengi: parlaklık histogramının üst yarısındaki tepe
    h=np.histogram(l[...,0],64,(0,256))[0].astype(float);h=np.convolve(h,[1,2,3,2,1],'same');med=np.median(l[...,0]);c=(np.arange(64)+.5)*4;h[c<med*.8]*=.25;wl=c[h.argmax()]
    sel=abs(l[...,0]-wl)<14;wall=np.median(r[sel],0)
    # pozlama: duvarı gerçek renginde bırak, yalnız parlaklığı ortak ışığa getir
    lin=lambda a:np.power(np.clip(a,0,255)/255,2.2);yw=float(lin(wall)@[.0722,.7152,.2126]);tgt=np.clip(yw,.2,.62)if ad not in('nettie','kule','arap','kap')else np.clip(yw,.1,.4)
    gain=np.clip(tgt/yw,.8,1.7);out=np.power(np.clip(lin(im)*gain,0,1),1/2.2)*255;wc=np.power(np.clip(lin(wall)*gain,0,1),1/2.2)*255
    m=np.zeros((1024,1024),np.uint8);k=1024/298
    for a,b,c,d in P[ad]:cv2.rectangle(m,(int(a*k),int(b*k)),(int(c*k),int(d*k)),255,-1)
    fr=(lab[...,0]>wl+18).astype(np.uint8)*255  # açık renk doğrama camdan ayrılır
    if wl<215:m=np.where(cv2.morphologyEx(fr,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))*(np.hypot(lab[...,1]-128,lab[...,2]-128)<14)>0,m*.35,m).astype(np.uint8)
    m=cv2.GaussianBlur(m,(0,0),1.4)
    if ad=='kule': # aynalayarak dikişsiz
        h2=cv2.resize(out,(512,512),interpolation=cv2.INTER_AREA);out=np.block([[[h2],[h2[:,::-1]]],[[h2[::-1]],[h2[::-1,::-1]]]]) if 0 else np.vstack([np.hstack([h2,h2[:,::-1]]),np.hstack([h2[::-1],h2[::-1,::-1]])])
    i=len(L);cv2.imwrite(f'{OUT}{i}.webp',out.astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86]);cv2.imwrite(f'{OUT}{i}m.webp',cv2.resize(m,(512,512),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,70])
    L.append(dict(ad=ad,w=W,v=v,u=u,t=t,c=[int(x) for x in wc[::-1]],tek=int(ad in('arap','kap')),yok=int(ad in NOREUSE),k=cred(ph)));M.append((out,m))
ix={l['ad']:i for i,l in enumerate(L)};json.dump(dict(n=len(L),layers=L,own={k:ix[v] for k,v in OWN.items() if v in ix}),open(OUT+'../facades.json','w'),ensure_ascii=False)
T=200;o=np.zeros((-(-len(L)//9)*T*2,9*T,3),np.uint8)
for i,(a,m) in enumerate(M):
    y,x=i//9*T*2,i%9*T;b=cv2.resize(a.astype(np.uint8),(T-2,T-2),interpolation=cv2.INTER_AREA);o[y:y+T-2,x:x+T-2]=b;b=b//2;b[...,2]=np.maximum(b[...,2],cv2.resize(m,(T-2,T-2)));o[y+T:y+2*T-2,x:x+T-2]=b;cv2.rectangle(o,(x,y),(x+16,y+16),L[i]['c'][::-1],-1)
cv2.imwrite('work/pk.png',o);print(len(L),[(l['ad'],l['c']) for l in L]);os.system(f'du -sh {OUT}');[print(l['ad'],l['k']) for l in L[:40:6]]
