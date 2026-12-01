// Juega muchos partidos grabando todo y busca comportamientos raros.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM,def=CM.MAPS.dust2,m=CM.compileMap(def),N=+process.argv[2]||10;
function pl(i){const sk={};const l=35+Math.random()*50;CM.SKILL_KEYS.forEach(k=>sk[k]=Math.max(5,Math.min(100,l+CM.gauss()*8)));return{id:'p'+i+Math.random(),nick:'n'+i,sk,favW:CM.pick(CM.FAV_WEAPONS),specials:[],talents:{},pp:0};}
function team(n){return{id:n,name:n,tag:n,players:[0,1,2,3,4].map(pl),tac:{}};}
let A={rounds:0,stuckT:0,stuckCT:0,inWall:0,teleport:0,noShotKill:0,longRounds:0,calls:{},ot:0,scores:[],ends:{}};
for(let i=0;i<N;i++){const M=new CM.Match({map:def,teams:[team('A'),team('B')]});
 while(!M.over){const r=M.playRound(true);A.rounds++;A.ends[r.reason]=(A.ends[r.reason]||0)+1;
  const F=r.frames;
  r.events.filter(e=>e.k==='call').forEach(e=>A.calls[e.c]=(A.calls[e.c]||0)+1);
  for(let a=0;a<10;a++){let still=0,maxStill=0;
   for(let f=1;f<F.length;f++){const k=a*6,P=F[f].a,Q=F[f-1].a;if(!(P[k+4]&1))break;
    const d=Math.hypot(P[k]-Q[k],P[k+1]-Q[k+1]);
    if(d>0.6)A.teleport++;
    if(!(P[k+4]&256)&&!CM.isFloor(m,P[k]|0,P[k+1]|0))A.inWall++;
    still=d<0.01?still+1:0;maxStill=Math.max(maxStill,still);}
   // "atascado": T quieto >40 s sin plantar y sin ganar
   if(maxStill>400&&r.agents[a].side==='T'&&!r.planted)A.stuckT++;}
  if(r.dur>=114)A.longRounds++;}
 if(M.round>30)A.ot++;A.scores.push(M.score.join('-'));}
console.log('Rondas',A.rounds,'· fin por',JSON.stringify(A.ends));
console.log('T quietos >40s sin plantar (posible atasco):',A.stuckT,'· saltos de posición >0,6 celdas/tick:',A.teleport,'· posiciones dentro de pared:',A.inWall);
console.log('Rondas que agotan el tiempo:',A.longRounds,'· prórrogas:',A.ot,'· decisiones de jugadores:',JSON.stringify(A.calls));
console.log('Marcadores:',A.scores.join('  '));
