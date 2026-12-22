// Gökyüzü: tek saçılımlı atmosfer + ışın yürütmeli hacimsel bulutlar; bir kez pişirilir, sonra bedavaya örneklenir.
'use strict';
G.TIMES = {
  safak: { name: 'Şafak', az: 118, el: 9, cover: .42, haze: 2.2, fog: .00042, fogH: 70, sun: 1, key: .2, tint: [1, .97, .98] },
  ogle: { name: 'Öğle', az: 150, el: 52, cover: .46, haze: .8, fog: .00011, fogH: 260, sun: 1, key: .23, tint: [1, 1, 1] },
  gunbatimi: { name: 'Gün Batımı', az: 214, el: 7.5, cover: .47, haze: 1.7, fog: .00023, fogH: 170, sun: 1, key: .2, tint: [1.02, .98, .97] },
  gece: { name: 'Gece', az: 235, el: 34, cover: .4, haze: 1, fog: .00016, fogH: 150, sun: .014, key: .085, tint: [.95, 1, 1.06], night: 1 },
};
const ATM = /* glsl */`
const float RE=6360e3, RA=6420e3; const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6), BO=vec3(.65e-6,1.881e-6,.085e-6)*1.4;
uniform vec3 sunDir; uniform float haze, cover, sunI, storm, seed; uniform int STEPS;
#define PI 3.14159265
float rs(vec3 o,vec3 d,float r){ float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
vec3 ext(float h){ return BR*exp(-h/8e3)+4.4e-6*haze*exp(-h/1200.)+BO*max(0.,1.-abs(h-25e3)/15e3); }
vec3 trans(vec3 p,vec3 d){ if(rs(p,d,RA)<0.) return vec3(0); float L=rs(p,d,RA); vec3 s=vec3(0); for(int i=0;i<10;i++){ float t=(float(i)+.5)/10.; t*=t; float w=2.*(float(i)+.5)/100.*L; s+=ext(max(0.,length(p+d*t*L)-RE))*w; } float b=dot(p,d), q=sqrt(max(0.,dot(p,p)-b*b)); float occ=b<0.?smoothstep(RE-3e3,RE+500.,q):1.; return exp(-s)*occ; }
`;
G.skyMat = () => G.pass(ATM + /* glsl */`
float hs(vec3 p){ p=fract(p*.1031+seed); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*vn(p); p=p*2.07+vec3(1.7,9.2,4.1); a*=.5; } return s; }
const float C0=1300., C1=3300.;
float dens(vec3 p,int n){
  float h=(p.y-C0)/(C1-C0); if(h<0.||h>1.) return 0.;
  vec3 q=p*.00042; float base=vn(vec3(q.x*.55,seed,q.z*.55)*1.0);
  float cv=cover+ (base-.5)*.35;
  float shape=smoothstep(0.,.12,h)*smoothstep(1.,.25+.5*base,h);
  float d=fb(q*vec3(1.,1.35,1.)*1.9,n)-(1.-cv)*.98-(1.-shape)*.28;
  return clamp(d*4.2,0.,1.);
}
float hg(float c,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5)); }
void main(){
  float az=(uv.x-.5)*6.2831853, el=pow(uv.y,1./.6)*1.6707963-.1; el=max(el,-.012);
  vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)), P=vec3(0,RE+60.,0);
  float mu=dot(d,sunDir), L=rs(P,d,RA); float g=rs(P,d,RE); 
  vec3 sR=vec3(0),sM=vec3(0),T=vec3(1); float pt=0.;
  for(int i=0;i<24;i++){ float t=pow((float(i)+1.)/24.,2.2)*L, dt=t-pt; vec3 p=P+d*(pt+dt*.5); pt=t; float h=max(0.,length(p)-RE); vec3 e=ext(h); vec3 Ts=trans(p,sunDir); vec3 st=T*Ts*dt; sR+=st*BR*exp(-h/8e3); sM+=st*3.9e-6*haze*exp(-h/1200.); T*=exp(-e*dt); }
  float pr=3./(16.*PI)*(1.+mu*mu), pm=hg(mu,.78)*.75+hg(mu,.3)*.25;
  vec3 sky=sunI*(sR*pr+sM*pm); 
  sky+=sunI*(sR+sM*.4)*.045; // çoklu saçılım yaklaşımı
  vec3 zen=sunI*vec3(.010,.019,.038)*smoothstep(-.1,.35,sunDir.y);
  sky+=zen*.35;
  // yüksek sirrus
  if(d.y>.01){ vec2 c=d.xz/(d.y+.08)*1.4; float w=fb(vec3(c*vec2(.9,2.6)+fb(vec3(c*1.3,seed),3)*1.6,seed+3.),5); float k=smoothstep(.5,.85,w)*.5*smoothstep(.02,.25,d.y)*(1.-storm); vec3 Ts=trans(P+vec3(0,9e3,0),sunDir); sky=mix(sky,sunI*Ts*(hg(mu,.7)*.30+.052)+sky*.4,k*.75); }
  // hacimsel kümülüs
  float cT=1.; vec3 cL=vec3(0);
  if(d.y>.012){
    float t0=C0/d.y, t1=min(C1/d.y,t0+14000.); float dt=(t1-t0)/float(STEPS); float t=t0+dt*hs(vec3(gl_FragCoord.xy,1.));
    vec3 sc=trans(P+vec3(0,2200.,0),sunDir)*sunI; vec3 am=(sunI*sR*.09+sky*.32)*mix(1.,.62,storm);
    vec3 amb0=vec3(dot(am,vec3(.3,.5,.2)))*.35+am*.65;
    float ph=max(hg(mu,.62),hg(mu,-.18)*.8)*1.15+hg(mu,.9)*.10, dist=0., wsum=0.;
    for(int i=0;i<STEPS;i++){
      vec3 p=d*t; float D=dens(p,6);
      if(D>.004){ float h=(p.y-C0)/(C1-C0); float od=0.,sl=90.; vec3 q=p; for(int j=0;j<5;j++){ q+=sunDir*sl; od+=dens(q,4)*sl; sl*=1.75; }
        float be=exp(-od*.0052)+.28*exp(-od*.0011); float pw=1.-.75*exp(-D*7.);
        vec3 S=sc*be*pw*ph*1.6+amb0*(.45+.75*h);
        float a=1.-exp(-D*dt*.0085); cL+=cT*a*S; dist+=cT*a*t; wsum+=cT*a; cT*=1.-a; if(cT<.012){ cT=0.; break; } }
      t+=dt; }
    dist/=max(wsum,1e-3); float fade=exp(-dist*2.6e-5*(1.+haze*.5))*smoothstep(.012,.06,d.y);
    sky=mix(sky, sky*cT+cL, fade);
  }
  // fırtınada gri taban
  float lum=dot(sky,vec3(.25,.6,.15)); sky=mix(sky,vec3(lum)*vec3(.92,1.,1.1),storm*.55);
  o=vec4(max(sky,0.),cT);
}`, { sunDir: { value: V3() }, haze: { value: 1 }, cover: { value: .5 }, sunI: { value: 22 }, storm: { value: 0 }, seed: { value: 2.3 }, STEPS: { value: 48 } });

// Güneş rengi: gökyüzüyle aynı fizik, CPU'da
G.sunTrans = (dir, haze) => {
  const RE = 6360e3, RA = 6420e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [.91e-6, 2.63e-6, .12e-6], o = [0, RE + 60, 0], b = o[1] * dir.y, L = -b + Math.sqrt(b * b - (o[1] ** 2 - RA * RA)), s = [0, 0, 0];
  for (let i = 0; i < 40; i++) { const t = ((i + .5) / 40) ** 2 * L, w = 2 * (i + .5) / 1600 * L, h = Math.max(0, Math.hypot(dir.x * t, o[1] + dir.y * t, dir.z * t) - RE); for (let k = 0; k < 3; k++) s[k] += (BR[k] * Math.exp(-h / 8e3) + 4.4e-6 * haze * Math.exp(-h / 1200) + BO[k] * Math.max(0, 1 - Math.abs(h - 25e3) / 15e3)) * w; }
  return s.map(v => Math.exp(-v));
};
G.Sky = class {
  constructor(r, scene) {
    this.r = r; this.scene = scene; this.bake = G.skyMat(); this.pm = new THREE.PMREMGenerator(r);
    this.mat = new THREE.ShaderMaterial({
      depthWrite: false, depthTest: true, side: THREE.BackSide, uniforms: { ...U, night: { value: 0 }, env: { value: 0 }, gnd: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; gl_Position.z*=.999999; }',
      fragmentShader: PARS + /* glsl */`
      varying vec3 d; uniform float night, env; uniform vec3 gnd;
      float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      void main(){ vec3 v=normalize(d); vec4 s=textureLod(gSky,gSkyUV(v),env>.5?3.:0.); vec3 c=s.rgb; float mu=dot(v,gSunDir);
        if(env<.5){
          if(night>.5){
            vec3 q=v*210.; vec3 i=floor(q); float h=h3(i); vec3 f=fract(q)-.5; float st=step(.985,h)*smoothstep(.22,.0,length(f-(vec3(h3(i+3.),h3(i+7.),h3(i+11.))-.5)*.5));
            float mw=pow(max(0.,1.-abs(dot(v,normalize(vec3(.5,.42,-.75))))*2.4),2.);
            float nz=textureLod(gNoise,v.xz*1.3+v.y,1.).r;
            c+=s.a*smoothstep(.02,.2,v.y)*(st*(.25+2.2*pow(h3(i+5.),6.))*vec3(.8+.4*h3(i+9.),.95,1.15)+mw*vec3(.028,.030,.045)*smoothstep(.3,.75,nz)*1.4);
            float md=smoothstep(.99988,.99992,mu); vec3 up=normalize(cross(gSunDir,vec3(0,1,0))); vec2 mp=vec2(dot(v,up),dot(v,cross(up,gSunDir)))*60.;
            c+=s.a*(md*vec3(5.,5.2,5.4)*(.55+.6*textureLod(gNoise,mp*.35,1.).r)+vec3(.35,.42,.55)*pow(max(mu,0.),900.)*.5);
          } else { float sd=smoothstep(.999955,.99998,mu); c+=gSunCol*s.a*(sd*55.+pow(max(mu,0.),2500.)*.9); }
          c+=gFlash*vec3(.7,.8,1.)*(.25+.8*(1.-s.a));
        } else { c=mix(gnd,c,smoothstep(-.06,.03,v.y)); }
        gl_FragColor=vec4(c,1.); }`
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    this.envScene = new THREE.Scene(); this.envMesh = this.mesh.clone(); this.envScene.add(this.envMesh);
  }
  async set(timeKey, rain, step) {
    const T = G.TIMES[timeKey], Q = G.Q, r = this.r; this.T = T;
    const a = T.az * Math.PI / 180, e = T.el * Math.PI / 180, dir = V3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
    const W = Q.sky, H = W * 5 / 16 | 0;
    if (!this.rt || this.rt.width !== W) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter }); }
    const u = this.bake.uniforms; u.sunDir.value.copy(dir); u.haze.value = T.haze + rain * 3; u.cover.value = rain ? .86 : T.cover; u.storm.value = rain; u.sunI.value = 22 * T.sun; u.STEPS.value = Q.steps; u.seed.value = { safak: 5.1, ogle: 2.3, gunbatimi: 8.7, gece: 3.3 }[timeKey];
    // Uzun tek çağrı yerine karolar: tarayıcı donmaz.
    const N = 16; this.rt.scissorTest = true; const ac = r.autoClear; r.autoClear = false;
    for (let i = 0; i < N * 2; i++) { const x = i % N, y = i / N | 0; this.rt.scissor.set(x * W / N, y * H / 2 | 0, W / N, Math.ceil(H / 2)); if (i === N * 2 - 1) this.rt.texture.generateMipmaps = true; G.draw(r, this.bake, this.rt); if (step && i % 4 === 3) await step(i / (N * 2)); }
    this.rt.scissorTest = false; r.autoClear = ac; r.setRenderTarget(null);
    U.gSky.value = this.rt.texture; U.gSunDir.value.copy(dir);
    const t = G.sunTrans(dir, u.haze.value), k = T.sun * (rain ? .10 : 1), sc = U.gSunCol.value.setRGB(t[0], t[1], t[2]).multiplyScalar(22 * k);
    if (T.night) sc.setRGB(.55, .72, 1).multiplyScalar(.21 * (rain ? .15 : 1));
    this.sunLight = sc.clone().multiplyScalar(.92);
    U.gFog.value.set(T.fog * (rain ? 3.2 : 1), T.fogH * (rain ? 1.6 : 1), rain ? .00012 : 0, 0); U.gCloudSh.value = rain || T.night ? 0 : .5; U.gNight.value = T.night ? 1 : 0;
    U.gLampCol.value.setRGB(1, .62, .3).multiplyScalar(T.night ? 1.5 : timeKey === 'gunbatimi' || timeKey === 'safak' ? .55 : rain ? .5 : 0);
    this.mat.uniforms.night.value = T.night ? 1 : 0;
    // Ortam ışığı
    const lum = sc.clone().multiplyScalar(Math.max(.1, dir.y) * .3); this.mat.uniforms.gnd.value.setRGB(.16 * lum.r + .004 * T.sun, .15 * lum.g + .005 * T.sun, .10 * lum.b + .004 * T.sun);
    this.mat.uniforms.env.value = 1; this.env?.dispose(); this.env = this.pm.fromScene(this.envScene, 0, .1, 100); this.mat.uniforms.env.value = 0; this.scene.environment = this.env.texture;
    r.setRenderTarget(null);
  }
};
