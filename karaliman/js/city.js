// Karaliman şehri: yol ızgarası, ilçeler, binalar, zemin, deniz, sokak eşyaları
import { THREE, G, GeoB, Solid, NOISE, rng, lin, clamp, V, dist2, lerp, smooth } from './util.js';
import { scene, U, noReflect, lampLights, post, camera, ufak } from './render.js';
import { uKep } from './hafiza.js';
import { rooms, salon, banka, atolye } from './mekan.js';
import { dukBlok, dukkanYap, DW } from './dukkan.js';
import { geos, dress, buildLife } from './sokak.js';
import { bina, depo, villa, kosk, silme, cerceve, kirma, parca, binaBitir, binaGuncelle } from './bina.js';

export const XS = [-478, -392, -300, -214, -130, -42, 42, 130, 214, 300, 392, 478];
export const ZS = [-350, -264, -176, -90, -4, 82, 168, 250, 330];
export const hwX = i => i === 5 ? 11 : 8, hwZ = j => j === 4 || j === 8 ? 11 : 8;
export const DIST = {
  rihtim: { ad: 'Rıhtım', renk: '#3f8f9b' }, dumanli: { ad: 'Dumanlı', renk: '#b5793a' },
  neonluk: { ad: 'Işıklar', renk: '#c23b6b' }, camlitepe: { ad: 'Çamlıtepe', renk: '#5d8a4e' }, eskicarsi: { ad: 'Eski Çarşı', renk: '#c9a34a' },
};
const dOf = (i, j) => j >= 6 && i <= 5 ? 'rihtim' : i <= 2 && j < 6 ? 'dumanli' : i >= 7 && j <= 2 ? 'camlitepe' : i >= 3 && i <= 5 && j <= 2 ? 'eskicarsi' : 'neonluk';
export function districtAt(x, z) { if (z > 341) return 'rihtim'; let i = 0, j = 0; while (i < 10 && x > XS[i + 1]) i++; while (j < 7 && z > ZS[j + 1]) j++; return dOf(i, j); }
export const blocks = [], sites = {}, lamps = [], chimneys = [], places = {}, knocks = [], inLamps = [];

// ---------- Malzemeler ----------
const shopTex = { value: null };
export const cityMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
cityMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uNight: U.uNight, uTime: U.uTime, uWet: U.uWet, uSky: U.uSky, uSkyT: U.uSkyT, uSunC: U.uSunC, uSun: U.uSun, tShop: shopTex, uKep });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 ext;flat varying vec4 vE;flat varying float vKp;varying vec2 vQ;varying vec3 vW;uniform float uKep[88];const float KX[12]=float[12](${XS.map(v => v + '.').join(',')});const float KZ[9]=float[9](${ZS.map(v => v + '.').join(',')});`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvE=ext;vQ=uv;vec4 wq=vec4(position,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec4 vE;flat varying float vKp;varying vec2 vQ;varying vec3 vW;uniform float uNight,uTime,uWet;uniform vec3 uSky,uSkyT,uSunC,uSun;uniform sampler2D tShop;${NOISE}
  // Camda yansıyan gökyüzü ve karşı binaların silueti
  vec3 yansi(vec3 rd,vec3 n,float h,out float fr){vec3 m=normalize(n+vec3(h-.5,(fract(h*7.)-.5)*.6,fract(h*13.)-.5)*.045);fr=.10+.75*pow(1.-max(-dot(rd,m),0.),3.2);vec3 r=reflect(rd,m);float a=atan(r.x,r.z)*9.,b=floor(a);float e=.10+.30*h21(vec2(b,3.))+.05*step(.5,fract(a*2.));
    vec3 s=mix(uSky,uSkyT,smoothstep(0.,.7,r.y))*1.25+uSky*.35*smoothstep(.45,.75,fbm(r.xz/(abs(r.y)+.25)*1.6));vec3 d=uSky*(.20+.16*h21(vec2(b,9.)))*(.8+.35*step(.5,fract(r.y*26.))*step(.5,fract(a*5.)));vec3 c=mix(d,s,smoothstep(e-.012,e+.012,r.y));c+=uSunC*pow(max(dot(r,uSun),0.),240.)*10.*(1.-uNight);return c*(1.-.8*uNight);}
  // Camın ardındaki oda: ışını hayali bir kutuyla kesiştirir
  vec3 oda(vec2 f,vec2 cs,float dep,vec3 T,vec3 N,vec3 rd,float h,float hh,vec3 lc,float shop,float lit){
    vec3 d=vec3(dot(rd,T)/cs.x,rd.y/cs.y,max(-dot(rd,N),.05)/dep),p=vec3(f,0.);vec3 tt=(step(0.,d)-p)/d;tt=max(tt,vec3(0.));tt.z=1./d.z;float t=min(tt.x,min(tt.y,tt.z));vec3 q=p+d*t;
    vec3 wall=mix(vec3(.62,.52,.36),mix(vec3(.36,.46,.40),vec3(.55,.32,.26),step(.5,fract(h*7.))),step(.4,fract(h*3.)));vec3 c;float fall=1.15/(1.+3.*dot(q-vec3(.5,.95,.5),q-vec3(.5,.95,.5)));
    if(t==tt.y){c=d.y>0.?vec3(.75,.70,.6)*(1.+5.*lit*smoothstep(.16,.10,length((q.xz-.5)*vec2(1.,1.)))):vec3(.22,.13,.07)*(.8+.4*step(.5,fract(q.x*7.)));}
    else if(t==tt.z){c=wall*(.88+.12*step(.5,fract(q.x*9.+h)));if(shop>.5){float r=floor(q.y*6.),s=h21(vec2(floor(q.x*22.),r)+h*9.);c=mix(vec3(.16,.09,.05),mix(vec3(.34),vec3(.42,.36,.27)+.26*cos(6.28*(s+vec3(0.,.22,.45))),.8)*(.75+.35*step(.3,fract(q.y*6.)*2.)),step(.16,fract(q.y*6.))*step(fract(q.y*6.),.35+.6*s)*step(.12,fract(q.x*22.)));}
      else{float pic=step(abs(q.x-.3-.4*hh),.11)*step(abs(q.y-.6),.13);c=mix(c,vec3(.12+.5*hh,.22,.25+.4*h)*(.6+.8*vn(q.xy*20.+h*40.)),pic);c=mix(c,vec3(.20,.11,.06),step(q.y,.34)*step(abs(q.x-.72+.4*h),.2));}}
    else c=wall*.85*(q.z<.55&&h>.5&&q.y<.7&&q.z>.25?.55:1.);
    // ortadaki eşya düzlemi: masa, koltuk, bitki, insan gölgesi
    float tm=(.52-p.z)/d.z;if(tm<t){vec2 m=p.xy+d.xy*tm;float o=0.;if(shop>.5){o=step(m.y,.30+.05*step(.5,fract(m.x*5.)))*step(.08,m.x)*step(m.x,.80);}else{o=step(m.y,.27)*step(abs(m.x-.35),.2);}
      float px2=.62+.12*sin(uTime*.12+h*40.);float g=step(.62,fract(h*17.));float man=max(step(length((m-vec2(px2,.60))*vec2(cs.x,cs.y)),.13),step(abs(m.x-px2)*cs.x,.22-.08*step(.5,m.y))*step(m.y,.545))*g*lit;
      c=mix(c,vec3(.10,.06,.04)*(1.+.5*hh),o);c=mix(c,vec3(.035,.03,.035),man);}
    return c*(lc*lit*2.1*fall+(1.-uNight)*vec3(.12,.13,.14)+.004)*(1.-.45*q.z*(1.-lit));}
  
  float bx(vec2 f,vec2 a,vec2 b,vec2 w){vec2 l=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));return l.x*l.y;}
  // Pencere açıklığı; rx>0 ise üstü kemerli
  float acik(vec2 f,float ww,float y0,float y1,float rx,vec2 w){float m=bx(f,vec2(.5-ww,y0),vec2(.5+ww,y1),w);if(rx>0.&&f.y>y1-.143){float e=length(vec2((f.x-.5)/rx,(f.y-y1+.143)/.143))-1.;m*=1.-smoothstep(-w.y*4.,w.y*4.,e);}return m;}
  // Duvar örgüsü: 1 tuğla, 2 kesme taş, 3 ahşap kaplama, 4 cam mozaik
  void orgu(float mt,vec2 q,float sd,inout vec3 col,inout float hB,inout float rg){
    if(mt<1.5){vec2 b=q*vec2(4.3,13.);b.x+=.5*mod(floor(b.y),2.);vec2 a=fract(b),bw=fwidth(b);float s=1.-smoothstep(.16,.5,max(bw.x,bw.y)),j=bx(a,vec2(.03,.08),vec2(.97,.92),bw*.6),t=h21(floor(b)+sd);vec3 br=col*(.66+.62*t);br=mix(br,br*vec3(.55,.5,.55),step(.9,fract(t*7.)));col=mix(col*.97,mix(vec3(.50,.46,.40)*(.8+.3*t),br,j),s);hB=hB*.5+j*s*1.3;}
    else if(mt<2.5){vec2 b=q*vec2(1.15,2.35);b.x+=.5*mod(floor(b.y),2.);vec2 a=fract(b),bw=fwidth(b);float s=1.-smoothstep(.2,.7,max(bw.x,bw.y)),j=bx(a,vec2(.014,.03),vec2(.986,.97),bw*.7),t=h21(floor(b)+sd);col*=mix(1.,(.84+.3*t)*mix(.5,1.,j),s);hB=hB*.7+j*s*.9;}
    else if(mt<3.5){float y=q.y*5.6,i=floor(y),a=fract(y),w=fwidth(y),s=1.-smoothstep(.25,.8,w),t=h21(vec2(i,sd));float jx=q.x/3.1+t,jw=fwidth(jx);float ek=smoothstep(.002,.002+jw,abs(fract(jx)-.5));col*=(.86+.24*t)*mix(1.,mix(.42,1.,smoothstep(.0,.13,a))*(1.04-.16*a)*mix(.6,1.,ek),s);float dm=vn(vec2(q.x*2.4+t*40.,q.y*52.));col*=1.+(dm-.5)*.34*s;col=mix(col,vec3(.24,.20,.16),smoothstep(.62,.8,fbm(q*vec2(.7,3.)+sd))*.5);hB=hB*.4+(1.-a)*s*1.5;}
    else{vec2 b=q*20.,bw=fwidth(b),a=fract(b);float s=1.-smoothstep(.25,.8,max(bw.x,bw.y)),t=h21(floor(b)+sd);col*=mix(1.,(.72+.55*t)*mix(.62,1.,bx(a,vec2(.08),vec2(.92),bw)),s);col*=.93+.14*h21(floor(q/2.));hB=0.;rg=.38;}}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    float ty=floor(vE.x+.5),sd=vE.y,rgh=1.-vE.w*.85;vec3 em=vec3(0.);
    vec2 fw=max(fwidth(vQ),vec2(1e-4)),c=floor(vQ),f=fract(vQ),w=fw*.7;float far=smoothstep(.22,.7,max(fw.x,fw.y));
    vec3 dPx=dFdx(vW),dPy=dFdy(vW),Ng0=normalize(cross(dPx,dPy)),Ng=max(abs(Ng0.x),max(abs(Ng0.y),abs(Ng0.z)))>.97?floor(Ng0+.5):Ng0,Rv=normalize(vW-cameraPosition),Tg=normalize(vec3(Ng.z,0.,-Ng.x)+1e-5);float cd=distance(vW,cameraPosition),nr=1.-smoothstep(35.,75.,cd);float hB=0.;
    float gr=fbm(vW.xz*.35+vW.y*.6)*.5+vn(vec2(vW.x+vW.z,vW.y*.12)*2.2)*.3;
    float mt=0.,sdl=sd;if(ty==1.||ty==2.||ty==12.){mt=floor(sd/64.);sdl=sd-mt*64.;}
    if(ty!=5.&&ty!=6.){diffuseColor.rgb*=.72+gr*.5;if(cd<70.){vec2 su=abs(Ng.y)>.6?vW.xz:vec2(dot(vW,Tg),vW.y);float k=1.-smoothstep(25.,70.,cd);float fn=vn(su*9.)*.5+vn(su*31.)*.3+vn(su*90.)*.2*step(cd,18.);diffuseColor.rgb*=1.+(fn-.5)*.26*k;hB=fn;if((ty<2.5||ty==12.)&&abs(Ng.y)<.5){float st=smoothstep(.5,.85,vn(vec2(su.x*3.1,su.y*.18+sdl)))*(ty==1.||ty==2.?smoothstep(.2,.9,fract(vQ.y)):.6);diffuseColor.rgb*=1.-.28*st*k;if(mt<.5){float pl=smoothstep(.70,.74,fbm(su*.33+sdl));vec2 bk=su*vec2(4.,12.);bk.x+=.5*mod(floor(bk.y),2.);vec2 bf=fract(bk);float mo=step(.06,bf.x)*step(.12,bf.y);vec3 br=vec3(.30,.13,.08)*(.7+.6*h21(floor(bk)))*mix(.5,1.,mo);diffuseColor.rgb=mix(diffuseColor.rgb,br,pl*k*step(.55,fract(sdl*2.7)));hB-=pl*.5*(1.+.4*mo);}}}
      if(mt>.5&&abs(Ng.y)<.5)orgu(mt,vec2(dot(vW,Tg),vW.y),sdl,diffuseColor.rgb,hB,rgh);}
    if(ty==1.){ // pencereler: kasası duvara gömülü, camın ardında oda
      float ws=floor(vE.w+.001),cwm=fract(vE.w)*10.;if(cwm<.5)cwm=3.2;rgh=min(rgh,1.);if(vE.w>0.&&mt!=4.)rgh=.92;
      float h=h21(c+sdl*7.3),hh=h21(c*1.7+sdl*3.1);float ww=.24+.09*fract(sdl*5.7),y0=.24,y1=.80;if(ws==2.)y0=.03;else if(ws==3.)ww=.40;else if(ws==4.)ww=.30;else if(ws==5.){ww=.13;y0=.48;}
      float rx=ws==1.?ww:0.;float o=acik(f,ww,y0,y1,rx,w);
      vec3 dl=vec3(dot(Rv,Tg)/cwm,Rv.y/3.15,max(-dot(Rv,Ng),.07));float dep=.24*nr;vec2 g2=f+dl.xy/dl.z*dep;
      float ic=acik(g2,ww,y0,y1,rx,w),yuz=o*(1.-ic);
      float g=acik(g2,ww-.07/cwm,y0+.026,y1-.026,max(rx-.07/cwm,0.),w);
      float cok=ws==3.?abs(fract((g2.x-.5+ww)/(ww*2.)*3.+.5)-.5)*ww*.667:abs(g2.x-.5);g*=1.-(1.-smoothstep(.026/cwm*1.6,.026/cwm*1.6+w.x,cok));g*=1.-(1.-smoothstep(.011,.011+w.y,abs(g2.y-(y1-.17))));if(ws==2.)g*=smoothstep(.20,.20+w.y,g2.y);
      vec3 fr=mix(vec3(.75,.72,.66),mix(vec3(.17,.12,.09),vec3(.16,.26,.21),step(.8,fract(sdl*3.3))),step(.5,fract(sdl*3.3)));
      float lit=step(h,vE.z)*uNight;float cur=step(.45,hh)*smoothstep(.0,.05,abs(g2.x-.5)-ww*(.25+.6*hh));
      vec3 lc=mix(vec3(1.,.62,.26),mix(vec3(.95,.78,.5),vec3(.35,.55,1.),step(.93,hh)),step(.6,hh));
      if(hh>.93)lc*=.7+.3*sin(uTime*(5.+h*9.)+sin(uTime*13.));
      diffuseColor.rgb*=1.-.35*bx(f,vec2(.5-ww-.03,y0-.14),vec2(.5+ww+.03,y0-.02),w)*(.5+hh*.5)*step(.2,y0);
      vec3 dv=diffuseColor.rgb;float so=acik(f,ww+.13/cwm,y0-.02,y1+.045,rx>0.?rx+.13/cwm:0.,w);dv=mix(dv,mix(dv,vec3(.62,.57,.48),mt==1.?.7:.4),so*(1.-far)*(1.-.0));
      float gn=1.;vec3 sl=vec3(dot(uSun,Tg)/cwm,uSun.y/3.15,dot(uSun,Ng));if(sl.z>.03&&nr>0.)gn=mix(1.,mix(.5,1.,acik(g2+sl.xy/sl.z*dep,ww,y0,y1,rx,vec2(.012))),nr);
      vec3 rev=dv*(g2.y>y1-.01&&abs(g2.x-.5)<ww?.38:g2.y<y0?1.05:.66);
      vec3 gl=mix(vec3(.035,.045,.055),vec3(.30,.27,.22)*(.5+hh),cur*.6);
      vec3 b=mix(dv,rev,yuz);b=mix(b,fr*gn,ic*o);b=mix(b,gl*gn,g*o);g*=o;float fg=ww*2.*(y1-y0);
      vec3 bc=b;diffuseColor.rgb=mix(b,mix(diffuseColor.rgb,vec3(.05),fg),far);rgh=mix(rgh,.1,g*(1.-far));if(o>.5)hB=0.;
      em=lc*lit*g*(.55+.8*f.y)*(1.-cur*.55)*1.5;if(nr>0.&&g>.1){vec3 rm=oda(clamp((g2-vec2(.5-ww,y0))/vec2(ww*2.,y1-y0),0.,1.),vec2(2.6,2.3),3.6,Tg,Ng,Rv,h,hh,lc,0.,lit);float cu=cur*.82;em=mix(em,rm*g*(1.-cu)+lc*lit*g*cu*(.35+.25*f.y)*(.75+.25*sin(g2.x*90.)),nr);diffuseColor.rgb=mix(diffuseColor.rgb,mix(bc,mix(vec3(.02),vec3(.34,.30,.24)*(.5+hh)*(.8+.2*sin(g2.x*90.))*gn,cu),g),nr);}em=mix(em,lc*fg*1.0*lit,far);{float fr;vec3 yr=yansi(Rv,Ng,h,fr);em+=yr*fr*mix(g*(1.-.55*cur),fg*.8,far);}
    }else if(ty==2.){ // dükkân vitrini
      float h=h21(c+sd*3.7),hh=h21(c+sd*9.1);float dr=step(.62,h)*step(.7,f.x);
      float g=bx(f,vec2(.06,.12-.1*dr),vec2(.94,.68),w);g*=1.-(1.-smoothstep(.012,.012+w.x,abs(f.x-.68)));
      vec3 aw=.5+.5*cos(6.28*(hh+vec3(0.,.33,.6)));aw=mix(vec3(dot(aw,vec3(.33))),aw,.55)*.42;
      float band=bx(f,vec2(.02,.72),vec2(.98,.93),w);
      vec3 b=mix(diffuseColor.rgb*.8,aw,band);b=mix(b,vec3(.03,.035,.04),g);diffuseColor.rgb=b;rgh=mix(rgh,.08,g);hB*=1.-max(band,bx(f,vec2(.05,.02),vec2(.95,.70),w));
      float sh=step(.30+.7*vKp,h);float shelf=.55+.45*step(.35,fract(f.y*7.))*vn(vec2(f.x*26.+h*50.,floor(f.y*7.)*3.));
      vec3 lc=mix(vec3(1.,.72,.38),vec3(.75,.95,1.),step(.75,hh));
      em=lc*g*sh*uNight*shelf*(1.1+1.0*f.y)*.95;if(nr>0.&&g>.1){em=mix(em,oda(vec2((f.x-.06)/.88,clamp((f.y-.1)/.6,0.,1.)),vec2(3.8,2.6),4.5,Tg,Ng,Rv,h,hh,lc,1.,sh*uNight)*g*1.15,nr);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.015),g*nr*.8);}em+=band*aw*uNight*sh*.55;{float fr;vec3 yr=yansi(Rv,Ng,h,fr);em+=yr*fr*g*step(.5,sh)*.9;}if(band>.01){vec2 bq=vec2((f.x-.02)/.96,(f.y-.72)/.21),ix=vec2(floor(fract(hh*37.)*2.),floor(fract(hh*91.)*16.));vec2 tu=(ix+vec2(clamp(bq.x,.01,.99),clamp(bq.y,.02,.98)))/vec2(2.,16.);vec4 tx=textureGrad(tShop,tu,dFdx(vQ)*vec2(.52,.30),dFdy(vQ)*vec2(.52,.30));vec3 yc=mix(vec3(.80,.70,.48),vec3(.07,.05,.04),step(.27,dot(aw,vec3(.4,.5,.1))));diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.6*tx.g),yc,tx.r*band);em+=yc*tx.r*band*uNight*sh*.9;}
      if(sh<.5&&g>.2){diffuseColor.rgb=vec3(.23,.24,.25)*(.7+.3*smoothstep(.3,.5,abs(fract(f.y*22.)-.5)));rgh=.6;em*=0.;}
    }else if(ty==3.){float r=abs(fract(vQ.x*2.2)-.5);diffuseColor.rgb*=.72+.5*smoothstep(.1,.4,r);float ru=smoothstep(.52,.75,fbm(vQ*vec2(.7,.25)+sd));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.085,.04),ru*.75);rgh=.62;
    }else if(ty==4.){vec2 b=vQ*vec2(3.2,9.);b.x+=.5*mod(floor(b.y),2.);vec2 q=fract(b),bw=fwidth(b);float m=bx(q,vec2(.04,.08),vec2(.96,.92),bw);m=mix(m,.85,smoothstep(.3,.8,max(bw.x,bw.y)));diffuseColor.rgb*=mix(.55,.85+.35*h21(floor(b)+sd),m);
    }else if(ty==5.){em=diffuseColor.rgb*vE.z*(.12+uNight);
    }else if(ty==6.){float fl=step(.06,vn(vec2(uTime*7.,sd*31.)))*(.9+.1*sin(uTime*60.));em=diffuseColor.rgb*vE.z*(.10+uNight)*fl;
    }else if(ty==7.){vec2 g2=vQ*vec2(5.,4.);vec2 q=fract(g2),qw=fwidth(g2);float a=bx(f,vec2(.10,.28),vec2(.90,.86),w);float p=a*bx(q,vec2(.06),vec2(.94),qw);
      float h=h21(floor(g2)+sd*5.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.08,.08)*(.6+h),p);rgh=mix(rgh,.2,p);em=vec3(1.,.66,.3)*p*uNight*step(h21(c+sd),vE.z)*(.4+.5*h);
    }else if(ty==8.){vec2 q=abs(Ng.y)>.5?vW.xz:vec2(dot(vW,Tg),vW.y);vec2 g8=q/1.1,a8=fract(g8),i8=floor(g8);float ck=mod(i8.x+i8.y,2.);float ve=abs(fbm(q*1.7+h21(i8)*9.)-.5);diffuseColor.rgb*=mix(1.,.36,ck);diffuseColor.rgb*=1.-.4*(1.-smoothstep(0.,.05,ve));diffuseColor.rgb*=mix(.6,1.,bx(a8,vec2(.008),vec2(.992),fwidth(g8)));hB=0.;rgh=.22;
    }else if(ty==9.){vec2 q=abs(Ng.y)>.5?vW.xz:vec2(dot(vW,Tg),vW.y);float i9=floor(q.y/.16),o9=h21(vec2(i9,3.));vec2 b9=vec2(q.x/1.9+o9,q.y/.16),a9=fract(b9);float t9=h21(floor(b9));diffuseColor.rgb*=(.72+.5*t9)*(.82+.36*vn(vec2(q.x*3.+t9*50.,q.y*70.)));diffuseColor.rgb*=mix(.45,1.,bx(a9,vec2(.004,.04),vec2(.996,.96),fwidth(b9)));hB*=.3;
    }else if(ty==10.){vec2 q=vec2(dot(vW,Tg),vW.y);float dd=step(vW.y,1.25);vec2 g10=q*vec2(1.6,1.1);g10.x+=.5*mod(floor(g10.y),2.);vec2 a10=fract(g10)-.5;float m10=smoothstep(.02,0.,abs(length(a10*vec2(1.,.8))-.3))+smoothstep(.02,0.,abs(abs(a10.x)+abs(a10.y)*.6-.16));diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.55*m10),vec3(.16,.075,.04)*(.7+.5*vn(vec2(q.x*30.,q.y*3.)))*mix(.55,1.,step(.05,fract(q.x*.9))),dd);if(abs(vW.y-1.27)<.05)diffuseColor.rgb=vec3(.42,.27,.09);hB*=.3;
    }else if(ty==11.){em=diffuseColor.rgb*vE.z*.8;
    }else if(ty==13.){ // alaturka kiremit
      vec2 q=vQ*vec2(4.4,2.9),qw=fwidth(q);float sy=1.-smoothstep(.35,1.1,max(qw.x,qw.y));float rw=floor(q.y);vec2 a=vec2(fract(q.x),fract(q.y));float t=h21(vec2(floor(q.x),rw));float yv=sin(a.x*6.283);float et=smoothstep(.0,.16,a.y);
      vec3 kc=diffuseColor.rgb*(.62+.72*t);kc=mix(kc,vec3(.16,.17,.09),smoothstep(.55,.8,vn(vQ*1.3+3.))*.45);kc*=mix(1.,(.66+.34*yv)*mix(.42,1.,et)*(1.05-.2*a.y),sy);diffuseColor.rgb=kc;hB=(yv*.5+a.y*-.6)*sy*3.;rgh=.86;
    }else if(ty==14.){vec2 q=vQ*vec2(3.2,4.6);q.x+=.5*mod(floor(q.y),2.);vec2 qw=fwidth(q),a=fract(q);float t=h21(floor(q)),sy=1.-smoothstep(.35,1.1,max(qw.x,qw.y));float j=bx(a,vec2(.03,.05),vec2(.97,.98),qw);diffuseColor.rgb*=(.7+.55*t)*mix(1.,mix(.45,1.,j)*(.8+.25*a.y),sy);hB=(t-a.y*.5)*sy;rgh=.55+.25*t;
    }else if(ty==15.){vec2 q=vW.xz,b5=vec2(q.x/1.05,q.y/7.+.37*floor(q.x/1.05)),a=fract(b5),w5=fwidth(b5);float t=h21(floor(b5));diffuseColor.rgb*=(.82+.3*t)*mix(1.,mix(.55,1.,smoothstep(0.,.05,a.x)),1.-smoothstep(.1,.5,w5.x));float su5=smoothstep(.56,.66,fbm(q*.22+5.));diffuseColor.rgb*=1.-.3*su5;rgh=mix(.95,.55,su5);diffuseColor.rgb+=.03*step(.86,vn(q*26.))*step(cd,30.);
    }
    if(ty==2.)hB*=1.-step(rgh,.3);
    if(vW.y<1.2&&(ty<5.||ty==12.))diffuseColor.rgb*=.78+.18*vW.y;`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(rgh,rgh*.6,uWet*.6);`)
    .replace('#include <normal_fragment_maps>', `if(cd<45.&&hB!=0.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hB)*r1+dFdy(hB)*r2)*.010*(1.-smoothstep(15.,45.,cd)));}`)
    .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=em;`);
};

export const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
groundMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uNight: U.uNight, uTime: U.uTime, uWet: U.uWet, uRain: U.uRain, tRef: U.tRef, uRefM: U.uRefM, uRefOn: U.uRefOn, xs: { value: XS }, zs: { value: ZS } });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 ext;varying float vT;varying vec3 vW;varying vec4 vR;uniform mat4 uRefM;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvT=ext.x;vW=position;vR=uRefM*vec4(position,1.);`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vT;varying vec3 vW;varying vec4 vR;uniform sampler2D tRef;uniform float uNight,uTime,uWet,uRain,uRefOn,xs[12],zs[9];${NOISE}
  float ln(float d,float h){float w=fwidth(d);return 1.-smoothstep(h-w,h+w,abs(d));}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    vec2 P=vW.xz;if(P.y>900.)P-=vec2(40.,1260.);float n1=fbm(P*.12),n2=fbm(P*2.3),n3=vn(P*14.);float rgh=.95,pud=0.,hG=0.,cdG=distance(vW,cameraPosition);float fd=1.-smoothstep(40.,130.,distance(vW,cameraPosition));
    if(vT<.5){
      float dx=1e3,dz=1e3,hx=8.,hz=8.;for(int i=0;i<12;i++){float d=P.x-xs[i];if(abs(d)<abs(dx)){dx=d;hx=i==5?11.:8.;}}for(int j=0;j<9;j++){float d=P.y-zs[j];if(abs(d)<abs(dz)){dz=d;hz=(j==4||j==8)?11.:8.;}}
      vec3 as=vec3(.052,.052,.056)*(.75+.5*n1)*(.8+.4*mix(.5,n3,fd));
      as*=1.-.35*smoothstep(.62,.7,vn(P*.35+9.))*n2; // yamalar
      if(cdG<45.){mat2 R1=mat2(.8,.6,-.6,.8),R2=mat2(.29,.957,-.957,.29);float ag=(vn(R1*P*31.)+vn(R2*P*47.))*.5,a2=(vn(R2*P*83.)+vn(R1*P*127.))*.5;float k=1.-smoothstep(12.,45.,cdG);as*=1.+((ag-.5)*.55+(a2-.5)*.6*step(cdG,16.))*k;as+=vec3(.05,.048,.045)*smoothstep(.80,.93,a2)*step(cdG,14.)*(1.-cdG/14.);hG=ag*.6+a2*.4;}
      float ck=ln(fbm(P*.4)-.5,.004)*step(.45,n1);as*=1.-ck*.5*fd;
      bool iv=abs(dx)<hx,ih=abs(dz)<hz;float m=0.;vec3 mc=vec3(.55,.53,.47);
      if(iv!=ih){float a=iv?dx:dz,b=iv?dz:dx,ha=iv?hx:hz,hb=iv?hz:hx,l=iv?P.y:P.x;float q=abs(b)-hb;
        if(q>6.){float e=ha>10.?ln(abs(a)-.16,.06):ln(a,.07)*step(.45,fract(l/7.));m=max(m,e);if(ha>10.)m=max(m,ln(abs(a)-5.2,.06)*step(.5,fract(l/6.)));}
        m=max(m,ln(q-5.5,.2)*step(.0,a*sign(b)*(iv?-1.:1.))); 
        m=max(m,ln(q-2.7,1.5)*smoothstep(.0,.06,fract(a/1.1)-.45)*smoothstep(0.,.06,.97-fract(a/1.1)));
        float tr=ln(abs(abs(a)-ha*.5)-.8,.35);as*=1.-tr*.16;as*=1.-.4*smoothstep(ha-1.4,ha-.1,abs(a));}
      {float rz=abs(abs(P.y-zs[4])-.72);if(abs(P.x)<484.){as*=1.-.3*ln(P.y-zs[4],1.35);float ra=1.-smoothstep(.035,.035+fwidth(P.y),rz);m*=1.-.0;as=mix(as,vec3(.30,.29,.27),ra*.85);as*=1.-.7*(1.-smoothstep(.02,.03+fwidth(P.y),abs(rz-.075)));}}
      m*=.35+.6*smoothstep(.25,.6,n2);diffuseColor.rgb=mix(as,mc,m*.85);rgh=.88;
      pud=smoothstep(.50,.66,n1*.75+n2*.12+.18*smoothstep(4.,8.,min(abs(dx),abs(dz))));
      float mh=length(vec2(dx-1.8,mod(P.y,47.)-20.));if(iv&&!ih&&mh<.45){diffuseColor.rgb=vec3(.035)*(1.+.6*step(.5,fract(mh*9.)));rgh=.5;}
    }else if(vT<1.5){vec2 q=P/vec2(.9);vec2 w=fwidth(q),f=fract(q);float j=min(min(f.x,f.y),min(1.-f.x,1.-f.y));if(cdG<30.){mat2 R1=mat2(.8,.6,-.6,.8),R2=mat2(.29,.957,-.957,.29);float a2=vn(R1*P*42.)*.6+vn(R2*P*110.)*.4;hG=a2*.7-.8*(1.-smoothstep(0.,.035,j));diffuseColor.rgb*=1.+(a2-.5)*.4*(1.-cdG/30.);float sak=smoothstep(.86,.9,vn(P*1.9+3.));diffuseColor.rgb*=1.-sak*.25;}float g=1.-smoothstep(0.,.03+max(w.x,w.y),j);diffuseColor.rgb*=(.7+.3*n1+.25*h21(floor(q))*fd)*(1.-g*.45*fd);pud=smoothstep(.62,.8,n1+n2*.15)*.7;
    }else if(vT<2.5){diffuseColor.rgb*=.55+.6*n2+.5*mix(.5,vn(P*vec2(22.,31.)),fd);rgh=1.;
    }else if(vT<3.5){vec2 q=P/6.;vec2 f=fract(q);float j=min(min(f.x,f.y),min(1.-f.x,1.-f.y));diffuseColor.rgb*=(.6+.6*n1)*(.8+.3*n2)*(1.-.4*(1.-smoothstep(0.,.012,j))*fd);diffuseColor.rgb*=1.-.22*smoothstep(.55,.8,vn(P*.22+4.));pud=smoothstep(.5,.65,n1+n2*.1);
    }else{vec2 q=P*1.9;q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;float d=max(abs(f.x),abs(f.y));float k=smoothstep(.5,.40,d);if(cdG<40.)hG=smoothstep(.5,.2,d)*2.4+vn(P*40.)*.4;diffuseColor.rgb*=mix(.8,mix(.35,.75+.5*h21(floor(q)),k),fd);pud=smoothstep(.55,.7,n1);}
    float wt=uWet*(.26+.74*pud);if(vT>1.5&&vT<2.5)wt*=.25;diffuseColor.rgb*=1.-wt*.45;`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(rgh,.22,wt);`)
    .replace('#include <normal_fragment_maps>', `if(hG!=0.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hG)*r1+dFdy(hG)*r2)*.009*(1.-smoothstep(8.,28.,cdG))*(1.-pud*uWet));}`)
    .replace('#include <opaque_fragment>', `
    if(uRefOn>.5&&wt>.03){vec3 vd=normalize(cameraPosition-vW);float fr=.05+.95*pow(1.-max(vd.y,0.),4.);
      vec2 rp=(vec2(vn(P*3.+uTime*1.3),vn(P*3.+7.-uTime*1.1))-.5)*(.002+.005*uRain)+(vec2(n3,vn(P*13.+3.))-.5)*.016*(1.-pud*.92);
      vec2 ru=vR.xy/vR.w+rp;float bl=.004+.02*(1.-pud);vec3 rc=vec3(0.);for(int i=-2;i<=2;i++)rc+=texture2D(tRef,clamp(ru+vec2(0.,float(i)*bl),.002,.998)).rgb;rc=min(rc*.2,vec3(6.));
      outgoingLight=mix(outgoingLight,rc,clamp(wt*fr*(.45+.7*pud),0.,.85));}
    #include <opaque_fragment>`);
};

const seaMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uNight: U.uNight, tRef: U.tRef, uRefM: U.uRefM, uRefOn: U.uRefOn, sunD: U.uSun, sunC: U.uSunC, sky: U.uSky, sea: U.uSea },
  vertexShader: `varying vec3 w;varying vec4 r;uniform mat4 uRefM;void main(){w=(modelMatrix*vec4(position,1.)).xyz;r=uRefM*vec4(w,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: `varying vec3 w;varying vec4 r;uniform float uTime,uNight,uRefOn;uniform sampler2D tRef;uniform vec3 sunD,sunC,sky;uniform vec2 sea;${NOISE}
  float H(vec2 p){p+=sea;return vn(p*.16+uTime*.25)*1.2+vn(p*.45-uTime*.4)*.5+vn(p*1.3+uTime*.7)*.16;}
  void main(){vec2 p=w.xz;float e=.35;float h=H(p);vec3 n=normalize(vec3(h-H(p+vec2(e,0.)),e*2.2,h-H(p+vec2(0.,e))));vec3 v=normalize(cameraPosition-w);float d=distance(cameraPosition,w);n=normalize(mix(n,vec3(0,1,0),smoothstep(30.,500.,d)*.8));
  float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);vec3 deep=mix(vec3(.012,.07,.085),vec3(.002,.007,.012),uNight);vec3 rf=sky*(uNight>.5?.8:.9);
  if(uRefOn>.5){vec3 q=texture2D(tRef,clamp(r.xy/r.w+n.xz*vec2(.06,.12),.002,.998)).rgb;rf=min(q,vec3(8.));}
  vec3 c=mix(deep,rf,f);c+=sunC*pow(max(dot(reflect(-v,n),sunD),0.),mix(220.,90.,uNight))*mix(5.,.8,uNight);
  c+=vec3(.5,.55,.55)*smoothstep(.72,.95,vn((p+sea)*.7+uTime*.3)*h*.75)*.12*(1.-uNight*.8);
  gl_FragColor=vec4(mix(sky*.92,c,exp(-pow(d*.0021,2.))),1.);}`,
});

// Kameranın çevresinde sıklaşan, dalgaya göre yükselen deniz yüzeyi (yükseklik ada.js dalga() ile aynı)
const denizAgi = () => { const A = 84, N = 46, p = [0, 0, 0], ix = []; for (let i = 1; i <= N; i++) { const r = i < 24 ? i * 2.6 : 62.4 * Math.pow(1.163, i - 24); for (let j = 0; j < A; j++) { const a = (j + (i & 1) * .5) / A * 6.28319; p.push(Math.sin(a) * r, 0, Math.cos(a) * r); } } for (let j = 0; j < A; j++) ix.push(0, 1 + j, 1 + (j + 1) % A); for (let i = 0; i < N - 1; i++) for (let j = 0; j < A; j++) { const a = 1 + i * A + j, b = 1 + i * A + (j + 1) % A, c = a + A, d = b + A; ix.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
export const uFir = { value: 0 }; const dalgaMat = () => { const m = new THREE.ShaderMaterial({ uniforms: { ...seaMat.uniforms, uRain: U.uRain, uFir }, vertexShader: '', fragmentShader: seaMat.fragmentShader, side: THREE.DoubleSide }); m.vertexShader = `varying vec3 w;varying vec4 r;uniform mat4 uRefM;uniform float uTime,uRain,uFir;void main(){vec2 c=floor(cameraPosition.xz/2.)*2.;vec2 p=position.xz+c;p.y=clamp(p.y,352.,1900.);p.x=clamp(p.x,-1700.,1700.);float d=distance(p,cameraPosition.xz),f=smoothstep(230.,110.,d);float h=(sin(p.x*.11+uTime*1.1)*.13+sin(p.y*.17-uTime*1.35+p.x*.05)*.11)*(1.+uRain*1.1)+uFir*(sin(p.x*.09+p.y*.13-uTime*1.2)*.7+sin(p.y*.21-p.x*.07+uTime*1.7)*.3);w=vec3(p.x,-1.5+h*f*smoothstep(352.,366.,p.y),p.y);r=uRefM*vec4(w.x,-1.5,w.z,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`; m.fragmentShader = m.fragmentShader.replace('uniform vec2 sea;', 'uniform vec2 sea;uniform float uFir;').replace('vec3 n=normalize(vec3(h-H(p+vec2(e,0.)),e*2.2,h-H(p+vec2(0.,e))));', 'vec3 n=normalize(vec3(h-H(p+vec2(e,0.)),e*2.2,h-H(p+vec2(0.,e))));vec3 gn=normalize(cross(dFdy(w),dFdx(w)));gn*=sign(gn.y);n=normalize(n+vec3(gn.x,0.,gn.z)*1.2);').replace('gl_FragColor', 'c+=vec3(.6,.66,.66)*uFir*smoothstep(.55,.95,vn(p*vec2(.35,.9)+uTime*.5)*(.6+.5*smoothstep(-1.5,-.7,w.y)))*.55*(1.-uNight*.75);gl_FragColor'); return m; };

// Dükkân bantlarındaki elle boyanmış yazılar (kırmızı: harf, yeşil: gölge ve çerçeve)
const SHOP = ['BAKKAL NURİ', 'MANAV', 'KASAP HALİL', 'TERZİ AGOP', 'ECZANE', 'KIRTASİYE', 'BERBER SAİM', 'SAATÇİ', 'TUHAFİYE', 'KURU KAHVECİ', 'LOKANTA', 'MUHALLEBİCİ', 'PLAK EVİ', 'FOTO İPEK', 'KUNDURACI', 'NALBUR', 'ÇİÇEKÇİ', 'SAHAF', 'TERLİKÇİ', 'KURU TEMİZLEME', 'ELEKTRİKÇİ', 'RADYO TAMİRİ', 'ŞEKERCİ', 'FIRIN', 'TURŞUCU', 'BALIKÇI', 'ZÜCCACİYE', 'HALICI', 'OYUNCAKÇI', 'PİYANGO', 'YORGANCI', 'ANAHTARCI'];
const TK = () => G.tel ? 1 : 2; // yazı dokusu: bilgisayarda iki kat keskin
function shopAtlas() { const c = document.createElement('canvas'); c.width = 1024 * TK(); c.height = 2048 * TK(); const x = c.getContext('2d'); x.scale(TK(), TK()); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 2048); x.textAlign = 'center'; x.textBaseline = 'middle'; SHOP.forEach((t, i) => { const X = (i % 2) * 512, Y = (15 - (i >> 1)) * 128, ff = ['Shrikhand', 'Anton', 'Barlow Condensed'][i % 3]; let fs = 74; const set = () => x.font = `${i % 3 === 2 ? 700 : 400} ${fs}px "${ff}",Impact,sans-serif`; set(); while (x.measureText(t).width > 440) { fs--; set(); } x.strokeStyle = '#0f0'; x.lineWidth = 4; x.strokeRect(X + 12, Y + 12, 488, 104); x.fillStyle = '#0f0'; x.fillText(t, X + 260, Y + 71); x.globalCompositeOperation = 'lighter'; x.fillStyle = '#f00'; x.fillText(t, X + 256, Y + 66); x.globalCompositeOperation = 'source-over'; }); const t = new THREE.CanvasTexture(c); t.anisotropy = G.tel ? 4 : 16; return t; }
// ---------- Tabela atlası ----------
const SIGNS = ['YAKAMOZ', 'OTEL', 'SİNEMA', 'LOKANTA', 'ECZANE', 'KIRAATHANE', 'BERBER', 'PLAKÇI', 'MEYHANE', 'TERZİ', 'BİLARDO', 'PASTANE', 'FOTO İPEK', 'KUYUMCU', 'OTO TAMİR', 'BÜFE',
  'MAVİ AY BAR', 'TİYATRO', 'SAATÇİ', 'SAHAF', 'HAMAM', 'GECE KULÜBÜ', 'BALIKÇI', 'KARALİMAN POSTASI', 'NAKLİYAT', 'DEPO 7', 'LİMAN İŞLETMESİ', 'HAGOP USTA', 'KARAKOL', 'HASTANE', 'DEMİR DÖKÜM', 'İKTİSAT BANKASI'];
const SC = ['#ff3d6e', '#38e0ff', '#ffb52e', '#ff6a3d', '#42ff9a', '#ffd98a', '#ff4a4a', '#c56bff'];
function signAtlas() {
  const c = document.createElement('canvas'); c.width = 1024 * TK(); c.height = 2048 * TK(); const x = c.getContext('2d'); x.scale(TK(), TK()); x.fillStyle = '#050507'; x.fillRect(0, 0, 1024, 2048);
  SIGNS.forEach((t, i) => {
    const X = (i % 2) * 512, Y = (i >> 1) * 128, col = SC[(i * 5 + (i >> 2)) % 8]; x.save(); x.beginPath(); x.rect(X, Y, 512, 128); x.clip();
    const pl = i >= 23; x.fillStyle = pl ? ['#23303a', '#3a1f1a', '#1d2f27'][i % 3] : '#0b0a10'; x.fillRect(X, Y, 512, 128);
    x.strokeStyle = pl ? '#d8c9a0' : col; x.lineWidth = 5; if (!pl) { x.shadowColor = col; x.shadowBlur = 16 * TK(); } x.strokeRect(X + 12, Y + 12, 488, 104);
    let fs = 72; const ff = i % 3 === 1 || pl ? 'Anton' : 'Shrikhand'; x.font = `400 ${fs}px ${ff},Impact,sans-serif`; while (x.measureText(t).width > 430) x.font = `400 ${--fs}px ${ff},Impact,sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = pl ? '#eadfbd' : col; x.fillText(t, X + 256, Y + 68); if (!pl) { x.shadowBlur = 5 * TK(); x.fillStyle = '#fff6ea'; x.globalAlpha = .55; x.fillText(t, X + 256, Y + 68); } x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = G.tel ? 4 : 16; return t;
}
let signMat; sign.mat = () => signMat;
function makeSignMat() {
  signMat = new THREE.MeshBasicMaterial({ map: signAtlas() });
  signMat.onBeforeCompile = s => { Object.assign(s.uniforms, { uNight: U.uNight, uTime: U.uTime }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ext;flat varying vec4 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=ext;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec4 vE;uniform float uNight,uTime;${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>\nfloat fl=vE.x>.5?step(.12,vn(vec2(uTime*6.,vE.y*37.))):1.;diffuseColor.rgb*=mix(.55,3.4*vE.z,uNight)*fl;`); };
}
// a noktasından u (genişlik) ve yukarı yönde çift yüzlü tabela
export function sign(b, idx, x, y, z, w, h, face, vert, flick, k = 1) {
  const u0 = (idx % 2) * .5 + .008, v1 = 1 - (idx >> 1) / 16 - .004, u1 = u0 + .484, v0 = v1 - .0545, W = lin(0xffffff), e = [flick ? 1 : 0, (x * 7 + z) % 13, k, 0];
  const uv = vert ? [[u1, v1], [u1, v0], [u0, v0], [u0, v1]].map((_, i) => [[u1, v1], [u1, v0], [u0, v0], [u0, v1]][i]) : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const d = { s: [1, 0], n: [-1, 0], e: [0, -1], w: [0, 1] }[face], hx = d[0] * w / 2, hz = d[1] * w / 2;
  b.quad([x - hx, y, z - hz], [x + hx, y, z + hz], [x + hx, y + h, z + hz], [x - hx, y + h, z - hz], W, e, uv);
}

// ---------- Bina üreticileri ----------
const WALL = [0xc9b48c, 0xb98d5c, 0xb87b62, 0x9aa08a, 0xa7a093, 0xc6a873, 0x8f8878, 0xa86f52, 0xb5a68f, 0x7f8c8c, 0xc7b9a0, 0x93705a].map(lin);
const roofC = lin(0x4a4640), dark = lin(0x1a1b1e), conc = lin(0x8b877d), wood = lin(0x5b3d26), steel = lin(0x5a6066), rust = lin(0x6e3b22), tile = lin(0x8a3f28), iron = lin(0x26282b);
function gable(b, x0, x1, z0, z1, y, h, col, axis = 'x', ov = .5, wall = col) {
  x0 -= ov; x1 += ov; z0 -= ov; z1 += ov; const e = [0, 1, 0, 0];
  if (axis === 'x') { const m = (z0 + z1) / 2; b.quad([x0, y, z1], [x1, y, z1], [x1, y + h, m], [x0, y + h, m], col, e); b.quad([x1, y, z0], [x0, y, z0], [x0, y + h, m], [x1, y + h, m], col, e); b.tri([x1, y, z1], [x1, y, z0], [x1, y + h, m], wall, e); b.tri([x0, y, z0], [x0, y, z1], [x0, y + h, m], wall, e); }
  else { const m = (x0 + x1) / 2; b.quad([x1, y, z1], [x1, y, z0], [m, y + h, z0], [m, y + h, z1], col, e); b.quad([x0, y, z0], [x0, y, z1], [m, y + h, z1], [m, y + h, z0], col, e); b.tri([x0, y, z1], [x1, y, z1], [m, y + h, z1], wall, e); b.tri([x1, y, z0], [x0, y, z0], [m, y + h, z0], wall, e); }
}
// Gerçek dükkânların tabelası aynı sokakta ikinci kez çıkmasın
const DTAB = { 3: 15, 5: 13, 6: 4, 9: 11, 19: 12 }, tekTab = i => DTAB[i] ?? i;
const SG = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }; // cephenin baktığı yön
function apartment(b, sg, r, x0, x1, z0, z1, floors, face, lit, neon, o = {}) {
  const q = bina(b, sg, r, x0, x1, z0, z1, floors, face, lit, neon, { ...o, tabela: (x, y, z, w) => sign(sg, tekTab(r.int(1, 22)), x, y, z, w, .92, face, 0, r() < .12, r.range(.6, 1)), reklam: (x, y, z, w, sag) => sign(sg, r.pick([1, 5, 8, 14, 17, 20]), x, y, z, w, w * .22, { s: 'we', n: 'ew', e: 'sn', w: 'ns' }[face][sag], 0, 0, .3) }), { W, D, P, H } = q, [nx, nz] = SG[face], yan = nz ? ['e', 'w'] : ['s', 'n'];
  if (neon && r() < .6) { const sol = r() < .5, a = P(sol ? 2.9 : W - 2.9, 1.35), id = r.int(1, 22), hh = Math.min(H - 6, r.range(4.5, 7)), y = 5.2; for (const [i, f] of yan.entries()) { const s = i ? -.16 : .16; sign(sg, id, a[0] + (nz ? s : 0), y, a[1] + (nz ? 0 : s), 1.5, hh, f, 1, r() < .15, 1.1); } b.box(a[0], y - .08, a[1], nz ? .28 : 1.62, hh + .16, nz ? 1.62 : .28, dark); for (const k of [.12, .85]) { const c = P(sol ? 2.9 : W - 2.9, 0); b.beam([c[0], y + hh * k, c[1]], [a[0], y + hh * k, a[1]], .07, iron, [0, 0, 0, 0]); } }
  if (neon && floors > 7 && r() < .7 && nz) { const w = Math.min(W * .7, 12), a = P(W / 2, -2.6), c = P(W / 2, -2.75); sign(sg, r.pick([1, 0, 16, 21, 2]), a[0], H + 5.2, a[1], w, 2.8, face, 0, 0, 1.2); b.box(c[0], H + 5, c[1], w, 3.2, .15, iron); for (const k of [-.45, -.15, .15, .45]) b.beam([c[0] + k * w, H - 1, c[1] - nz * 1.6], [c[0] + k * w, H + 7.5, c[1]], .12, iron, [0, 0, 0, 0]); }
}
const warehouse = (b, sg, r, x0, x1, z0, z1, h, face) => depo(b, sg, r, x0, x1, z0, z1, h, face, { tabela: (x, y, z, w) => sign(sg, r.pick([24, 25, 26, 22]), x, y, z, w, 1.6, face, 0, 0, .35) });
function wall(b, x0, z0, x1, z1, h = 2.4, col = conc, th = .35, ext = [4, 3, 0, 0]) { const X = Math.min(x0, x1) - (x0 === x1 ? th / 2 : 0), W = Math.abs(x1 - x0) || th, Z = Math.min(z0, z1) - (z0 === z1 ? th / 2 : 0), D = Math.abs(z1 - z0) || th; b.box(X + W / 2, 0, Z + D / 2, W, h, D, col, ext); b.box(X + W / 2, h, Z + D / 2, W + .12, .12, D + .12, conc); Solid.add(X, Z, X + W, Z + D, h + .12); }

// ---------- Örneklenmiş sokak eşyaları ----------
const inst = {}; function put(k, x, z, rot = 0, s = 1, col, y = 0) { (inst[k] ||= []).push({ x, y, z, rot, s, col }); return inst[k].length - 1; }
function propGeos() {
  const g = {}, mk = (k, f, cr) => { const b = new GeoB(); f(b); g[k] = b.build(cr); };
  mk('lamp', b => { b.cyl(0, 0, 0, .16, .12, .9, 8, iron); b.cyl(0, .9, 0, .075, .055, 5.6, 6, iron); b.beam([0, 6.4, 0], [0, 6.9, 1.7], .07, iron, [0, 0, 0, 0]); b.box(0, 6.78, 1.95, .34, .14, .75, iron); b.box(0, 6.72, 1.95, .26, .07, .6, lin(0xffb055), [5, 0, 7, 0], { bot: 1 }); }, 40);
  const blob = (b, x, y, z, R, c, sy = .8) => { const i = new THREE.IcosahedronGeometry(R, 1).attributes.position, P = []; for (let k = 0; k < i.count; k++) { const a = i.getX(k), e = i.getY(k), d = i.getZ(k), n = 1 + .22 * Math.sin(a * 5 / R + x * 3) * Math.cos(d * 4 / R + y) + .1 * Math.sin(e * 9 / R); P.push([x + a * n, y + e * n * sy, z + d * n]); } for (let k = 0; k < P.length; k += 3) { const m = (P[k][1] - y) / R * .28 + .8; b.tri(P[k], P[k + 1], P[k + 2], c.map(v => v * m)); } };
  mk('cinar', b => { const t = lin(0x6b5b48), l = lin(0x4e6a2e); b.cyl(0, 0, 0, .24, .15, 3, 7, t); b.beam([0, 2.7, 0], [1, 4.2, .4], .14, t, [0, 0, 0, 0]); b.beam([0, 2.6, 0], [-.9, 4, -.5], .13, t, [0, 0, 0, 0]); b.beam([0, 2.8, 0], [.1, 4.6, -.6], .12, t, [0, 0, 0, 0]); }, 50);
  mk('cam', b => { const t = lin(0x6a4a35), l = lin(0x2f4c2a); b.cyl(0, 0, 0, .26, .14, 6.4, 7, t); for (const [x, z] of [[1.3, .6], [-1.4, -.5], [.3, -1.2]]) b.beam([0, 5.4, 0], [x, 6.8, z], .11, t, [0, 0, 0, 0]); }, 50);
  mk('servi', b => { const l = lin(0x26402a); b.cyl(0, 0, 0, .13, .04, 6, 6, wood); b.cyl(0, .9, 0, .28, .5, 1.2, 8, l.map(v => v * .4), [0, 0, 0, 0], false); b.cyl(0, 2.1, 0, .5, .05, 4.6, 8, l.map(v => v * .4)); }, 60);
  mk('palm', b => { const t = lin(0x7a6248), l = lin(0x4f6b34); let p = [0, 0, 0]; for (let i = 0; i < 6; i++) { const q = [Math.sin(i * .25) * .5, (i + 1) * 1.1, 0]; b.beam(p, q, .34 - i * .025, t, [0, 0, 0, 0]); p = q; } b.cyl(p[0], 6.35, 0, .2, .1, .4, 8, lin(0x6a5030)); });
  mk('bank', b => { for (const q of [-.7, .7]) { b.box(q, 0, 0, .08, .45, .45, iron); b.box(q, .45, -.2, .08, .45, .06, iron); } for (let i = 0; i < 4; i++) b.box(0, .45, -.16 + i * .12, 1.8, .05, .09, wood); for (let i = 0; i < 3; i++) b.box(0, .58 + i * .13, -.22, 1.8, .09, .04, wood); });
  mk('cop', b => { b.cyl(0, 0, 0, .24, .29, .85, 10, lin(0x2f4a3c)); b.cyl(0, .85, 0, .31, .31, .07, 10, iron); }, 40);
  mk('musluk', b => { b.cyl(0, 0, 0, .15, .13, .62, 8, lin(0xa12a20)); b.cyl(0, .62, 0, .15, .03, .16, 8, lin(0xa12a20)); b.cylAx(0, .42, 0, .07, .46, 6, lin(0xb8a050), [0, 0, 0, .5]); }, 40);
  mk('sandik', b => { b.box(0, 0, 0, 1.2, 1.1, 1.2, lin(0x8a6338), [3, 2, 0, 0]); for (const y of [0, .98]) b.box(0, y, 0, 1.26, .13, 1.26, wood); for (const [x, z] of [[-.58, -.58], [.58, -.58], [-.58, .58], [.58, .58]]) b.box(x, 0, z, .14, 1.1, .14, wood); });
  mk('varil', b => { b.cyl(0, 0, 0, .3, .3, .9, 12, lin(0xffffff), [0, 0, 0, .35]); for (const y of [.28, .58]) b.cyl(0, y, 0, .32, .32, .05, 12, lin(0xbbbbbb)); }, 40);
  mk('konteyner', b => { b.box(0, 0, 0, 2.5, 2.6, 6.2, lin(0xffffff), [3, 3, 0, 0], { cw: 1, ch: 1 }); for (const [x, z] of [[-1.24, -3.08], [1.24, -3.08], [-1.24, 3.08], [1.24, 3.08]]) b.box(x, 0, z, .14, 2.62, .14, steel); });
  mk('bufe', b => { b.box(0, 0, 0, 2.6, 1.1, 2, lin(0x2d5a52)); b.box(0, 1.1, 0, 2.5, 1.2, 1.9, lin(0xffd08a), [5, 0, 1.1, 0]); for (const [x, z] of [[-1.2, -.9], [1.2, -.9], [-1.2, .9], [1.2, .9]]) b.box(x, 1.1, z, .12, 1.2, .12, iron); b.box(0, 2.3, 0, 3.4, .22, 2.8, lin(0x9c3528)); for (let i = 0; i < 6; i++) b.box(-1 + i * .4, 1.1, 1, .32, .42, .04, lin([0xe8dcc0, 0xb03a2e, 0x4d7a8c][i % 3])); });
  geos(mk);
  mk('isik', b => { b.cyl(0, 0, 0, .1, .08, 3, 6, iron); b.box(0, 2.9, .1, .36, 1.05, .3, dark); }, 40);
  mk('masa', b => { b.cyl(0, 0, 0, .05, .05, .72, 6, iron); b.cyl(0, .72, 0, .42, .42, .04, 12, lin(0xb9b3a4)); for (const a of [0, 2.1, 4.2]) { const x = Math.sin(a) * .75, z = Math.cos(a) * .75; b.box(x, .43, z, .38, .04, .38, wood); for (const [p, q] of [[-.16, -.16], [.16, -.16], [-.16, .16], [.16, .16]]) b.box(x + p, 0, z + q, .035, .44, .035, iron); } }, 0);
  return g;
}
// Yaprak kartları: tuvale çizilen dal dokusu, küresel normal, rüzgâr
export const leafMat = {}; const leaf = {};
function leafTex(k) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(k.length * 91 + 7); x.clearRect(0, 0, 256, 256);
  const L = (px, py, a, l, w, col) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, -l * .45, 0, -l); x.quadraticCurveTo(-w, -l * .45, 0, 0); x.fill(); x.strokeStyle = 'rgba(255,255,230,.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -l * .9); x.stroke(); x.restore(); }, tone = v => `rgb(${150 * v | 0},${170 * v | 0},${110 * v | 0})`;
  if (k === 'palm') { x.strokeStyle = tone(.9); x.lineWidth = 5; x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 6); x.stroke(); for (let i = 0; i < 58; i++) { const y = 250 - i * 4.2, l = 118 * Math.sin(Math.min(1, (i + 6) / 26) * 1.57) * (1 - i / 74); for (const s of [-1, 1]) L(128, y, s * (1.15 - i * .008), l, 5.5, tone(r.range(.65, 1.05))); } }
  else if (k === 'cam') { for (let i = 0; i < 26; i++) { const a = r.range(-1.5, 1.5), d = r.range(0, 90), px = 128 + Math.sin(a) * d, py = 200 - Math.cos(a) * d; x.strokeStyle = '#5a4a34'; x.lineWidth = 2; x.beginPath(); x.moveTo(128, 210); x.lineTo(px, py); x.stroke(); for (let q = 0; q < 34; q++) L(px + r.range(-4, 4), py + r.range(-4, 4), r.range(-3.1, 3.1), r.range(18, 36), 1.7, tone(r.range(.5, 1.05))); } }
  else for (let i = 0; i < 95; i++) { const a = r.range(-3.14, 3.14), d = 104 * Math.sqrt(r()); L(128 + Math.sin(a) * d, 128 + Math.cos(a) * d, r.range(-3.1, 3.1), r.range(26, 44), r.range(9, 15), tone(lerp(.45, 1.05, i / 95) * r.range(.85, 1.1))); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = G.tel ? 4 : 16; return t;
}
class LeafB { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; } card(c, r, up, w, h, ctr, col) { const k = this.p.length / 3; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const q = c.clone().addScaledVector(r, a * w / 2).addScaledVector(up, (b - .5) * h), n = q.clone().sub(ctr); n.y += .35 * n.length(); n.normalize(); this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.u.push((a + 1) / 2, b); this.c.push(...col); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } done() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g; } }
function leafGeo(k) {
  const b = new LeafB(), r = rng(k.length * 17 + 3), dir = () => { const y = r.range(-1, 1), a = r() * 6.283, s = Math.sqrt(1 - y * y); return V(Math.cos(a) * s, y, Math.sin(a) * s); };
  const crown = (cx, cy, cz, R, sy, n, sz, col) => { const C = V(cx, cy, cz); for (let i = 0; i < n; i++) { const d = dir(), q = d.clone().multiplyScalar(R * Math.pow(r(), .28)); q.y *= sy; const f = dir().add(d).normalize(), rt = f.clone().cross(V(0, 1, .01)).normalize(), up = rt.clone().cross(f), s = sz * r.range(.75, 1.25), sh = lerp(.45, 1.1, clamp((q.y / (R * sy) + 1) / 2, 0, 1)) * lerp(.6, 1, q.length() / R); b.card(q.add(C), rt, up, s, s, C, col.map(v => v * sh * r.range(.85, 1.15))); } };
  if (k === 'cinar') { const l = lin(0x7f9a45).map(v => v * 1.6); crown(0, 5.2, 0, 1.9, .85, 54, 1.45, l); crown(1.3, 4.5, .5, 1.35, .8, 30, 1.3, l); crown(-1.3, 4.4, -.5, 1.4, .8, 30, 1.3, l); crown(.1, 4.3, -1.3, 1.2, .8, 24, 1.25, l); }
  if (k === 'cam') { const l = lin(0x4f7a40).map(v => v * 1.7); crown(0, 7.2, 0, 2.7, .36, 60, 1.7, l); crown(1.5, 6.7, .7, 1.6, .4, 26, 1.5, l); crown(-1.6, 6.8, -.6, 1.7, .4, 28, 1.5, l); }
  if (k === 'servi') { const l = lin(0x3f6a3c).map(v => v * 1.5); for (let i = 0; i < 74; i++) { const t = i / 74, y = .7 + t * 6.4, R = .82 * Math.sin(Math.min(1, t * 4 + .35) * 1.57) * (1 - Math.pow(t, 2.2)), a = i * 2.4, C = V(0, y - .3, 0), q = V(Math.cos(a) * R * .75, y, Math.sin(a) * R * .75), rt = V(-Math.sin(a), 0, Math.cos(a)), up = V(-Math.cos(a) * .25, 1, -Math.sin(a) * .25); b.card(q, rt, up, 1.05 * (1.1 - t * .6), 1.4, C, l.map(v => v * r.range(.6, 1.1))); } }
  if (k === 'palm') { const l = lin(0x7c9a4a).map(v => v * 1.6), T = V(Math.sin(1.25) * .5, 6.6, 0); for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 + (i % 2) * .15, el = i % 3 === 0 ? .9 : i % 3 === 1 ? .45 : .05, rt = V(-Math.sin(a), 0, Math.cos(a)); let o = T.clone(), an = el; const N = 5; for (let s = 0; s < N; s++) { const e = o.clone().add(V(Math.cos(a) * Math.cos(an), Math.sin(an), Math.sin(a) * Math.cos(an)).multiplyScalar(.62)), k0 = b.p.length / 3; for (const q of [-1, 1]) for (const [pt, v] of [[o, s / N], [e, (s + 1) / N]]) { b.p.push(pt.x + rt.x * q * .62, pt.y - .22, pt.z + rt.z * q * .62); b.n.push(rt.x * q * .4, 1, rt.z * q * .4); b.u.push((q + 1) / 2, v); b.c.push(...l.map(m => m * (.6 + v * .5))); } for (const [pt, v] of [[o, s / N], [e, (s + 1) / N]]) { b.p.push(pt.x, pt.y, pt.z); b.n.push(0, 1, 0); b.u.push(.5, v); b.c.push(...l.map(m => m * (.6 + v * .5))); } b.i.push(k0, k0 + 4, k0 + 5, k0, k0 + 5, k0 + 1, k0 + 4, k0 + 2, k0 + 3, k0 + 4, k0 + 3, k0 + 5); o = e; an -= .36; } } }
  return b.done();
}
function leafMatFor(k) {
  const m = leafMat[k] = new THREE.MeshStandardMaterial({ map: leafTex(k), alphaTest: .42, vertexColors: true, side: THREE.DoubleSide, roughness: .62 }); m.alphaToCoverage = false;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: U.uTime, uRain: U.uRain, uSun: U.uSun, uSunC: U.uSunC, uNight: U.uNight }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uRain;varying vec3 vLw;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 iw=vec3(0.);\n#ifdef USE_INSTANCING\niw=instanceMatrix[3].xyz;\n#endif\nfloat wh=clamp((position.y-1.)*.2,0.,1.5),wa=.05+.10*uRain;transformed.x+=wh*wa*(sin(uTime*1.3+iw.x*.3+position.y*.4)+.5*sin(uTime*3.7+position.x*3.+iw.z));transformed.z+=wh*wa*.7*sin(uTime*1.7+iw.z*.4+position.x*1.3);vLw=iw+position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun,uSunC;uniform float uNight;varying vec3 vLw;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;').replace('#include <emissivemap_fragment>', 'vec3 vv=normalize(vLw-cameraPosition);totalEmissiveRadiance+=diffuseColor.rgb*uSunC*pow(max(dot(vv,uSun),0.),3.)*.55*(1.-uNight);'); };
  return m;
}
const KN = { lamp: .18, cop: .3, musluk: .18, bank: 0, isik: .15, masa: .5 };
function buildProps() {
  const gs = propGeos(); for (const k of ['cinar', 'cam', 'servi', 'palm']) if (inst[k]) leaf[k] = [leafGeo(k), leafMatFor(k)]; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(), p = V(), Y = V(0, 1, 0), c = new THREE.Color();
  for (const k in inst) {
    gs[k].boundingSphere || gs[k].computeBoundingSphere(); const hr = gs[k].boundingSphere.radius, CS = hr < 1.7 ? 95 : 190, cells = new Map(); for (const o of inst[k]) { const c2 = Math.floor(o.x / CS) + '_' + Math.floor(o.z / CS); cells.has(c2) ? cells.get(c2).push(o) : cells.set(c2, [o]); } // bölge bölge: görünmeyen parçalar çizilmez
    for (const L of cells.values()) {
      const im = new THREE.InstancedMesh(gs[k], cityMat, L.length); im.castShadow = true; im.receiveShadow = true;
      L.forEach((o, i) => { im.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(Y, o.rot), s.setScalar(o.s))); im.setColorAt(i, c.setHex(o.col ?? 0xffffff)); if (KN[k]) { const w = KN[k], kn = { im, i, o, k }; Solid.add(o.x - w, o.z - w, o.x + w, o.z + w, 2, { thin: true, knock: kn }); } });
      im.computeBoundingSphere(); im.boundingSphere.radius += 6; scene.add(im);
      ufak.push({ o: im, l: leaf[k] ? 1 : 0, h: hr < .9 ? 32 : hr < 1.7 ? 55 : leaf[k] ? 1e9 : hr * 110 });
      if (leaf[k]) { const f = new THREE.InstancedMesh(leaf[k][0], leaf[k][1], L.length); f.castShadow = f.receiveShadow = true; f.instanceMatrix = im.instanceMatrix; f.boundingSphere = im.boundingSphere; scene.add(f); ufak.push({ o: f, l: 1, h: 1e9 }); }
    }
  }
}
export function knock(b, vx, vz) { const k = b.knock; if (k.v) return; Solid.remove(b); k.v = V(vx * .7, 2 + Math.hypot(vx, vz) * .18, vz * .7); k.p = V(k.o.x, k.o.y, k.o.z); k.q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), k.o.rot); k.ax = V(vz, 0, -vx).normalize(); k.w = 2 + Math.hypot(vx, vz) * .25; k.l = 0; knocks.push(k); const l = lamps.find(l => l.src === k.o); if (l) l.off = true; G.onKnock?.(k); }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1);
export function updateKnocks(dt) {
  for (let i = knocks.length - 1; i >= 0; i--) { const k = knocks[i]; k.l += dt; k.v.y -= 14 * dt; k.p.addScaledVector(k.v, dt); if (k.p.y < .15) { k.p.y = .15; k.v.y = Math.abs(k.v.y) * .3; k.v.x *= .8; k.v.z *= .8; k.w *= .75; } const up = V(0, 1, 0).applyQuaternion(k.q).y; if (up > .02 || k.l < .3) k.q.premultiply(_q.setFromAxisAngle(k.ax, k.w * dt)); k.im.setMatrixAt(k.i, _m.compose(k.p, k.q, _s.setScalar(k.o.s))); k.im.instanceMatrix.needsUpdate = true; if (k.l > 4) knocks.splice(i, 1); }
}

// ---------- Şehir kurulumu ----------
let trafMesh, deniz0; const tabK = {}; // tabelalar bölge bölge tek parça
export function buildCity() {
  makeSignMat(); shopTex.value = shopAtlas(); const gb = new GeoB(), T = (x0, x1, z0, z1, y, col, t) => gb.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col, [t, 0, 0, 0]);
  const slab = (x0, x1, z0, z1, col, t) => { T(x0, x1, z0, z1, .15, col, t); const c = lin(0x77736a); const e = [1, 0, 0, 0]; gb.quad([x0, 0, z1], [x1, 0, z1], [x1, .15, z1], [x0, .15, z1], c, e); gb.quad([x1, 0, z0], [x0, 0, z0], [x0, .15, z0], [x1, .15, z0], c, e); gb.quad([x1, 0, z1], [x1, 0, z0], [x1, .15, z0], [x1, .15, z1], c, e); gb.quad([x0, 0, z0], [x0, 0, z1], [x0, .15, z1], [x0, .15, z0], c, e); };
  const W1 = lin(0xffffff), pave = lin(0x827c70), grass = lin(0x3f5426), cobble = lin(0x7c7264), yard = lin(0x6a665e);
  T(-560, 560, -420, 341, 0, W1, 0); T(-470, -50, 341, 450, 0, yard, 3);
  const add = (b, sg, cx) => { if (b.p.length) { const m = new THREE.Mesh(b.build(), cityMat); m.castShadow = m.receiveShadow = true; scene.add(m); } if (sg.p.length) { const k = Math.floor(sg.p[0] / 230) + '_' + Math.floor(sg.p[2] / 230), g = tabK[k] ||= new GeoB(); for (const q of 'pnuce') for (const v of sg[q]) g[q].push(v); } };

  for (let i = 0; i < 11; i++) for (let j = 0; j < 8; j++) {
    const r = rng(1000 + i * 31 + j * 977), x0 = XS[i] + hwX(i), x1 = XS[i + 1] - hwX(i + 1), z0 = ZS[j] + hwZ(j), z1 = ZS[j + 1] - hwZ(j + 1), d = dOf(i, j), id = i + ',' + j, b = new GeoB(), sg = new GeoB();
    const B = { i, j, x0, x1, z0, z1, d, id, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 }; blocks.push(B);
    const X0 = x0 + 4, X1 = x1 - 4, Z0 = z0 + 4, Z1 = z1 - 4, cx = B.cx, cz = B.cz;
    const comp = { '3,6': 'r1', '9,5': 'n1', '6,1': 'n2', '0,4': 'd1', '2,0': 'd2', '1,2': 'fabrika' }[id];
    if (comp) { B.open = 1; slab(x0, x1, z0, z1, yard, 3); compound(comp, B, b, sg, r); }
    else if (id === '7,3') { B.open = 1; slab(x0, x1, z0, z1, cobble, 4); gazino(B, b, sg, r); }
    else if (id === '9,0') { B.open = 1; slab(x0, x1, z0, z1, pave, 1); T(X0, X1, Z0, Z1, .17, grass, 2); mansion(B, b, sg, r); }
    else if (id === '4,3') { B.open = 1; slab(x0, x1, z0, z1, cobble, 4); square(B, b, r); }
    else if (id === '7,4') { B.open = 1; slab(x0, x1, z0, z1, pave, 1); T(X0, X1, Z0, Z1, .17, grass, 2); T(cx - 1.6, cx + 1.6, Z0, Z1, .19, pave, 1); T(X0, X1, cz - 1.6, cz + 1.6, .19, pave, 1); for (let k = 0; k < 26; k++) { const x = r.range(X0 + 2, X1 - 2), z = r.range(Z0 + 2, Z1 - 2); if (Math.abs(x - cx) > 3 && Math.abs(z - cz) > 3) tree(r.pick(['cinar', 'cam', 'cinar']), x, z, r); } for (let k = 0; k < 8; k++) put('bank', cx + (k % 2 ? 2.6 : -2.6), Z0 + 4 + k * 6, k % 2 ? -1.57 : 1.57, 1, 0xffffff, .17); }
    else if (id === '4,1') { slab(x0, x1, z0, z1, pave, 1); rowOf(b, sg, r, d, X0, X1, Z0, Z0 + 22, 'n'); garage(B, b, sg, r, T, yard); }
    else if (d === 'camlitepe') { slab(x0, x1, z0, z1, pave, 1); T(X0, X1, Z0, Z1, .17, grass, 2); for (const [fx, f] of [[-.25, 's'], [.25, 's'], [-.25, 'n'], [.25, 'n']]) { const vx = cx + fx * (X1 - X0), vz = f === 's' ? Z1 - 13 : Z0 + 13; villa(b, r, vx, vz, f); T(vx - 1.2, vx + 1.2, f === 's' ? vz + 5 : Z0, f === 's' ? Z1 : vz - 5, .19, pave, 1); } for (const z of [Z0, Z1]) for (const [a, c] of [[X0, cx - 20], [cx - 14, cx + 14], [cx + 20, X1]]) if (c > a) wall(b, a, z, c, z, 1.1, lin(0xc9bfa8), .3, [0, 0, 0, 0]); for (let k = 0; k < 9; k++) { const x = r.range(X0 + 1.5, X1 - 1.5), z = cz + r.range(-4, 4); tree(r.pick(['cam', 'servi', 'cam']), x, z, r); } }
    else if (d === 'rihtim' || d === 'dumanli') { slab(x0, x1, z0, z1, d === 'rihtim' ? cobble : pave, d === 'rihtim' ? 4 : 1); const m = cz; for (const [a, c, f] of [[Z0, m - 4, 'n'], [m + 4, Z1, 's']]) { let x = X0; while (x < X1 - 12) { let w = Math.min(r.range(17, 32), X1 - x); if (X1 - x - w < 12) w = X1 - x; if (r() < .4) apartment(b, sg, r, x, x + Math.min(w, 18), a, c, r.int(2, 4), f, .28, 0, { d, sol: 1, sag: 1 }); else warehouse(b, sg, r, x, x + w - 1.5, a, c, r.range(7, 11), f); x += w; } } if (d === 'dumanli' && r() < .5) chimney(b, cx, cz, r); }
    else if (id === '5,3') { slab(x0, x1, z0, z1, pave, 1); const m = cz, a = cx - 15.5, e = cx + 15.5, st = lin(0xb9ad92), zf = Z1 - 4; rowOf(b, sg, r, d, X0, X1, Z0, m - 3, 'n'); rowOf(b, sg, r, d, X0, a - .6, m + 3, Z1, 's'); rowOf(b, sg, r, d, e + .6, X1, m + 3, Z1, 's'); banka(b, { x0: a, x1: e, z0: m + 3, z1: zf, H: 12, dc: cx, col: st, ext: [0, 3, 0, 0] }); for (const q of [-1, 1]) for (const y of [1.6, 7.4]) for (const w of [5.2, 9.2, 13.2]) if (w > 5.3 || y > 2) b.box(cx + q * w, y, zf + .05, 1.7, 3.2, .12, lin(0xffffff), [7, w, .8, 0], { cw: 1.7, ch: 3.2 }); b.box(cx, 7.4, zf + .05, 3, 3.2, .12, lin(0xffffff), [7, 1, 1, 0], { cw: 3, ch: 3.2 }); for (const w of [-13.8, -8.2, -3, 3, 8.2, 13.8]) { b.box(cx + w, .15, zf + 2.4, 1.5, .6, 1.5, st); b.cyl(cx + w, .75, zf + 2.4, .56, .47, 9.6, 18, lin(0xcfc4a8)); b.box(cx + w, 10.35, zf + 2.4, 1.5, .45, 1.5, st); Solid.add(cx + w - .6, zf + 1.8, cx + w + .6, zf + 3, 10); } b.box(cx, 10.8, zf + 1.6, 31, 1.5, 3.4, st, [0, 0, 0, 0], { bot: 1 }); gable(b, a, e, zf - .1, zf + 3.3, 12.3, 3.4, st, 'z', .4, st); b.box(cx, 12.3, (m + 3 + zf) / 2, 31.6, .5, zf - m - 2.4, st); for (const q of [-7, 7]) b.box(cx + q, 3.6, zf + .3, .4, .6, .3, lin(0xffd9a0), [5, 0, 6, 0]); sign(sg, 31, cx, 10.85, zf + 3.36, 15, 1.35, 's', 0, 0, .9); places.banka = { x: cx, z: Z1 + 2.4 }; }
    else { slab(x0, x1, z0, z1, d === 'eskicarsi' ? cobble : pave, d === 'eskicarsi' ? 4 : 1); const m = cz, dk = dukBlok[id]; B.sira = 1; rowOf(b, sg, r, d, X0, X1, Z0, m - 3, 'n'); if (dk) { apartment(b, sg, r, X0, X0 + DW, m + 3, Z1 - 10.7, r.int(3, 5), 'n', .3, 0, { d, sol: 0, sag: 1 }); dukkanYap(dk, b, sg, X0, Z1); } rowOf(b, sg, r, d, dk ? X0 + DW + .1 : X0, X1, m + 3, Z1, 's', [dk ? 0 : 1, 1]); for (let k = 0; k < 4; k++) put('varil', r.range(X0, X1), m + r.range(-1.6, 1.6), 0, 1, r.pick([0x4a5560, 0x6e3b22])); }
    add(b, sg);
  }
  // Kenar binaları: şehri kuzey, doğu ve batıdan kapatır
  { const r = rng(77), b = new GeoB(), sg = new GeoB(); slab(-520, 520, -372, -358, pave, 1); slab(-520, -486, -358, 341, pave, 1); slab(486, 520, -358, 341, pave, 1);
    for (let x = -505; x < 500;) { const w = r.range(18, 27); x < -210 ? warehouse(b, sg, r, x, x + w - .5, -382, -362, r.range(7, 11), 's') : apartment(b, sg, r, x, x + w, -382, -362, r.int(3, 6), 's', .3, 0, { d: 'neonluk' }); x += w; }
    add(b, sg); for (const s of [-1, 1]) { const b2 = new GeoB(), s2 = new GeoB(); for (let z = -356; z < 330;) { const w = Math.min(r.range(18, 27), 341 - z); const a = s * 490, c = s * 508; s < 0 && z < 160 ? warehouse(b2, s2, r, Math.min(a, c), Math.max(a, c), z, z + w, 9, s < 0 ? 'e' : 'w') : apartment(b2, s2, r, Math.min(a, c), Math.max(a, c), z, z + w, r.int(3, 6), s < 0 ? 'e' : 'w', .3, 0, { d: 'neonluk' }); z += w; } add(b2, s2); } }
  coast(slab, T, add, pave, gb);
  streetProps(); dress(put);
  const g = new THREE.Mesh(gb.build(), groundMat); g.receiveShadow = true; scene.add(g); noReflect(g); g.frustumCulled = false;
  backdrop(); binaBitir(cityMat); buildProps(); lightDecals(); trafficLights(); buildLife();
  places.gazete = { x: (XS[5] + XS[6]) / 2, z: ZS[5] - 10 }; places.karakol = { x: XS[6] + 20, z: ZS[5] + 9.5 }; places.hastane = { x: XS[8] + 20, z: ZS[5] + 9.5 };
}
const tree = (k, x, z, r, s = 1) => { put(k, x, z, r() * 6, s * r.range(.8, 1.25), 0xffffff, .1); Solid.add(x - .25, z - .25, x + .25, z + .25, 4, { thin: true }); };
function rowOf(b, sg, r, d, x0, x1, z0, z1, f, uc = [1, 1]) { let x = x0; while (x < x1 - 1) { let w = r.range(13, 22); if (x1 - x - w < 11) w = x1 - x; const ko = x === x0 && uc[0] || x + w >= x1 - 1 && uc[1], fl = d === 'eskicarsi' ? r.int(2, 4) : r() < .12 ? r.int(9, 13) : r.int(4, 8), ins = !ko && r() < .3 ? r.range(0, 1.5) : 0, a = x === x0 && uc[0], c = x + w >= x1 - 1 && uc[1]; apartment(b, sg, r, x, x + w, f === 'n' ? z0 + ins : z0, f === 's' ? z1 - ins : z1, fl, f, d === 'eskicarsi' ? .3 : .42, d === 'neonluk', { d, sol: f === 's' ? a : c, sag: f === 's' ? c : a }); x += w; } }
function chimney(b, x, z, r) { const h = r.range(24, 36); b.cyl(x, 0, z, 2, 1.3, h, 14, lin(0x8a5540), [4, 2, 0, 0]); b.cyl(x, h - 3, z, 1.5, 1.45, 1.4, 14, lin(0xd9cdb2)); b.box(x + 1.3, h, z, .25, .25, .25, lin(0xff2a1a), [5, 0, 9, 0]); Solid.add(x - 1.8, z - 1.8, x + 1.8, z + 1.8, h); chimneys.push(V(x, h + 1, z)); }
function covers(S, r, x0, x1, z0, z1, n) { for (let k = 0, t = 0; k < n && t < 200; t++) { const x = r.range(x0, x1), z = r.range(z0, z1); if (S.covers.some(c => Math.hypot(c.x - x, c.z - z) < 5.5) || Math.abs(x - S.cx) < 2.5 && Math.abs(z - S.cz) > 8) continue; k++; const t2 = r(); if (t2 < .55) { const n2 = r.int(1, 3); for (let q = 0; q < n2; q++) put('sandik', x - (n2 - 1) * .62 + q * 1.25, z, r.range(-.06, .06)); if (n2 > 1 && r() < .5) put('sandik', x, z, .2, .9, 0xffffff, 1.1); const hw = n2 * .63; Solid.add(x - hw, z - .62, x + hw, z + .62, n2 > 1 ? 1.12 : 1.1); S.covers.push({ x, z, hx: hw, hz: .62 }); } else if (t2 < .8) { for (let q = 0; q < 4; q++) put('varil', x + (q % 2) * .66 - .33, z + (q >> 1) * .66 - .33, 0, 1.15, r.pick([0x2f5d7a, 0x8a3a24, 0x6d6d38])); Solid.add(x - .66, z - .66, x + .66, z + .66, 1.04); S.covers.push({ x, z, hx: .66, hz: .66 }); } else { const rot = r() < .5; put('konteyner', x, z, rot ? 1.5708 : 0, 1, r.pick([0x8a3324, 0x2f5a70, 0x4e6b3a, 0xb07a2a, 0x74706a])); const a = rot ? 3.1 : 1.25, c = rot ? 1.25 : 3.1; Solid.add(x - a, z - c, x + a, z + c, 2.6); S.covers.push({ x, z, hx: a, hz: c }); } } }
const site = (k, cx, cz, x0, x1, z0, z1, gate) => sites[k] = { k, cx, cz, x0, x1, z0, z1, gate, covers: [] };
function yardLamp(b, x, z) { b.cyl(x, 0, z, .12, .08, 7.5, 6, iron); b.box(x, 7.4, z, 1.2, .2, .5, lin(0xffd9a0), [5, 0, 7, 0], { bot: 1 }); lamps.push({ x, y: 7.2, z, r: 11 }); Solid.add(x - .12, z - .12, x + .12, z + .12, 7, { thin: true }); }
function compound(k, B, b, sg, r) {
  const X0 = B.x0 + 4, X1 = B.x1 - 4, Z0 = B.z0 + 4, Z1 = B.z1 - 4, cx = B.cx, cz = B.cz, S = site(k, cx + 8, cz, X0, X1, Z0, Z1, { x: cx + 8, z: Z1 + 2 }), g = cx + 8, col = lin(0x8a6a55);
  wall(b, X0, Z0, g - 5, Z0, 2.6, col); wall(b, g + 5, Z0, X1, Z0, 2.6, col); wall(b, X0, Z1, g - 5, Z1, 2.6, col); wall(b, g + 5, Z1, X1, Z1, 2.6, col); wall(b, X0, Z0, X0, Z1, 2.6, col); wall(b, X1, Z0, X1, Z1, 2.6, col);
  warehouse(b, sg, r, X0 + 1, X0 + 20, Z0 + 3, Z1 - 3, 9, 's'); sign(sg, { r1: 25, n1: 10, n2: 7, d1: 24, d2: 14, fabrika: 30 }[k], X0 + 20.12, 5.4, cz, 9, 2, 'e', 0, 0, .8);
  for (const z of [cz - 12, cz + 12]) { b.box(X0 + 20.05, 0, z, .16, 4.2, 4.6, lin(0x46525a), [3, 1, 0, 0], { cw: 1, ch: 1 }); }
  if (k === 'fabrika' || k === 'd1') { chimney(b, X1 - 5, Z0 + 5, r); for (let q = 0; q < 2; q++) { const tx = X1 - 6, tz = Z1 - 7 - q * 9; b.cyl(tx, .1, tz, 3.2, 3.2, 7, 18, lin(0x8d9192), [0, 0, 0, .35]); b.cyl(tx, 7.1, tz, 3.2, .3, 1.2, 18, steel); Solid.add(tx - 2.9, tz - 2.9, tx + 2.9, tz + 2.9, 8); } }
  covers(S, r, X0 + 24, X1 - 11, Z0 + 5, Z1 - 5, 9); yardLamp(b, X0 + 23, Z0 + 3); yardLamp(b, X1 - 2, cz); yardLamp(b, X0 + 23, Z1 - 3);
}
function gazino(B, b, sg, r) {
  const X0 = B.x0 + 4, X1 = B.x1 - 4, Z0 = B.z0 + 4, Z1 = B.z1 - 4, cx = B.cx, m = Z0 + 30, col = lin(0x7a2338), gold = lin(0xe0b45a), S = site('gazino', cx, m + 18, X0, X1, m, Z1, { x: cx, z: Z1 + 2 }); places.gazino = { x: cx, z: Z1 + 2 };
  salon(b, { x0: X0, x1: X1, z0: Z0, z1: m, H: 11, dc: cx, col, ext: [0, 0, 0, .1] }); places.salon = { x: cx, z: m - 3 }; b.box(cx, 11, m - 6, 26, 6, 12, col, [0, 0, 0, .1], { top: roofC }); b.box(cx, 17, m - 6, 18, 3, 10, col.map(v => v * .8)); 
  for (let k = 0; k < 13; k++) { const x = X0 + 2 + k * (X1 - X0 - 4) / 12; const dk = k === 6, dp = k === 5 || k === 6; b.box(x, dk ? 5.4 : .15, m + .25, .6, dk ? 5.35 : 10.6, .5, gold, [0, 0, 0, .4]); if (k < 12) b.box(x + 2.35, dp ? 5.6 : 2, m + .1, 2.6, dp ? 3.4 : 7, .1, lin(0xffb05a), [5, 0, .55, 0]); }
  b.box(cx, 4.4, m + 3, 22, 1, 6, lin(0x2a0d14), [0, 0, 0, .3], { bot: 1 }); b.box(cx, 4.3, m + 3, 21, .1, 5.4, lin(0xffcf80), [5, 0, 2.2, 0], { bot: 1 }); for (const x of [-10, 10]) b.cyl(cx + x, .15, m + 5.4, .25, .25, 4.3, 10, gold, [0, 0, 0, .5]);
  for (const y of [4.45, 5.35]) b.box(cx, y, m + 6.03, 22.2, .1, .1, lin(0xff3d6e), [6, 1, 6, 0]); sign(sg, 0, cx, 11.8, m + .3, 24, 5, 's', 0, 0, 1.3); sign(sg, 21, cx, 4.5, m + 6.1, 12, .85, 's', 0, 1, 1);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box(cx + s * (14 + k * .9), 5.8, m + .4, .14, 5 + k * 3.2, .14, lin([0x38e0ff, 0xff3d6e, 0xffb52e][k]), [6, k + s, 7, 0]);
  const pl = (x, z, hx, hz) => { b.box(x, .15, z, hx * 2, .8, hz * 2, lin(0xb9ab90)); for (let q = 0; q < Math.max(hx, hz) * 1.6; q++) { const t = (q + .5) / (Math.max(hx, hz) * 1.6) * 2 - 1; b.cyl(x + (hx > hz ? t * hx : 0), .9, z + (hx > hz ? 0 : t * hz), .45, .2, .6, 6, lin(0x3c5a2a)); } Solid.add(x - hx, z - hz, x + hx, z + hz, 1.1); S.covers.push({ x, z, hx, hz }); };
  { const sus = (x0, x1, z0, z1, y, k, f = [1, 1, 1, 1]) => { const { W, D, P } = cerceve(x0, x1, z0, z1, 's'); silme(b, P, [[0, 0], [W, 0], [W, -D], [0, -D]], f, [[0, y - .9 * k], [.12, y - .86 * k], [.12, y - .6 * k], [.3 * k, y - .5 * k], [.3 * k, y - .2 * k], [.5 * k, y - .1 * k], [.5 * k, y + .15 * k], [0, y + .2 * k]], lin(0xa88746), [0, 0, 0, .3]); }; sus(X0, X1, Z0, m, 11, 1); sus(cx - 13, cx + 13, m - 12, m, 17, .8); sus(cx - 9, cx + 9, m - 11, m - 1, 20, .7); // kademeli art deko taç
    for (const [w, h, y, z] of [[13, 6, 11, m], [9, 3, 17, m - 1]]) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box(cx + s * (w - .5 - k * .8), y, z + .2, .45, h + 1.6 - k * .5, .5, col.map(v => v * (1.1 - k * .15)), [0, 0, 0, .1]); for (let k = -2; k < 3; k++) b.box(cx + k * .7, 20, m - 3, .4, 3.4 - Math.abs(k) * .9, .5, gold, [0, 0, 0, .4]);
    for (const x of [X0, X1]) for (let k = 0; k < 6; k++) { const z = Z0 + 2 + k * (m - Z0 - 4) / 5; b.box(x, .15, z, .5, 10.4, .8, col.map(v => v * .8), [0, 0, 0, .1]); if (k < 5) b.box(x, 2.4, z + (m - Z0 - 4) / 10, .2, 6.4, 1.8, lin(0x3a1420), [0, 0, 0, .2]); } }
  for (const x of [-24, -12, 12, 24]) { pl(cx + x, m + 12, 2.2, .6); if (Math.abs(x) > 12) pl(cx + x, m + 22, .6, 2.2); } pl(cx - 9, m + 22, 2.2, .6); pl(cx + 9, m + 22, 2.2, .6);
  for (const x of [-18, 18]) yardLamp(b, cx + x, m + 17); for (const x of [-15, -5, 5, 15]) put('palm', cx + x * 1.9, Z1 - 1, x, .8);
}
function mansion(B, b, sg, r) {
  const X0 = B.x0 + 4, X1 = B.x1 - 4, Z0 = B.z0 + 4, Z1 = B.z1 - 4, cx = B.cx, col = lin(0xe6dcc6), wc = lin(0xcfc4ad), S = site('kosk', cx, B.cz + 8, X0, X1, Z0, Z1, { x: cx, z: Z1 + 2 });
  wall(b, X0, Z0, X1, Z0, 3, wc, .5, [0, 0, 0, 0]); wall(b, X0, Z0, X0, Z1, 3, wc, .5, [0, 0, 0, 0]); wall(b, X1, Z0, X1, Z1, 3, wc, .5, [0, 0, 0, 0]); wall(b, X0, Z1, cx - 5, Z1, 3, wc, .5, [0, 0, 0, 0]); wall(b, cx + 5, Z1, X1, Z1, 3, wc, .5, [0, 0, 0, 0]);
  for (const s of [-5, 5]) { b.box(cx + s, 0, Z1, 1, 3.8, 1, wc); b.box(cx + s, 3.8, Z1, .5, .6, .5, lin(0xffc27a), [5, 0, 6, 0]); }
  const mz = Z0 + 11; kosk(b, r, cx - 19, cx + 19, mz - 6.5, mz + 6.5, 2, 's', { col, klasik: 1, fh: 4.05, cw: 3.8, ch: 3.4, cp: [.12, .3, .7, .88] }); Solid.add(cx - 19, mz - 6.5, cx + 19, mz + 6.5, 10);
  for (let k = 0; k < 6; k++) b.cyl(cx - 7.5 + k * 3, .4, mz + 9.4, .35, .3, 8, 12, lin(0xf2ead8)); b.box(cx, .15, mz + 8.5, 19, .3, 5, wc); b.box(cx, 8.4, mz + 8.4, 19, .6, 5.4, wc, [0, 0, 0, 0], { bot: 1 }); gable(b, cx - 9.5, cx + 9.5, mz + 6, mz + 11, 9, 2, tile, 'z', 0, col); b.box(cx, 8.2, mz + 8.5, 14, .15, .5, lin(0xffcf90), [5, 0, 4, 0], { bot: 1 }); b.box(cx, .4, mz + 6.6, 2.6, 4, .2, wood);
  const hd = (x, z, hx, hz) => { b.box(x, .15, z, hx * 2, 1.05, hz * 2, lin(0x2f4a26)); Solid.add(x - hx, z - hz, x + hx, z + hz, 1.2); S.covers.push({ x, z, hx, hz }); };
  for (const s of [-1, 1]) { hd(cx + s * 9, mz + 18, 3, .5); hd(cx + s * 20, mz + 18, 3, .5); hd(cx + s * 14, mz + 27, .5, 2.6); hd(cx + s * 7, mz + 33, 2.5, .5); hd(cx + s * 22, mz + 33, 3, .5); yardLamp(b, cx + s * 14, mz + 21); tree('servi', cx + s * 27, mz + 24, r); tree('servi', cx + s * 27, mz + 33, r); tree('cam', cx + s * 26, mz + 4, r); }
  b.cyl(cx, .15, mz + 24, 3, 3, .8, 20, wc); b.cyl(cx, .8, mz + 24, 2.7, 2.7, .1, 20, lin(0x2c5560), [0, 0, 0, 1]); b.cyl(cx, .9, mz + 24, .4, .25, 1.8, 10, wc); b.cyl(cx, 2.7, mz + 24, .2, 1.1, .4, 12, wc); Solid.add(cx - 2.6, mz + 21.4, cx + 2.6, mz + 26.6, 1.1); S.covers.push({ x: cx, z: mz + 24, hx: 2.6, hz: 2.6 });
}
function square(B, b, r) {
  const { cx, cz } = B, st = lin(0xb8a789), cl = lin(0xffe6b0); b.box(cx, .15, cz, 8, 1, 8, st); b.box(cx, 1.15, cz, 5, 13, 5, st, [4, 8, 0, 0]); b.box(cx, 14, cz, 6, .6, 6, st, [0, 0, 0, 0], { bot: 1 }); b.box(cx, 14.6, cz, 4.6, 4.6, 4.6, st); b.box(cx, 19.2, cz, 5.4, .5, 5.4, st, [0, 0, 0, 0], { bot: 1 }); b.cyl(cx, 19.7, cz, 2.6, .1, 5, 8, lin(0x3f6a5e), [0, 0, 0, .3]); Solid.add(cx - 4, cz - 4, cx + 4, cz + 4, 20);
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const x = cx + dx * 2.34, z = cz + dz * 2.34; b.cylAx(x, 16.9, z, 1.6, .1, 20, cl, [5, 0, 1.6, 0], dx ? 'x' : 'z'); const o = .08; b.box(x + dx * o, 16.9, z + dz * o, dx ? .05 : .14, 1.2, dx ? .14 : .05, dark); b.box(x + dx * o + (dz ? .35 : 0), 16.85, z + dz * o + (dx ? .35 : 0), dx ? .05 : .8, .13, dx ? .8 : .05, dark); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, x = cx + Math.sin(a) * 20, z = cz + Math.cos(a) * 20; tree('cinar', x, z, r, 1.1); if (k % 2) put('bank', cx + Math.sin(a) * 15, cz + Math.cos(a) * 15, a + 3.14, 1, 0xffffff, .15); } for (let k = 0; k < 8; k++) put('masa', B.x0 + 9 + (k % 4) * 3, B.z1 - 9 - (k >> 2) * 3, k, 1, 0xffffff, .15); put('bufe', B.x1 - 10, B.z1 - 8, 0, 1, 0xffffff, .15); Solid.add(B.x1 - 11.3, B.z1 - 9, B.x1 - 8.7, B.z1 - 7, 2.4); places.meydan = { x: cx, z: cz + 9 };
}
function garage(B, b, sg, r, T, yard) {
  const X0 = B.x0 + 4, X1 = B.x1 - 4, Z1 = B.z1 - 4, z0 = B.z0 + 30, S = site('garaj', B.cx + 8, z0 + 24, X0, X1, z0, Z1, { x: B.cx + 8, z: Z1 + 3 }); T(X0, X1, z0, B.z1, .165, yard, 3); atolye(b, { x0: X0, x1: X0 + 26, z0, z1: z0 + 16, H: 7, dc: X0 + 13, col: lin(0x7d4632), ext: [4, 3, 0, 0] }); { const { W, D, P } = cerceve(X0, X0 + 26, z0, z0 + 16, 's'), tc = lin(0xc4b79c); kirma(b, P, W, D, 7.2, 2.9, .5, 0, 0, 0, 0, lin(0x94492f), lin(0x9a5038)); silme(b, P, [[0, 0], [W, 0], [W, -D], [0, -D]], [1, 1, 1, 1], [[0, 6.6], [.1, 6.64], [.1, 6.8], [.26, 6.9], [.26, 7.1], [0, 7.2]], tc); for (const u of [.3, W - .3]) b.box(X0 + u, .15, z0 + 16.05, .6, 6.5, .3, lin(0x8a4632), [4, 3, 0, 0]); for (const u of [5, 13, 21]) parca('fan', X0 + u, 9.4, z0 + 7); parca('baca', X0 + 23, 9.2, z0 + 4); } for (const q of [-5.8, 5.8]) b.box(X0 + 13 + q, 1.4, z0 + 16.05, 4, 2, .1, lin(0xffffff), [7, 3, 1, 0], { cw: 4, ch: 2 }); b.box(X0 + 13, 4.35, z0 + 16.3, 6, .5, .5, lin(0x46525a), [3, 1, 0, 0]); sign(sg, 27, X0 + 13, 5.2, z0 + 16.2, 11, 1.7, 's', 0, 0, 1.1); wall(b, X0, z0, X0, Z1); wall(b, X1, z0, X1, Z1); wall(b, X0 + 26, z0, X1, z0); places.garaj = { x: X0 + 13, z: z0 + 21 }; places.garajOnu = { x: B.cx + 8, z: Z1 - 6 }; yardLamp(b, X0 + 27, z0 + 17); yardLamp(b, X1 - 3, Z1 - 3);
  for (const [x, z] of [[X1 - 6, z0 + 6], [X1 - 14, z0 + 10], [X1 - 8, z0 + 17]]) { put('sandik', x, z); put('sandik', x + 1.25, z); Solid.add(x - .6, z - .6, x + 1.85, z + .6, 1.1); S.covers.push({ x: x + .6, z, hx: 1.2, hz: .6 }); } for (let k = 0; k < 5; k++) put('varil', X0 + 1.2, z0 + 19 + k * .8, 0, 1, 0x8a3a24);
}
function coast(slab, T, add, pave, gb) {
  const r = rng(5), b = new GeoB(), sg = new GeoB(); slab(-50, 500, 341, 356, pave, 1); slab(-520, -470, 341, 356, pave, 1);
  const q = (x0, z0, x1, z1) => gb.quad([x0, -4, z0], [x1, -4, z1], [x1, .16, z1], [x0, .16, z0], lin(0x5f5a50), [3, 0, 0, 0]); q(-50, 356, 520, 356); q(-520, 356, -470, 356); q(-470, 450, -50, 450); q(-50, 450, -50, 356); q(-470, 356, -470, 450);
  const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 3); for (let i = 0; i <= n; i++) b.box(x0 + (x1 - x0) * i / n, .1, z0 + (z1 - z0) * i / n, .12, 1, .12, iron); for (const y of [.55, 1.05]) b.beam([x0, y, z0], [x1, y, z1], .07, iron, [0, 0, 0, 0]); const t = .4; Solid.add(Math.min(x0, x1) - t, Math.min(z0, z1) - t, Math.max(x0, x1) + t, Math.max(z0, z1) + t, 3, { thin: true }); };
  rail(-50, 355.5, 490, 355.5); rail(-470, 449, -50, 449); rail(-469.5, 356, -469.5, 449); rail(-50.5, 356, -50.5, 449); rail(-490, 355, -470, 355);
  for (let x = -30; x < 480; x += 17) { put('palm', x, 344.5, r() * 6, r.range(.9, 1.2), 0xffffff, .15); Solid.add(x - .2, 344.3, x + .2, 344.7, 4, { thin: true }); if (r() < .7) put('bank', x + 8, 353.5, 0, 1, 0xffffff, .15); if (r() < .15) { put('bufe', x + 8, 346, 3.14, 1, 0xffffff, .15); Solid.add(x + 6.7, 345, x + 9.3, 347, 2.4); } }
  // Konteyner sahası (batı) ve balık hali (doğu)
  const S = site('liman', -370, 395, -462, -285, 346, 446, { x: -370, z: 343 }); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const x = -450 + i * 28 + (j % 2) * 7, z = 360 + j * 23; if (r() < .14 || Math.abs(x + 370) < 8 && j < 2) { S.covers.push({ x, z, hx: 1, hz: 1 }); put('sandik', x, z); put('sandik', x, z + 1.25); Solid.add(x - .6, z - .6, x + .6, z + 1.85, 1.1); continue; } const h = r.int(1, 3), n = r.int(1, 2); for (let k = 0; k < n; k++) for (let y = 0; y < h - (k ? r.int(0, 1) : 0); y++) put('konteyner', x + k * 2.65, z, 0, 1, r.pick([0x9a3a28, 0x2f5a70, 0x4e6b3a, 0xb07a2a, 0x74706a, 0x7a2f3a]), y * 2.62); Solid.add(x - 1.25, z - 3.1, x + 1.25 + (n - 1) * 2.65, z + 3.1, h * 2.62); S.covers.push({ x: x + (n - 1) * 1.3, z, hx: 1.25 + (n - 1) * 1.33, hz: 3.1 }); }
  for (const x of [-455, -412, -370, -328, -290]) for (const z of [348, 398, 444]) yardLamp(b, x, z);
  const F = site('balik', -130, 395, -200, -64, 350, 446, { x: -130, z: 343 }); warehouse(b, sg, r, -205, -160, 418, 440, 8, 'n'); warehouse(b, sg, r, -100, -62, 418, 440, 8, 'n'); covers(F, r, -190, -72, 358, 410, 13); yardLamp(b, -150, 390); yardLamp(b, -100, 390); yardLamp(b, -130, 415); yardLamp(b, -180, 365); yardLamp(b, -80, 365);
  // vinçler
  for (const x of [-430, -340, -240]) { const c = lin(0xa8512a), z = 440; for (const [a, d] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { b.beam([x + a, 0, z + d], [x + a * .5, 22, z + d * .5], .6, c, [0, 0, 0, 0]); Solid.add(x + a - .4, z + d - .4, x + a + .4, z + d + .4, 8); } for (const y of [7, 14]) for (const [a, d, e, f] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const k = 5 - y * .115; b.beam([x + a * k, y, z + d * k], [x + e * k, y, z + f * k], .28, c, [0, 0, 0, 0]); } b.box(x, 22, z, 6, 4, 6, c); b.box(x + 1, 22.8, z + 3.05, 3, 1.6, .1, lin(0xffd9a0), [5, 0, 1, 0]); b.beam([x, 25, z], [x + 8, 42, z + 30], .8, c, [0, 0, 0, 0]); b.beam([x, 25, z], [x, 34, z - 5], .5, c, [0, 0, 0, 0]); b.beam([x, 34, z - 5], [x + 8, 42, z + 30], .12, iron, [0, 0, 0, 0]); b.beam([x + 8, 42, z + 30], [x + 8, 16, z + 30], .1, iron, [0, 0, 0, 0]); b.box(x + 8, 42, z + 30, .5, .5, .5, lin(0xff2a1a), [5, 0, 12, 0]); }
  // gemi
  { const x0 = -400, x1 = -290, z = 466, h1 = lin(0x3a1f1c), h2 = lin(0x23282e), w = 8; const pf = [[x0, 2, 5], [x0 + 6, w - 1, 0], [x0 + 20, w, 0], [x1 - 22, w, 0], [x1 - 8, w * .6, 1], [x1, .3, 2.5]]; for (let i = 0; i < 5; i++) { const [a, p] = pf[i], [c, q2] = pf[i + 1], ya = 6 + pf[i][2] * .6, yc = 6 + pf[i + 1][2] * .8; for (const s of [1, -1]) { const A = [a, -2, z + s * p * .85], B = [c, -2, z + s * q2 * .85], C = [c, 1.5, z + s * q2], D = [a, 1.5, z + s * p], E = [c, yc, z + s * q2], F2 = [a, ya, z + s * p]; if (s > 0) { b.quad(A, B, C, D, h1, [3, 1, 0, 0]); b.quad(D, C, E, F2, h2, [3, 2, 0, 0]); } else { b.quad(B, A, D, C, h1, [3, 1, 0, 0]); b.quad(C, D, F2, E, h2, [3, 2, 0, 0]); } } b.quad([a, ya - .6, z + p], [c, yc - .6, z + q2], [c, yc - .6, z - q2], [a, ya - .6, z - p], rust, [0, 0, 0, 0]); } b.box(x0 + 16, 5.4, z, 16, 4, 12, lin(0xd9d2c0), [1, 3, .7, 0], { cw: 2.2, ch: 2 }); b.box(x0 + 15, 9.4, z, 12, 3, 10, lin(0xd9d2c0), [1, 5, .8, 0], { cw: 2, ch: 3 }); b.cyl(x0 + 13, 12.4, z, 1.8, 1.6, 5, 14, lin(0x9c3528)); chimneys.push(V(x0 + 13, 18, z)); for (const x of [-345, -315]) { b.beam([x, 5, z], [x, 22, z], .5, lin(0xc9a55a), [0, 0, 0, 0]); b.beam([x, 9, z], [x + 9, 19, z], .3, lin(0xc9a55a), [0, 0, 0, 0]); } for (let i = 0; i < 9; i++) put('konteyner', -365 + i * 6.6, z, 1.5708, 1, r.pick([0x9a3a28, 0x2f5a70, 0x4e6b3a, 0xb07a2a]), 5.4); }
  // deniz feneri ve mendirek
  { const x = 300, z = 520; b.box(x + 60, -3, z, 150, 4, 7, lin(0x5b564c)); b.cyl(x, 1, z, 4, 3.6, 2, 14, conc); for (let i = 0; i < 5; i++) b.cyl(x, 3 + i * 4, z, 2.6 - i * .22, 2.38 - i * .22, 4, 14, lin(i % 2 ? 0xe6dfd0 : 0xa5342a), [0, 0, 0, 0], false); b.cyl(x, 23, z, 2.2, 2.2, .4, 14, iron); b.cyl(x, 23.4, z, 1.1, 1.1, 2.2, 10, lin(0xffe2a0), [5, 0, 14, 0]); b.cyl(x, 25.6, z, 1.6, .1, 1.5, 12, lin(0xa5342a)); places.fener = V(x, 24.5, z); }
  add(b, sg); for (const k in tabK) scene.add(new THREE.Mesh(tabK[k].build(), signMat)); const sea = new THREE.Mesh(denizAgi(), dalgaMat()); sea.frustumCulled = false; deniz0 = sea; scene.add(sea); noReflect(sea);
}
function backdrop() { // şehrin arkasındaki tepeler
  const r = rng(9), b = new GeoB(), n = 90; for (const [R0, H, c] of [[640, 70, 0x2f3d2c], [900, 150, 0x3b4a50]]) { let p = null; for (let i = 0; i <= n; i++) { const a = Math.PI * (.97 + 1.06 * i / n), h = H * (.35 + .4 * Math.sin(i * .37 + H) + .25 * Math.sin(i * .91) + r() * .12) + 12, x = Math.cos(a) * R0 * 1.15, z = Math.sin(a) * R0 + 40, q = [x, Math.max(6, h), z]; if (p) { const e = v => [v[0] * .86, -2, v[2] * .86 + 5]; b.quad(e(p), e(q), q, p, lin(c)); } p = q; } }
  const m = new THREE.Mesh(b.build(40), new THREE.MeshLambertMaterial({ vertexColors: true })); m.frustumCulled = false; scene.add(m);
  const P = []; for (let i = 0; i < 420; i++) { const a = Math.PI * (1 + r()), R = r.range(560, 610); P.push(Math.cos(a) * R * 1.12, r.range(12, 42), Math.sin(a) * R + 40); } for (let i = 0; i < 60; i++) P.push(r.range(-900, 900), r.range(0, 3), r.range(900, 1100));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight, uTime: U.uTime }, vertexShader: `uniform float uTime;varying float f;void main(){f=.6+.4*sin(uTime*2.+position.x);vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=3.;gl_Position=projectionMatrix*p;}`, fragmentShader: `uniform float uNight;varying float f;void main(){gl_FragColor=vec4(vec3(1.,.65,.3)*f*uNight*1.1,1.);}` }); const pt = new THREE.Points(g, pm); pt.frustumCulled = false; scene.add(pt);
}
function streetProps() {
  const r = rng(321), nearCross = (v, arr) => arr.some(a => Math.abs(v - a) < 17);
  const isYard = (x, z) => blocks.some(b => b.open && b.d !== 'neonluk' && b.id !== '4,3' && x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1);
  const lamp = (x, z, rot) => { const i = put('lamp', x, z, rot, 1, 0xffffff, .12); lamps.push({ x: x + Math.sin(rot) * 1.95, y: 6.6, z: z + Math.cos(rot) * 1.95, r: 9, src: inst.lamp[i] }); };
  const deco = (x, z, rot, nx, nz) => { const d = districtAt(x, z), t = r(); if (t < .42 && d !== 'dumanli') tree(d === 'camlitepe' ? 'cam' : 'cinar', x, z, r, .85); else if (t < .54) put('cop', x, z, 0, 1, 0xffffff, .15); else if (t < .60) put('musluk', x, z, rot, 1, 0xffffff, .15); else if (t < .63 && (d === 'neonluk' || d === 'eskicarsi')) { put('bufe', x + nx * .9, z + nz * .9, rot, 1, 0xffffff, .15); const X = x + nx * .9, Z = z + nz * .9; Solid.add(X - 1.2, Z - 1.2, X + 1.2, Z + 1.2, 2.4); } };
  ZS.forEach((zz, j) => { const h = hwZ(j); for (let x = -470, k = 0; x < 470; x += 14, k++) { if (nearCross(x, XS)) continue; for (const s of [-1, 1]) { if (j === 8 && s > 0) { if (x > -40 && k % 2 === 0) lamp(x, zz + h + .8, Math.PI); continue; } if (k % 2 === (s > 0 ? 0 : 1)) lamp(x, zz + s * (h + .8), s > 0 ? Math.PI : 0); else deco(x, zz + s * (h + .9), s > 0 ? Math.PI : 0, 0, s); } } });
  XS.forEach((xx, i) => { const h = hwX(i); for (let z = -340, k = 0; z < 325; z += 14, k++) { if (nearCross(z, ZS)) continue; for (const s of [-1, 1]) { if (k % 2 === (s > 0 ? 0 : 1)) lamp(xx + s * (h + .8), z, s > 0 ? -Math.PI / 2 : Math.PI / 2); else deco(xx + s * (h + .9), z, s > 0 ? -Math.PI / 2 : Math.PI / 2, s, 0); } } });
}
function lightDecals() { // lamba altı ışık havuzları ve haleler
  const b = new GeoB(), e = [0, 0, 0, 0], uv = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const l of lamps) b.quad([l.x - l.r, .2, l.z + l.r], [l.x + l.r, .2, l.z + l.r], [l.x + l.r, .2, l.z - l.r], [l.x - l.r, .2, l.z - l.r], [1, .55, .22], e, uv);
  const mt = (f, x) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight, uRain: U.uRain, uSky: U.uSky }, ...f, ...x });
  const m = new THREE.Mesh(b.build(), mt({ vertexShader: `varying vec2 v;varying vec3 c;varying float d;attribute vec3 color;void main(){v=uv;c=color;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}`, fragmentShader: `varying vec2 v;varying vec3 c;varying float d;uniform float uNight;void main(){float r=length(v);float a=pow(max(1.-r,0.),2.2);gl_FragColor=vec4(c*a*.30*uNight*exp(-pow(d*.0035,2.)),1.);}` }, { polygonOffset: true, polygonOffsetFactor: -2 })); m.frustumCulled = false; scene.add(m); noReflect(m); G.lampZemin = m;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(l => [l.x, l.y + .1, l.z]), 3));
  const p = new THREE.Points(g, mt({ vertexShader: `varying float d;uniform float uRain;void main(){vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_PointSize=min(260.,(1500.+uRain*1600.)/max(d,1.));gl_Position=projectionMatrix*p;}`, fragmentShader: `varying float d;uniform float uNight,uRain;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-r,0.),2.6);gl_FragColor=vec4(vec3(1.,.55,.22)*a*uNight*(.38+uRain*.3)*exp(-d*.004),1.);}` })); p.frustumCulled = false; scene.add(p); G.lampGlow = p;
}
// Trafik ışıkları: faz 0 = kuzey-güney geçer
export const phase = (i, j) => { const t = (G.t + (i * 7 + j * 5)) % 24; return t < 10 ? 0 : t < 12 ? 1 : t < 22 ? 2 : 3; };
const tl = [];
function trafficLights() {
  XS.forEach((x, i) => ZS.forEach((z, j) => { if (i % 11 === 0 || j % 8 === 0) return; for (const [sx, sz, rot, ax] of [[1, 1, 0, 0], [-1, -1, Math.PI, 0], [1, -1, Math.PI / 2, 1], [-1, 1, -Math.PI / 2, 1]]) { const px = x + sx * (hwX(i) + .6), pz = z + sz * (hwZ(j) + .6); tl.push({ i, j, x: px + Math.sin(rot) * .28, z: pz + Math.cos(rot) * .28, ax }); G._tlp ||= []; G._tlp.push([px, pz, rot]); } }));
  const gm = new GeoB(); gm.box(0, 2.9, .1, .36, 1.05, .3, dark); gm.cyl(0, 0, 0, .1, .08, 3, 6, iron); const im = new THREE.InstancedMesh(gm.build(), cityMat, tl.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(); G._tlp.forEach(([x, z, r], i) => im.setMatrixAt(i, m.compose(V(x, .12, z), q.setFromAxisAngle(V(0, 1, 0), r), V(1, 1, 1)))); im.frustumCulled = false; scene.add(im);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(tl.length * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(tl.length * 3), 3));
  trafMesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 color;varying vec3 c;varying float d;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_PointSize=clamp(420./d,2.,90.);gl_Position=projectionMatrix*p;}`, fragmentShader: `varying vec3 c;varying float d;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(smoothstep(.35,.25,r)*3.+pow(max(1.-r,0.),2.)*.7)*exp(-d*.006),1.);}` })); trafMesh.frustumCulled = false; scene.add(trafMesh);
}
let tA = 0, near = [];
const kapiYakin = (k, p) => { const r = rooms[k]; return r && Math.abs(p.x - r.dc) < 9 && p.z > r.z1 - 1 && p.z < r.z1 + 13; };
export function updateCity(dt, p) {
  uFir.value = G.firtina || 0; deniz0.visible = !G.dalis; updateKnocks(dt); binaGuncelle(); if ((tA -= dt) < 0) { tA = .25; for (const u of ufak) { const b = u.o.boundingSphere, c = camera.position; if (b) { u.d = Math.hypot(b.center.x - c.x, b.center.z - c.z) - b.radius; u.o.visible = u.d < u.h * (u.h > 100 ? G.q?.es || 1 : 1); } } const a = trafMesh.geometry.attributes; tl.forEach((l, k) => { const f = (phase(l.i, l.j) + (l.ax ? 2 : 0)) % 4, c = f === 0 ? [.1, 1, .4] : f === 1 ? [1, .6, .05] : [1, .08, .04], y = f === 0 ? 3.17 : f === 1 ? 3.5 : 3.82; a.position.setXYZ(k, l.x, y, l.z); a.color.setXYZ(k, ...c); }); a.position.needsUpdate = a.color.needsUpdate = true; near = G.inside || G.deniz || G.tren ? inLamps.filter(l => !l.off && l.in === (G.deniz ? 'vapur' : G.tren ? 'tren' : G.inside)).sort((a, b) => dist2(a, p) - dist2(b, p)) : lamps.filter(l => !l.off && Math.abs(l.x - p.x) < 45 && Math.abs(l.z - p.z) < 45).concat(['salon', 'banka', 'atolye'].filter(k => sites[k === 'atolye' ? 'garaj' : k] && kapiYakin(k, p)).flatMap(k => inLamps.filter(l => !l.off && l.in === k).sort((a, b) => dist2(a, p) - dist2(b, p)).slice(0, 3))).sort((a, b) => dist2(a, p) - dist2(b, p)); }
  post.glow = G.inside ? [] : near.slice(0, 14).map(l => { const k = G.night * 2.6 * smooth(46, 26, dist2(l, p)); return { x: l.x, y: l.y, z: l.z, r: 9, c: [k, k * .52, k * .2] }; }); if (G.player?.car && G.night > .3) { const c = G.player.car; for (const s of [-1, 1]) { const q = c.point(s * c.d.w * .7, c.d.L / 2 + .5, .7); post.glow.push({ x: q.x, y: q.y, z: q.z, r: 3, c: [1.2, .95, .6] }); } }
  lampLights.forEach((l, i) => { const n = near[i]; if (!n) { l.intensity = 0; return; } l.position.set(n.x, n.y - .3, n.z); if (n.c) { l.color.setRGB(...n.c); l.intensity = 62 * n.k; return; } l.color.setHex(0xffb469); l.intensity = 95 * G.night * clamp((42 - dist2(n, p)) / 14, 0, 1); });
}
// ---------- Yol bulma ----------
export function nearestNode(p) { let b = null, bd = 1e9; for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) { const d = Math.abs(XS[i] - p.x) + Math.abs(ZS[j] - p.z); if (d < bd) { bd = d; b = [i, j]; } } return b; }
export function findPath(a, b) { // düğümler arası A* (ızgara üzerinde)
  const s = nearestNode(a), e = nearestNode(b), K = (i, j) => i * 9 + j, open = [[0, s[0], s[1]]], g = { [K(...s)]: 0 }, from = {}; const hh = (i, j) => Math.abs(XS[i] - XS[e[0]]) + Math.abs(ZS[j] - ZS[e[1]]);
  while (open.length) { open.sort((x, y) => x[0] - y[0]); const [, i, j] = open.shift(); if (i === e[0] && j === e[1]) break; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = i + di, m = j + dj; if (n < 0 || m < 0 || n > 11 || m > 8) continue; const c = g[K(i, j)] + Math.abs(XS[n] - XS[i]) + Math.abs(ZS[m] - ZS[j]), k = K(n, m); if (g[k] === undefined || c < g[k]) { g[k] = c; from[k] = [i, j]; open.push([c + hh(n, m), n, m]); } } }
  const out = []; let c = e; while (c) { out.unshift({ x: XS[c[0]], z: ZS[c[1]], i: c[0], j: c[1] }); if (c[0] === s[0] && c[1] === s[1]) break; c = from[K(...c)]; }
  while (out.length > 1 && dist2(a, out[1]) < dist2(out[0], out[1]) + 4) out.shift(); while (out.length > 1 && dist2(b, out[out.length - 2]) < dist2(out[out.length - 1], out[out.length - 2]) + 4) out.pop(); return out;
}
