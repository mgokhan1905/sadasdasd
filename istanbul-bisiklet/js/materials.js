// Prosedürel dokular ve gölgelendirici yamaları
import * as THREE from 'three';
import { picture } from './models.js';
import { G, GA, D, tex, fbm, vnoise, rnd, clamp } from './core.js';
import { signAtlas } from './facades.js';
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
export function initMaterials() {
  const T = M.T, S = THREE.MeshStandardMaterial;
  M.terrain = patch(new S({ side: THREE.FrontSide }), 'terrain', { uni: { a0: { value: T.grass[0] }, a1: { value: T.grass[1] }, b0: { value: T.paver[0] }, b1: { value: T.paver[1] }, c0: { value: T.asphalt[0] } }, fp: 'uniform sampler2D a0,a1,b0,b1,c0;', col: `
    vec2 gu=(vW.xz-vec2(${GA.x}.,${GA.z}.))/vec2(${GA.w}.,${GA.h}.); vec4 g=texture2D(tG,gu); if(g.r<.502) discard;
    vec4 n=texture2D(tN,vW.xz*.013); vec4 n2=texture2D(tN,vW.xz*.0021); float gr=smoothstep(.44,.56,g.g+(n.g-.5)*.16);
    vec3 G1=texture2D(a0,vW.xz*.31).rgb*(.75+n2.r*.7); G1=mix(G1,G1*vec3(1.5,1.22,.8),smoothstep(.5,.75,n.r)*.6); G1*=mix(1.,texture2D(a0,vW.xz*.047).g*4.,.35);
    vec3 P=texture2D(b0,vW.xz*.42).rgb*vec3(1.1,1.06,1.)*(.8+n.r*.4); vec3 C=texture2D(c0,vW.xz*.2).rgb*vec3(1.75,1.62,1.42)*(.65+n.r*.55); C=mix(texture2D(c0,vW.xz*.33).rgb*vec3(1.45,1.42,1.36)*(.7+n.r*.5),P*.92,smoothstep(.46,.5,n2.r));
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
  // cephe: aT = (doku katmanı, tür, tohum, gece ışığı payı), aM = bir doku biriminin metre karşılığı. Tür: 0 fotoğraf, 1 sıva, 2 vitrin, 3 taş kaide
  M.facade = patch(new S({ vertexColors: true }), 'facade', { uni: { fa: { value: D.facT }, p0: { value: T.ph.plaster[0] }, p1: { value: T.ph.plaster[1] }, b0: { value: T.ph.stone[0] } },
    vp: 'attribute vec2 aU; attribute vec4 aT; attribute vec2 aM; varying vec2 vU,vM; varying vec4 vT;', v: 'vU=aU; vT=aT; vM=aM;',
    fp: `varying vec2 vU,vM; varying vec4 vT; precision highp sampler2DArray; uniform sampler2DArray fa; uniform sampler2D p0,p1,b0; float bx(vec2 p,vec2 b,vec2 f){ vec2 d=smoothstep(b+f,b-f,abs(p)); return d.x*d.y; }`, col: `
    float ly=floor(vT.x+.5), kd=floor(vT.y+.5), sd=vT.z; vec3 up=vec3(0.,1.,0.), N=normalize(vWN), Tn=normalize(cross(up,N)+vec3(1e-5)); vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec3 vt=vec3(dot(V,Tn),V.y,max(dot(V,N),.14)); vec2 q=vec2(dot(vW,Tn),vW.y); float fd=exp(-dist*.035); vec3 c; float gls=0.;
    vec4 n=texture2D(tN,vec2(q.x*.03+sd,q.y*.035)); vec3 pl=texture2D(p0,q*.42).rgb*2.05;
    if(kd<.5){ vec2 dx=dFdx(vU), dy=dFdy(vU); vec4 t=textureGrad(fa,vec3(vU,ly),dx,dy); float near=1.-smoothstep(45.,90.,dist); vec2 off=vec2(vt.x,-vt.y)/vt.z*.11/vM; float o=smoothstep(.35,.65,t.a);
      if(near>.01&&o>.02){ vec4 t2=textureGrad(fa,vec3(vU-off,ly),dx,dy); float inn=smoothstep(.35,.65,t2.a); vec3 rev=diffuseColor.rgb*.42; vec3 k=mix(rev,t2.rgb,inn); t.rgb=mix(t.rgb,k,o*near); gls=o*mix(1.,inn,near); } else gls=o;
      c=t.rgb; if(dist<70.){ vec2 e=vec2(.022)/vM; vec3 w=vec3(.3,.5,.2); float l0=dot(t.rgb,w), lx=dot(textureGrad(fa,vec3(vU+vec2(e.x,0.),ly),dx,dy).rgb,w), lY=dot(textureGrad(fa,vec3(vU-vec2(0.,e.y),ly),dx,dy).rgb,w); gN=vec3(clamp(vec2(l0-lx,l0-lY)*2.2,-.7,.7)*(1.-gls)*(1.-smoothstep(35.,70.,dist)),0.); }
      float dt=mix(1.,.72+.28*pl.g*1.05,fd*(1.-gls)); c*=dt; gN+=(texture2D(p1,q*.42).rgb*2.-1.)*.45*fd*(1.-gls); gR=mix(.88,.09,gls); gM=gls*.35; c=mix(c,c*.7+vec3(.02,.03,.035),gls);
      vec2 ci=floor(vec2(q.x/2.3+sd*7.,q.y/3.3)); float hr=h21(ci+floor(sd*911.)), h2=h21(ci*1.7+3.); float lit=step(hr,vT.w)*smoothstep(.2,.9,uNight); vec3 warm=mix(vec3(1.,.62,.3),vec3(.85,.92,1.),step(.86,h2)); gE=warm*gls*lit*(.35+1.3*dot(t.rgb,vec3(.33)))*(1.2+h2*1.6);
    } else if(kd<1.5||kd>2.5){ vec3 base=diffuseColor.rgb; if(kd>3.5){ vec2 b=vec2(q.x/.26,q.y/.085); b.x+=.5*mod(floor(b.y),2.); vec2 f=abs(fract(b)-.5); float h=h21(floor(b)); c=base*(.72+.5*h)*mix(pl,vec3(1.),.4); c=mix(c,vec3(.62,.56,.48)*pl,max(smoothstep(.44,.48,f.x),smoothstep(.36,.42,f.y))*exp(-dist*.03)*.8); c*=.8+.4*step(.5,fract(q.y/1.1)); } else if(kd>2.5){ c=texture2D(b0,q*.5).rgb*base*2.1; vec2 b=vec2(q.x/.9+.5*mod(floor(q.y/.45),2.),q.y/.45), f=abs(fract(b)-.5); c*=mix(1.,mix(1.,.7,smoothstep(.47,.5,max(f.x,f.y))),fd); } else { c=base*mix(pl,texture2D(p0,q*.11+sd).rgb*2.05,.45); } gN=(texture2D(p1,q*.42).rgb*2.-1.)*.8*fd; gR=.9; float dirt=smoothstep(.45,.85,n.g*.55+texture2D(tN,vec2(q.x*.33+sd,q.y*.012)).g*.6); c*=1.-dirt*.2; }
    else { vec2 p=vU, hf=vM*.5, f=fwidth(vU)*.75+1e-4; float dep=.22; vec2 pp=p-vt.xy/vt.z*dep; vec3 fc=vec3(.09,.095,.1); float inn=bx(pp,hf-.07,f); float mu=min(abs(mod(pp.x+hf.x,1.35)-.675),9.); float fr=max(1.-bx(pp,hf-vec2(.13),f),max(smoothstep(.03+f.x,.03,abs(abs(pp.x)-hf.x*.36)),smoothstep(.03+f.y,.03,abs(pp.y-hf.y+.55))));
      vec3 rd=-vec3(vt.xy,vt.z), ro=vec3(pp,0.), rb=vec3(hf.x,hf.y,4.2), id=1./vec3(rd.x+1e-4,rd.y+1e-4,-rd.z); float tx=max((rb.x-ro.x)*id.x,(-rb.x-ro.x)*id.x), ty=max((rb.y-ro.y)*id.y,(-rb.y-ro.y)*id.y), tz=rb.z/vt.z, tm=min(min(tx,ty),tz); vec3 hp=ro+rd*tm; vec3 room=(tz==tm?vec3(.52,.47,.4):ty==tm?(rd.y<0.?vec3(.3,.25,.2):vec3(.75)):vec3(.6,.57,.52))*mix(1.,.3,clamp(tm/6.,0.,1.)); if(ty==tm&&rd.y>0.) room+=smoothstep(.1,.06,abs(fract(hp.z*.7)-.5))*.9;
      gls=inn*(1.-fr); c=mix(diffuseColor.rgb*.5,mix(room*.2,fc,fr),inn); gR=mix(.6,.06,gls); gM=gls*.4; float on=step(sd,.82); gE=room*gls*(.16+uNight*1.25*on+.12*uRain)*vec3(1.,.86,.66); }
    if(vT.w<.001&&kd<.5||kd>3.5) gE=c*vec3(1.,.66,.34)*uNight*smoothstep(.5,1.,uNight)*1.15; else if(kd<1.5||kd>2.5) gE+=c*vec3(1.,.72,.45)*.05*uNight*(1.-gls);
    c*=mix(1.,.8,uWet*(1.-gls)); diffuseColor.rgb=c;`, norm: 'normal=normalize(normal+(viewMatrix*vec4(cross(vec3(0.,1.,0.),normalize(vWN)+vec3(1e-5))*gN.x+vec3(0.,gN.y,0.),0.)).xyz);' });
  // tabela: gerçek işletme adı, nötr zemin
  { const at = M.signs = signAtlas(M.small); M.sign = patch(new S({ vertexColors: true, roughness: .45 }), 'sign', { uni: { sg: { value: at.t } }, vp: 'attribute vec3 aU; varying vec3 vU;', v: 'vU=aU;', fp: 'varying vec3 vU; precision highp sampler2DArray; uniform sampler2DArray sg;', col: `float a=vU.z<-.5?0.:texture(sg,vU).r; float lum=dot(diffuseColor.rgb,vec3(.33)); vec3 tx=lum>.4?vec3(.03,.035,.04):vec3(.92,.9,.85); diffuseColor.rgb=mix(diffuseColor.rgb,tx,a); gR=.45; gE=(lum>.4?diffuseColor.rgb*(1.-a)*.55:tx*a*1.5)*uNight*step(-.5,vU.z);` }); }
  const tm = [0, 0, 0]; { const d = T.tile[0].image.data; for (let i = 0; i < d.length; i++) if (i % 4 < 3) tm[i % 4] += Math.pow(d[i] / 255, 2.2) * 4 / d.length; }
  M.roof = patch(new S({ vertexColors: true, side: THREE.DoubleSide }), 'roof', { uni: { a0: { value: T.tile[0] }, a1: { value: T.tile[1] }, tm: { value: tm } }, vp: 'attribute vec2 aU; varying vec2 vU;', v: 'vU=aU;', fp: 'varying vec2 vU; uniform sampler2D a0,a1; uniform vec3 tm;', col: `
    vec4 n=texture2D(tN,vW.xz*.023); if(diffuseColor.r>.61){ vec3 k=vec3((diffuseColor.r-.64)/.36,diffuseColor.gb); diffuseColor.rgb=texture2D(a0,vU*.42).rgb/tm*k*(.7+n.r*.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.19,.14),smoothstep(.55,.8,n.g)*.45); gN=(texture2D(a1,vU*.42).rgb*2.-1.)*exp(-length(vW-cameraPosition)*.02); }
    else diffuseColor.rgb*=(.65+n.r*.6)*(.9+.2*texture2D(tN,vW.xz*.3).g); gR=.88; diffuseColor.rgb*=1.-uWet*.35; gR=mix(gR,.4,uWet); if(!gl_FrontFacing) diffuseColor.rgb=vec3(.42,.38,.33);`, norm: FLATN });
  M.prop = new S({ vertexColors: true, roughness: .62, metalness: 0 });
  M.metal = new S({ vertexColors: true, roughness: .32, metalness: .85 });
  M.stone = patch(new S({ vertexColors: true }), 'stone', { col: `vec4 n=texture2D(tN,vec2(vW.x+vW.z,vW.y)*.05); float lead=step(diffuseColor.b,.52)*step(.33,diffuseColor.b); vec2 q=vec2((vW.x+vW.z)/1.1,vW.y/.55); q.x+=mod(floor(q.y),2.)*.5; vec2 k=abs(fract(q)-.5); float j=smoothstep(.5,.47,max(k.x,k.y)); diffuseColor.rgb*=(.72+n.r*.55)*mix(1.,mix(.75,1.,j)*(.9+.2*h21(floor(q))),(1.-lead)*exp(-length(vW-cameraPosition)*.015)); gR=mix(.88,.5,lead); gM=lead*.35; if(diffuseColor.r>diffuseColor.b*6.&&diffuseColor.r>.35){ gR=.25; gM=1.; } gE=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*smoothstep(.5,1.,uNight)*.55*(1.-lead*.6);` });
}
