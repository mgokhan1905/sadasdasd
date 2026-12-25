// Son işleme: SSAO, ışık huzmeleri, nesne duyarlı hareket bulanıklığı, alan derinliği, bloom, otomatik pozlama, renk, FXAA.
'use strict';
G.Post = class {
  constructor(r) {
    this.r = r; this.v = { w: 0, h: 0 }; const N = { value: null }, V2 = () => ({ value: new THREE.Vector2() });
    const M = () => ({ value: new THREE.Matrix4() });
    this.S = { tC: { value: null }, tD: { value: null }, invVP: M(), prevVP: M(), invP: M(), proj: M(), curVP: M(), px: V2(), nf: V2(), cam: { value: V3() }, frame: U.gFrame, boxInv: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, boxPrev: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, boxN: { value: 0 } };
    const S = this.S, H = /* glsl */`uniform sampler2D tC,tD; uniform mat4 invVP,prevVP,invP,proj; uniform vec2 px,nf; uniform vec3 cam; uniform float frame; uniform mat4 boxInv[4],boxPrev[4]; uniform int boxN;
    float lin(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }
    float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
    vec3 vpos(vec2 u,float d){ vec4 p=invP*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }`;
    this.ao = G.pass(H + /* glsl */`
    void main(){ vec2 cu=(floor(uv/px-.25)+.5)*px; float d=textureLod(tD,cu,0.).r; if(d>=.99999){ o=vec4(1,1,0,1); return; }
      vec3 P=vpos(cu,d); float z=-P.z; if(z>160.){ o=vec4(1,z,0,1); return; }
      vec2 e=px; vec3 r1=vpos(cu+vec2(e.x,0),textureLod(tD,cu+vec2(e.x,0),0.).r)-P, l1=P-vpos(cu-vec2(e.x,0),textureLod(tD,cu-vec2(e.x,0),0.).r), u1=vpos(cu+vec2(0,e.y),textureLod(tD,cu+vec2(0,e.y),0.).r)-P, b1=P-vpos(cu-vec2(0,e.y),textureLod(tD,cu-vec2(0,e.y),0.).r);
      vec3 N=normalize(cross(abs(r1.z)<abs(l1.z)?r1:l1, abs(u1.z)<abs(b1.z)?u1:b1));
      float R=clamp(z*.12,.55,2.2), sr=min(R*proj[1][1]*.5/z,.16), a=ign(gl_FragCoord.xy)*6.2831, s=0.; float asp=px.y/px.x;
      const int K=12; for(int i=0;i<K;i++){ float t=(float(i)+.5)/float(K); float g=a+float(i)*2.4; vec2 q=cu+vec2(cos(g)/asp,sin(g))*sr*t; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) continue; vec3 v=vpos(q,textureLod(tD,q,0.).r)-P; float vv=dot(v,v), vn=dot(v,N)-.012*z*.12-.01; float f=max(R*R-vv,0.)/(R*R); s+=f*f*max(vn/(sqrt(vv)+.03),0.); }
      float ao=max(0.,1.-s*2.6/float(K)*1.6); o=vec4(mix(ao,1.,smoothstep(90.,160.,z)),z,0,1); }`, S);
    this.aoB = G.pass(`uniform sampler2D tA; uniform vec2 dir; void main(){ vec2 c=textureLod(tA,uv,0.).rg; float s=c.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0)continue; vec2 q=textureLod(tA,uv+dir*float(i),0.).rg; float k=exp(-float(i*i)*.12)*max(0.,1.-abs(q.g-c.g)/(.04*c.g+.05)); s+=q.r*k; w+=k; } o=vec4(s/w,c.g,0,1); }`, { tA: N, dir: V2() }); this.aoB.uniforms.tA = { value: null };
    this.ray = G.pass(H + `uniform vec2 sp; uniform float sa; uniform vec3 sc; void main(){ vec2 d=(sp-uv)/28.; vec2 q=uv+d*ign(gl_FragCoord.xy); float s=0.,w=1.; for(int i=0;i<28;i++){ float k=step(.99999,textureLod(tD,q,0.).r)*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); s+=k*w*min(dot(textureLod(tC,q,0.).rgb,vec3(.33)),6.); w*=.955; q+=d; } vec2 a=(uv-sp)*vec2(px.y/px.x,1.); o=vec4(sc*s/28.*sa*exp(-dot(a,a)*2.2),1.); }`, { ...S, sp: V2(), sa: { value: 0 }, sc: { value: new THREE.Color() } });
    // zamansal kenar yumuşatma: titretilmiş kareleri geçmişle birleştirir (nesne duyarlı geri izdüşüm + varyans kırpma)
    this.taa = G.pass(H + /* glsl */`uniform sampler2D tH,tE; uniform mat4 curVP; uniform float reset; uniform vec2 opx,jit;
    vec2 mv(vec2 u,float d){ vec4 w=invVP*vec4(vec3(u,d)*2.-1.,1.); w/=w.w; vec4 p=w; for(int k=0;k<boxN;k++){ vec3 l=(boxInv[k]*w).xyz; if(all(lessThan(abs(l-vec3(0,.62,.1)),vec3(1.4,.85,2.75)))){ p=boxPrev[k]*vec4(l,1.); break; } } vec4 a=curVP*w, b=prevVP*p; return (a.xy/a.w-b.xy/b.w)*.5; }
    float X; vec3 T(vec3 c){ c=max(c,0.)*X; return c/(1.+max(c.r,max(c.g,c.b))); } vec3 I(vec3 c){ return c/max(1.-max(c.r,max(c.g,c.b)),1e-3)/X; }
    vec3 Y(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 Z(vec3 c){ float t=c.x-c.z; return vec3(t+c.y,c.x+c.z,t-c.y); }
    // çıktı çözünürlüğü sahneden büyük olabilir: her kare farklı alt pikselleri örnekler, geçmiş tam 4K ayrıntıyı biriktirir
    void main(){ X=max(textureLod(tE,vec2(.5),0.).r,1e-4); vec2 rs=1./px, sc=clamp(px/opx,vec2(1.),vec2(2.)); vec2 sp0=uv*rs-jit, ib=floor(sp0)+.5; vec2 bp=ib*px; float bd=2.; vec3 m1=vec3(0),m2=vec3(0),c0=vec3(0),mn=vec3(9),mx=vec3(-9); float ws=0.,wm=0.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 q=(ib+vec2(i,j))*px; float d=textureLod(tD,q,0.).r; if(d<bd){ bd=d; bp=q; } vec3 c=Y(T(textureLod(tC,q,0.).rgb)); m1+=c; m2+=c*c; mn=min(mn,c); mx=max(mx,c); vec2 e=(ib+vec2(i,j)-sp0)*sc; float w=exp(-dot(e,e)*2.1); c0+=c*w; ws+=w; wm=max(wm,w); }
      vec3 cs=c0/ws; vec2 v=mv(bp,bd), h=uv-v; if(reset>.5||h.x<0.||h.y<0.||h.x>1.||h.y>1.){ o=vec4(I(clamp(Z(cs),0.,.998)),1.); return; }
      vec2 S=1./opx, P=h*S, t1=floor(P-.5)+.5, f=P-t1, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, a=(t1-1.)*opx, b=(t1+w2/w12)*opx, e=(t1+2.)*opx;
      vec4 H_=vec4(T(textureLod(tH,vec2(b.x,a.y),0.).rgb),1.)*w12.x*w0.y+vec4(T(textureLod(tH,vec2(a.x,b.y),0.).rgb),1.)*w0.x*w12.y+vec4(T(textureLod(tH,b,0.).rgb),1.)*w12.x*w12.y+vec4(T(textureLod(tH,vec2(e.x,b.y),0.).rgb),1.)*w3.x*w12.y+vec4(T(textureLod(tH,vec2(b.x,e.y),0.).rgb),1.)*w12.x*w3.y; vec3 hc=Y(clamp(H_.rgb/H_.a,0.,.999));
      m1/=9.; vec3 sd=sqrt(max(m2/9.-m1*m1,0.)); float sp=length(v*S); vec3 r=sd*mix(1.5,.9,clamp(sp*.05,0.,1.))+.002, lo=max(mn,m1-r), hi=min(mx,m1+r), ctr=(lo+hi)*.5, ex=(hi-lo)*.5+1e-4, dl=hc-ctr, un=abs(dl/ex); float k=max(un.x,max(un.y,un.z)); if(k>1.) hc=ctr+dl/k;
      float al=mix(.085,.17,clamp(sp*.04,0.,1.))*mix(1.,clamp(wm*1.15,.12,1.),step(1.02,sc.x)); o=vec4(I(clamp(Z(mix(hc,cs,al)),0.,.998)),1.); }`, { ...S, tH: { value: null }, tE: { value: null }, reset: { value: 1 }, opx: V2(), jit: V2() });
    this.mb = G.pass(H + /* glsl */`uniform sampler2D tA,tR; uniform float mb,useAO; uniform vec4 dof; uniform int NS;
    vec2 vel(vec2 u,float d){ vec4 w=invVP*vec4(vec3(u,d)*2.-1.,1.); w/=w.w; vec4 p=w;
      for(int k=0;k<boxN;k++){ vec3 l=(boxInv[k]*w).xyz; if(all(lessThan(abs(l-vec3(0,.62,.1)),vec3(1.4,.85,2.75)))){ p=boxPrev[k]*vec4(l,1.); break; } }
      vec4 c=prevVP*p; vec2 v=u-(c.xy/c.w*.5+.5); float l=length(v); return v*min(1.,.045/max(l*mb,1e-5))*mb; }
    vec3 smp(vec2 u){ vec3 c=min(textureLod(tC,u,0.).rgb,vec3(60.)); return c; }
    void main(){ float d=textureLod(tD,uv,0.).r; vec3 c; float n=ign(gl_FragCoord.xy+mod(frame,8.)*5.588);
      if(dof.x>.5){ float z=lin(d), f=dof.y; float coc=clamp(max(abs(z-f)-1.9,0.)/z*dof.z,0.,dof.w); c=smp(uv); float w=1.; float asp=px.y/px.x; for(int i=0;i<40;i++){ float r=sqrt((float(i)+n)/40.)*dof.w; float a=float(i)*2.399963; vec2 q=uv+vec2(cos(a)/asp,sin(a))*r; float zq=lin(textureLod(tD,q,0.).r); float cq=clamp(max(abs(zq-f)-1.9,0.)/zq*dof.z,0.,dof.w); if(zq>z) cq=min(cq,coc*1.5); float k=smoothstep(r-.0012,r+.0012,cq)/(1.+cq*250.); vec3 s=smp(q); c+=s*k*(1.+dot(s,vec3(.1))); w+=k*(1.+dot(s,vec3(.1))); } c/=w; }
      else if(mb>0.){ vec2 v=vel(uv,d); float z=lin(d); if(dot(v,v)<px.x*px.x*.3) c=smp(uv); else { c=vec3(0); float w=0.; for(int i=0;i<NS;i++){ float t=(float(i)+n)/float(NS)-.5; vec2 q=clamp(uv+v*t,vec2(0),vec2(1)); float dq=textureLod(tD,q,0.).r; vec2 vq=vel(q,dq); float k=smoothstep(0.,.6,dot(vq,v)/max(dot(v,v),1e-9))+.02; if(lin(dq)>z*1.02) k=max(k,.35); c+=smp(q)*k; w+=k; } c/=w; float cv=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; vec2 q=uv+vec2(cos(a),sin(a))*px*1.5; float dq=textureLod(tD,q,0.).r; if(lin(dq)<z*.93){ vec2 vq=vel(q,dq); if(dot(vq,vq)<dot(v,v)*.2) cv+=1.; } } c=mix(c,smp(uv),min(1.,cv/2.)); } } // duran nesnenin (araba) yumuşatılmış kenarını bozma
      else c=smp(uv);
      if(useAO>.5) c*=mix(1.,textureLod(tA,uv,0.).r,.82);
      c+=textureLod(tR,uv,0.).rgb; o=vec4(c,1.); }`, { ...S, tA: { value: null }, tR: { value: null }, mb: { value: 0 }, useAO: { value: 1 }, dof: { value: new THREE.Vector4() }, NS: { value: 10 } });
    this.down = G.pass(`uniform sampler2D tC; uniform vec2 px; uniform float first; vec3 s(float x,float y){ vec3 c=textureLod(tC,uv+vec2(x,y)*px,0.).rgb; return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c; }
    void main(){ vec3 a=(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125+(s(0.,-2.)+s(0.,2.)+s(-2.,0.)+s(2.,0.))*.0625+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+s(0.,0.)*.125; o=vec4(max(a,0.),1.); }`, { tC: { value: null }, px: V2(), first: { value: 0 } });
    this.up = G.pass(`uniform sampler2D tC; uniform vec2 px; vec3 s(float x,float y){ return textureLod(tC,uv+vec2(x,y)*px,0.).rgb; } void main(){ o=vec4((s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.0625+(s(0.,-1.)+s(0.,1.)+s(-1.,0.)+s(1.,0.))*.125+s(0.,0.)*.25,1.); }`, { tC: { value: null }, px: V2() }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.exp = G.pass(`uniform sampler2D tC,tE; uniform float k,key,lo,hi; void main(){ float s=0.,w=0.; for(int y=0;y<6;y++)for(int x=0;x<8;x++){ vec2 q=(vec2(x,y)+.5)/vec2(8,6); float g=1.-.6*length(q-vec2(.5,.45)); s+=g*log(.0005+dot(textureLod(tC,q,0.).rgb,vec3(.2126,.7152,.0722))); w+=g; } float t=clamp(key/exp(s/w),lo,hi); float p=textureLod(tE,vec2(.5),0.).r; o=vec4(p<=0.||k>=1.?t:exp(mix(log(p),log(t),k))); }`, { tC: { value: null }, tE: { value: null }, k: { value: 1 }, key: { value: .2 }, lo: { value: .02 }, hi: { value: 20 } });
    this.fin = G.pass(PARS + /* glsl */`uniform sampler2D tC,tB,tE; uniform vec2 px,sun; uniform float frame,ca,sunV,lens,speed,fade,sat; uniform vec3 tint,sunC;
    vec3 agx(vec3 v){ const mat3 A=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859); 
      const mat3 M1=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956), M2=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
      const mat3 B=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
      v=A*(M1*v); v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
      // görünüm: hafif kontrast ve doygunluk
      float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.42)); l=dot(v,vec3(.2126,.7152,.0722)); v=l+(v-l)*1.20*sat;
      v=B*v; v=pow(max(v,0.),vec3(2.2)); return clamp(M2*v,0.,1.); }
    float n1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 u=uv, c=u-.5; 
      if(lens>0.){ // mercekteki yağmur damlaları
        vec2 g=u*vec2(px.y/px.x,1.)*9.; vec2 i=floor(g),f=fract(g)-.5; float h=n1(i), t=fract(gTime*.35*(.5+h)+h*7.); vec2 q=f-(vec2(n1(i+3.),n1(i+7.))-.5)*.6; float r=.16*h*(1.-t); float m=smoothstep(r,r*.3,length(q))*step(.62,h); u-=q*m*.32*lens; }
      float k=ca*dot(c,c); vec3 col=vec3(textureLod(tC,u-c*k,0.).r,textureLod(tC,u,0.).g,textureLod(tC,u+c*k,0.).b);
      vec3 b=textureLod(tB,u,0.).rgb; col=mix(col,b*.15,.10+.06*gNight);
      // mercek parlaması
      if(sunV>0.){ float a=px.y/px.x; vec2 s=sun-.5; for(int i=0;i<5;i++){ float t=float[5](-.35,-.75,.4,-1.25,.75)[i], R=float[5](.05,.09,.03,.16,.045)[i]; vec2 q=(c-s*t)*vec2(a,1.); float d=length(q); col+=sunC*sunV*smoothstep(R,R*.8,d)*(.25+.75*smoothstep(R*.4,R,d))*vec3(float[5](.5,.2,1.,.6,.3)[i],float[5](.7,.6,.6,.3,.9)[i],float[5](1.,.9,.3,.8,.6)[i])*.0030; }
        vec2 q=(c-s)*vec2(a,1.); col+=sunC*sunV*vec3(.5,.7,1.)*.010*exp(-abs(q.y)*90.)*exp(-abs(q.x)*2.4); }
      col*=textureLod(tE,vec2(.5),0.).r*tint; float vg=1.-dot(c,c)*(.55+speed*.35); col*=vg*fade;
      col=agx(col); col=pow(col,vec3(1./2.2)); o=vec4(col,dot(col,vec3(.299,.587,.114))); }`, { ...U, tC: { value: null }, tB: { value: null }, tE: { value: null }, px: S.px, frame: U.gFrame, ca: { value: .004 }, tint: { value: V3(1, 1, 1) }, sun: V2(), sunC: { value: new THREE.Color() }, sunV: { value: 0 }, lens: { value: 0 }, speed: { value: 0 }, fade: { value: 1 }, sat: { value: 1 } });
    this.fx = G.pass(/* glsl */`uniform sampler2D tC; uniform vec2 px; uniform float sharp,frame;
    void main(){ vec3 e=textureLod(tC,uv,0.).rgb, b=textureLod(tC,uv-vec2(0,px.y),0.).rgb, d=textureLod(tC,uv-vec2(px.x,0),0.).rgb, f=textureLod(tC,uv+vec2(px.x,0),0.).rgb, h=textureLod(tC,uv+vec2(0,px.y),0.).rgb;
      vec3 mn=min(e,min(min(b,d),min(f,h))), mx=max(e,max(max(b,d),max(f,h))); vec3 a=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.)); vec3 w=a*-mix(.125,.2,sharp); vec2 g=gl_FragCoord.xy+mod(frame,64.)*vec2(5.588,3.31); o=vec4(clamp((b*w+d*w+f*w+h*w+e)/(1.+4.*w),0.,1.)+(fract(52.9829189*fract(dot(g,vec2(.06711056,.00583715))))-.5)*.007,1.); }`, { frame: U.gFrame, tC: { value: null }, px: V2(), sharp: { value: .55 } });
    const one = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); this.ex = [one(), one()]; this.first = true;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true; this.cur = 0;
    this.pvp = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.boxes = [];
  }
  // ow, oh: çıktı boyutu; scale: sahnenin çizildiği oran
  size(ow, oh, scale) {
    const Q = G.Q, w = Math.max(2, ow * scale | 0), h = Math.max(2, oh * scale | 0), v = this.v; if (v.w === w && v.h === h && v.ow === ow && v.oh === oh) return;
    const HF = { type: THREE.HalfFloatType, depthBuffer: false }, mk = (a, b, o = HF) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), o), kill = l => l.forEach(t => { t?.depthTexture?.dispose(); t?.dispose(); });
    kill([...(this.sc || []), ...(this.aoT || []), this.rayT]);
    this.sc = [0, 1].map(() => { const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Q.msaa, depthTexture: d }); });
    this.aoT = [0, 1].map(() => mk(w / 2, h / 2)); this.rayT = mk(w / 3, h / 3); this.sized = true;
    if (v.ow !== ow || v.oh !== oh) { kill([...(this.his || []), this.full, this.ldr, ...(this.bl || [])]); this.his = [mk(ow, oh), mk(ow, oh)]; this.full = mk(ow, oh); this.ldr = mk(ow, oh, { depthBuffer: false }); this.bl = []; let a = ow, b = oh; for (let i = 0; i < (ow > 2600 ? 8 : 7); i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bl.push(mk(a, b)); } this.first = true; }
    this.v = { w, h, ow, oh }; U.gBias.value = Math.max(-1.2, Math.log2(w / ow) - .25); this.taa.uniforms.opx.value.set(1 / ow, 1 / oh); this.fx.uniforms.px.value.set(1 / ow, 1 / oh);
    this.S.px.value.set(1 / w, 1 / h);
  }
  // sahne hedefini hazırla ve çiz
  render(scene, cam, dt, o) {
    const r = this.r, Q = G.Q, S = this.S, rt = this.sc[this.cur], pr = this.sc[1 - this.cur];
    cam.updateMatrixWorld(); const PM = cam.projectionMatrix, NJ = Math.min(32, Math.ceil(8 * (this.v.ow / this.v.w) ** 2)), J = this.J = ((this.J || 0) + 1) % NJ, hal = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = i / b | 0; } return x - .5; }; this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (this.first || o.cut) this.pvp.copy(this.vp);
    U.gPrevCol.value = this.first ? pr.texture : this.his[1 - this.cur].texture; const e8 = PM.elements[8], e9 = PM.elements[9]; const jx = hal(J + 1, 2), jy = hal(J + 1, 3); this.taa.uniforms.jit.value.set(jx, jy); PM.elements[8] += jx * 2 / this.v.w; PM.elements[9] += jy * 2 / this.v.h; cam.projectionMatrixInverse.copy(PM).invert(); U.gPrevDepth.value = pr.depthTexture; U.gPrevVP.value.copy(this.pvp);
    r.setRenderTarget(rt); r.clear(); r.render(scene, cam); U.gPrevNF.value.set(cam.near, cam.far);
    S.tC.value = rt.texture; S.tD.value = rt.depthTexture; S.curVP.value.copy(this.vp); S.invVP.value.multiplyMatrices(PM, cam.matrixWorldInverse).invert(); S.prevVP.value.copy(this.pvp); S.invP.value.copy(cam.projectionMatrixInverse); S.proj.value.copy(cam.projectionMatrix); S.nf.value.set(cam.near, cam.far); PM.elements[8] = e8; PM.elements[9] = e9; cam.projectionMatrixInverse.copy(PM).invert(); S.cam.value.copy(cam.position);
    const bx = this.boxes; S.boxN.value = Math.min(4, bx.length); for (let i = 0; i < S.boxN.value; i++) { S.boxInv.value[i].copy(bx[i].cur).invert(); S.boxPrev.value[i].copy(this.first || o.cut ? bx[i].cur : bx[i].prev); }
    { const T = this.taa.uniforms; T.tH.value = this.his[1 - this.cur].texture; T.tE.value = this.ex[this.cur].texture; T.reset.value = this.first || o.cut ? 1 : 0; G.draw(r, this.taa, this.his[this.cur]); }
    if (Q.ssao) { G.draw(r, this.ao, this.aoT[0]); const b = this.aoB.uniforms; b.tA.value = this.aoT[0].texture; b.dir.value.set(1 / this.aoT[0].width, 0); G.draw(r, this.aoB, this.aoT[1]); b.tA.value = this.aoT[1].texture; b.dir.value.set(0, 1 / this.aoT[0].height); G.draw(r, this.aoB, this.aoT[0]); }
    // güneşin ekran konumu
    const sp = this._p || (this._p = V3()); sp.copy(U.gSunDir.value).multiplyScalar(1000).add(cam.position).project(cam); const front = V3().setFromMatrixColumn(cam.matrixWorld, 2).dot(U.gSunDir.value) < -.05; const su = (sp.x + 1) / 2, sv = (sp.y + 1) / 2, edge = front ? sstep(1.5, .8, Math.max(Math.abs(sp.x), Math.abs(sp.y))) : 0, amt = edge * (U.gRain.value > .1 ? 0 : 1);
    const ry = this.ray.uniforms; if (amt > 0.001) { ry.sp.value.set(su, sv); ry.sa.value = amt * (U.gNight.value ? .15 : .10); ry.sc.value.copy(U.gSunCol.value).multiplyScalar(U.gNight.value ? 1 : 1 / 8); G.draw(r, this.ray, this.rayT); }
    S.tC.value = this.his[this.cur].texture; const m = this.mb.uniforms; m.tA.value = this.aoT[0].texture; m.useAO.value = Q.ssao ? 1 : 0; m.tR.value = amt > .001 ? this.rayT.texture : this.black; m.NS.value = Q.mb; m.mb.value = o.cut || this.first ? 0 : (o.mb || 0) * clamp(1 / 60 / Math.max(dt, .004), .3, 2); if (o.dof) m.dof.value.set(1, o.dof[0], o.dof[1], o.dof[2]); else m.dof.value.x = 0;
    G.draw(r, this.mb, this.full);
    const D = this.down.uniforms; let src = this.full; const NB = this.bl.length; for (let i = 0; i < NB; i++) { D.tC.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; G.draw(r, this.down, this.bl[i]); src = this.bl[i]; }
    const E = this.exp.uniforms, e0 = this.ex[this.cur], e1 = this.ex[1 - this.cur]; E.tC.value = this.bl[NB - 2].texture; E.tE.value = e0.texture; E.k.value = this.first || o.snap ? 1 : 1 - Math.exp(-dt * 1.8); E.key.value = o.key; E.lo.value = o.lo ?? .02; E.hi.value = o.hi ?? 12; G.draw(r, this.exp, e1);
    const ac = r.autoClear; r.autoClear = false; for (let i = NB - 2; i >= 0; i--) { this.up.uniforms.tC.value = this.bl[i + 1].texture; this.up.uniforms.px.value.set(1 / this.bl[i + 1].width, 1 / this.bl[i + 1].height); G.draw(r, this.up, this.bl[i]); } r.autoClear = ac;
    const F = this.fin.uniforms; F.tC.value = this.full.texture; F.tB.value = this.bl[0].texture; F.tE.value = e1.texture; F.sun.value.set(su, sv); F.sunC.value.copy(U.gSunCol.value); F.sunV.value = U.gNight.value ? 0 : amt * (o.sunVis ?? 1); F.speed.value = o.speed || 0; F.ca.value = .0012 + (o.speed || 0) * .002; F.lens.value = o.lens || 0; F.fade.value = o.fade ?? 1; F.tint.value.fromArray(o.tint || [1, 1, 1]);
    G.draw(r, this.fin, this.ldr); this.fx.uniforms.tC.value = this.ldr.texture; G.draw(r, this.fx, null);
    this.pvp.copy(this.vp); this.cur = 1 - this.cur; this.first = false; for (const b of bx) b.prev.copy(b.cur);
  }
};
