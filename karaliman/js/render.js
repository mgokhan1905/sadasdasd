// Çizim hattı: gökyüzü, ıslak zemin yansıması, bloom, renk düzeni, yağmur
import { THREE, G, NOISE, lerp, clamp, damp, V, smooth } from './util.js';

export let renderer, scene, camera;
export const U = { // malzemelerin paylaştığı uniform'lar
  uNight: { value: 1 }, uWet: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0 },
  tRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 },
  uSun: { value: V(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uSky: { value: new THREE.Color() },
};
const Q = {
  dusuk: { dpr: .7, shadow: 0, ref: 0, msaa: 0, lamps: 2, far: 420 },
  orta: { dpr: 1, shadow: 1024, ref: .33, msaa: 2, lamps: 4, far: 700 },
  yuksek: { dpr: 1.5, shadow: 2048, ref: .5, msaa: 4, lamps: 6, far: 1100 },
};
export let sun, hemi, lampLights = [], spot, flash;
let sky, rtMain, rtRef, bl = [], fsq, fsCam, fsScene, mDown, mUp, mComp, refCam, rain, pmrem, envScene, envSky, envRT, envT = 0;
export const post = { hurt: 0, fade: 1, bw: 0, bars: 0 };
let dynScale = 1, ftAvg = 16, q = Q.orta;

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
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  spot = new THREE.SpotLight(0xffe2b0, 0, 60, .5, .6, 1.2); scene.add(spot, spot.target);
  flash = new THREE.PointLight(0xffb060, 0, 18, 1.6); scene.add(flash);
  sky = makeSky(); scene.add(sky);
  pmrem = new THREE.PMREMGenerator(renderer); envScene = new THREE.Scene(); envSky = makeSky(sky.material); envScene.add(envSky);
  makePost(); makeRain(); setQuality(G.settings.quality);
  addEventListener('resize', resize); resize();
}
export function setQuality(n) {
  q = Q[n] || Q.orta; G.settings.quality = n; G.q = q;
  renderer.shadowMap.enabled = !!q.shadow; sun.castShadow = !!q.shadow;
  if (q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  while (lampLights.length) scene.remove(lampLights.pop());
  for (let i = 0; i < q.lamps; i++) { const l = new THREE.PointLight(0xffb469, 0, 26, 1.5); scene.add(l); lampLights.push(l); }
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  camera.far = q.far; dynScale = 1; resize();
}
export function resize() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return;
  const pr = Math.min(devicePixelRatio || 1, 2) * (q.dpr / 1.5 * 1) * dynScale;
  renderer.setPixelRatio(Math.max(.4, q.dpr >= 1.5 ? Math.min(devicePixelRatio || 1, 1.6) * dynScale : q.dpr * dynScale)); renderer.setSize(w, h, false);
  const W = renderer.domElement.width, H = renderer.domElement.height;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  rtMain?.dispose(); rtMain = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: q.msaa });
  rtRef?.dispose(); rtRef = new THREE.WebGLRenderTarget(Math.max(2, W * (q.ref || .01) | 0), Math.max(2, H * (q.ref || .01) | 0), { type: THREE.HalfFloatType }); U.tRef.value = rtRef.texture;
  bl.forEach(b => b.dispose()); bl = [];
  let bw = W >> 1, bh = H >> 1; for (let i = 0; i < 5; i++) { bl.push(new THREE.WebGLRenderTarget(Math.max(1, bw), Math.max(1, bh), { type: THREE.HalfFloatType, depthBuffer: false })); bw >>= 1; bh >>= 1; }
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
      float disc=smoothstep(.9994,.9997,s); vec3 dc=mix(sunC*14.,vec3(1.5,1.55,1.7)*(.7+.3*vn(v.xy*90.)),uNight); c+=dc*disc*(1.-cloud*.8); c+=vec3(.10,.12,.17)*pow(s,40.)*uNight*(1.-cloud*.6);
      if(uNight>.05){vec2 g=v.xz/(v.y+.35)*70.;vec2 i=floor(g);float r=h21(i);float st=step(.982,r)*smoothstep(.45,.0,length(fract(g)-.5));c+=st*uNight*(.35+.65*fract(r*91.))*(.6+.4*sin(uTime*3.+r*99.))*smoothstep(.04,.3,h)*(1.-cloud);}
      if(v.y>.0){vec2 p=v.xz/(v.y+.18)*1.4+uTime*.004;float n=fbm(p+fbm(p*1.7)*.6);float k=smoothstep(.78-cloud*.55,1.02-cloud*.35,n+.12);
        vec3 lit=mix(hor*1.15+sunC*.10*(1.-uNight),top*.7+hor*.35,smoothstep(.4,.95,n));lit+=sunC*pow(s,4.)*.25*(1.-uNight);c=mix(c,lit,k*smoothstep(0.,.16,v.y)*.92);}
      c+=bolt*vec3(.5,.6,.9)*(.3+fbm(v.xz*4.));
      gl_FragColor=vec4(c,1.);}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; return s;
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
  mComp = o({ t: { value: null }, b: { value: null }, uTime: U.uTime, uNight: U.uNight, exp: { value: 1 }, hurt: { value: 0 }, fade: { value: 0 }, bw: { value: 0 } }, `varying vec2 v;uniform sampler2D t,b;uniform float uTime,uNight,exp,hurt,fade,bw;
    float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 c=v-.5;float d=dot(c,c);vec2 ca=c*d*.010;
      vec3 a=vec3(texture2D(t,v-ca).r,texture2D(t,v).g,texture2D(t,v+ca).b);
      a+=texture2D(b,v).rgb*.16;a*=exp;a=aces(a);
      float l=dot(a,vec3(.3,.59,.11));
      a=mix(a,a*vec3(1.05,1.0,.90)+vec3(.012,.008,.0),.8*(1.-uNight*.5));           // eski film sıcaklığı
      a+=vec3(-.012,.004,.018)*(1.-smoothstep(.0,.4,l));                            // gölgeler petrol mavisi
      a=mix(vec3(l),a,1.08-hurt*.75-bw);
      a*=1.-smoothstep(.12,.62,d)*.62;a=mix(a,a*vec3(1.2,.25,.2),hurt*smoothstep(.03,.4,d));
      a=pow(max(a,0.),vec3(1./2.2));a+=(r(v*vec2(1.7,1.3)+fract(uTime*7.13))-.5)*.02;
      gl_FragColor=vec4(a*(1.-fade),1.);}`);
}
const pass = (m, rt) => { fsq.material = m; renderer.setRenderTarget(rt); renderer.render(fsScene, fsCam); };

function makeRain() {
  const n = 5000, p = new Float32Array(n * 6), e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const x = Math.random() * 40, y = Math.random() * 20, z = Math.random() * 40; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, cam: { value: V() }, uRain: U.uRain, col: { value: new THREE.Color() } },
    vertexShader: `attribute float e;uniform float uTime;uniform vec3 cam;varying float a;void main(){vec3 p=position;p.y-=uTime*17.;p.x+=uTime*1.5;p=mod(p-cam,vec3(40.,20.,40.))-vec3(20.,8.,20.)+cam;p.y+=e*.55;p.x-=e*.05;a=e;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uRain;uniform vec3 col;varying float a;void main(){gl_FragColor=vec4(col,uRain*(.10+.26*a));}`,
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
  hemi.color.copy(u.top.value).lerp(u.hor.value, .5).multiplyScalar(1.6); hemi.groundColor.copy(u.hor.value).multiplyScalar(.5); hemi.intensity = lerp(a[5], b[5], t) * 1.25;
  // şimşek
  if (G.rain > .6 && (nextBolt -= dt) < 0) { nextBolt = 7 + Math.random() * 16; bolt = 1; onThunder.f?.(); }
  bolt = Math.max(0, bolt - dt * 2.2); const bf = bolt * (.5 + .5 * Math.sin(bolt * 40)); u.bolt.value = bf; hemi.intensity += bf * 2.5;
  scene.fog.color.copy(u.hor.value).multiplyScalar(.92); scene.fog.density = lerp(.0019, .0052, G.rain) + G.night * .0006; U.uSky.value.copy(u.hor.value);
  rain.visible = G.rain > .03; rain.material.uniforms.col.value.copy(u.hor.value).multiplyScalar(1.4).addScalar(.12);
  if ((envT -= dt) < 0) { envT = 6; const o = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; scene.environmentIntensity = .75; o?.dispose(); }
}

const hide = []; export const noReflect = o => hide.push(o);
const plane = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4(), up = V();
function reflect() {
  const on = q.ref && (G.wet > .04 || camera.position.z > 150); U.uRefOn.value = on ? 1 : 0; if (!on) return;
  camera.updateMatrixWorld(); const c = camera.position;
  if (c.y < .05) return;
  refCam.position.set(c.x, -c.y, c.z); const f = V(0, 0, -1).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion); up.y *= -1; f.y *= -1;
  refCam.up.copy(up).negate(); refCam.lookAt(c.x + f.x, -c.y + f.y, c.z + f.z);
  refCam.far = 320; refCam.projectionMatrix.copy(camera.projectionMatrix); refCam.updateMatrixWorld(); refCam.matrixWorldInverse.copy(refCam.matrixWorld).invert();
  U.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(refCam.projectionMatrix).multiply(refCam.matrixWorldInverse);
  plane.set(V(0, 1, 0), -.02).applyMatrix4(refCam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const pm = refCam.projectionMatrix, e = pm.elements; qv.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(qv));
  e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; refCam.projectionMatrixInverse.copy(pm).invert();
  const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const rv = rain.visible; rain.visible = false;
  const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rtRef); renderer.clear(); renderer.render(scene, refCam);
  renderer.shadowMap.autoUpdate = au; hide.forEach((o, i) => o.visible = vis[i]); rain.visible = rv;
}
export function draw(ms) {
  ftAvg = lerp(ftAvg, clamp(ms, 4, 100), .03); // kare süresine göre çözünürlük
  if ((G.frame = (G.frame || 0) + 1) % 90 === 0 && !G.noDyn) { const o = dynScale; if (ftAvg > 24) dynScale = Math.max(.6, dynScale - .1); else if (ftAvg < 13) dynScale = Math.min(1, dynScale + .05); if (o !== dynScale) resize(); }
  sky.position.copy(camera.position); rain.material.uniforms.cam.value.copy(camera.position);
  U.uRefOn.value = 0; reflect();
  renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(scene, camera);
  let src = rtMain.texture, w = rtMain.width, h = rtMain.height;
  for (let i = 0; i < 5; i++) { mDown.uniforms.t.value = src; mDown.uniforms.px.value.set(1 / w, 1 / h); mDown.uniforms.first.value = i ? 0 : 1; pass(mDown, bl[i]); src = bl[i].texture; w = bl[i].width; h = bl[i].height; }
  renderer.autoClear = false; for (let i = 4; i > 0; i--) { mUp.uniforms.t.value = bl[i].texture; mUp.uniforms.px.value.set(1 / bl[i].width, 1 / bl[i].height); pass(mUp, bl[i - 1]); } renderer.autoClear = true;
  const c = mComp.uniforms; c.t.value = rtMain.texture; c.b.value = bl[0].texture; c.exp.value = lerp(1.0, 1.55, G.night); c.hurt.value = post.hurt; c.fade.value = post.fade; c.bw.value = post.bw; pass(mComp, null);
}
