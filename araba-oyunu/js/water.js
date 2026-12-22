// Deniz: kamera merkezli halka ağ, Gerstner dalgaları, Fresnel gök yansıması, SSR, kıyı köpüğü ve sığ su rengi.
'use strict';
G.Water = class {
  constructor(r, gm, gt, scene) {
    this.wn = gm.bakeRT(/* glsl */`float W(vec2 u){ float s=0.,a=1.; for(int i=0;i<22;i++){ float f=float(i); vec2 k=floor(vec2(cos(f*2.4+.6),sin(f*2.4+.6))*(2.+f*1.35)+.5); float p=dot(u,k)*6.2831853+f*1.7+ (fb(u*4.,vec2(4),3)-.5)*3.; s+=a*pow(.5+.5*sin(p),1.7); a*=.865; } return s; }
      void main(){ vec2 e=vec2(1./1024.,0); vec2 n=vec2(W(uv-e)-W(uv+e),W(uv-e.yx)-W(uv+e.yx))*5.2; o=vec4(n/sqrt(1.+dot(n,n))*.5+.5,fb(uv*7.,vec2(7),6),1.-smoothstep(.02,.30,wo(uv*14.+vec2(fb(uv*9.,vec2(9),4)),vec2(14)).y-wo(uv*14.+vec2(fb(uv*9.,vec2(9),4)),vec2(14)).x)); }`);
    const NR = 90, NA = 128, p = [], ix = []; for (let i = 0; i <= NR; i++) { const q = i / NR, R = 1.5 + 11000 * Math.pow(q, 4.6) + q * 60; for (let a = 0; a < NA; a++) { const t = a / NA * 6.28318; p.push(Math.cos(t) * R, 0, Math.sin(t) * R); if (i < NR) { const b = (a + 1) % NA, c = i * NA; ix.push(c + a, c + b, c + a + NA, c + b, c + b + NA, c + a + NA); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const useS = G.Q.ssr > 0; this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true, uniforms: { ...U, tN: { value: this.wn }, tH: { value: gt }, amb: { value: new THREE.Color() } },
      vertexShader: PARS + /* glsl */`varying vec3 vW; varying float vH; uniform highp sampler2D tH;
        float dep(vec2 p){ vec2 q=(p+1536.)/3.; if(q.x<1.||q.y<1.||q.x>1022.||q.y>1022.) return -40.; return texelFetch(tH,ivec2(q),0).r; }
        void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; float d=length(p.xz-cameraPosition.xz), k=exp(-d/420.); float sh=clamp(-dep(p.xz)*.12,.0,1.); k*=mix(.25,1.,sh); vec2 x=p.xz; float h=0.; for(int i=0;i<4;i++){ float f=float(i); vec2 D=normalize(vec2(-.5+f*.37,-1.+f*.21)); float w=.16+f*.115, a=.34/(1.+f*.9), ph=dot(D,x)*w+gTime*sqrt(9.8*w); h+=a*sin(ph); p.xz+=D*cos(ph)*a*.7*k; } p.y+=h*k; vH=h*k; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: PARS + `#define SSR_N ${Math.max(8, G.Q.ssr * .7 | 0)}\n` + (useS ? G.SSR : '') + /* glsl */`
        varying vec3 vW; varying float vH; uniform sampler2D tN; uniform highp sampler2D tH; uniform vec3 amb;
        float dep(vec2 p){ vec2 q=(p+1536.)/3.; if(q.x<1.||q.y<1.||q.x>1022.||q.y>1022.) return -40.; ivec2 i=ivec2(floor(q)); vec2 f=q-vec2(i); return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+1,0).r,f.x),f.y); }
        void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; float d=max(0.,vW.y-dep(vW.xz)); float t=gTime; vec2 p=vW.xz;
          vec2 n1=texture(tN,p*.021+t*vec2(.011,.017)).xy-.5, n2=texture(tN,p*.053-t*vec2(.023,.012)).xy-.5, n3=texture(tN,p*.0047+t*vec2(.003,.0036)).xy-.5, n4=texture(tN,p*.17+t*vec2(.05,-.04)).xy-.5;
          float fd=smoothstep(900.,20.,dist); vec2 n=n1*.75*(.35+.65*fd)+n2*.6*fd+n3*.9+n4*.42*smoothstep(80.,5.,dist); n*=.62*(1.+gRain*.6)*mix(1.,.45,smoothstep(300.,5000.,dist)); vec3 N=normalize(vec3(n.x,1.,n.y));
          float nv=max(dot(N,V),.0), F=.02+.98*pow(1.-nv,5.); F*=mix(1.,.72,smoothstep(100.,2500.,dist)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.015; R=normalize(R); vec3 sky=textureLod(gSky,gSkyUV(R),2.2).rgb;
          vec4 W=gW(vW); float sh=(abs(p.x)<1500.&&abs(p.y)<1500.)?smoothstep(-1.5,1.5,vW.y-W.y+.8):1.;
          ${useS ? 'if(dist<700.){ float j=fract(52.98*fract(dot(gl_FragCoord.xy+mod(gFrame,8.)*5.588,vec2(.0671,.00584)))); vec4 s=ssr(vW+vec3(0,.05,0),normalize(mix(reflect(-V,vec3(0,1,0)),R,.35)),j,1.); sky=mix(sky,s.rgb,s.a*smoothstep(700.,450.,dist)); }' : ''}
          vec3 L=gSunCol*max(gSunDir.y,.06)*sh*.32+amb; vec3 deep=vec3(.006,.040,.062), sha=vec3(.035,.27,.27); vec3 body=mix(sha,deep,1.-exp(-d*.16))*L*1.5;
          body+=vec3(.02,.17,.15)*L*max(0.,vH+.25)*.9*smoothstep(0.,1.,dot(-V,gSunDir)*.5+.5); // dalga sırtında ışık geçişi
          vec3 H=normalize(V+gSunDir); float a=mix(.0022,.0065,smoothstep(20.,1500.,dist))*(1.+gRain*4.); float nh=max(dot(N,H),0.); float D=a/(3.14159*pow(nh*nh*(a-1.)+1.,2.)); vec3 sp=gSunCol*min(D*.055,38.)*sh*F*3.4*step(0.,gSunDir.y);
          vec3 c=mix(body,sky,F)+sp;
          // köpük
          vec4 f1=texture(tN,p*.06+t*.012), f2=texture(tN,p*.13-t*.017); float band=.5+.5*sin(d*3.6-t*1.25+f1.z*7.); float fo=smoothstep(1.7,.05,d)*(.35+.65*band)*smoothstep(.25,.75,f1.w*.5+f2.w*.5+f1.z*.35-.08+smoothstep(.6,.0,d)*.5); fo+=smoothstep(.62,.80,f1.z+vH*.28)*smoothstep(.3,.8,f2.w)*.5*smoothstep(600.,60.,dist); fo=clamp(fo,0.,1.); c=mix(c,L*2.2*vec3(.95,1.,1.),fo*.85);
          c+=gLampCol*W.w*.04*sky; float al=clamp(1.-exp(-d*.62)+F*.7+fo,0.,1.)*smoothstep(0.,.12,d); c=gFogApply(c,vW,cameraPosition); gl_FragColor=vec4(c,al); }`
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh);
  }
  update(cam) { this.mesh.position.set(Math.round(cam.x / 3) * 3, 0, Math.round(cam.z / 3) * 3); }
};
