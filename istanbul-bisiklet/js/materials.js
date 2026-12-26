// Prosedürel dokular ve gölgelendirici yamaları
import * as THREE from 'three';
import { picture } from './models.js';
import { G, tex, fbm, vnoise, rnd, clamp } from './core.js';
export const M = {};
const U = o => ({ tG: G.ground, tN: G.noise, uNight: G.night, uTime: G.time, uWet: G.wet, uRain: G.rain, ...o });
export function patch(m, id, { uni = {}, vp = '', v = '', fp = '', col = '', rough = '', norm = '', emi = '' }) {
  m.customProgramCacheKey = () => id; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U(uni));
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;\n' + vp).replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz; vWN=normal;\n' + v);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D tG,tN; uniform float uNight,uTime,uWet,uRain; vec3 gN; float gR,gM,gW; vec3 gE;\nfloat h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 ring(vec2 p){ vec2 c=floor(p), o=vec2(0.); for(int i=0;i<2;i++)for(int j=0;j<2;j++){ vec2 g=c+vec2(i,j)-.0; float h=h21(g), t=fract(uTime*(.9+h*.5)+h*7.); vec2 d=p-g-vec2(h21(g+3.1),h21(g+7.7))*.8; float l=length(d)+1e-4, w=l-t*.55; o+=d/l*sin(w*60.)*smoothstep(.06,.0,abs(w))*(1.-t); } return o; }
// ıslak zemin: su birikintisi maskesi, koyulaşma, halka dalgalar
void wetG(inout vec3 c,vec2 q,float por,float slope){ if(uWet<.01) return; float n=texture2D(tN,q*.013).r*.62+texture2D(tN,q*.071+.3).g*.38; float pu=smoothstep(.50,.60,n*slope)*uWet; float fd=exp(-length(vW-cameraPosition)*.05); c*=mix(1.,mix(por,por*.82,pu),uWet); gR=mix(gR,.34,uWet); gR=mix(gR,.05,pu); gN*=mix(1.,.55,uWet)*(1.-pu); if(uRain>.05) gN.xy+=ring(q*3.1)*uRain*fd*(.12+.5*pu); gW=uWet*(.42+.58*pu)*slope; gM=0.; }
` + fp)
      .replace('#include <color_fragment>', '#include <color_fragment>\n gN=vec3(0.,0.,1.); gR=.85; gM=0.; gE=vec3(0.); gW=0.;\n' + col)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;' + rough).replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (norm || '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=gE;' + emi).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=1.-clamp(gW,0.,1.)*.9;');
  }; return m;
}
// zemin normal dokusu: dünya XZ düzleminde teğet uzayı
const FLATN = 'normal=normalize(normal+(viewMatrix*vec4(gN.x,0.,gN.y,0.)).xyz);';
// fotoğraf dokuları (Poly Haven, CC0)
export async function photoTextures() { const g = async (n, c) => { const t = await picture(`w_${n}_${c ? 'c' : 'n'}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (c) t.colorSpace = THREE.SRGBColorSpace; return t; }, p = n => Promise.all([g(n, 1), g(n, 0)]); const [plaster, brick, stone] = await Promise.all([p('plaster-white'), p('brick-red'), p('concrete')]); M.ph = { plaster, brick, stone }; }
export function initTextures(progress) {
  const r = rnd(3);
  { const n = 512, d = new Uint8Array(n * n * 4); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const u = x / n, v = y / n; d[i] = clamp((fbm(u, v, 6, 5) - .5) * 1.5 * 255 + 128, 0, 255); d[i + 1] = clamp((fbm(u + .37, v, 24, 4) - .5) * 1.6 * 255 + 128, 0, 255); d[i + 2] = r() * 255; d[i + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; G.noise.value = t; }
  const T = M.T = { ph: M.ph };
  T.asphalt = tex(512, (u, v) => { const a = fbm(u, v, 90, 2), b = fbm(u, v, 6, 3), s = r(), c = .27 + a * .1 + b * .07 + (s > .93 ? .14 : 0) - (s < .1 ? .06 : 0); return [c, c * .985, c * .96, a * .6 + s * .4]; }, true, 1.1);
  // İstanbul kilit parkesi
  T.paver = tex(512, (u, v) => { const N = 10; let y = v * N * 2, row = Math.floor(y), x = u * N + (row % 2) * .5, ix = Math.floor(x); const fx = x - ix, fy = y - row, d = Math.min(fx, 1 - fx, (fy) * .5, (1 - fy) * .5), g = clamp((d - .015) * 22, 0, 1), t = vnoise(((ix % N) + N) % N * 1.7 + .5, row * 1.3 + .5, 97), n = fbm(u, v, 60, 2), c = (.44 + t * .16 + n * .1) * (.45 + .55 * g); return [c * 1.02, c * .97, c * .9, g * .8 + n * .2]; }, true, 2.4);
  T.cobble = tex(512, (u, v) => { const N = 14; let y = v * N, row = Math.floor(y), x = u * N + (row % 2) * .5, ix = Math.floor(x); const wx = vnoise(ix % N * 2.3, row * 1.9, 97) * .16, fx = x - ix - .5 + wx - .08, fy = y - row - .5, d = 1 - Math.pow(Math.pow(Math.abs(fx) * 2, 4) + Math.pow(Math.abs(fy) * 2, 4), .25), g = clamp(d * 5, 0, 1), t = vnoise((ix % N) * 1.7 + .5, row * 2.3 + .5, 97), n = fbm(u, v, 50, 2), c = (.3 + t * .2 + n * .1) * (.35 + .65 * g); return [c, c * .98, c * .95, Math.sqrt(g) * .85 + n * .15]; }, true, 3);
  T.grass = tex(512, (u, v) => { const a = fbm(u, v, 8, 4), b = fbm(u, v, 100, 2), s = r(), k = .55 + b * .7 + s * .25; return [(.2 + a * .13) * k, (.3 + a * .09) * k, .1 * k, b * .7 + s * .3]; }, true, 2.5);
  T.tile = tex(256, (u, v) => { const N = 8, x = u * N, y = v * N, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix - .5, fy = y - iy, a = Math.sqrt(Math.max(0, 1 - fx * fx * 3.6)), t = vnoise(ix * 3.1 + .5, iy * 1.7 + .5, 97), n = fbm(u, v, 16, 3), sh = (.45 + .55 * a) * (fy < .1 ? .55 : 1), c = sh * (.72 + t * .35 + n * .22); return [c * .72, c * .36, c * .25, a * .7 + (1 - fy) * .3]; }, true, 3);
  T.plaster = tex(256, (u, v) => { const a = fbm(u, v, 40, 3), b = fbm(u, v, 5, 3), c = .9 + a * .06 + b * .06; return [c, c, c, a]; }, true, 1.2);
  const w = 256, f = (u, v) => { let h = 0; for (const [x, y, p, a] of [[3, 2, 0, .3], [-2, 5, 1.3, .22], [7, 4, 2.1, .14], [-6, 9, .4, .1], [11, -5, 3, .07], [13, 12, 4, .05]]) h += a * (1 - Math.abs(Math.sin(Math.PI * (u * x + v * y) + p + fbm(u, v, 5, 3) * 3))); return h; };
  T.wave = tex(w, (u, v) => [0, 0, 0, f(u, v) + fbm(u, v, 14, 3) * .35], true, 2.2);
}
function signAtlas() {
  const N = ['SİMİT SARAYI*', 'Kardeşler BAKKAL', 'ECZANE', 'TEKEL', 'KAHVECİ', 'Yıldız KASAP', 'MANAV', 'Berber Hasan', 'DÖNER · AYRAN', 'BALIKÇI', 'Çiğköfte', 'KİTABEVİ', 'Pide & Lahmacun', 'TERZİ', 'ÇİÇEKÇİ', 'Nalbur', 'KURUYEMİŞ', 'Börekçi Nine', 'Çay Ocağı', 'PLAKÇI', 'Fırın', 'EMLAK', 'KUAFÖR', 'Lokanta', 'BİSİKLETÇİ', 'TATLICI', 'Şarküteri', 'Kırtasiye', 'MİDYECİ', 'Antika', 'OPTİK', 'Meyhane'].map(s => s.replace('SİMİT SARAYI*', 'SİMİTÇİ')),
    B = ['#b3231f', '#14532d', '#f4f1ea', '#1c3f8a', '#33241a', '#8e1616', '#2f6b2a', '#20262e', '#d9a514', '#115e75', '#7c1d2b', '#3b2a4a'];
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); N.forEach((s, i) => { const X = i % 4 * 512, Y = (i >> 2) * 128, b = s === 'ECZANE' ? '#f4f1ea' : B[i * 5 % 12], lt = b === '#f4f1ea' || b === '#d9a514'; x.fillStyle = b; x.fillRect(X, Y, 512, 128); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(X, Y + 118, 512, 10); x.fillStyle = s === 'ECZANE' ? '#c4161c' : lt ? '#231a12' : i % 3 ? '#fff' : '#ffe08a'; const S = i % 4 === 1 ? 'italic 700 ' : '800 '; let fs = 78; do { x.font = S + fs + 'px "Trebuchet MS",Verdana,sans-serif'; fs -= 4; } while (x.measureText(s).width > 460); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, X + 256, Y + 62); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function initMaterials() {
  const T = M.T, S = THREE.MeshStandardMaterial;
  M.terrain = patch(new S({ side: THREE.FrontSide }), 'terrain', { uni: { a0: { value: T.grass[0] }, a1: { value: T.grass[1] }, b0: { value: T.paver[0] }, b1: { value: T.paver[1] }, c0: { value: T.asphalt[0] } }, fp: 'uniform sampler2D a0,a1,b0,b1,c0;', col: `
    vec2 gu=(vW.xz-vec2(-7000.,-8000.))/vec2(14000.,16000.); vec4 g=texture2D(tG,gu); if(g.r<.502) discard;
    vec4 n=texture2D(tN,vW.xz*.013); vec4 n2=texture2D(tN,vW.xz*.0021); float gr=smoothstep(.44,.56,g.g+(n.g-.5)*.16);
    vec3 G1=texture2D(a0,vW.xz*.31).rgb*(.75+n2.r*.7); G1=mix(G1,G1*vec3(1.5,1.22,.8),smoothstep(.5,.75,n.r)*.6); G1*=mix(1.,texture2D(a0,vW.xz*.047).g*4.,.35);
    vec3 P=texture2D(b0,vW.xz*.42).rgb*vec3(1.1,1.06,1.)*(.8+n.r*.4); vec3 C=texture2D(c0,vW.xz*.2).rgb*vec3(1.75,1.62,1.42)*(.65+n.r*.55); C=mix(C,G1,smoothstep(.62,.7,n.g*.6+n2.g*.5)*.7);
    float pv=smoothstep(.47,.53,g.b); vec3 k=mix(mix(C,P,pv),G1,gr); diffuseColor.rgb=k; gR=mix(.92,.7,pv*(1.-gr));
    float fd=exp(-length(vW-cameraPosition)*.025); gN=mix(mix(vec3(0.),texture2D(b1,vW.xz*.42).rgb*2.-1.,pv),texture2D(a1,vW.xz*.31).rgb*2.-1.,gr)*fd*.8; { float r0=gR; vec3 n0=gN, k0=k; wetG(k,vW.xz,.6,smoothstep(.93,.99,normalize(vWN).y)); float g2=gr; diffuseColor.rgb=mix(k,k0*mix(1.,.75,uWet),g2); gR=mix(gR,r0,g2); gN=mix(gN,n0,g2); gW*=1.-g2; }`, norm: FLATN });
  // yol: aR = (yarı genişlik, uzunluk, tip, tohum)
  const road = (id, extra) => patch(new S({ polygonOffset: true, polygonOffsetFactor: extra ? -2 : -1, polygonOffsetUnits: extra ? -6 : -2 }), id, { uni: { a0: { value: T.asphalt[0] }, a1: { value: T.asphalt[1] }, b0: { value: T.paver[0] }, b1: { value: T.paver[1] }, c0: { value: T.cobble[0] }, c1: { value: T.cobble[1] } },
    vp: 'attribute vec4 aR; attribute vec2 aU; varying vec4 vR; varying vec2 vU;', v: 'vR=aR; vU=aU;', fp: 'varying vec4 vR; varying vec2 vU; uniform sampler2D a0,a1,b0,b1,c0,c1; float ln(float d,float w){ float f=fwidth(d); return 1.-smoothstep(w-f,w+f,abs(d)); }', col: `
    float dist=length(vW-cameraPosition), fd=exp(-dist*.03); vec4 n=texture2D(tN,vW.xz*.021), n2=texture2D(tN,vW.xz*.17); float e=vR.x-abs(vU.x);` + (extra ? `
    float ty=floor(vR.z+.5); vec3 c;
    if(ty<3.5){ c=texture2D(a0,vW.xz*.33).rgb*(.72+n.r*.5); gN=(texture2D(a1,vW.xz*.33).rgb*2.-1.)*fd*.55; gR=.78+n.g*.12;
      float pt=step(.8,h21(floor(vec2(vU.y*.11,vU.x*.3+vR.w*9.)))); c*=1.-pt*.2; float cr=smoothstep(.03,.0,abs(n2.r-.5))*smoothstep(.45,.6,n.g); c*=1.-cr*.5*fd;
      c*=1.-.14*exp(-pow((abs(vU.x)-vR.x*.45)*2.2,2.)); float wear=smoothstep(.25,.6,n2.g+.18); vec3 wt=vec3(.78,.77,.72); float m=0.;
      float en=min(vU.y,vR.y-vU.y);
      if(ty<2.5){ float in1=smoothstep(8.,8.4,en); if(ty<1.5) m=max(m,ln(e-.28,.06)*in1);
        if(ty>.5&&ty<1.5||ty>1.5) m=max(m,ln(vU.x,.065)*step(.45,fract(vU.y/6.))*in1); else { float lw=vR.x*2./3.; m=max(m,(ln(vU.x-vR.x/3.,.065)+ln(vU.x+vR.x/3.,.065))*step(.5,fract(vU.y/6.))*in1); }
        if(vR.y>26.) m=max(m,step(3.2,en)*step(en,6.4)*step(.45,e)*smoothstep(.22,.25,abs(fract(vU.x/1.05)-.5))); }
      c=mix(c,wt,m*wear*.85); vec2 mh=vec2(vU.x-vR.x*.35,mod(vU.y,31.)-15.); float md=length(mh); if(md<.36&&vR.y>32.){ c=vec3(.2,.19,.18)*(.7+.5*step(.5,fract(mh.x*9.))*step(.5,fract(mh.y*9.))+.3*step(.3,md)); gR=.45; gM=.6; }
      c*=mix(.62,1.,smoothstep(0.,.5,e)); }
    else if(ty<4.5){ vec2 q=vec2(vU.x,vU.y)*.42; c=texture2D(c0,q).rgb*vec3(1.12,1.05,.98)*(.75+n.r*.5); gN=(texture2D(c1,q).rgb*2.-1.)*fd; gR=.72; c*=mix(.7,1.,smoothstep(0.,.4,e)); }
    else if(ty<5.5){ vec2 q=vec2(vU.x,vU.y)*.4; c=texture2D(b0,q).rgb*vec3(1.2,1.12,1.02)*(.8+n.r*.4); gN=(texture2D(b1,q).rgb*2.-1.)*fd; gR=.75; }
    else if(ty<6.5){ c=texture2D(a0,vW.xz*.4).rgb*vec3(.45,.95,1.75)*(.8+n.r*.4); gN=(texture2D(a1,vW.xz*.33).rgb*2.-1.)*fd*.4; c=mix(c,vec3(.8),max(ln(e-.12,.05),ln(vU.x,.04)*step(.5,fract(vU.y/3.)))*.9); }
    else { float s=fract(vU.y/.4); c=vec3(.52,.5,.46)*(.7+n.g*.5)*(s<.12?.45:1.); gR=.9; }
    wetG(c,vW.xz,.52,smoothstep(.93,.995,normalize(vWN).y)); diffuseColor.rgb=c;` : `
    vec2 q=vec2(vU.x,vU.y)*.5; vec3 c=texture2D(b0,q).rgb*vec3(1.22,1.17,1.1)*(.78+n.r*.45); gN=(texture2D(b1,q).rgb*2.-1.)*fd*.8;
    float k=abs(vU.x)-vR.z; float cb=step(k,.2); vec3 cu=vec3(.6,.59,.56)*(.8+n2.g*.35)*(step(.03,fract(vU.y/.9))*.4+.6); c=mix(c,cu,cb); c*=mix(.72,1.,smoothstep(.2,.55,k)); if(cb>.5) gN=vec3(0.);
    c*=1.-.35*smoothstep(.7,.8,n2.g*.7+n.g*.35); gR=.8; wetG(c,vW.xz,.6,smoothstep(.93,.995,normalize(vWN).y)); diffuseColor.rgb=c;`), norm: FLATN });
  M.walk = road('walk', false); M.road = road('road', true);
  // cephe: aT = (yükseklik, tip+dükkan*.5, duvar uzunluğu)
  M.facade = patch(new S({ vertexColors: true }), 'facade', { uni: { p0: { value: T.ph.plaster[0] }, p1: { value: T.ph.plaster[1] }, k0: { value: T.ph.brick[0] }, k1: { value: T.ph.brick[1] }, b0: { value: T.ph.stone[0] }, sg: { value: signAtlas() } },
    vp: 'attribute vec2 aU; attribute vec3 aT; attribute float aS; varying vec2 vU; varying vec3 vT; varying float vS;', v: 'vU=aU; vT=aT; vS=aS;',
    fp: `varying vec2 vU; varying vec3 vT; varying float vS; uniform sampler2D p0,p1,k0,k1,b0,sg;
    float bx(vec2 p,vec2 b,vec2 f){ vec2 d=smoothstep(b+f,b-f,abs(p)); return d.x*d.y; }`, col: `
    float ty=floor(vT.y+.01), shop=step(.25,fract(vT.y+.01)); float H=vT.x, L=vT.z; vec2 u=vU; vec3 base=diffuseColor.rgb; float sd=vS;
    float s1=fract(sd*7.13), s2=fract(sd*17.7), s3=fract(sd*31.9); vec3 up=vec3(0.,1.,0.); vec3 N=normalize(vWN), Tn=normalize(cross(up,N)); vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec3 vt=vec3(dot(V,Tn),V.y,max(dot(V,N),.12));
    vec2 pw=fwidth(u)+1e-4; vec4 n=texture2D(tN,vec2(u.x*.03+sd,u.y*.035)), nf=texture2D(tN,u*.21+sd); vec3 pl=texture2D(p0,u*.42).rgb*2.05; pl=mix(pl,texture2D(p0,u*.11+sd).rgb*2.05,.45); float fd=exp(-dist*.035);
    vec3 c=base*pl; gN=(texture2D(p1,u*.42).rgb*2.-1.)*.8*fd; gR=.9;
    if(ty==0.&&s3>.86||ty==6.){ vec3 bk=ty==6.?texture2D(b0,u*.4).rgb*2.:texture2D(k0,u*.8).rgb*1.35; bk*=.82+.36*texture2D(tN,u*.045+sd).r; c=mix(bk*(ty==6.?base:vec3(1.)),c,ty==6.?.35:0.); gN=(texture2D(k1,u*.8).rgb*2.-1.)*1.1*fd*(ty==6.?.3:1.); pl=vec3(1.); }
    if(ty==0.&&s3<.16){ c=mix(c,texture2D(b0,u*.55).rgb*base*2.2,.75); }
    float fh=ty==2.?4.6:ty==3.||ty==4.?5.4:ty==5.?3.4:3.1; float fl=max(1.,floor(H/fh+.35)); fh=H/fl; float bw=ty==2.?3.4:ty==3.?3.3:ty==4.?4.2:ty==5.?1.7:mix(2.5,3.4,s1); float nb=max(1.,floor(L/bw+.3)); bw=L/nb;
    vec2 ci=vec2(floor(u.x/bw),floor(u.y/fh)); vec2 p=vec2(u.x-(ci.x+.5)*bw,u.y-(ci.y+.5)*fh); float hr=h21(ci+floor(sd*911.)), hr2=h21(ci*1.7+floor(sd*511.)+9.);
    if(ty==1.){ float w=fract(u.y/.19); c*=.82+.18*smoothstep(0.,.25,w); gN.y+=(w<.2?-.7:.08)*fd; }
    if(ty==0.&&s2>.86){ vec2 t=fract(u/.055); float k=step(.12,t.x)*step(.12,t.y); c*=mix(1.,mix(.72,1.08*(.85+.3*h21(floor(u/.055))),k),exp(-dist*.09)); gR=.45; }
    if(ty==2.||ty==3.||ty==4.){ float r=.62; vec2 t=vec2(u.x+step(1.,mod(u.y/r,2.))*.6,mod(u.y,r)); float j=min(min(fract(t.x/1.2),1.-fract(t.x/1.2))*1.2,min(t.y,r-t.y)); c*=mix(1.,mix(.68,1.,smoothstep(0.,.03,j))*(.88+.2*h21(floor(vec2(t.x/1.2,u.y/r)))),exp(-dist*.02)); }
    // akıntı ve kir
    float dirt=smoothstep(.45,.85,n.g*.55+texture2D(tN,vec2(u.x*.33+sd,u.y*.012)).g*.6); c*=1.-dirt*(ty==0.?.17:.12); c*=mix(.66,1.,smoothstep(-.4,1.6,u.y+n.g)); c*=mix(.86,1.,smoothstep(H,H-1.1,u.y));
    if(ty==0.||ty==5.){ float sl=1.-smoothstep(.09,.09+pw.y,abs(p.y+fh*.5-.04)); if(s3>.45&&ci.y>0.) c=mix(c,base*1.13,sl*.8); }
    if(ty<=2.){ float cor=smoothstep(.34+pw.y,.34,H-u.y); c=mix(c,vec3(.8,.78,.73)*pl,cor*step(s2,.6)*.7); }
    // pencere
    float has=step(1.7,L)*step(-fh*(s1>.25?2.:0.),u.y)*step(u.y,H-.25)*(ty==6.||ty==8.?0.:1.); vec2 ws=ty==0.?vec2(mix(.5,.78,s2)*bw*.52,mix(.62,.8,s3)):ty==1.?vec2(.46,.86):ty==2.?vec2(.72,1.45):ty==3.?vec2(.62,1.5):ty==4.?vec2(.55,1.7):ty==5.?vec2(bw*.5-.05,fh*.5-.42):vec2(bw*.36,.8);
    if(ty==0.&&hr>.965) has=0.; float isShop=shop*step(ci.y,.5)*step(1.7,L)*step(0.,u.y);
    if(isShop>.5){ ws=vec2(bw*.5-.13,1.22); p.y+=fh*.5-1.32; }
    float dep=isShop>.5?.35:ty==5.?.05:.2; vec2 pp=p-vt.xy/vt.z*dep*-1.*vec2(-1.,-1.)*-1.; pp=p-vt.xy/vt.z*dep;
    float far=clamp(max(pw.x,pw.y)/.7,0.,1.); vec2 f=pw*.75; float o=bx(p,ws,f)*has; float arch=(ty==2.||ty==3.||ty==4.)?1.:0.; if(arch>.5){ vec2 a=p-vec2(0.,ws.y-ws.x); if(a.y>0.) o*=smoothstep(ws.x+f.x,ws.x-f.x,length(a)); }
    float inn=bx(pp,ws,f+.004); if(arch>.5){ vec2 a=pp-vec2(0.,ws.y-ws.x); if(a.y>0.) inn*=smoothstep(ws.x+f.x,ws.x-f.x,length(a)); }
    float jm=(bx(p,ws+vec2(.11,.13),f)-o)*has*(1.-isShop); if(ty==0.&&s1<.45||ty==1.||arch>.5) c=mix(c,vec3(.87,.86,.82)*pl,jm*.85);
    float sill=bx(p+vec2(0.,ws.y+.08),vec2(ws.x+.13,.045),f)*has*(1.-isShop); c=mix(c,vec3(.8,.79,.75),sill*(1.-far)); c*=1.-.35*(1.-far)*has*(1.-isShop)*bx(p+vec2(0.,ws.y+.3),vec2(ws.x,.2),vec2(.15));
    // çerçeve ve cam
    float mull=ty==5.?0.:max(smoothstep(.035+f.x,.035,abs(pp.x)),(arch>.5||ty==1.)?smoothstep(.03+f.y,.03,abs(pp.y-.25)):0.); float fr=max(1.-bx(pp,ws-vec2(.065),f),mull*(isShop>.5?.0:1.)); fr*=1.-far*.7;
    vec3 fc=ty==1.||s1<.62?vec3(.88,.87,.84):s1<.8?vec3(.3,.2,.13):vec3(.17,.18,.2);
    // iç mekan: kutu odaya ışın
    vec3 rd=-vec3(vt.xy,vt.z); vec3 ro=vec3(pp,0.); vec3 rb=vec3(bw*.5,fh*.5,3.4); vec3 id=1./vec3(rd.x+1e-4,rd.y+1e-4,-rd.z); float tx=max((rb.x-ro.x)*id.x,(-rb.x-ro.x)*id.x), tyy=max((rb.y-ro.y)*id.y,(-rb.y-ro.y)*id.y), tz=rb.z/vt.z; float tm=min(min(tx,tyy),tz); vec3 hp=ro+rd*tm;
    vec3 wall=mix(vec3(.55,.46,.36),vec3(.4,.45,.5),step(.6,hr2)); vec3 room=(tz==tm?wall*(.8+.3*step(.2,fract(hp.x*1.3+hr*5.))):tyy==tm?(rd.y<0.?vec3(.3,.2,.13):vec3(.7)):wall*.8)*mix(1.,.35,clamp(tm/5.,0.,1.));
    float lit=step(hr2,mix(.05,.5,uNight)+isShop*.85); vec3 warm=mix(vec3(1.,.66,.33),vec3(.85,.92,1.),step(.86,fract(hr*13.7))); vec3 gl=room*.12;
    float cu=(isShop>.5||ty>=3.&&ty<=5.)?0.:step(.35,hr)*step(ws.x*mix(.25,.8,fract(hr*7.)),abs(pp.x)+.02*sin(pp.y*0.+pp.x*60.)); vec3 cc=mix(vec3(.75,.72,.66),mix(vec3(.6,.35,.25),vec3(.35,.42,.5),step(.5,fract(hr*31.))),step(.8,hr)); gl=mix(gl,cc*.35*(.8+.2*sin(pp.x*50.)),cu);
    if(isShop>.5){ vec2 sc=vec2(.19+.1*hr2,.46); vec2 si=floor(hp.xy/sc), sf=fract(hp.xy/sc); float hh=h21(si+floor(sd*97.)); vec3 pc=.5+.5*cos(6.283*(hh+vec3(0.,.33,.67))); vec3 it=mix(vec3(.62,.5,.36),pc*pc*.7,.5)*(.55+.6*fract(hh*23.))*step(sf.y,.35+.5*fract(hh*9.))*step(.08,sf.x)*step(.08,sf.y); it=mix(it,vec3(.42,.3,.2),step(.93,sf.y)); room=tz==tm?it*1.1+.05:room; room*=1.15; gl=room*(.30+.25*uRain); }
    vec3 em=mix(room,cc*.6,cu)*warm*lit*mix(.0,4.6,clamp(uNight*1.2,0.,1.))*(isShop>.5?.62:.85);
    float wr=n.g*.5+.5; vec3 inC=mix(gl,fc,fr); vec3 rev=base*.62;
    if(isShop>.5){ float bk=h21(vec2(ci.x,sd*77.)); if(bk>.78){ inC=vec3(.42,.43,.44)*(.7+.3*smoothstep(.0,.3,fract(pp.y/.11))); em=vec3(0.); fr=1.; } else em+=room*.34*(1.-uNight); }
    vec3 wc=mix(rev,inC,inn); c=mix(c,wc,o*(1.-far*.12)); float gls=o*inn*(1.-fr); gR=mix(gR,.07+.1*far,gls); gM=mix(gM,.55,gls); gN=mix(gN,vec3((hr-.5)*.03+(nf.r-.5)*.03,(hr2-.5)*.03,0.),o); c=mix(c,max(c,vec3(.20,.25,.29)*(.8+.4*hr)),gls); gE=em*gls;
    // tabela ve tente
    if(isShop>.5){ float y=u.y-2.62; if(y>0.&&y<.56){ float id2=floor(h21(vec2(ci.x,sd*33.))*32.); float x2=clamp(p.x/2.24+.5,.0,1.); vec2 a=(vec2(mod(id2,4.),7.-floor(id2/4.))+vec2(x2*.98+.01,clamp(y/.56,.02,.98)))/vec2(4.,8.); vec3 sc=textureGrad(sg,a,dFdx(vec2(u.x/8.96,y/4.48)),dFdy(vec2(u.x/8.96,y/4.48))).rgb; c=sc*.85; gR=.4; gE=sc*(.03+uNight*1.1); gM=0.; gN=vec3(0.); } else if(y<=0.&&y>-.06) c*=.4; }
    if(ty==2.){ float pil=smoothstep(.19+f.x,.19,abs(mod(u.x+bw*.5,bw)-bw*.5)); c=mix(c,c*1.14,pil); gN.x+=pil*sign(mod(u.x+bw*.5,bw)-bw*.5)*.3; }
    c*=mix(1.,mix(.62,.86,clamp(u.y/9.+n.g*.4,0.,1.)),uWet*(1.-gls)); diffuseColor.rgb=c;`, norm: 'normal=normalize(normal+(viewMatrix*vec4(cross(vec3(0.,1.,0.),normalize(vWN))*gN.x+vec3(0.,gN.y,0.),0.)).xyz);' });
  M.roof = patch(new S({ vertexColors: true, side: THREE.DoubleSide }), 'roof', { uni: { a0: { value: T.tile[0] }, a1: { value: T.tile[1] } }, vp: 'attribute vec2 aU; varying vec2 vU;', v: 'vU=aU;', fp: 'varying vec2 vU; uniform sampler2D a0,a1;', col: `
    vec4 n=texture2D(tN,vW.xz*.023); if(diffuseColor.r>.6&&diffuseColor.b<.6){ diffuseColor.rgb=texture2D(a0,vU*.42).rgb*(diffuseColor.rgb*1.35)*(.7+n.r*.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.19,.14),smoothstep(.55,.8,n.g)*.45); gN=(texture2D(a1,vU*.42).rgb*2.-1.)*exp(-length(vW-cameraPosition)*.02); }
    else diffuseColor.rgb*=(.65+n.r*.6)*(.9+.2*texture2D(tN,vW.xz*.3).g); gR=.88; diffuseColor.rgb*=1.-uWet*.35; gR=mix(gR,.4,uWet); if(!gl_FrontFacing) diffuseColor.rgb=vec3(.42,.38,.33);`, norm: FLATN });
  M.prop = new S({ vertexColors: true, roughness: .62, metalness: 0 });
  M.metal = new S({ vertexColors: true, roughness: .32, metalness: .85 });
  M.stone = patch(new S({ vertexColors: true }), 'stone', { col: `vec4 n=texture2D(tN,vec2(vW.x+vW.z,vW.y)*.05); float lead=step(diffuseColor.b,.52)*step(.33,diffuseColor.b); vec2 q=vec2((vW.x+vW.z)/1.1,vW.y/.55); q.x+=mod(floor(q.y),2.)*.5; vec2 k=abs(fract(q)-.5); float j=smoothstep(.5,.47,max(k.x,k.y)); diffuseColor.rgb*=(.72+n.r*.55)*mix(1.,mix(.75,1.,j)*(.9+.2*h21(floor(q))),(1.-lead)*exp(-length(vW-cameraPosition)*.015)); gR=mix(.88,.5,lead); gM=lead*.35; if(diffuseColor.r>diffuseColor.b*6.&&diffuseColor.r>.35){ gR=.25; gM=1.; } gE=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*smoothstep(.5,1.,uNight)*.55*(1.-lead*.6);` });
}
