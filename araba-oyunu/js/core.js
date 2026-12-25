// Çekirdek: yardımcılar, gürültü, ortak (global) uniform'lar ve three.js gölgelendirici yamaları.
'use strict';
const G = window.G = {};
G.params = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const wrapPi = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// --- CPU gürültüsü (arazi üretimi) ---
const PERM = new Uint8Array(512), GX = new Float32Array(256), GZ = new Float32Array(256);
{ const r = mulberry(1905); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * 6.2832; GX[i] = Math.cos(a); GZ[i] = Math.sin(a); } }
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = PERM[PERM[X] + Y], b = PERM[PERM[X + 1] + Y], c = PERM[PERM[X] + Y + 1], d = PERM[PERM[X + 1] + Y + 1];
  const n0 = GX[a] * xf + GZ[a] * yf, n1 = GX[b] * (xf - 1) + GZ[b] * yf, n2 = GX[c] * xf + GZ[c] * (yf - 1), n3 = GX[d] * (xf - 1) + GZ[d] * (yf - 1);
  return (n0 + (n1 - n0) * u + (n2 + (n3 - n2) * u - n0 - (n1 - n0) * u) * v) * 1.5;
}
function fbm(x, y, o = 5, g = .5) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise2(x, y); const nx = x * 1.62 - y * 1.18; y = x * 1.18 + y * 1.62; x = nx + 7.3; a *= g; } return s; }
function ridged(x, y, o = 5) { let s = 0, a = .5, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise2(x, y)); n *= n; s += a * n * w; w = clamp(n * 1.6); const nx = x * 1.62 - y * 1.18; y = x * 1.18 + y * 1.62; x = nx + 3.1; a *= .5; } return s; }

// --- Kalite seviyeleri ---
G.QUALITY = {
  dusuk: { name: 'Düşük', scale: 1, msaa: 0, shadow: 1024, casc: 2, sky: 2048, grass: 6000, treeD: 55, near: 24, ssao: false, ssr: 0, mb: 5, cube: 128, cubeFaces: 1, steps: 28, tex: 1024, out: 1600 },
  orta: { name: 'Orta', scale: 1, msaa: 0, shadow: 1536, casc: 3, sky: 3072, grass: 14000, treeD: 75, near: 25, ssao: true, ssr: 12, mb: 6, cube: 192, cubeFaces: 1, steps: 36, tex: 1024, out: 1920 },
  yuksek: { name: 'Yüksek', scale: .85, msaa: 2, shadow: 2048, casc: 3, sky: 4096, grass: 20000, treeD: 92, near: 28, ssao: true, ssr: 18, mb: 8, cube: 256, cubeFaces: 1, steps: 48, tex: 2048, out: 2240 },
  ultra: { name: 'Ultra', scale: .85, msaa: 4, shadow: 3072, casc: 3, sky: 6144, grass: 60000, treeD: 150, near: 38, ssao: true, ssr: 28, mb: 14, cube: 384, cubeFaces: 2, steps: 64, tex: 2048, out: 3840 },
  '4k': { name: '4K', scale: .8, msaa: 2, shadow: 4096, casc: 3, sky: 8192, grass: 90000, treeD: 170, near: 38, ssao: true, ssr: 36, mb: 14, cube: 512, cubeFaces: 2, steps: 72, tex: 4096, out: 3840, force: true },
};

// --- Tüm malzemelerin paylaştığı uniform'lar ---
const U = G.U = {
  gTime: { value: 0 }, gWorld: { value: null }, gWorldSize: { value: 3072 }, gSky: { value: null }, gNoise: { value: null },
  gSunDir: { value: V3(0, 1, 0) }, gSunCol: { value: new THREE.Color(1, 1, 1) }, gFog: { value: new THREE.Vector4(.0002, 180, 0, 0) },
  gLampCol: { value: new THREE.Color(0, 0, 0) }, gWet: { value: 0 }, gRain: { value: 0 }, gCloudSh: { value: .35 }, gNight: { value: 0 }, gFlash: { value: 0 },
  gLive: { value: null }, gLiveMix: { value: 1 }, gPrevCol: { value: null }, gPrevDepth: { value: null }, gPrevVP: { value: new THREE.Matrix4() }, gPrevNF: { value: new THREE.Vector2(.3, 9000) }, gFrame: { value: 0 }, gBias: { value: 0 },
  gCasc: { value: V3(1, 1, 1) }, gTreeD: { value: 100 }, gWind: { value: 1 },
};
const PARS = G.PARS = /* glsl */`
#ifndef G_PARS
#define G_PARS
uniform float gTime, gWorldSize, gWet, gRain, gCloudSh, gNight, gFrame, gFlash, gBias;
uniform sampler2D gWorld, gSky, gNoise;
uniform vec3 gSunDir, gSunCol, gLampCol;
uniform vec4 gFog;
vec2 gSkyUV(vec3 d){ float t=(asin(clamp(d.y,-1.,1.))+.1)/1.6707963; return vec2(atan(d.z,d.x)*.15915494+.5, pow(clamp(t,0.,1.),.6)); }
vec4 gW(vec3 p){ return textureLod(gWorld, p.xz/gWorldSize+.5, 0.); }
vec4 gNz(vec2 p){ return texture(gNoise,p); }
#define gT(t,u) texture(t,u,gBias)
vec3 gFogApply(vec3 c, vec3 wp, vec3 cam){
  vec3 v=wp-cam; float d=length(v); v/=max(d,1e-3); float H=gFog.y;
  float dy=clamp(wp.y-cam.y,-2000.,3000.)/H; float k=abs(dy)<.001?1.:(1.-exp(-dy))/dy;
  float o=gFog.x*d*exp(-max(cam.y,0.)/H)*k + gFog.z*d;
  float f=1.-exp(-o);
  vec3 dir=normalize(vec3(v.x,max(v.y*.5,.0)+.035,v.z));
  vec3 fc=textureLod(gSky,gSkyUV(dir),5.).rgb;
  // güneşe bakarken artan ileri saçılma
  float m=max(dot(v,gSunDir),0.); fc+=gSunCol*(pow(m,24.)*.035+pow(m,4.)*.012);
  return mix(c, fc, f);
}
#endif
`;
{
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vWP;\n#endif\n';
  C.fog_vertex = '#ifdef USE_FOG\nvWP=((mvPosition-viewMatrix[3])*viewMatrix).xyz;\n#endif\n';
  C.fog_pars_fragment = PARS + '#ifdef USE_FOG\nvarying vec3 vWP;\n#endif\n';
  C.fog_fragment = '#ifdef USE_FOG\n#ifdef FOG_ADD\ngl_FragColor.rgb*=1.-smoothstep(0.,1.,(1.-exp(-gFog.x*length(vWP-cameraPosition)*1.)));\n#else\ngl_FragColor.rgb=gFogApply(gl_FragColor.rgb,vWP,cameraPosition);\n#endif\n#endif\n';
  // Üç kademeli güneş gölgesi: tek ışık, üç gölge haritası, ötesinde önceden pişmiş ufuk haritası.
  C.shadowmap_pars_fragment += /* glsl */`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform vec3 gCasc;
float gIn(vec3 c){ vec2 e=abs(c.xy-.5); return c.z>1.||c.z<0.?0.:1.-smoothstep(.42,.495,max(e.x,e.y)); }
#define G_SH(i,r) getShadow(directionalShadowMap[i],directionalLightShadows[i].shadowMapSize,1.,directionalLightShadows[i].shadowBias,r,vDirectionalShadowCoord[i])
#endif
`;
  const a = C.lights_fragment_begin, s = a.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), e = a.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  C.lights_fragment_begin = 'float gSunSh=1.; vec4 gWv; vec3 gWPos;\n' + a.slice(0, s) + /* glsl */`
gWPos=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz; gWv=gW(gWPos);
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
{
  float far_=smoothstep(-1.5,1.5,gWPos.y-gWv.y+.8), near_=smoothstep(-1.5,1.5,gWPos.y-gWv.x+.8), sh=far_;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if(receiveShadow){
    float w2=gIn(vDirectionalShadowCoord[NUM_DIR_LIGHT_SHADOWS-1].xyz);
    if(w2>0.) sh=mix(far_,min(near_,G_SH(NUM_DIR_LIGHT_SHADOWS-1,1.)),w2);
    #if NUM_DIR_LIGHT_SHADOWS > 2
    float w1=gIn(vDirectionalShadowCoord[1].xyz);
    if(w1>0.) sh=mix(sh,min(near_,G_SH(1,1.3)),w1);
    #endif
    float w0=gIn(vDirectionalShadowCoord[0].xyz);
    if(w0>0.) sh=mix(sh,min(near_,G_SH(0,2.2)),w0);
  }
  #endif
  float cl=textureLod(gNoise,(gWPos.xz-gSunDir.xz/max(gSunDir.y,.15)*gWPos.y)*.00022+gTime*.0012,2.).r;
  sh*=mix(1.,smoothstep(.36,.6,cl),gCloudSh);
  gSunSh=sh;
  getDirectionalLightInfo(directionalLights[0],directLight);
  directLight.color*=sh;
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
}
#endif
` + a.slice(e);
  C.lights_fragment_maps += /* glsl */`
#if defined(RE_IndirectDiffuse)
{ vec3 wn=((vec4(geometryNormal,0.))*viewMatrix).xyz;
  iblIrradiance*=gWv.z; 
  irradiance+=gLampCol*gWv.w*(.55+.45*wn.y);
  irradiance+=vec3(.75,.85,1.)*gFlash*(.5+.5*wn.y); }
#endif
#if defined(RE_IndirectSpecular)
 radiance*=mix(1.,gWv.z,.75);
 #if defined(USE_CLEARCOAT) && !defined(LIVE_ENV)
 clearcoatRadiance*=mix(1.,gWv.z,.75);
 #endif
#endif
`;
  // Canlı küp harita: araba boyası çevreyi gerçek zamanlı yansıtır.
  C.envmap_physical_pars_fragment = C.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );', `vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
#ifdef LIVE_ENV
 vec3 lv=textureLod(gLive,vec3(-reflectVec.x,reflectVec.yz),sqrt(roughness)*5.5).rgb;
 envMapColor.rgb=mix(envMapColor.rgb,lv,gLiveMix*(1.-smoothstep(.5,.9,roughness)));
#endif`).replace('#ifdef USE_ENVMAP', '#ifdef USE_ENVMAP\n#ifdef LIVE_ENV\nuniform samplerCube gLive; uniform float gLiveMix;\n#endif\n');
}
G.bind = s => { for (const k in U) s.uniforms[k] = U[k]; };
THREE.Material.prototype.onBeforeCompile = function (s) { for (const k in G.U) s.uniforms[k] = G.U[k]; };
// malzeme yaması: vert/frag içindeki parçaları değiştir
// zamansal üst örnekleme için malzeme dokularını bir tık keskin oku
for (const k of ['map_fragment', 'normal_fragment_maps', 'roughnessmap_fragment']) THREE.ShaderChunk[k] = THREE.ShaderChunk[k].replace(/texture2D\( (map|normalMap|roughnessMap), (v\w+) \)/g, 'texture2D( $1, $2, -.45 )');
G.patch = (mat, key, fn, uniforms = {}) => { mat.onBeforeCompile = s => { G.bind(s); Object.assign(s.uniforms, uniforms); fn(s); }; mat.customProgramCacheKey = () => key; return mat; };
G.rep = (src, map) => { for (const [k, v] of map) { if (!src.includes(k)) console.warn('yama bulunamadı', k); src = src.replace(k, v); } return src; };

// --- Doku yükleme ---
G.img = (name) => new Promise((ok, no) => { const t = ASSETS[name], i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/webp;base64,' + t; });
G.tex = async (name, { srgb = false, rep = true, flip = false, aniso = 8 } = {}) => {
  const t = new THREE.Texture(await G.img(name)); t.flipY = flip; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(aniso, G.maxAniso || 1); t.needsUpdate = true; return t;
};
G.b64buf = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
G.meshopt = async () => { // WebAssembly engelliyse saf JS çözücüye geç
  try { if (THREE.MeshoptDecoder.supported === false) throw 0; await THREE.MeshoptDecoder.ready; return THREE.MeshoptDecoder; } catch { if (!window.MeshoptRef) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/meshopt.ref.js'; s.onload = ok; s.onerror = no; document.body.append(s); }); return MeshoptRef.MeshoptDecoder; }
};
G.glb = async name => { const D = await (G._mo = G._mo || G.meshopt()), l = new THREE.GLTFLoader(); l.setMeshoptDecoder(D); return new Promise((ok, no) => l.parse(G.b64buf(ASSETS[name]), '', ok, no)); };
G.canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
// aynı çizimi yüksek kalitede k kat çözünürlükte yap (çizim koordinatları değişmez)
G.canvasHD = (w, h, fn, k = G.Q.tex >= 4096 ? 4 : G.Q.tex >= 2048 ? 2 : 1) => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); fn(x, w, h); return c; };
G.ctex = (c, { srgb = true, rep = true } = {}) => { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = G.maxAniso || 1; return t; };

// --- Tam ekran geçiş yardımcısı ---
{
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cam = new THREE.Camera(), mesh = new THREE.Mesh(geo), sc = new THREE.Scene(); mesh.frustumCulled = false; sc.add(mesh); sc.matrixWorldAutoUpdate = false;
  G.pass = (frag, uniforms = {}, opt = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false, ...opt,
    vertexShader: 'in vec3 position; out vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position,1.); }',
    fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D; in vec2 uv; layout(location=0) out vec4 o;\n' + frag
  });
  G.draw = (r, mat, target, layer) => { mesh.material = mat; r.setRenderTarget(target, layer); r.render(sc, cam); };
}
// Tekrarlanabilir RGBA gürültü dokusu (GPU'da üretilir)
G.makeNoise = r => {
  const rt = new THREE.WebGLRenderTarget(512, 512, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const m = G.pass(/* glsl */`
  vec2 h2(vec2 p,float P){ p=mod(p,P); vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
  float vn(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i,P).x,h2(i+vec2(1,0),P).x,f.x),mix(h2(i+vec2(0,1),P).x,h2(i+1.,P).x,f.x),f.y); }
  float fb(vec2 p,float P){ float s=0.,a=.5; for(int i=0;i<7;i++){ s+=a*vn(p,P); p*=2.; P*=2.; a*=.5; } return s; }
  float wo(vec2 p,float P){ vec2 i=floor(p),f=fract(p); float d=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 q=g+h2(i+g,P)-f; d=min(d,dot(q,q)); } return sqrt(d); }
  void main(){ o=vec4(fb(uv*6.,6.), fb(uv*16.+3.,16.), wo(uv*24.,24.), h2(floor(uv*512.),512.).x); }`);
  G.draw(r, m, rt); r.setRenderTarget(null); m.dispose(); rt.texture.anisotropy = 4; return rt.texture;
};
