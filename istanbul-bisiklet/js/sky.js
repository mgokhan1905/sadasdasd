// Gökyüzü, ışık, gölge kademeleri, atmosferik sis, son işlem
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { G } from './core.js';
// iki kademeli gölge: 0. ışık yakın, 1. ışık uzak (rengi siyah, yalnız gölge haritası için)
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/,
  `#if UNROLLED_LOOP_INDEX == 0
   if (receiveShadow) {
     vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz; vec2 e0 = abs(c0.xy * 2. - 1.); float far0 = smoothstep(.86, .98, max(e0.x, e0.y));
     float s0 = far0 < 1. ? getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, 1., directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.;
     #if NUM_DIR_LIGHT_SHADOWS > 1
     float s1 = far0 > 0. ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1., directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.;
     s0 = mix(s0, s1, far0);
     #endif
     directLight.color *= s0; }
   #endif`);
// sis: mesafeyle üstel, güneş yönünde ısınan
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogV;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = length(mvPosition.xyz); vFogV = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogV; uniform float fogNear; uniform float fogFar; uniform float fogDensity;\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fogF = 1. - exp(-vFogDepth * fogDensity - pow(vFogDepth * fogDensity * .55, 2.)); vec3 fogC = fogColor;
 #if defined( RE_Direct ) && NUM_DIR_LIGHTS > 0
  fogC += directionalLights[0].color * .055 * pow(max(dot(normalize(vFogV), directionalLights[0].direction), 0.), 6.);
 #endif
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, fogF);
#endif`;
export const SKY = `
uniform vec3 sunDir, sunCol, zen, hor, glow, cloudCol; uniform float cloud, time, night; uniform sampler2D noiseT;
vec3 skyBase(vec3 d){ float y=max(d.y,0.); float s=max(dot(d,sunDir),0.);
 vec3 c=mix(hor,zen,1.-exp(-y*4.2)); c+=glow*(pow(s,5.)*.35+pow(s,32.)*.5)*exp(-y*2.5); return c; }
vec3 skyFull(vec3 d, float disc){ vec3 c=skyBase(d); float s=max(dot(d,sunDir),0.);
 if(night>.5 && d.y>0.){ vec2 q=d.xz/(d.y+.35)*9.; float st=texture2D(noiseT,q*.37).b*texture2D(noiseT,q*.91+.3).b; c+=smoothstep(.72,.9,st)*.7*smoothstep(0.,.3,d.y); }
 if(d.y>.005){ vec2 p=d.xz/(d.y+.09)*.055+time*.0006; float n=texture2D(noiseT,p).r*.6+texture2D(noiseT,p*2.7+.2).r*.27+texture2D(noiseT,p*7.1).r*.13;
  float k=smoothstep(1.-cloud,1.-cloud+.26,n); float n2=texture2D(noiseT,p+sunDir.xz*.012).r*.6+texture2D(noiseT,p*2.7+.2+sunDir.xz*.02).r*.27+.065;
  float lit=clamp(.55+(n-n2)*4.,0.,1.); vec3 cc=mix(cloudCol*.5+hor*.25,cloudCol+glow*pow(s,3.)*.6,lit); c=mix(c,cc,k*smoothstep(.005,.16,d.y)*.88); c+=sunCol*disc*(1.-k*.85)*smoothstep(.99985,.99994,s)*22.; }
 else c+=sunCol*disc*smoothstep(.99985,.99994,s)*8.;
 return c; }`;
export const skyU = () => ({ sunDir: G.sunDir, sunCol: G.sunCol, zen: G.zen, hor: G.hor, glow: G.glow, cloudCol: G.cloudCol, cloud: G.cloud, time: G.time, night: G.night, noiseT: G.noise });
export const TIMES = {
  sabah: { ad: 'Sabah', el: 14, az: 112, sun: '#ffdcb0', I: 4.2, zen: '#4f8ccb', hor: '#e9d8c4', glow: '#ffab66', cloud: .5, cc: '#fff3e4', fog: 1 / 9500, env: 1.45, exp: 1.12 },
  ogle: { ad: 'Öğle', el: 47, az: 205, sun: '#fff3e0', I: 4.6, zen: '#3f82c6', hor: '#cfdfe8', glow: '#ffe2b8', cloud: .47, cc: '#ffffff', fog: 1 / 13000, env: 1.6, exp: 1.16 },
  aksam: { ad: 'Gün batımı', el: 10, az: 262, sun: '#ffab62', I: 5, zen: '#4a7db3', hor: '#f6c493', glow: '#ff7f33', cloud: .54, cc: '#ffd9b4', fog: 1 / 9500, env: 1.35, exp: 1 },
  gece: { ad: 'Gece', el: 38, az: 150, sun: '#9db8ff', I: .55, zen: '#0a1330', hor: '#2c3a62', glow: '#25345c', cloud: .42, cc: '#34405e', fog: 1 / 9500, env: 1.5, exp: 1.45 } };
const WET = { sabah: { zen: '#74818d', hor: '#b3b9bb', cc: '#aab0b3', sun: '#c9d0d6' }, ogle: { zen: '#7f8c98', hor: '#bcc5c9', cc: '#b4bcc0', sun: '#d2d9de' }, aksam: { zen: '#59606f', hor: '#a49691', cc: '#8f8a8c', sun: '#d8b9a0' }, gece: { zen: '#0c101a', hor: '#2a3142', cc: '#2c3344', sun: '#8b9cc4' } };
export function makeSky(renderer, scene) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: { ...skyU(), disc: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z*=.999999; }',
    fragmentShader: SKY + 'uniform float disc; varying vec3 vD; void main(){ vec3 d=normalize(vD); gl_FragColor=vec4(skyFull(vec3(d.x,max(d.y,0.),d.z),disc),1.); if(d.y<0.) gl_FragColor.rgb=mix(gl_FragColor.rgb,hor,.8);}' });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); dome.frustumCulled = false; dome.renderOrder = 5; dome.layers.enable(1); scene.add(dome);
  const sun = new THREE.DirectionalLight(), sun2 = new THREE.DirectionalLight(0x000000, 1); for (const l of [sun, sun2]) { l.castShadow = true; scene.add(l, l.target); }
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb09a80, .25); scene.add(hemi);
  scene.fog = new THREE.FogExp2(0xffffff, 1e-4);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), ed = dome.clone(); ed.material = mat.clone(); Object.assign(ed.material.uniforms, skyU()); ed.material.uniforms.disc = { value: 0 }; const ez = ed.material.uniforms.zen = { value: new THREE.Color() }; es.add(ed);
  const gm = new THREE.Mesh(new THREE.CircleGeometry(30, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); gm.position.y = -2; es.add(gm);
  let env, cur; const v = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0);
  const cascade = (l, R, size, bias, nb) => { const c = l.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 10; c.far = 3200; c.updateProjectionMatrix(); l.shadow.bias = bias; l.shadow.normalBias = nb; if (l.shadow.mapSize.x !== size) { l.shadow.mapSize.set(size, size); l.shadow.map?.dispose(); l.shadow.map = null; } l.R = R; };
  const place = (l, p) => { // titremeyi önlemek için texel'e oturt
    l.position.copy(G.sunDir.value).multiplyScalar(1500); l.target.position.set(0, 0, 0); const m = new THREE.Matrix4().lookAt(l.position, l.target.position, l.up), im = m.clone().invert(), s = l.R * 2 / l.shadow.mapSize.x; v.copy(p).applyMatrix4(im); v.x = Math.round(v.x / s) * s; v.y = Math.round(v.y / s) * s; v.applyMatrix4(m); l.target.position.copy(v); l.position.add(v); l.target.updateMatrixWorld(); l.updateMatrixWorld(); };
  return { sun, sun2, dome, get cur() { return cur; },
    quality(q) { cascade(sun, 62, q > 1 ? 4096 : 2048, -.00012, .035); cascade(sun2, 620, q > 1 ? 4096 : 2048, -.0004, .5); sun2.shadow.autoUpdate = false; last.x = 1e9; sun.castShadow = sun2.castShadow = q > 0; },
    set(id, wet) {
      const b = TIMES[id], t = cur = wet ? { ...b, ...WET[id], I: b.I * .16, glow: '#33383d', cloud: .8, fog: id === 'gece' ? 1 / 1500 : 1 / 1700, env: id === 'gece' ? 1.4 : 1.3, exp: b.exp * (id === 'gece' ? 1 : 1.12) } : b; t.id = id; const e = t.el * Math.PI / 180, a = t.az * Math.PI / 180; G.sunDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
      G.night.value = id === 'gece' ? 1 : id === 'aksam' ? (wet ? .5 : .32) : wet ? .3 : 0; G.sunCol.value.set(t.sun); sun.color.set(t.sun); sun.intensity = t.I; G.zen.value.set(t.zen); G.hor.value.set(t.hor); G.glow.value.set(t.glow); G.cloudCol.value.set(t.cc); G.cloud.value = t.cloud; G.fogD.value = t.fog;
      scene.fog.density = t.fog; scene.fog.color.set(t.hor).lerp(new THREE.Color(t.zen), .22); gm.material.color.set(t.hor).multiply(new THREE.Color('#8c8478')).multiplyScalar(.75);
      hemi.color.set(t.zen).lerp(new THREE.Color(t.hor), .78); hemi.intensity = id === 'gece' ? .9 : 1.5; ez.value.copy(G.zen.value).lerp(G.hor.value, id === 'gece' ? .1 : .5); const old = env; env = pm.fromScene(es, 0, .1, 100); scene.environment = env.texture; scene.environmentIntensity = t.env; old?.dispose(); last.x = 1e9; },
    follow(p) { place(sun, p); if (last.distanceTo(p) > 60) { last.copy(p); place(sun2, p); sun2.shadow.needsUpdate = true; } } };
}
export function makePost(renderer) {
  const q = new FullScreenQuad(); const HF = { type: THREE.HalfFloatType }; let rt, ao, mid, bloom, Q = 2;
  const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const aoM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tD: { value: null }, iP: { value: new THREE.Matrix4() }, P: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `
   varying vec2 vUv; uniform sampler2D tD; uniform mat4 iP,P; uniform vec2 res;
   vec3 vp(vec2 u){ vec4 p=iP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; }
   void main(){ vec3 p=vp(vUv); if(-p.z>220.){ gl_FragColor=vec4(1.); return; } vec2 e=1./res;
    vec3 r=vp(vUv+vec2(e.x,0.)),l=vp(vUv-vec2(e.x,0.)),t=vp(vUv+vec2(0.,e.y)),b=vp(vUv-vec2(0.,e.y));
    vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l, dy=abs(t.z-p.z)<abs(b.z-p.z)?t-p:p-b; vec3 n=normalize(cross(dx,dy));
    float a=6.2831*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), o=0.; float R=1.1+(-p.z)*.02; float pr=R*P[1][1]/(-p.z)*.5; pr=min(pr,.18);
    for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float g=a+float(i)*2.39996; vec2 s=vUv+vec2(cos(g)*res.y/res.x,sin(g))*pr*sqrt(f)*f; vec3 v=vp(s)-p; float d=dot(v,v); o+=max(dot(n,v)-.02-.0006*-p.z,0.)/(d+.05)*max(0.,1.-d/(R*R)); }
    gl_FragColor=vec4(mix(clamp(1.-o*.21*R,.22,1.),1.,smoothstep(120.,220.,-p.z))); }` });
  const midM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tA: { value: null }, tD: { value: null }, useA: { value: 1 }, px: { value: new THREE.Vector2() }, sunS: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, wet: G.wet, tN: G.noise, P: { value: new THREE.Matrix4() }, iP: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() }, ssr: { value: 1 } }, vertexShader: vs, fragmentShader: `
   uniform sampler2D tN; uniform mat4 P,iP,iV; uniform float wet,ssr; varying vec2 vUv; uniform sampler2D tC,tA,tD;
   vec3 vp(vec2 u){ vec4 p=iP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; } uniform float useA; uniform vec2 px; uniform vec3 sunS,sunC;
   float ld(float d){ return 1./(1.00002-d); }
   void main(){ vec3 c=texture2D(tC,vUv).rgb; c=min(c,vec3(60.)); float d0=texture2D(tD,vUv).r;
    if(useA>.5){ float s=0.,w=0.; float z=ld(d0); for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){ vec2 u=vUv+(vec2(i,j)+.5)*px; float k=exp(-abs(ld(texture2D(tD,u).r)-z)/z*30.)+1e-4; s+=texture2D(tA,u).r*k; w+=k; } c*=mix(vec3(s/w),vec3(1.),.05); }
    // ıslak zeminde ekran uzayı yansıma; maske renk alfasında
    if(ssr>.5&&wet>.01&&d0<.99999){ float m=clamp((1.-texture2D(tC,vUv).a)/.9,0.,1.); if(m>.03){ vec3 p=vp(vUv), V=normalize(p), wp=(iV*vec4(p,1.)).xyz; vec2 j=(texture2D(tN,wp.xz*.9).rg+texture2D(tN,wp.xz*3.7).rg-1.)*mix(.10,.012,smoothstep(.4,1.,m)); vec3 n=normalize(transpose(mat3(iV))*vec3(j.x,1.,j.y)); vec3 r=reflect(V,n); float F=mix(.05,1.,pow(1.-clamp(dot(-V,n),0.,1.),3.4)); float t=.12+(-p.z)*.012, pt=0., jit=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); t*=1.+jit*.35; bool hit=false; vec2 hu=vUv;
      for(int i=0;i<30;i++){ vec3 s=p+r*t; vec4 q=P*vec4(s,1.); vec2 u=q.xy/q.w*.5+.5; if(q.w<=0.||u.x<0.||u.x>1.||u.y<0.||u.y>1.) break; float dz=vp(u).z-s.z; if(dz>0.&&dz<(t-pt)*1.6+.25){ hit=true; hu=u; break; } pt=t; t*=1.24; }
      if(hit){ float a=pt,b=t; for(int i=0;i<5;i++){ float k=(a+b)*.5; vec3 s=p+r*k; vec4 q=P*vec4(s,1.); vec2 u=q.xy/q.w*.5+.5; if(vp(u).z>s.z){ b=k; hu=u; } else a=k; } float sp=(1.-m)*.02+.0015; vec3 h=vec3(0.); for(int i=-2;i<=2;i++) h+=min(texture2D(tC,hu+vec2(float(i)*.25,float(i))*sp).rgb,vec3(14.)); h*=.2; vec2 ed=smoothstep(vec2(0.),vec2(.08,.05),hu)*smoothstep(vec2(0.),vec2(.08,.05),1.-hu); c=mix(c,h,F*m*ed.x*ed.y*.92); } } }
    if(sunS.z>0.){ vec2 dl=(sunS.xy-vUv)/20.; float g=0.; vec2 u=vUv+dl*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=0;i<20;i++){ if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) g+=step(.99999,texture2D(tD,u).r)*(1.-float(i)/26.); u+=dl; } c+=sunC*g/20.*.16*sunS.z*exp(-length(vUv-sunS.xy)*2.2); }
    gl_FragColor=vec4(c,1.); }` });
  const outM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, exp: { value: 1 }, time: G.time, night: G.night, speed: { value: 0 }, px: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `
   varying vec2 vUv; uniform sampler2D tC; uniform float exp,time,night,speed; uniform vec2 px;
   vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
   void main(){ vec2 q=vUv-.5; float r=dot(q,q); vec3 c=texture2D(tC,vUv).rgb;
    if(speed>.02){ vec3 s=c; for(int i=1;i<6;i++) s+=texture2D(tC,vUv-q*r*speed*float(i)*.028).rgb; c=s/6.; }
    vec3 b=(texture2D(tC,vUv+vec2(px.x,0.)).rgb+texture2D(tC,vUv-vec2(px.x,0.)).rgb+texture2D(tC,vUv+vec2(0.,px.y)).rgb+texture2D(tC,vUv-vec2(0.,px.y)).rgb)*.25; c=max(c+clamp(c-b,-.15,.15)*.35,0.);
    c=aces(c*exp*1.05); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.06); c=mix(c,c*c*(3.-2.*c),.12); c*=1.-r*.55;
    c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(c,1.); }` });
  const pass = (m, t) => { q.material = m; renderer.setRenderTarget(t); q.render(renderer); };
  const sv = new THREE.Vector3(), sc = new THREE.Vector3();
  return { get rt() { return rt; }, out: outM,
    size(w, h, quality) { Q = quality; for (const t of [rt, ao, mid]) t?.dispose(); rt?.depthTexture?.dispose(); bloom?.dispose();
      rt = new THREE.WebGLRenderTarget(w, h, { ...HF, samples: Q > 0 ? 4 : 0, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); mid = new THREE.WebGLRenderTarget(w, h, { ...HF, depthBuffer: false }); ao = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false, minFilter: THREE.LinearFilter });
      bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .22, .55, 1.1); bloom.setSize(w, h); },
    render(scene, cam) {
      renderer.setRenderTarget(rt); renderer.render(scene, cam); const u = aoM.uniforms;
      if (Q > 1) { u.tD.value = rt.depthTexture; u.iP.value.copy(cam.projectionMatrixInverse); u.P.value.copy(cam.projectionMatrix); u.res.value.set(ao.width, ao.height); pass(aoM, ao); }
      const m = midM.uniforms; m.P.value.copy(cam.projectionMatrix); m.iP.value.copy(cam.projectionMatrixInverse); m.iV.value.copy(cam.matrixWorld); m.ssr.value = Q > 0 ? 1 : 0; m.tC.value = rt.texture; m.tD.value = rt.depthTexture; m.tA.value = ao.texture; m.useA.value = Q > 1 ? 1 : 0; m.px.value.set(1 / ao.width, 1 / ao.height);
      sv.copy(G.sunDir.value); cam.getWorldDirection(sc); const f = Q > 0 && G.night.value < .9 ? Math.max(0, sv.dot(sc)) : 0; sv.multiplyScalar(1000).add(cam.position).project(cam); m.sunS.value.set(sv.x * .5 + .5, sv.y * .5 + .5, f * f); m.sunC.value.copy(G.sunCol.value).multiplyScalar(1.6);
      pass(midM, mid); if (Q > 0) { bloom.strength = G.night.value > .9 ? .42 : .2; bloom.render(renderer, null, mid, 0, false); }
      outM.uniforms.tC.value = mid.texture; outM.uniforms.px.value.set(1 / mid.width, 1 / mid.height); pass(outM, null); } };
}
