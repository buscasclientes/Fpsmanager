const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM;
function pl(lvl,i){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=lvl);return{id:'p'+i+Math.random(),nick:'n'+i,sk,favW:i%5==0?'awp':'ak47',specials:[],talents:{},pp:0};}
function team(n){return{id:n,name:n,tag:n,players:[0,1,2,3,4].map(i=>pl(60,i)),tac:{}};}
let S={rounds:0,Twin:0,kT:0,kC:0,fkT:0,plant:0,plantWin:0,hs:0,k:0,byPlan:{},byPlanC:{},reason:{},firstKillPos:{}};
for(let i=0;i<(+process.argv[2]||10);i++){const M=new CM.Match({map:CM.MAPS[process.argv[3]||'dust2'],teams:[team('A'),team('B')]});
 while(!M.over){const r=M.playRound(false);S.rounds++;if(r.winSide==='T')S.Twin++;
  const ks=r.events.filter(e=>e.k==='kill');ks.forEach((e,j)=>{const s=r.agents[e.a].side;if(s==='T')S.kT++;else S.kC++;S.k++;if(e.hs)S.hs++;if(j===0&&s==='T')S.fkT++;});
  if(r.planted){S.plant++;if(r.winSide==='T')S.plantWin++;}
  const bp=S.byPlan[r.planT]=S.byPlan[r.planT]||[0,0];bp[1]++;if(r.winSide==='T')bp[0]++;
  const bc=S.byPlanC[r.planC]=S.byPlanC[r.planC]||[0,0];bc[1]++;if(r.winSide==='CT')bc[0]++;
  S.reason[r.reason]=(S.reason[r.reason]||0)+1;}}
console.log('T win%',(S.Twin/S.rounds*100).toFixed(0),'killsT/CT',S.kT,S.kC,'firstkill T%',(S.fkT/S.rounds*100).toFixed(0),'plant%',(S.plant/S.rounds*100).toFixed(0),'plant->Twin%',(S.plantWin/S.plant*100).toFixed(0),'HS%',(S.hs/S.k*100).toFixed(0),'k/r',(S.k/S.rounds).toFixed(1));
console.log('reasons',S.reason);console.log('T plans',Object.entries(S.byPlan).map(([k,v])=>k+':'+(v[0]/v[1]*100).toFixed(0)+'%/'+v[1]).join('  '));
console.log('CT plans',Object.entries(S.byPlanC).map(([k,v])=>k+':'+(v[0]/v[1]*100).toFixed(0)+'%/'+v[1]).join('  '));
