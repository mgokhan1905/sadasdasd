import {MeshoptSimplifier as M} from 'meshoptimizer/simplifier';import fs from 'fs';await M.ready;
const J=JSON.parse(fs.readFileSync('out/ham.json')),D=(s,T)=>{const b=Buffer.from(s,'base64');return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))},E=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
const O={meta:J.meta,p:{}};let tv=0;
for(const [k,p] of Object.entries(J.p)){const pos=D(p.pos,Int16Array),nor=D(p.nor,Int8Array),uv=D(p.uv,Uint16Array),idx=D(p.idx,Uint32Array),n=p.n,F=new Float32Array(n*3).map((_,i)=>pos[i]*1e-4),A=new Float32Array(n*5);for(let i=0;i<n;i++){for(let j=0;j<3;j++)A[i*5+j]=nor[i*3+j]/127;A[i*5+3]=uv[i*2]/65535;A[i*5+4]=uv[i*2+1]/65535}
 const simp=(I,t,e)=>{if(!t)return new Uint32Array(0);if(I.length/3<=t)return I;let r=M.simplifyWithAttributes(I,F,3,A,5,[.35,.35,.35,.6,.6],null,t*3,e,[])[0];if(r.length>t*3*1.5){const q=M.simplifySloppy(I,F,3,null,t*3,.2);const s=(q[0]||q);if(e>.2&&s.length>t)r=s}return r};
 const L0=simp(idx,p.t0,.02),LM=p.t1?simp(L0,Math.max(p.t1*2,Math.round(p.t0*(/kafa/.test(k)?.5:/goz$|kas$/.test(k)?1:.36))),.12):new Uint32Array(0),L1=simp(LM,p.t1,.5);
 const mp=new Map(),rm=I=>Uint16Array.from(I,v=>{if(!mp.has(v))mp.set(v,mp.size);return mp.get(v)});const i1=rm(L1),n1=mp.size,im=rm(LM),nm=mp.size,i0=rm(L0),m=mp.size,ord=[...mp.keys()];
 const pick=(s,T,c)=>{const a=D(s,T),r=new T(m*c);ord.forEach((v,i)=>{for(let j=0;j<c;j++)r[i*c+j]=a[v*c+j]});return E(r)};
 const o={n:m,nu:n1,nm,lay:p.lay,pos:pick(p.pos,Int16Array,3),nor:pick(p.nor,Int8Array,3),uv:pick(p.uv,Uint16Array,2),si:pick(p.si,Uint8Array,4),sw:pick(p.sw,Uint8Array,4),slot:pick(p.slot,Uint8Array,1),i0:E(i0),i1:E(i1),im:E(im)};
 for(const q in p){if(/^d\d$/.test(q))o[q]=pick(p[q],Int16Array,3);if(/^n\d$/.test(q))o[q]=pick(p[q],Int8Array,3);if(q==='sk'||q==='st')o[q]=pick(p[q],Uint8Array,1)}
 O.p[k]=o;tv+=m;console.log(k,m,'köşe',L0.length/3,'/',LM.length/3,'/',L1.length/3)}
fs.writeFileSync('out/insan.json',JSON.stringify(O));console.log('toplam köşe',tv,(fs.statSync('out/insan.json').size/1e6).toFixed(1),'MB')
