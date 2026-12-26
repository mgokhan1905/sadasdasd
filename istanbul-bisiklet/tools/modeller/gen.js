// node gen.js jobs.js  -> work/gen/*.glb   (üçüncü taraf kod yalnızca tarayıcı sayfasında çalışır)
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const A=__dirname+'/../assets/',mt={'.js':'text/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const jobs=require(path.resolve(process.argv[2])),only=process.argv[3];
const html=`<script type=importmap>{"imports":{"three":"/three/build/three.module.js","three/examples/jsm/":"/three/examples/jsm/"}}</script><script type=module>import * as A from '/ara3d/package/dist/index.js';window.A=A;</script>`;
(async()=>{const s=http.createServer((a,b)=>{let u=decodeURIComponent(a.url.split('?')[0]);if(u=='/')return b.writeHead(200,{'content-type':'text/html'}),b.end(html);
 const f=u.startsWith('/three/')?__dirname+u:A+u;fs.readFile(f,(e,d)=>{if(e)console.log('404',u);b.writeHead(e?404:200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});b.end(d)})}).listen(0);
const o='http://localhost:'+s.address().port;const b=await chromium.launch();const p=await b.newPage();
await p.route('**/*',r=>r.request().url().startsWith(o)||/^(blob|data):/.test(r.request().url())?r.continue():(console.log('BLOCK',r.request().url()),r.abort()));
p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(o);await p.waitForFunction('window.A');
if(only=='info'){console.log(await p.evaluate(()=>JSON.stringify({p:A.PRESET_NAMES,c:A.PROPS,a:A.ANIMATIONS.map(a=>a.id+(a.loop?'*':'')).join(' ')})));process.exit()}
for(const j of jobs){const t=Date.now();if(only&&!j.n.startsWith(only))continue;
 try{const r=await p.evaluate(async j=>{const c=await A.createCharacter(j.i,{assetsUrl:location.origin+'/ara3d-data/package/assets/',...j.o});
  const {GLTFExporter}=await import('three/examples/jsm/exporters/GLTFExporter.js');const out=[];
  const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
  if(j.v!=1)out.push(['',b64(c.glb)]);
  if(j.v)for(const q of c.props){const g=await new GLTFExporter().parseAsync(q.scene,{binary:true});out.push(['_'+q.name,b64(new Uint8Array(g))])}
  return{out,h:c.height,colors:c.colors}},j);
 for(const[n,d]of r.out){fs.writeFileSync(__dirname+'/gen/'+j.n+n+'.glb',Buffer.from(d,'base64'))}console.log(j.n,Date.now()-t,'ms',r.h,r.out.map(x=>x[0]+' '+(x[1].length*.75/1e6).toFixed(1)+'MB').join(),JSON.stringify(r.colors))}catch(e){console.log(j.n,'FAIL',e.message.slice(0,300))}}
await b.close();s.close()})();
