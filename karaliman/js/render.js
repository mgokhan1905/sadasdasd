// Çizim hattı: gökyüzü, ıslak zemin yansıması, bloom, renk düzeni, yağmur
import { THREE, G, NOISE, lerp, clamp, damp, V, smooth } from './util.js';

export let renderer, scene, camera;
export const U = { // malzemelerin paylaştığı uniform'lar
  uNight: { value: 1 }, uWet: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0 },
  tRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 },
  uSun: { value: V(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uSkyT: { value: new THREE.Color() }, uSea: { value: new THREE.Vector2() },
};
const Q = {
  dusuk: { dpr: .7, shadow: 0, ref: 0, msaa: 0, lamps: 2, far: 420, es: .6 },
  orta: { dpr: 1, shadow: 2048, far2: 1536, ref: .33, msaa: 2, lamps: 4, far: 700, ao: 8, vol: 1, es: 1, yar: 1 },
  yuksek: { dpr: 1.5, shadow: 4096, far2: 3072, ref: .5, msaa: 2, yar: 1, lamps: 6, far: 1100, ao: 14, vol: 1, ray: 14, lens: 1, es: 1.7 },
  '4k': { dpr: 2, uhd: 1, shadow: 4096, far2: 4096, ref: .4, msaa: 2, yar: 1, lamps: 8, far: 1300, ao: 14, vol: 1, ray: 14, lens: 1, es: 2 }, // uhd: ekran küçük olsa da 3840x2160 piksel çizilir
};
export let sun, sun2, hemi, lampLights = [], spot, flash;
let sky, rtMain, rtRef, bl = [], fsq, fsCam, fsScene, mDown, mUp, mComp, refCam, rain, pmrem, envScene, envSky, envRT, envT = 0;
export const post = { flt: 0, hurt: 0, fade: 1, bw: 0, bars: 0, focus: 0, dof: 0, blur: 0, glow: [] }; let rtA, rtB, rtH, rtH2, mHalf, mBlur, mMix, mLens; const pvp = new THREE.Matrix4(), cvp = new THREE.Matrix4(); export const isLow = () => !q.ao;
let mTaa, mKop, rtT = [], tI = 0, tK = 0, tYeni = 1, tNes = null; const cvj = new THREE.Matrix4(), kEski = new THREE.Matrix4(), HLT = Array.from({ length: 8 }, (_, i) => [2, 3].map(b => { let f = 1, r = 0, n = i + 1; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - .5; }));
let dynScale = 1, ftAvg = 16, q = Q.orta;

// İki kademeli gölge: yakın harita kenarında uzak haritaya yumuşak geçiş
{ const C = THREE.ShaderChunk, a = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]'; if (!C.lights_fragment_begin.includes(a)) console.warn('gölge kademesi uygulanamadı'); C.lights_fragment_begin = C.lights_fragment_begin.replace(a, `#if NUM_DIR_LIGHT_SHADOWS > 1
		{ vec3 cq = vDirectionalShadowCoord[ 0 ].xyz; float ce = smoothstep( .86, .97, max( abs( cq.x - .5 ), abs( cq.y - .5 ) ) * 2. ); directLight.color *= UNROLLED_LOOP_INDEX == 0 ? 1. - ce : ce; }
		#endif
		#ifndef YAPRAK
		if ( dot( geometryNormal, directLight.direction ) <= 0. ) directLight.color = vec3( 0. );
		#endif
		directLight.visible = directLight.color != vec3( 0. );
		` + a);
  // Işığı sıfır olan lamba ve gölgede kalan güneş hesaplanmaz
  const d = 'RE_Direct( directLight, geometryPosition'; if (C.lights_fragment_begin.split(d).length !== 4) console.warn('ışık atlama uygulanamadı'); C.lights_fragment_begin = C.lights_fragment_begin.replaceAll(d, 'if ( directLight.color != vec3( 0. ) ) ' + d);
  // Yumuşak gölge: önce 8 nokta; hepsi aynıysa kalan 8 okunmaz
  const g0 = 'shadow = (\n				texture2DCompare( shadowMap, uv, shadowCoord.z )', g1 = ') * ( 1.0 / 9.0 );', p = C.shadowmap_pars_fragment, i = p.indexOf(g0), j = p.indexOf(g1); if (i < 0 || j < i) console.warn('gölge kısaltma uygulanamadı'); else C.shadowmap_pars_fragment = p.slice(0, i) + `float on8 = ${[[-1, -1], [2, -1], [-1, 2], [2, 2], [0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => `texture2DCompare( shadowMap, uv + vec2( ${x}., ${y}. ) * texelSize, shadowCoord.z )`).join(' + ')};
			if ( on8 < .5 ) shadow = 0.; else if ( on8 < 7.5 ) ` + p.slice(i, j + g1.length) + p.slice(j + g1.length); }
let s2T = 0, s2x = 1e9, s2z = 0, inn = 0;
export function initRender(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // sRGB dönüşümü birleştirme geçişinde
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x101820, .003);
  camera = new THREE.PerspectiveCamera(60, 1, .15, 1400);
  refCam = new THREE.PerspectiveCamera();
  sun = new THREE.DirectionalLight(0xffffff, 3); scene.add(sun, sun.target);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 400 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
  sun2 = new THREE.DirectionalLight(0xffffff, 3); scene.add(sun2, sun2.target); Object.assign(sun2.shadow.camera, { left: -360, right: 360, top: 360, bottom: -360, near: 10, far: 1100 }); sun2.shadow.bias = -.0012; sun2.shadow.normalBias = .5; sun2.shadow.autoUpdate = false;
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  spot = new THREE.SpotLight(0xffe2b0, 0, 60, .5, .6, 1.2); scene.add(spot, spot.target);
  flash = new THREE.PointLight(0xffb060, 0, 18, 1.6); scene.add(flash);
  sky = makeSky(); scene.add(sky);
  pmrem = new THREE.PMREMGenerator(renderer); envScene = new THREE.Scene(); envSky = makeSky(sky.material); envScene.add(envSky);
  makePost(); makeRain(); setQuality(G.settings.quality);
  addEventListener('resize', resize); resize();
}
export function setQuality(n) {
  if (n === '4k' && G.tel) n = 'yuksek'; // telefonda bellek yetmez
  q = Q[n] || Q.orta; G.settings.quality = n; G.q = q;
  renderer.shadowMap.enabled = !!q.shadow; sun.castShadow = !!q.shadow;
  sun2.visible = sun2.castShadow = !!q.far2; if (q.far2) { sun2.shadow.mapSize.set(q.far2, q.far2); sun2.shadow.map?.dispose(); sun2.shadow.map = null; s2x = 1e9; }
  if (q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  while (lampLights.length) scene.remove(lampLights.pop());
  for (let i = 0; i < q.lamps; i++) { const l = new THREE.PointLight(0xffb469, 0, 26, 1.5); scene.add(l); lampLights.push(l); }
  scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
  camera.far = q.far; rain.material.uniforms.kal.value = q.uhd ? 1.8 : 1; dynScale = 1; bekle = 1500; iyi = 0; resize();
}
export function resize() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return;
  renderer.setPixelRatio(q.uhd ? Math.sqrt(8294400 / (w * h)) * dynScale + 1e-6 : Math.max(.4, q.dpr >= 1.5 ? Math.min(devicePixelRatio || 1, 1.6) * dynScale : q.dpr * dynScale)); renderer.setSize(w, h, false);
  const W = renderer.domElement.width, H = renderer.domElement.height;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  rtMain?.dispose(); rtMain = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: q.msaa });
  for (const r of [rtA, rtB, rtH, rtH2]) r?.dispose(); rtA = rtB = rtH = rtH2 = null; if (q.ao) { rtMain.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); const f = { type: THREE.HalfFloatType, depthBuffer: false }; rtA = new THREE.WebGLRenderTarget(W, H, f); if (q.lens) rtB = new THREE.WebGLRenderTarget(W, H, f); rtH = new THREE.WebGLRenderTarget(W >> 1, H >> 1, f); rtH2 = new THREE.WebGLRenderTarget(W >> 1, H >> 1, f); }
  rtT.forEach(r => r.dispose()); rtT = q.ao && !G.tel ? [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false })) : []; tYeni = 1;
  rtRef?.dispose(); rtRef = new THREE.WebGLRenderTarget(Math.max(2, W * (q.ref || .01) | 0), Math.max(2, H * (q.ref || .01) | 0), { type: THREE.HalfFloatType }); U.tRef.value = rtRef.texture;
  bl.forEach(b => b.dispose()); bl = [];
  const bk = q.uhd ? 2 : 1; let bw = W >> bk, bh = H >> bk; for (let i = 0; i < 5; i++) { bl.push(new THREE.WebGLRenderTarget(Math.max(1, bw), Math.max(1, bh), { type: THREE.HalfFloatType, depthBuffer: false })); bw >>= 1; bh >>= 1; }
}

function makeSky(share) {
  const m = share || new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunD: U.uSun, sunC: U.uSunC, uTime: U.uTime, uNight: U.uNight, cloud: { value: .4 }, bolt: { value: 0 } },
    vertexShader: `varying vec3 d;void main(){d=normalize(position);vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunD,sunC;uniform float uTime,uNight,cloud,bolt;${NOISE}
    void main(){vec3 v=normalize(d);float h=max(v.y,0.);
      vec3 c=mix(hor,top,pow(smoothstep(0.,.75,h),.55));
      float s=max(dot(v,sunD),0.);
      c+=sunC*(pow(s,6.)*.12+pow(s,60.)*.35)*(1.-uNight)*(1.-cloud*.7);
      float disc=smoothstep(mix(.9994,.99975,uNight),mix(.9997,.99985,uNight),s); vec3 dc=mix(sunC*14.,vec3(1.5,1.55,1.7)*(.7+.3*vn(v.xy*90.)),uNight); c+=dc*disc*(1.-cloud*.8); c+=vec3(.10,.12,.17)*pow(s,40.)*uNight*(1.-cloud*.6);
      if(uNight>.05){vec2 g=v.xz/(v.y+.35)*130.;vec2 i=floor(g);float r=h21(i);float st=step(.988,r)*smoothstep(.34,.0,length(fract(g)-.5));c+=st*uNight*(.35+.65*fract(r*91.))*(.6+.4*sin(uTime*3.+r*99.))*smoothstep(.04,.3,h)*(1.-cloud);}
      if(v.y>.0){vec2 p=v.xz/(v.y+.18)*1.4+uTime*.004;float n=fbm(p+fbm(p*1.7)*.6);float k=smoothstep(.78-cloud*.55,1.02-cloud*.35,n+.12);
        vec3 lit=mix(hor*1.15+sunC*.10*(1.-uNight),top*.7+hor*.35,smoothstep(.4,.95,n));lit+=sunC*pow(s,4.)*.25*(1.-uNight);c=mix(c,lit,k*smoothstep(0.,.16,v.y)*.92);}
      c+=bolt*vec3(.5,.6,.9)*(.3+fbm(v.xz*4.));
      gl_FragColor=vec4(c,1.);}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = 9; return s; // en son: yalnız boş kalan pikseller
}

const FV = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
function makePost() {
  fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); fsScene = new THREE.Scene(); fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsq.frustumCulled = false; fsScene.add(fsq);
  const o = (u, f, x) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FV, fragmentShader: f, depthTest: false, depthWrite: false, ...x });
  mDown = o({ t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, `varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float first;
    vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,2.2,l);}return c;}
    void main(){gl_FragColor=vec4(s(vec2(0))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.1875,1.);}`);
  mUp = o({ t: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 v;uniform sampler2D t;uniform vec2 px;
    void main(){vec3 c=texture2D(t,v).rgb*.25;c+=(texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v-px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v-px*vec2(0,1)).rgb)*.125;
    c+=(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb)*.0625;gl_FragColor=vec4(c,1.);}`, { blending: THREE.AdditiveBlending, transparent: true });
  // Yarı çözünürlük: a = ortam gölgesi, rgb = havadaki ışık (lamba haresi, güneş huzmesi)
  const REC = `uniform sampler2D tD;uniform mat4 iP;uniform vec2 nf;
    float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
    vec3 vp(vec2 u){float d=texture2D(tD,u).r;vec4 p=iP*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}
    float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
  mHalf = o({ tD: { value: null }, iP: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() }, P: { value: new THREE.Matrix4() }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, L: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, LC: { value: Array.from({ length: 16 }, () => V()) }, nL: { value: 0 }, dens: { value: .01 }, tS: { value: null }, mS: { value: new THREE.Matrix4() }, sunC: { value: V() }, sunD: U.uSun, nA: { value: 8 }, nR: { value: 0 } }, `#include <packing>
    varying vec2 v;${REC}uniform mat4 iV,P,mS;uniform vec2 px;uniform vec4 L[16];uniform vec3 LC[16],sunC,sunD;uniform int nL,nA,nR;uniform float dens;uniform sampler2D tS;
    void main(){vec3 p=vp(v);float D=length(p),n0=ign(gl_FragCoord.xy);
      vec3 pr=vp(v+vec2(px.x,0.)),pl=vp(v-vec2(px.x,0.)),pu=vp(v+vec2(0.,px.y)),pd=vp(v-vec2(0.,px.y));
      vec3 dx=abs(pr.z-p.z)<abs(p.z-pl.z)?pr-p:p-pl,dy=abs(pu.z-p.z)<abs(p.z-pd.z)?pu-p:p-pd;vec3 n=normalize(cross(dx,dy));
      float ao=1.;if(-p.z<160.){float s=0.,s2=0.;for(int i=0;i<16;i++){if(i>=nA)break;float k=(float(i)+n0)/float(nA),a=k*float(nA)*2.399+n0*6.283;
          bool big=(i&1)==1;float R=(big?1.7:.38)*sqrt(k)+.02;vec2 o=vec2(cos(a),sin(a))*R*vec2(P[0][0],P[1][1])*.5/max(-p.z,.4);
          vec3 q=vp(v+o)-p;float r2=big?2.9:.16,l=dot(q,q);float c=max(0.,dot(q,n)-.012-.0016*-p.z)/(l+.02)*max(0.,1.-l/r2)*(big?1.4:.42);s+=c;}
        ao=pow(clamp(1.-s*2.2/float(nA),0.,1.),1.25);ao=mix(ao,1.,smoothstep(80.,160.,-p.z));}
      vec3 ro=iV[3].xyz,rd=normalize((iV*vec4(p,0.)).xyz),c=vec3(0.);float T=min(D,120.);
      for(int i=0;i<16;i++){if(i>=nL)break;vec3 w=L[i].xyz-ro;float b=dot(w,rd),h2=max(dot(w,w)-b*b,.03),h=sqrt(h2);if(h>L[i].w)continue;
        float I=(atan((T-b)/h)+atan(b/h))/h;float dn=.35+.65*smoothstep(.6,-.8,(ro.y+rd.y*clamp(b,0.,T)-L[i].y)/max(h,.4));c+=LC[i]*I*dn*pow(1.-h/L[i].w,2.);}
      c*=dens;
      if(nR>0){float st=min(D,70.)/float(nR),a=0.;for(int i=0;i<16;i++){if(i>=nR)break;vec3 w=ro+rd*st*(float(i)+n0);vec4 q=mS*vec4(w,1.);vec3 u=q.xyz/q.w;a+=(u.x<0.||u.x>1.||u.y<0.||u.y>1.)?1.:step(u.z-.002,unpackRGBAToDepth(texture2D(tS,u.xy)));}
        float g=dot(rd,sunD);c+=sunC*a*st*dens*.10*(.25+pow(max(g,0.),5.)*1.8);}
      gl_FragColor=vec4(min(c,vec3(8.)),ao);}`);
  mBlur = o({ t: { value: null }, tD: { value: null }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } }, `varying vec2 v;uniform sampler2D t,tD;uniform vec2 px,nf;float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
    void main(){float d=lz(texture2D(tD,v).r),W=0.;vec4 c=vec4(0.);for(int x=-2;x<=1;x++)for(int y=-2;y<=1;y++){vec2 u=v+(vec2(float(x),float(y))+.5)*px;float e=lz(texture2D(tD,u).r),w=1./(.02+abs(e-d)/d*12.);c+=texture2D(t,u)*w;W+=w;}gl_FragColor=c/W;}`);
  mMix = o({ t: { value: null }, h: { value: null }, tD: { value: null }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } }, `varying vec2 v;uniform sampler2D t,h,tD;uniform vec2 px,nf;float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
    void main(){vec3 c=texture2D(t,v).rgb;float d=lz(texture2D(tD,v).r),W=0.;vec4 a=vec4(0.);for(int i=0;i<4;i++){vec2 u=v+(vec2(float(i&1),float(i>>1))-.5)*px*1.2;float w=1./(.01+abs(lz(texture2D(tD,u).r)-d)/d*20.);a+=texture2D(h,u)*w;W+=w;}a/=W;
    float l=max(c.r,max(c.g,c.b));float k=mix(a.a,1.,smoothstep(.55,2.2,l));vec3 ab=mix(vec3(k),pow(vec3(k),vec3(.86,.96,1.06)),.6);gl_FragColor=vec4(c*ab+a.rgb,1.);}`);
  // Kare birleştirme: eski kareler kameranın (ve oyuncunun aracının) hareketine göre kaydırılıp yenisiyle harmanlanır; ince ayrıntı yanıp sönmez
  mTaa = o({ t: { value: null }, e: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, iW: { value: new THREE.Matrix4() }, cV: { value: new THREE.Matrix4() }, pV: { value: new THREE.Matrix4() }, kI: { value: new THREE.Matrix4() }, kP: { value: new THREE.Matrix4() }, kH: { value: V() }, kN: { value: 0 }, yeni: { value: 1 } }, `varying vec2 v;uniform sampler2D t,e,tD;uniform vec2 px;uniform mat4 iW,cV,pV,kI,kP;uniform vec3 kH;uniform float kN,yeni;
    vec3 K(vec3 c){c=min(c,vec3(60.));c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),(c.r-c.b)*.5,dot(c,vec3(-.25,.5,-.25)));}
    vec3 A(vec3 y){vec3 c=max(vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z),0.);return c/max(1.-max(c.r,max(c.g,c.b)),.012);}
    vec3 E(vec2 u){vec2 s=1./px,p=u*s,q=floor(p-.5)+.5,f=p-q,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;vec2 a=(q-1.)*px,b=(q+w2/w)*px,c=(q+2.)*px;
      vec3 r=texture2D(e,b).rgb*w.x*w.y+texture2D(e,vec2(b.x,a.y)).rgb*w.x*w0.y+texture2D(e,vec2(a.x,b.y)).rgb*w0.x*w.y+texture2D(e,vec2(c.x,b.y)).rgb*w3.x*w.y+texture2D(e,vec2(b.x,c.y)).rgb*w.x*w3.y;return max(r/(w.x*w.y+w.x*w0.y+w0.x*w.y+w3.x*w.y+w.x*w3.y),0.);}
    void main(){vec3 c=K(texture2D(t,v).rgb),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);vec2 bu=v;float bd=2.;
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 u=v+vec2(float(x),float(y))*px;vec3 q=K(texture2D(t,u).rgb);m1+=q;m2+=q*q;lo=min(lo,q);hi=max(hi,q);float d=texture2D(tD,u).r;if(d<bd){bd=d;bu=u;}}
      vec4 w=iW*vec4(vec3(bu,bd)*2.-1.,1.);w/=w.w;vec3 wp=w.xyz;if(kN>.5){vec3 l=(kI*w).xyz-vec3(0.,kH.y+.08,0.);if(all(lessThan(abs(l),kH)))wp=(kP*vec4((kI*w).xyz,1.)).xyz;}
      vec4 a=pV*vec4(wp,1.),b=cV*w;vec2 h=v-(b.xy/b.w-a.xy/a.w)*.5;if(yeni>.5||a.w<=0.||h.x<0.||h.y<0.||h.x>1.||h.y>1.){gl_FragColor=vec4(texture2D(t,v).rgb,1.);return;}
      m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.))*1.25;lo=max(lo,m1-sg);hi=min(hi,m1+sg);vec3 g=K(E(h)),o=(lo+hi)*.5,r=(hi-lo)*.5+1e-4,d=g-o,k=abs(d/r);float mx=max(k.x,max(k.y,k.z));if(mx>1.)g=o+d/mx;
      gl_FragColor=vec4(A(mix(g,c,mix(.09,.22,smoothstep(2.,14.,length((v-h)/px))))),1.);}`);
  mKop = o({ t: { value: null } }, 'varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}');
  // Mercek: alan derinliği ve kamera hareket bulanıklığı
  mLens = o({ t: { value: null }, tD: { value: null }, nf: { value: new THREE.Vector2() }, iP: { value: new THREE.Matrix4() }, re: { value: new THREE.Matrix4() }, asp: { value: 1.7 }, foc: { value: 3 }, dof: { value: 0 }, mb: { value: 0 } }, `varying vec2 v;uniform sampler2D t;${REC}uniform mat4 re;uniform float asp,foc,dof,mb;
    float coc(float z){return clamp(abs(1./foc-1./z)*foc-.03,0.,1.)*dof;}
    void main(){vec3 c=texture2D(t,v).rgb;float dr=texture2D(tD,v).r,z=lz(dr);
      if(dof>.0005){float W=1.,k0=coc(z),n=ign(gl_FragCoord.xy)*6.283;vec3 s=c;for(int i=1;i<40;i++){float r=sqrt(float(i)/40.),a=float(i)*2.39996+n;vec2 o=vec2(cos(a)/asp,sin(a))*r;vec2 u=v+o*dof;float zz=lz(texture2D(tD,u).r),k=coc(zz);float w=smoothstep(r*dof-.0015,r*dof+.0005,zz<z?k:min(k,k0*1.0+.0005));vec3 q=min(texture2D(t,u).rgb,vec3(12.));w*=1.+max(0.,max(q.r,max(q.g,q.b))-1.)*.35;s+=q*w;W+=w;}c=s/W;}
      else if(mb>.01){vec4 p=re*vec4(vec3(v,dr)*2.-1.,1.);vec2 d=(v-(p.xy/p.w*.5+.5))*mb*smoothstep(6.,16.,z);float l=length(d);d*=min(1.,.035/max(l,1e-5));if(l>.0008){vec3 s=c;float n=ign(gl_FragCoord.xy);for(int i=1;i<9;i++){vec2 u=v-d*((float(i)-n)/8.-.5);float zz=lz(texture2D(tD,u).r);float w=smoothstep(5.,14.,zz);s+=mix(c,texture2D(t,u).rgb,w);}c=s/9.;}}
      gl_FragColor=vec4(c,1.);}`);
  mComp = o({ t: { value: null }, b: { value: null }, uTime: U.uTime, uNight: U.uNight, exp: { value: 1 }, hurt: { value: 0 }, fade: { value: 0 }, bw: { value: 0 }, flt: { value: 0 }, kes: { value: .1 }, px: { value: new THREE.Vector2() } }, `varying vec2 v;uniform sampler2D t,b;uniform vec2 px;uniform float uTime,uNight,exp,hurt,fade,bw,flt,kes;
    float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 c=v-.5;float d=dot(c,c);vec2 ca=c*d*.0042;
      vec3 a=vec3(texture2D(t,v-ca).r,texture2D(t,v).g,texture2D(t,v+ca).b);
      vec3 nb=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25;a=max(a+clamp(a-nb,-.25,.25)*kes,0.); // keskinlik
      a+=texture2D(b,v).rgb*.17;a*=exp;a=aces(a);
      float l=dot(a,vec3(.3,.59,.11));
      a=mix(a,a*vec3(1.045,1.0,.93)+vec3(.004,.002,.0),.8*(1.-uNight*.5));           // eski film sıcaklığı
      a+=vec3(-.012,.004,.018)*(1.-smoothstep(.0,.4,l));                            // gölgeler petrol mavisi
      a=mix(a,a*a*(3.-2.*a),.3);a=mix(vec3(l),a,1.13-hurt*.75-bw);
      a*=1.-smoothstep(.14,.62,d)*.5;a=mix(a,a*vec3(1.2,.25,.2),hurt*smoothstep(.03,.4,d));
      if(flt>.5){float g=dot(a,vec3(.3,.59,.11));if(flt<1.5)a=mix(vec3(g),a,.25)*vec3(1.16,1.,.76)+vec3(.025,.012,0.);else if(flt<2.5)a=vec3(pow(g,1.15)*1.12);else if(flt<3.5)a=vec3(pow(a.r,.82)*1.05,a.g*.96,pow(a.b,1.12)*.95+.02);else a=mix(vec3(g),a,1.35)*vec3(.9,1.02,1.12);}a=pow(max(a,0.),vec3(1./2.2));a+=(r(v*vec2(1.7,1.3)+fract(uTime*7.13))-.5)*.02;
      gl_FragColor=vec4(a*(1.-fade),1.);}`);
}
const pass = (m, rt) => { fsq.material = m; renderer.setRenderTarget(rt); renderer.render(fsScene, fsCam); };

export const rainBox = Array.from({ length: 16 }, () => new THREE.Vector4(1e6, 1e6, 1e6, 1e6));
function makeRain() {
  const n = 5000, p = new Float32Array(n * 6), e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const x = Math.random() * 40, y = Math.random() * 20, z = Math.random() * 40; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, cam: { value: V() }, uRain: U.uRain, kal: { value: 1 }, der: { value: 0 }, tD: { value: null }, inB: { value: rainBox }, col: { value: new THREE.Color() } },
    vertexShader: `attribute float e;uniform float uTime;uniform vec3 cam;uniform vec4 inB[16];varying float a;void main(){vec3 p=position;p.y-=uTime*17.;p.x+=uTime*1.5;p=mod(p-cam,vec3(40.,20.,40.))-vec3(20.,8.,20.)+cam;for(int i=0;i<16;i++)if(p.x>inB[i].x&&p.x<inB[i].z&&p.z>inB[i].y&&p.z<inB[i].w&&p.y<9.)p.y=-60.;p.y+=e*.55;p.x-=e*.05;a=e;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uRain,kal,der;uniform sampler2D tD;uniform vec3 col;varying float a;void main(){if(der>.5&&gl_FragCoord.z>texelFetch(tD,ivec2(gl_FragCoord.xy),0).r)discard;gl_FragColor=vec4(col,uRain*kal*(.10+.26*a));}`,
  })); rain.frustumCulled = false; rain.renderOrder = 20; scene.add(rain);
}

// Saat -> renk anahtarları: [saat, tepe, ufuk, güneş rengi, güneş gücü, ortam gücü]
const K = [
  [0, 0x050a18, 0x141c30, 0x8fa8d8, .32, .42], [4.8, 0x070d1f, 0x1d2338, 0x8fa8d8, .3, .42], [6, 0x27406e, 0xd98a5a, 0xff9a58, .9, .75], [7.5, 0x3f77b5, 0xe8c79c, 0xffd2a0, 2.6, 1.0],
  [12, 0x2f6fb8, 0xb6cfdc, 0xfff1dc, 3.5, 1.15], [16, 0x3a72ad, 0xdcc9a4, 0xffe0b4, 3.0, 1.05], [18.6, 0x3b4b86, 0xf08a48, 0xff8a44, 2.0, .85], [19.8, 0x1c2350, 0xa84a4c, 0xe06a58, .5, .6], [21, 0x070c1d, 0x1b2238, 0x8fa8d8, .3, .43], [24, 0x050a18, 0x141c30, 0x8fa8d8, .32, .42]];
const cA = new THREE.Color(), cB = new THREE.Color(), grey = new THREE.Color();
let bolt = 0, nextBolt = 8;
export const onThunder = { f: null };
export function updateSky(dt, focus) {
  const h = G.hour; let i = 0; while (K[i + 1][0] < h) i++; const a = K[i], b = K[i + 1], t = (h - a[0]) / (b[0] - a[0]);
  const mix = (k, o) => o.copy(cA.setHex(a[k])).lerp(cB.setHex(b[k]), t);
  const u = sky.material.uniforms; mix(1, u.top.value); mix(2, u.hor.value);
  G.night = clamp(1 - smooth(5.4, 6.8, h) + smooth(18.8, 20.3, h), 0, 1); U.uNight.value = G.night;
  G.rain = damp(G.rain, G.rainTarget, .25, dt); G.wet = damp(G.wet, G.rain > .2 ? 1 : 0, G.rain > .2 ? .2 : .02, dt);
  U.uRain.value = G.rain; U.uWet.value = G.wet; U.uTime.value += dt; u.cloud.value = lerp(.32, 1, G.rain);
  const gr = lerp(.10, .5, 1 - G.night); grey.setRGB(gr * .82, gr * .92, gr); u.top.value.lerp(grey, G.rain * .7); u.hor.value.lerp(grey, G.rain * .7);
  const sc = mix(3, U.uSunC.value), si = lerp(a[4], b[4], t) * (1 - G.rain * .75);
  // gündüz güneş, gece ay
  const day = h > 5.6 && h < 20, an = day ? (h - 5.6) / 14.4 * Math.PI : ((h < 12 ? h + 24 : h) - 20) / 9.6 * Math.PI;
  U.uSun.value.set(Math.cos(an) * .85, Math.max(.12, Math.sin(an)), .42).normalize();
  const near = Math.min(Math.abs(h - 5.6), Math.abs(h - 20)); sun.color.copy(sc); sun.intensity = si * clamp(near * 3, 0, 1);
  const tex = 140 / (q.shadow || 1024); sun.target.position.set(Math.round(focus.x / tex) * tex, 0, Math.round(focus.z / tex) * tex);
  sun.position.copy(sun.target.position).addScaledVector(U.uSun.value, 200);
  if (sun2.visible) { sun2.color.copy(sun.color); sun2.intensity = sun.intensity; if ((s2T -= dt) < 0 || Math.hypot(focus.x - s2x, focus.z - s2z) > 90) { s2T = 12; s2x = Math.round(focus.x / 8) * 8; s2z = Math.round(focus.z / 8) * 8; sun2.target.position.set(s2x, 0, s2z); sun2.position.copy(sun2.target.position).addScaledVector(U.uSun.value, 520); sun2.target.updateMatrixWorld(); sun2.shadow.needsUpdate = true; } }
  inn = damp(inn, G.inside ? 1 : 0, 5, dt); U.uSkyT.value.copy(u.top.value);
  hemi.color.copy(u.top.value).lerp(u.hor.value, .5).multiplyScalar(1.6); hemi.groundColor.copy(u.hor.value).multiplyScalar(.5); hemi.intensity = lerp(a[5], b[5], t) * lerp(2.05, 1.75, G.night) * (1 - .55 * inn);
  // şimşek
  if (G.rain > .6 && (nextBolt -= dt) < 0) { nextBolt = 7 + Math.random() * 16; bolt = 1; onThunder.f?.(); }
  bolt = Math.max(0, bolt - dt * 2.2); const bf = bolt * (.5 + .5 * Math.sin(bolt * 40)); u.bolt.value = bf; hemi.intensity += bf * 2.5;
  scene.environmentIntensity = .75 * (1 - .6 * inn); scene.fog.color.copy(u.hor.value).multiplyScalar(.92); scene.fog.density = lerp(.0019, .0052, G.rain) + G.night * .0006 + (G.sis || 0) * .0062; U.uSky.value.copy(u.hor.value);
  if (G.dalis) { const d = clamp((27 - focus.y) / 27, 0, 1), k = lerp(1, .32, G.night); scene.fog.color.setRGB(lerp(.045, .008, d) * k, lerp(.17, .06, d) * k, lerp(.2, .085, d) * k); scene.background = scene.fog.color; scene.fog.density = lerp(.03, .042, d); sky.visible = false; hemi.color.setRGB(.25, .7, .75); hemi.groundColor.setRGB(.05, .16, .17); hemi.intensity = lerp(2.6, 1.1, d) * k; sun.intensity *= .35; if (sun2.visible) sun2.intensity *= .35; scene.environmentIntensity = .12; } else sky.visible = true;
  rain.visible = G.rain > .03 && !G.dalis; rain.material.uniforms.col.value.copy(u.hor.value).multiplyScalar(1.4).addScalar(.12);
  if ((envT -= dt) < 0) { envT = 6; const o = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; o?.dispose(); }
}

const hide = []; export const ufak = []; export const noReflect = o => hide.push(o);
const plane = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4(), up = V();
const suFr = new THREE.Frustum(), suM = new THREE.Matrix4(), suBx = new THREE.Box3(V(-3000, -3, 335), V(3000, .1, 4000)); let yarK = 0;
function reflect() {
  if (G.dalis) { U.uRefOn.value = 0; return; } let on = q.ref && G.wet > .04; camera.updateMatrixWorld(); if (q.ref && !on && camera.position.z > 150) { suFr.setFromProjectionMatrix(suM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert())); on = suFr.intersectsBox(suBx); } // kuruda yalnız su görünüyorsa
  U.uRefOn.value = on ? 1 : 0; if (!on) { yarK = 0; return; } if (q.yar && (yarK = (yarK + 1) & 1) === 0) return; const c = camera.position;
  if (c.y < .05) return;
  refCam.position.set(c.x, -c.y, c.z); const f = V(0, 0, -1).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion); up.y *= -1; f.y *= -1;
  refCam.up.copy(up).negate(); refCam.lookAt(c.x + f.x, -c.y + f.y, c.z + f.z);
  refCam.far = 320; refCam.projectionMatrix.copy(camera.projectionMatrix); refCam.updateMatrixWorld(); refCam.matrixWorldInverse.copy(refCam.matrixWorld).invert();
  U.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(refCam.projectionMatrix).multiply(refCam.matrixWorldInverse);
  plane.set(V(0, 1, 0), -.02).applyMatrix4(refCam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const pm = refCam.projectionMatrix, e = pm.elements; qv.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(qv));
  e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; refCam.projectionMatrixInverse.copy(pm).invert();
  const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const uz = ufak.filter(u => u.o.visible && !(u.d < (u.l ? 90 : 12))); uz.forEach(u => u.o.visible = false); const rv = rain.visible; rain.visible = false;
  const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rtRef); renderer.clear(); G.yans?.forEach(o => o.visible = true); renderer.render(scene, refCam); G.yans?.forEach(o => o.visible = false);
  renderer.shadowMap.autoUpdate = au; hide.forEach((o, i) => o.visible = vis[i]); uz.forEach(u => u.o.visible = true); rain.visible = rv;
}
function extra() { // ortam gölgesi + havadaki ışık + mercek
  const W = rtMain.width, H = rtMain.height, D = rtMain.depthTexture, u = mHalf.uniforms; for (const m of [mHalf, mBlur, mMix, mLens]) { m.uniforms.tD.value = D; m.uniforms.nf.value.set(camera.near, camera.far); }
  u.iP.value.copy(camera.projectionMatrixInverse); u.iV.value.copy(camera.matrixWorld); u.P.value.copy(camera.projectionMatrix); u.px.value.set(2 / W, 2 / H); u.nA.value = q.ao; const gl = post.glow; u.nL.value = Math.min(16, gl.length); gl.forEach((g, i) => { if (i < 16) { u.L.value[i].set(g.x, g.y, g.z, g.r || 16); u.LC.value[i].set(g.c[0], g.c[1], g.c[2]); } });
  u.dens.value = lerp(.010, .030, G.rain); const day = 1 - G.night, sm = sun.shadow.map; u.nR.value = q.ray && sm && day > .05 && sun.intensity > .1 ? q.ray : 0; if (u.nR.value) { u.tS.value = sm.texture; u.mS.value.copy(sun.shadow.matrix); u.sunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity * day); }
  pass(mHalf, rtH); mBlur.uniforms.t.value = rtH.texture; mBlur.uniforms.px.value.set(2 / W, 2 / H); pass(mBlur, rtH2); mMix.uniforms.t.value = rtMain.texture; mMix.uniforms.h.value = rtH2.texture; mMix.uniforms.px.value.set(2 / W, 2 / H); pass(mMix, rtA);
  let out = rtA.texture; if (rtT.length) out = birlestir(W, H, D); cvp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const dof = q.lens ? post.dof : 0;
  if (q.lens && (dof > .0005 || post.blur > .02)) { const m = mLens.uniforms; m.t.value = out; m.iP.value.copy(camera.projectionMatrixInverse); m.re.value.copy(cvp).invert().premultiply(pvp); m.asp.value = camera.aspect; m.foc.value = Math.max(.3, post.focus); m.dof.value = dof; m.mb.value = post.blur; pass(mLens, rtB); out = rtB.texture; } pvp.copy(cvp); return out;
}
function birlestir(W, H, D) { // çağrılırken camera.projectionMatrix kaydırılmıştır; sonunda düzeltilir
  const m = mTaa.uniforms, P = G.player, o = P?.car?.root || P?.h?.root, L = P?.car?.d; m.iW.value.copy(cvj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).invert(); kaydir(-1, W, H); m.cV.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); m.pV.value.copy(pvp);
  if (tEski.distanceToSquared(camera.position) > 25) tYeni = 1; tEski.copy(camera.position); m.kN.value = 0; if (o && !G.menu) { if (o === tNes) { m.kN.value = 1; m.kI.value.copy(o.matrixWorld).invert(); m.kP.value.copy(kEski); L ? m.kH.value.set(L.w + .3, 1, L.L / 2 + .35) : m.kH.value.set(.7, 1, .7); } tNes = o; kEski.copy(o.matrixWorld); } else tNes = null;
  m.t.value = rtA.texture; m.e.value = rtT[tI].texture; m.tD.value = D; m.px.value.set(1 / W, 1 / H); m.yeni.value = tYeni; tYeni = 0; tI ^= 1; pass(mTaa, rtT[tI]);
  if (!rain.visible && !yagmur) return rtT[tI].texture; // yağmur çizgileri birleştirmeden sonra çizilir, yoksa silinir
  mKop.uniforms.t.value = rtT[tI].texture; pass(mKop, rtA); const u = rain.material.uniforms; u.der.value = 1; u.tD.value = D; rain.visible = true; renderer.autoClear = false; renderer.render(rain, camera); renderer.autoClear = true; u.der.value = 0; return rtA.texture;
}
const tEski = new THREE.Vector3(); let yagmur = false; const kaydir = (k, W, H) => { const e = camera.projectionMatrix.elements, j = HLT[tK]; e[8] += k * j[0] * 2 / W; e[9] += k * j[1] * 2 / H; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); };
// Kare süresine göre çözünürlük ve kalite. Kare değil süre sayılır: oyun ağırken de bir saniyede karar verir.
// Otomatik en çok Yüksek'e çıkar (4K yalnız elle seçilir); çıkış oyun dururken denenir, tutmazsa geri inilir.
let bekle = 2500, iyi = 0, tut = 8, sonCik = -1e9, cik = 0, kotu = 0, top = 0; const pen = [], BAS = ['dusuk', 'orta', 'yuksek', '4k']; export const fps = { v: 60, ek: 0 }; export const cozunurluk = () => dynScale, boyut = () => renderer.domElement.width + '×' + renderer.domElement.height;
export function uyarla(ms) {
  ftAvg = lerp(ftAvg, clamp(ms, 4, 250), Math.min(.3, .002 * ms)); fps.v = 1000 / ftAvg; if (G.noDyn || document.hidden) { pen.length = top = 0; return; }
  const S = G.settings, oto = S.oto !== 0, T = S.tas ? 33.4 : 16.7, i = BAS.indexOf(S.quality), sn = performance.now() / 1000;
  if (oto && i > 2) return setQuality('yuksek');
  if (bekle > 0) { bekle -= Math.min(ms, 400); pen.length = top = 0; return; }
  if (cik && oto && (G.paused || G.modal || G.menu || post.fade > .9)) { cik = 0; sonCik = sn; setQuality(BAS[i + 1]); return; }
  pen.push(ms); top += ms; if (top < 1000 || pen.length < 5) return; const m = pen.sort((a, b) => a - b)[pen.length >> 1], o = dynScale; pen.length = top = 0; // ortanca: tek tük takılma sayılmaz
  if (m > T * 1.42) {
    iyi = 0; if (++kotu < 2 && m < T * 2.4) return; cik = 0; if (sn - sonCik < 25) { tut = Math.min(240, tut * 2); sonCik = -1e9; if (dynScale === 1 && i > 0 && oto) return in1(i - 1, oto); }
    const h = dynScale * Math.sqrt(T * 1.15 / m), en = i ? .6 : .5; if (i > 0 && (h < en - .06 || dynScale <= en + .01) && (oto || m > 38 && !S.israr)) return in1(m > T * 5 && i > 1 ? i - 2 : i - 1, oto);
    dynScale = Math.max(en, Math.min(dynScale - .1, Math.floor(h * 10) / 10)); kotu = 0;
  } else { kotu = 0; if (m < T * 1.14) { iyi += 1; if (dynScale < 1 && iyi > tut) { dynScale = Math.min(1, dynScale + .1); iyi = 0; sonCik = sn; } else if (dynScale === 1 && iyi > 30 && oto && i < Math.min(S.tavan ?? 2, G.tel ? 1 : 2)) { iyi = 0; cik = 1; } } }
  if (o !== dynScale) { dynScale = Math.round(dynScale * 10) / 10; bekle = 500; resize(); }
}
function in1(k, oto) { const S = G.settings; kotu = 0; S.tavan = k; S.oto = 1; S.sonK = S.quality; setQuality(BAS[k]); G.ui?.toast('Akıcılık için grafik düşürüldü', oto ? 'Ayarlar’dan sabitleyebilirsin' : 'Seçtiğin kalite ağır geldi, yeniden seçersen sabit kalır'); }
export function draw(ms) {
  uyarla(ms);
  sky.position.copy(camera.position); rain.material.uniforms.cam.value.copy(camera.position);
  U.uRefOn.value = 0; reflect();
  const taa = rtT.length; yagmur = false; if (taa) { tK = (tK + 1) & 7; kaydir(1, rtMain.width, rtMain.height); yagmur = rain.visible; rain.visible = false; }
  renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(scene, camera);
  let full = rtMain.texture; if (q.ao) full = extra(); let src = full, w = rtMain.width, h = rtMain.height;
  for (let i = 0; i < 5; i++) { mDown.uniforms.t.value = src; { const k = q.uhd && !i ? 2 : 1; mDown.uniforms.px.value.set(k / w, k / h); } mDown.uniforms.first.value = i ? 0 : 1; pass(mDown, bl[i]); src = bl[i].texture; w = bl[i].width; h = bl[i].height; }
  renderer.autoClear = false; for (let i = 4; i > 0; i--) { mUp.uniforms.t.value = bl[i].texture; mUp.uniforms.px.value.set(1 / bl[i].width, 1 / bl[i].height); pass(mUp, bl[i - 1]); } renderer.autoClear = true;
  const w0 = rtMain.width, h0 = rtMain.height, c = mComp.uniforms; c.px.value.set(1 / w0, 1 / h0); c.t.value = full; c.kes.value = rtT.length ? .32 : .12; c.b.value = bl[0].texture; c.exp.value = lerp(1.28, 1.6, G.night); c.hurt.value = post.hurt; c.fade.value = post.fade; c.bw.value = post.bw; c.flt.value = post.flt; pass(mComp, null);
}
