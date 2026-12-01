// Diagnóstico de primeros duelos: dónde ocurren y quién los gana
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM,def=CM.MAPS.dust2;
function pl(i){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=60);return{id:'p'+i+Math.random(),nick:'n'+i,sk,favW:'ak47',specials:[],talents:{},pp:0};}
function team(n){return{id:n,name:n,tag:n,players:[0,1,2,3,4].map(pl),tac:{}};}
const zones={};const near=(x,y)=>{let best=null,bd=1e9;for(const k in def.pts){const p=def.pts[k];const d=Math.hypot(p[0]+.5-x,p[1]+.5-y);if(d<bd){bd=d;best=k;}}return best;};
let n=0;
for(let i=0;i<10;i++){const M=new CM.Match({map:def,teams:[team('A'),team('B')]});
 while(!M.over){const r=M.playRound(true);const k=r.events.find(e=>e.k==='kill');if(!k)continue;n++;
  const f=r.frames[Math.round(k.t*10)].a, A=r.agents[k.a], B=r.agents[k.b];
  const zk=near(f[k.b*6],f[k.b*6+1])+'('+ (B.side) +')';
  const z=zones[zk]=zones[zk]||{n:0,Twin:0,t:0,d:0};z.n++;if(A.side==='T')z.Twin++;z.t+=k.t;z.d+=Math.hypot(f[k.a*6]-f[k.b*6],f[k.a*6+1]-f[k.b*6+1]);}}
Object.entries(zones).sort((a,b)=>b[1].n-a[1].n).slice(0,14).forEach(([k,z])=>console.log(k.padEnd(22),'n',String(z.n).padStart(3),'T gana',(z.Twin/z.n*100).toFixed(0).padStart(3)+'%','t~',(z.t/z.n).toFixed(1),'dist~',(z.d/z.n).toFixed(1)));
