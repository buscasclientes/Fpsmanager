// Mide "sorpresas": equipos malos ganando a buenos y jugadores malos matando a buenos.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM,N=+process.argv[2]||16;
function pl(l,i){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=l);return{id:'p'+i+Math.random(),nick:'n'+l,lvl:l,sk,favW:'ak47',specials:[],talents:{},pp:0};}
function team(ls,n){return{id:n,name:n,tag:n,players:ls.map((l,i)=>pl(l,i)),tac:{}};}
// 1) partidos entre equipos desiguales
for(const [w,s] of [[45,70],[55,70],[60,70],[65,70]]){let mw=0,rw=0,rt=0;
 for(let i=0;i<N;i++){const A=team([w,w,w,w,w],'W'),B=team([s,s,s,s,s],'S');const M=new CM.Match({map:CM.MAPS.dust2,teams:i%2?[A,B]:[B,A]});M.simulateRest();const wi=i%2?0:1;if(M.winner===wi)mw++;rw+=M.score[wi];rt+=M.score[0]+M.score[1];}
 console.log(`Equipo ${w} vs ${s}: partidos ganados por el peor ${mw}/${N} (${(mw/N*100).toFixed(0)}%) · rondas ${(rw/rt*100).toFixed(0)}%`);}
// 2) duelos individuales: equipos mixtos (30..90) y matriz de bajas
const lv=[30,45,60,75,90],K={};lv.forEach(a=>lv.forEach(b=>K[a+'>'+b]=0));
for(let i=0;i<N;i++){const M=new CM.Match({map:CM.MAPS.dust2,teams:[team(lv,'A'),team(lv,'B')]});
 while(!M.over){const r=M.playRound(false);r.events.filter(e=>e.k==='kill').forEach(e=>{const a=r.agents[e.a],b=r.agents[e.b];const la=M.teams[a.ti].players[a.pi].lvl,lb=M.teams[b.ti].players[b.pi].lvl;K[la+'>'+lb]++;});}}
console.log('\nDuelos (de cada 100 enfrentamientos entre X e Y, cuántos gana X):');
console.log('      '+lv.map(b=>('vs'+b).padStart(6)).join(''));
lv.forEach(a=>console.log(String(a).padStart(4)+'  '+lv.map(b=>{if(a===b)return '     -';const w=K[a+'>'+b],l=K[b+'>'+a];return String(Math.round(w/(w+l||1)*100)).padStart(6);}).join('')));
