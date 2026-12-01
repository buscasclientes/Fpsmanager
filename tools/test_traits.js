// Efecto de cada rasgo: los 5 del equipo A con el rasgo vs equipo B sin rasgos. node tools/test_traits.js [partidos]
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM,N=+process.argv[2]||20;
function pl(i,tr){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=60);return{id:'p'+i+Math.random(),nick:'n'+i,sk,favW:i%5==0?'awp':'ak47',specials:[],talents:{},pp:0,traits:tr?[tr]:[]};}
function team(n,tr){return{id:n,name:n,tag:n,user:true,players:[0,1,2,3,4].map(i=>pl(i,tr)),tac:{}};}
for(const tr of [null].concat(Object.keys(CM.TRAITS))){let R=0,W=0;
  for(let i=0;i<N;i++){const M=new CM.Match({map:CM.MAPS.dust2,teams:[team('A',tr),team('B',null)]});while(!M.over){const r=M.playRound(false);R++;if(r.winTeam===0)W++;}}
  console.log(String(tr).padEnd(11),(W/R*100).toFixed(1)+'%');}
