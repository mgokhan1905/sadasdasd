// Yollar, kaldırımlar, çimen ve deniz: doku katmanları doku/ klasöründen (arac/doku.py üretir)
import { THREE, G, NOISE } from './util.js';
import { U, renderer } from './render.js';
import { XS, ZS } from './city.js';
import { uKiyi, KX0, KZ0, KN, KM, KC } from './kiyi.js';
const SS = 'float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n'; // iki yönde de tanımlı smoothstep
const duz = L => { const d = new Uint8Array(28); L.forEach((c, i) => d.set([...c, 255], i * 4)); const t = new THREE.DataArrayTexture(d, 1, 1, 7); t.needsUpdate = true; return t; }; // doku inmezse düz renk
export const uSade = { value: 0 }; // 1: sade çizim (düşük kalite)
export const tZ = { value: duz([[27, 26, 27], [74, 70, 63], [32, 40, 9], [82, 76, 27], [69, 67, 61], [20, 20, 20], [150, 140, 124]]) }, tN = { value: duz(Array(7).fill([128, 128, 128])) };

const diz = []; export function suzme(n) { const gl = renderer.getContext(); for (const [H, t, an] of diz) if (an) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(H, t); gl.texParameterf(H, an.TEXTURE_MAX_ANISOTROPY_EXT, n); renderer.state.reset(); } } // eğik bakışta doku keskinliği
export async function zeminYukle(say) {
  const gl = renderer.getContext(), N = G.tel ? 512 : 1024, L = 7, H = gl.TEXTURE_2D_ARRAY; let bit = 0;
  const dizi = async (ad, ic, u) => {
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(H, tex); gl.texStorage3D(H, Math.log2(N) + 1, ic, N, N, L); renderer.state.reset();
    await Promise.all(Array.from({ length: L }, async (_, i) => {
      const r = await fetch(`doku/${ad}${i}.jpg`); if (!r.ok) throw Error(`doku/${ad}${i} ${r.status}`); const im = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: N, resizeHeight: N, resizeQuality: 'high' });
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(H, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texSubImage3D(H, 0, 0, 0, i, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close(); renderer.state.reset(); say?.(++bit / (L * 2));
    }));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(H, tex); gl.generateMipmap(H); const q = (a, b) => gl.texParameteri(H, a, b); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); q(gl.TEXTURE_MAG_FILTER, gl.LINEAR); q(gl.TEXTURE_WRAP_S, gl.REPEAT); q(gl.TEXTURE_WRAP_T, gl.REPEAT);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(H, an.TEXTURE_MAX_ANISOTROPY_EXT, G.tel ? 2 : G.q?.far > 1000 ? 8 : 4); renderer.state.reset();
    diz.push([H, tex, an]); const t = new THREE.DataArrayTexture(null, N, N, L), p = renderer.properties.get(t); p.__webglTexture = tex; p.__webglInit = true; p.__version = t.version; u.value = t;
  };
  await Promise.all([dizi('z', gl.SRGB8_ALPHA8, tZ), dizi('n', gl.RGBA8, tN)]);
}

// ---------- Zemin ----------  tür: 0 asfalt, 1 kaldırım, 2 çimen/toprak, 3 beton saha, 4 parke taşı
export const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
groundMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uNight: U.uNight, uTime: U.uTime, uWet: U.uWet, uRain: U.uRain, tRef: U.tRef, uRefM: U.uRefM, uRefOn: U.uRefOn, uSade, xs: { value: XS }, zs: { value: ZS }, tZ, tN });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 ext;varying float vT;varying vec3 vW,vGn;varying vec4 vR;uniform mat4 uRefM;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvT=ext.x;vW=position;vGn=normal;vR=uRefM*vec4(position,1.);`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vT;varying vec3 vW,vGn;varying vec4 vR;uniform sampler2D tRef;uniform highp sampler2DArray tZ,tN;uniform float uNight,uTime,uWet,uRain,uRefOn,xs[12],zs[9];${SS}${NOISE}
  float ln(float d,float h){float w=fwidth(d);return 1.-ss(h-w,h+w,abs(d));}
  uniform float uSade;float gU;vec2 gX,gY;const mat2 R1=mat2(.8,.6,-.6,.8);
  // iki dönük örnek gürültüyle karışır: karo tekrarı görünmez
  void doku(float l,vec2 p,float m,float k,out vec3 c,out vec3 n){vec2 q=p/m,a=gX/m,b=gY/m;float w=k>0.&&uSade<gU?ss(.40,.60,vn(p*k))*gU:0.;if(w<.996){c=textureGrad(tZ,vec3(q,l),a,b).rgb;n=textureGrad(tN,vec3(q,l),a,b).rgb;n.xy=n.xy*2.-1.;}
    if(w>.004){vec2 q2=R1*q*.83+.37,a2=R1*a*.83,b2=R1*b*.83;vec3 c2=textureGrad(tZ,vec3(q2,l),a2,b2).rgb,n2=textureGrad(tN,vec3(q2,l),a2,b2).rgb;n2.xy=(n2.xy*2.-1.)*R1;if(w<.996){c=mix(c,c2,w);n=mix(n,n2,w);}else{c=c2;n=n2;}}}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    vec2 P=vW.xz;if(P.y>900.)P-=vec2(40.,1260.);float dik=step(abs(vGn.y),.5);if(dik>.5)P=vec2(vW.x+vW.z,vW.y);gX=dFdx(P);gY=dFdy(P);gU=1.-ss(45.,75.,distance(vW,cameraPosition));
    float n1=fbm(P*.12),n2=fbm(P*2.3),rgh=.95,pud=0.,cdG=distance(vW,cameraPosition),fd=1.-ss(40.,130.,cdG),yk=.5,nk=1.;vec2 eg=vec2(0.);vec3 zc,zn;
    float dx=1e3,dz=1e3,hx=8.,hz=8.;if(vT<1.5||vT>3.5){for(int i=0;i<12;i++){float d=vW.x-xs[i];if(abs(d)<abs(dx)){dx=d;hx=i==5?11.:8.;}}for(int j=0;j<9;j++){float d=vW.z-zs[j];if(abs(d)<abs(dz)){dz=d;hz=(j==4||j==8)?11.:8.;}}}
    if(vT<.5){
      doku(0.,P,1.5,.45,zc,zn);yk=zn.z;eg=zn.xy*.55;vec3 as=zc*vec3(.52,.51,.52)*(.72+.56*n1);rgh=.93-.1*yk;
      bool iv=abs(dx)<hx,ih=abs(dz)<hz;float a=iv?dx:dz,b=iv?dz:dx,ha=iv?hx:hz,hb=iv?hz:hx,l=iv?P.y:P.x,yol=iv!=ih?1.:0.,m=0.;
      // lastik izleri: taşlar parlamış, zift çıkmış
      float tr=yol*(1.-ss(.25,.75,abs(abs(abs(a)-ha*.5)-.8)))*(.6+.6*vn(vec2(l*.07,a)));as*=1.-tr*.2;rgh-=tr*.16;eg*=1.-tr*.4;
      as*=1.-.3*yol*ss(.5,.0,abs(abs(a)-ha*.5))*ss(.4,.75,vn(vec2(a*1.5,l*.13)+4.)); // yağ damlaları
      // dikdörtgen yamalar
      {vec2 g=P/vec2(6.3,8.7),c=floor(g),f=fract(g);float h=h21(c+3.);if(h<.24){vec2 s=vec2(.16+.3*h21(c+7.),.1+.3*h21(c+11.)),d=(abs(f-.5)-s)*vec2(6.3,8.7);d+=(vn(P*5.)-.5)*.05;float e=max(d.x,d.y),ic=1.-ss(-.02,.02+fwidth(e),e),kn=1.-ss(.03,.06+fwidth(e),abs(e));as=mix(as,as*(h<.13?.62:1.22),ic);as*=1.-kn*.6;rgh=mix(rgh,.62,kn);eg=mix(eg,eg*.3,kn);eg+=(step(d.y,d.x)>.5?vec2(sign(f.x-.5),0.):vec2(0.,sign(f.y-.5)))*(1.-ss(0.,.05,abs(e-.02)))*.25;}}
      // çatlaklar: uzun damarlar ve timsah sırtı
      {vec2 cw=P+(vec2(vn(P*1.7),vn(P*1.7+9.))-.5)*.5;float ck=abs(fbm(cw*.33)-.5),cg=fwidth(ck);float c1=(1.-ss(.0025,.005+cg,ck))*ss(.42,.55,n1)*fd*clamp(.006/max(cg,.001),.25,1.);
       float tb=ss(.62,.72,vn(P*.21+31.))*fd;if(tb>0.)c1=max(c1,tb*ss(.35,.75,textureGrad(tZ,vec3(cw/9.,5.),gX/9.,gY/9.).r)*.85);as*=1.-c1*.72;yk-=c1*.4;float zf=ss(.66,.7,vn(P*.09+17.))*(1.-ss(.007,.009,ck+(vn(P*9.)-.5)*.004));as*=1.-zf*.55;rgh=mix(rgh,.5,zf);eg*=1.-zf*.85;}
      vec3 mc=vec3(.60,.585,.53);
      if(yol>.5){float q=abs(b)-hb;
        if(q>6.){float e=ha>10.?ln(abs(a)-.16,.06):ln(a,.07)*step(.45,fract(l/7.));m=max(m,e);if(ha>10.)m=max(m,ln(abs(a)-5.2,.06)*step(.5,fract(l/6.)));}
        m=max(m,ln(q-5.5,.2)*step(.0,a*sign(b)*(iv?-1.:1.)));
        m=max(m,ln(q-2.7,1.5)*ss(.0,.06,fract(a/1.1)-.45)*ss(0.,.06,.97-fract(a/1.1)));
        float ke=ha-abs(a);as*=1.-.45*ss(1.5,.1,ke);
        // oluk: toz, yaprak kırığı; ızgara
        if(ke<1.3){vec3 tc,tn;doku(3.,P,1.1,0.,tc,tn);float ol=ss(1.1,.05,ke+(vn(P*vec2(1.3,1.7))-.5)*.9);as=mix(as,vec3(.115,.10,.082)*(.3+3.*tc.r),ol*.6);eg=mix(eg,tn.xy*.6,ol*.6);
          float gl=mod(l,29.)-14.;if(abs(gl)<.42&&ke>.06&&ke<.52){vec2 u=vec2(gl/.42,(ke-.29)/.23);float cv=step(.86,max(abs(u.x),abs(u.y))),br=max(cv,ss(.32,.4,abs(fract(gl*9.)-.5)));as=mix(vec3(.004),vec3(.085,.08,.075)*(.7+.6*n2),br);rgh=mix(.95,.42,br);eg=vec2(0.);yk=br;m=0.;}}
        if(iv){float mh=length(vec2(dx-1.8,mod(P.y,47.)-20.));if(mh<.52){float ic=step(mh,.45);vec2 u=vec2(dx-1.8,mod(P.y,47.)-20.);vec2 iz=abs(fract(u*R1*11.)-.5);float kb=ss(.2,.28,max(iz.x,iz.y));as=mix(as*.55,vec3(.075,.072,.07)*(.55+.6*kb),ic)*(1.-.8*(1.-ss(.0,.012+fwidth(mh),abs(mh-.45))));rgh=mix(rgh,.38+.2*n2,ic);eg*=1.-ic;m=0.;yk=kb;}}}
      {float ry=vW.z-zs[4],rz=abs(abs(ry)-.72);if(abs(vW.x)<484.&&abs(ry)<2.){ // tramvay yatağı: parke ve ray
        vec3 tc,tn;doku(4.,P,1.7,0.,tc,tn);float yt=1.-ss(1.32,1.4,abs(ry));as=mix(as,tc*.42,yt);eg=mix(eg,tn.xy*.8,yt);yk=mix(yk,tn.z,yt);rgh=mix(rgh,.8,yt);float w=fwidth(ry),ra=1.-ss(.035,.035+w,rz),ov=1.-ss(.02,.03+w,abs(rz-.06));as=mix(as,vec3(.36,.35,.33),ra*.9);as*=1.-ov*.8;rgh=mix(rgh,.24,ra);eg*=1.-ra;m*=1.-yt;}}
      m*=ss(.12,.5,n2*.75+yk*.5-.1)*(1.-tr*.35);as=mix(as,mc*(.75+.35*yk),m*.9);rgh=mix(rgh,.72,m);diffuseColor.rgb=as;
      pud=ss(.50,.66,n1*.75+n2*.12+.18*ss(4.,8.,min(abs(dx),abs(dz)))+tr*.05);
    }else if(vT<1.5||vT>3.5){
      float ex=vW.z>341.||vW.z<-358.2?-1.:abs(dx)-hx,ez=abs(vW.x)>485.9&&vW.z<341.?-1.:abs(dz)-hz,ke=min(ex<0.?1e3:ex,ez<0.?1e3:ez);bool kx=(ex<0.?1e3:ex)<(ez<0.?1e3:ez);float bo=max(dik,1.-ss(.29,.3+fwidth(ke),ke));vec3 vc=diffuseColor.rgb;
      if(vT<1.5){doku(1.,P,2.,.6,zc,zn);yk=zn.z;vec2 q=P/.45,w=fwidth(q),c=floor(q),f=fract(q);float h=h21(c),h2=h21(c+51.),j=min(min(f.x,f.y),min(1.-f.x,1.-f.y)),jw=max(w.x,w.y),nr=1.-ss(.25,.9,jw);
        vec3 sc=zc*vec3(3.3,3.6,4.2)*vc*(.72+.36*n1);sc*=mix(1.,.8+.36*h+.0*h2,nr);sc*=mix(vec3(1.),mix(vec3(1.05,.98,.9),vec3(.95,1.,1.05),h2),nr);
        float gz=1.-ss(.012,.035+jw,j);sc*=1.-gz*.55*nr;yk=mix(yk,0.,gz*nr);eg=zn.xy*.5+(vec2(h,h2)-.5)*.05*nr;vec2 kn=vec2(f.x<.5?-1.:1.,0.);if(min(f.y,1.-f.y)<min(f.x,1.-f.x))kn=vec2(0.,f.y<.5?-1.:1.);eg+=kn*(1.-ss(.0,.05,j))*.5*nr;
        if(h>.9){float kc=abs(f.x-.5+(f.y-.5)*(h2*2.-1.)+(vn(P*9.)-.5)*.25),kw=1.-ss(.01,.022+jw,kc);sc*=1.-kw*.7*nr;} // kırık taş
        sc*=1.-.3*ss(.80,.9,vn(P*1.9+3.))-.2*ss(.6,.85,vn(P*.6+13.)); // sakız, leke
        {vec3 yc=vec3(.05,.075,.02);sc=mix(sc,yc,gz*nr*ss(.55,.75,vn(P*.8+40.))*.7);} // derzde ot
        diffuseColor.rgb=sc;rgh=.9;pud=ss(.62,.8,n1+n2*.15)*.7;
      }else{doku(4.,P,2.1,0.,zc,zn);yk=zn.z;eg=zn.xy*.95;diffuseColor.rgb=zc*3.7*vc*(.62+.55*n1)*(.85+.3*vn(P*.9));rgh=.9-.22*yk;pud=ss(.55,.7,n1);}
      if(bo>0.){vec3 bc,bn;vec2 bp=P*1.7;gX*=1.7;gY*=1.7;doku(1.,bp,2.,0.,bc,bn);float al=dik>.5?P.x:kx?P.y:P.x,t=fract(al/.95),w=fwidth(al/.95),jo=1.-ss(.008,.016+w,min(t,1.-t)),h=h21(vec2(floor(al/.95),kx?1.:2.));
        vec3 g=bc*vec3(1.02,1.,.98)*(.85+.4*h)*(.75+.45*vn(P*37.)*step(cdG,25.)+.2*step(25.,cdG));g*=1.-jo*.6;g*=1.-.45*dik*ss(.13,.0,vW.y);g*=1.-.4*(1.-ss(.0,.012+fwidth(ke),abs(ke-.3)))*(1.-dik);diffuseColor.rgb=mix(diffuseColor.rgb,g,bo);eg=mix(eg,bn.xy*.6+(kx?vec2(-sign(dx),0.):vec2(0.,-sign(dz)))*ss(.05,.0,ke)*.7,bo);rgh=mix(rgh,.78,bo);pud*=1.-bo;}
    }else if(vT<2.5){
      vec3 vc=diffuseColor.rgb,tc,tn;doku(2.,P,1.7,.3,zc,zn);doku(3.,P,2.6,.23,tc,tn);float ye=ss(-.02,.10,(vc.g-vc.r)/max(vc.g,.01)+(vn(P*.7)-.5)*.12);float cp=ss(.68,.84,vn(P*.19+7.)+(tn.z-.5)*.25);
      vec3 gc=zc*vec3(6.6,5.4,13.)*vc*(.7+.6*n1);gc=mix(gc,gc*vec3(1.25,1.05,.7),ss(.4,.8,vn(P*.33)));vec3 sc=vec3(dot(tc,vec3(.35,.45,.2))*3.4)*vc;gc=mix(gc,vec3(.17,.135,.085)*(.35+2.4*tc.r),cp*.75);
      gc=mix(gc,vec3(dot(gc,vec3(.3,.6,.1)))*vec3(.95,1.08,.55),.45*ss(.06,.16,vc.r))*mix(1.,.62,ss(.06,.16,vc.r));diffuseColor.rgb=mix(sc,gc,ye)*(.85+.3*n2);eg=mix(tn.xy,mix(zn.xy,tn.xy,cp),ye)*.9;rgh=1.;yk=zn.z;
    }else{
      doku(1.,P,2.4,.35,zc,zn);yk=zn.z;vec3 vc=diffuseColor.rgb;eg=zn.xy*.6;diffuseColor.rgb=zc*3.6*vc*(.6+.6*n1)*(.85+.2*n2);
      if(dik>.5){vec2 q=P/vec2(1.5,.62);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),w=fwidth(q);float j=min(min(f.x,1.-f.x)*1.5,min(f.y,1.-f.y)*.62);diffuseColor.rgb*=(.75+.5*h21(floor(q)))*(1.-.65*(1.-ss(.01,.03+w.x+w.y*.6,j)));float su=ss(-.4,-1.25,vW.y+(n2-.5)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.03,.012)*(.6+n2),su*.88);rgh=mix(.92,.35,su);}
      else{vec2 q=P/6.,f=fract(q);float j=min(min(f.x,f.y),min(1.-f.x,1.-f.y))*6.,jz=1.-ss(.02,.035+fwidth(j),j);diffuseColor.rgb*=1.-.55*jz;eg*=1.-jz;yk-=jz*.5;vec2 cw=P+(vec2(vn(P*1.3),vn(P*1.3+9.))-.5)*.7;float ck=abs(fbm(cw*.27+3.)-.5);float c1=(1.-ss(.002,.0045+fwidth(ck),ck))*ss(.45,.6,vn(P*.11))*fd;diffuseColor.rgb*=1.-c1*.6;
        float yg=ss(.62,.82,vn(P*.22+4.));diffuseColor.rgb*=1.-.42*yg;rgh=mix(.92,.6,yg);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.08,.025),max(jz,c1)*ss(.55,.75,vn(P*.5+22.))*.6);pud=ss(.5,.65,n1+n2*.1);}
    }
    // su önce çukurları doldurur
    float wt=uWet*(.26+.74*pud),dol=ss(yk*.75,yk*.75+.3,pud*uWet*1.2)*step(.01,uWet);if(vT>1.5&&vT<2.5)wt*=.25;if(dik>.5)wt*=.4;diffuseColor.rgb*=1.-wt*.45;eg*=(1.-dol*.93)*(1.-dik);`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(rgh,rgh*.62,uWet*.8),.1,dol*(vT>1.5&&vT<2.5?.3:1.));`)
    .replace('#include <normal_fragment_maps>', `normal=normalize(normal+(viewMatrix*vec4(eg.x,0.,eg.y,0.)).xyz);`)
    .replace('#include <opaque_fragment>', `
    if(uRefOn>.5&&wt>.03&&dik<.5){vec3 vd=normalize(cameraPosition-vW);float fr=.05+.95*pow(1.-max(vd.y,0.),4.);
      vec2 rp=(vec2(vn(P*3.+uTime*1.3),vn(P*3.+7.-uTime*1.1))-.5)*(.002+.005*uRain)+eg*.03*(1.-pud*.9);
      vec2 ru=vR.xy/vR.w+rp;float bl=.004+.02*(1.-pud);vec3 rc=vec3(0.);for(int i=-2;i<=2;i++)rc+=texture2D(tRef,clamp(ru+vec2(0.,float(i)*bl),.002,.998)).rgb;rc=min(rc*.2,vec3(6.));
      outgoingLight=mix(outgoingLight,rc,clamp(wt*fr*(.35+.8*max(pud*.8,dol)),0.,.9));}
    #include <opaque_fragment>`);
};

// ---------- Deniz ----------  kameranın çevresinde sıklaşan ağ; yükseklik ada.js dalga() ile aynı
export const denizAgi = () => { const A = 84, N = 46, p = [0, 0, 0], ix = []; for (let i = 1; i <= N; i++) { const r = i < 24 ? i * 2.6 : 62.4 * Math.pow(1.163, i - 24); for (let j = 0; j < A; j++) { const a = (j + (i & 1) * .5) / A * 6.28319; p.push(Math.sin(a) * r, 0, Math.cos(a) * r); } } for (let j = 0; j < A; j++) ix.push(0, 1 + j, 1 + (j + 1) % A); for (let i = 0; i < N - 1; i++) for (let j = 0; j < A; j++) { const a = 1 + i * A + j, b = 1 + i * A + (j + 1) % A, c = a + A, d = b + A; ix.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
const KARA = `uniform sampler2D kY;float dogal(vec2 p){return -texture(kY,(p-vec2(${KX0}.,${KZ0}.))/vec2(${KN * KC}.,${KM * KC}.)).r;}
  float kara(vec2 p){vec2 b=vec2(abs(p.x+260.)-210.,p.y-450.),s=abs(p-vec2(0.,-14.))-vec2(520.,370.);float a=min(length(max(s,0.))+min(max(s.x,s.y),0.),length(max(b,0.))+min(max(b.x,b.y),0.));vec2 i=p-vec2(40.,1260.);float t=atan(i.x,i.y);a=min(a,length(i)-(150.+13.*sin(2.*t+1.2)+7.*sin(5.*t)+3.*sin(9.*t+2.)));return p.y<700.?min(a,dogal(p)):a;}`;
export const uFir = { value: 0 };
export const dalgaMat = () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uNight: U.uNight, tRef: U.tRef, uRefM: U.uRefM, uRefOn: U.uRefOn, sunD: U.uSun, sunC: U.uSunC, sky: U.uSky, skyT: U.uSkyT, sea: U.uSea, kY: uKiyi, uRain: U.uRain, uFir, tZ, tN },
  vertexShader: `varying vec3 w;varying vec4 r;varying vec2 eT;uniform mat4 uRefM;uniform float uTime,uRain,uFir;${KARA}void main(){vec2 c=floor(cameraPosition.xz/2.)*2.;vec2 p=position.xz+c;p.y=clamp(p.y,-1700.,1900.);p.x=clamp(p.x,-1700.,1700.);float d=distance(p,cameraPosition.xz),f=smoothstep(230.,110.,d)*smoothstep(1.,14.,kara(p));
    float a1=p.x*.11+uTime*1.1,a2=p.y*.17-uTime*1.35+p.x*.05,k=1.+uRain*1.1,b1=p.x*.09+p.y*.13-uTime*1.2,b2=p.y*.21-p.x*.07+uTime*1.7;float h=(sin(a1)*.13+sin(a2)*.11)*k+uFir*(sin(b1)*.7+sin(b2)*.3);
    eT=f*(k*vec2(cos(a1)*.0143+cos(a2)*.0055,cos(a2)*.0187)+uFir*vec2(cos(b1)*.063-cos(b2)*.021,cos(b1)*.091+cos(b2)*.063));w=vec3(p.x,-1.5+h*f,p.y);r=uRefM*vec4(w.x,-1.5,w.z,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: `varying vec3 w;varying vec4 r;varying vec2 eT;uniform float uTime,uNight,uRefOn,uRain,uFir;uniform sampler2D tRef;uniform highp sampler2DArray tZ,tN;uniform vec3 sunD,sunC,sky,skyT;uniform vec2 sea;${SS}${NOISE}
  const mat2 R=mat2(.8,.6,-.6,.8),Q=mat2(.29,.957,-.957,.29);
  vec3 D(vec2 p){vec3 q=texture(tN,vec3(p,5.)).rgb;return vec3(q.xy*2.-1.,q.z);}
  ${KARA}
  void main(){vec2 p=w.xz+sea;float d=distance(cameraPosition,w),t=uTime,uz=ss(40.,600.,d),sert=1.+uRain*.5+uFir*1.2;
    vec3 a=D(p/41.+vec2(t*.022,t*.013)),b=D(R*p/15.+vec2(-t*.05,t*.034)),c=D(Q*p/5.1+vec2(t*.09,-t*.06)),e=D(R*Q*p/1.7+vec2(-t*.16,t*.13));
    float yuk=a.z*.6+b.z*.4;vec2 g=a.xy*.42+(b.xy*R)*.40+(c.xy*Q)*.30+(e.xy*(R*Q))*.20*(1.-ss(15.,60.,d));g*=.62*sert;g*=1.-.55*uz;
    if(uRain>.05&&d<40.){vec2 q=p*2.2,ci=floor(q);float h=h21(ci),ft=fract(t*1.1+h*7.);vec2 o=fract(q)-.5-(vec2(h21(ci+3.),h21(ci+5.))-.5)*.5;float l=length(o),hl=sin((l-ft*.45)*45.)*ss(.09,.0,abs(l-ft*.45))*(1.-ft);g+=o/max(l,.01)*hl*uRain*.5*(1.-d/40.);}
    vec3 n=normalize(vec3(g.x-eT.x*1.2,1.,g.y-eT.y*1.2)),v=normalize(cameraPosition-w);
    float ks=min(kara(w.xz),200.),sg=max(ss(900.,1000.,w.z),w.z<700.?ss(4.,1.,dogal(w.xz)-ks):0.)*(1.-ss(0.,30.,ks)),nv=max(dot(n,v),0.);
    float f=.02+.98*pow(1.-max(nv,.04),5.)/(1.+uz*.9);
    vec3 dip=mix(vec3(.030,.105,.095),vec3(.008,.052,.075),ss(0.,70.,ks));dip=mix(dip,vec3(.13,.30,.25),sg*.85);dip*=.8+.4*vn(p*.012);
    float gun=1.-uNight;vec2 vh=normalize(v.xz+1e-4);float arka=pow(max(dot(-vh,normalize(sunD.xz+1e-4)),0.),3.)*.8+.35;dip+=vec3(.012,.085,.070)*ss(.52,.95,yuk+length(g)*.25)*arka*gun*(1.-uz);dip*=mix(1.,.07,uNight);
    vec3 rd=reflect(-v,n);rd.y=abs(rd.y);vec3 rf=mix(sky,skyT,ss(0.,.65,rd.y))*mix(.92,.8,uNight);
    if(uRefOn>.5){vec2 ru=r.xy/r.w+g*vec2(.07,.13)*(1.-.5*uz);vec3 q=texture2D(tRef,clamp(ru,.002,.998)).rgb+texture2D(tRef,clamp(ru+vec2(0.,.012),.002,.998)).rgb+texture2D(tRef,clamp(ru-vec2(0.,.012),.002,.998)).rgb;rf=min(q/3.,vec3(8.));}
    vec3 col=mix(dip,rf,f);
    float rs=max(dot(normalize(vec3(rd.x,rd.y,rd.z)),sunD),0.);col+=sunC*(pow(rs,mix(700.,110.,uz))*mix(7.,2.2,uz)+pow(rs,28.)*.10)*mix(1.,.16,uNight);
    // köpük: kıyıya vuran şerit, dalga tepeleri
    float k1=texture(tZ,vec3(R*p/6.5+vec2(t*.012,-t*.02),5.)).r,k2=texture(tZ,vec3(Q*p/2.3+vec2(-t*.02,t*.015),5.)).r,kd=max(k1,k2*.8);
    float ser=ks+(vn(w.xz*.16)-.5)*3.+sin(t*.7+vn(w.xz*.05)*9.)*(sg>.0?1.8:.5),kiy=ss(sg>0.?6.:2.2,0.,ser)+.6*ss(1.1,0.,abs(ser-7.))*step(.001,sg);
    float tep=ss(.80-.16*uFir-.05*uRain,1.02-.12*uFir,yuk+.16*vn(p*.09+t*.05))*(1.-ss(250.,700.,d));float kp=clamp(max(kiy*(.25+.9*kd),tep*(.15+1.1*kd)),0.,1.);
    col=mix(col,(sky*.55+sunC*.10*max(sunD.y,.1)+vec3(.16,.18,.18)*gun)*mix(1.,.6,uNight),kp*.82);
    gl_FragColor=vec4(mix(sky*.92,col,exp(-pow(d*.0021,2.))),1.);}`,
});
