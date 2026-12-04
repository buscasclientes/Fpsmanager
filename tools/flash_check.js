// Audita las flashes: a quién ciegan, cuánto, si ciegan al propio equipo y si sirven para matar.
// Uso: node tools/flash_check.js [partidos]
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
let src={};['util','data','maps','engine'].forEach(f=>src[f]=fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'));
// instrumentación (solo aquí, no toca el juego): apunta en el evento flash a quién ciega y cuánto
const A0="if (dur > 0.25) { o.blindUntil";
if(!src.engine.includes(A0))throw 'no encuentro el bloque de la flash';
src.engine=src.engine.replace("push({ k: 'flash', x: p.x, y: p.y });","var FE={ k: 'flash', x: p.x, y: p.y, by: p.by, hit: [] }; push(FE);")
 .replace(A0,"if (dur > 0.25) FE.hit.push({ id: o.id, dur: dur, mate: o.ti === ag[p.by].ti, self: o.id === p.by, face: face < 1.2, d: d }); "+A0);
['util','data','maps','engine'].forEach(f=>vm.runInContext(src[f],ctx,{filename:f}));
const CM=ctx.CM,def=CM.MAPS.dust2,N=+process.argv[2]||20;
function pl(i){const sk={};const l=40+Math.random()*45;CM.SKILL_KEYS.forEach(k=>sk[k]=Math.max(5,Math.min(100,l+CM.gauss()*8)));return{id:'p'+i+Math.random(),nick:'n'+i,sk,favW:CM.pick(CM.FAV_WEAPONS),specials:[],talents:{},pp:0};}
function team(n){return{id:n,name:n,tag:n,players:[0,1,2,3,4].map(pl),tac:{}};}
const S={fl:0,none:0,enemyHit:0,enemyFace:0,mateHit:0,selfHit:0,durE:[],durM:[],durS:[],killBlind:0,killBlindFl:0,deathBlindByMate:0,
 flKill2:0,flKill2by:0,flWasted:0,thr:{},blindKiller:0,kills:0,rounds:0,blindLong:0,blindSee:0};
for(let g=0;g<N;g++){const M=new CM.Match({map:def,teams:[team('A'),team('B')]});
 while(!M.over){const r=M.playRound(true);S.rounds++;const ev=r.events,ag=r.agents;
  // ceguera activa por jugador: [{until, mate, by}]
  const bl={};
  ev.forEach(e=>{
   if(e.k==='flash'){S.fl++;const en=e.hit.filter(h=>!h.mate);if(!en.length&&!e.hit.length)S.none++;
    e.hit.forEach(h=>{if(h.self){S.selfHit++;S.durS.push(h.dur);}else if(h.mate){S.mateHit++;S.durM.push(h.dur);}else{S.enemyHit++;S.durE.push(h.dur);if(h.face)S.enemyFace++;}
     (bl[h.id]=bl[h.id]||[]).push({until:e.t+h.dur,mate:h.mate,by:e.by,t:e.t});});
    // ¿el equipo del que la tira mata a alguien cegado en los 2 s siguientes?
    const tiBy=ag[e.by].ti,tgt=new Set(en.map(h=>h.id));
    const k2=ev.find(x=>x.k==='kill'&&x.t>=e.t&&x.t<=e.t+2.5&&tgt.has(x.b)&&ag[x.a].ti===tiBy);
    if(k2){S.flKill2++;if(k2.a===e.by)S.flKill2by++;}
    if(!en.length)S.flWasted++;}
   if(e.k==='kill'){S.kills++;const b=(bl[e.b]||[]).find(x=>e.t<=x.until+0.05&&e.t>=x.t);if(b){S.killBlind++;if(b.mate)S.deathBlindByMate++;}
    const k=!e.n&&(bl[e.a]||[]).find(x=>e.t<x.until-0.15&&e.t>x.t+0.15);if(k){S.blindKiller++;S.bkw=S.bkw||{};S.bkw[e.w]=(S.bkw[e.w]||0)+1;}}
  });
  // fotogramas: ¿alguien cegado dispara? (flag 8 y 32 a la vez)
  r.frames.forEach(f=>{for(let a=0;a<10;a++){const fl=f.a[a*6+4];if((fl&8)&&(fl&32))S.blindSee++;}});
 }}
const avg=a=>a.length?(a.reduce((s,x)=>s+x,0)/a.length).toFixed(2):'-',mx=a=>a.length?Math.max(...a).toFixed(2):'-';
const pc=(a,b)=>(100*a/Math.max(1,b)).toFixed(0)+' %';
console.log(`Partidos ${N} · rondas ${S.rounds} · flashes ${S.fl} (${(S.fl/S.rounds).toFixed(1)} por ronda)`);
console.log(`Ciegan al menos a un rival: ${pc(S.fl-S.flWasted,S.fl)} · no ciegan a nadie: ${pc(S.none,S.fl)}`);
console.log(`Rivales cegados: ${S.enemyHit} (${(S.enemyHit/S.fl).toFixed(2)}/flash, ${pc(S.enemyFace,S.enemyHit)} mirando) · media ${avg(S.durE)} s, máx ${mx(S.durE)} s`);
console.log(`Compañeros cegados: ${S.mateHit} (${(S.mateHit/S.fl).toFixed(2)}/flash) media ${avg(S.durM)} s · el propio lanzador: ${S.selfHit} (${pc(S.selfHit,S.fl)}) media ${avg(S.durS)} s`);
console.log(`Flash seguida de baja del rival cegado (≤2,5 s): ${pc(S.flKill2,S.fl-S.flWasted)} de las que ciegan (la hace el lanzador ${pc(S.flKill2by,S.flKill2)})`);
console.log(`Bajas de jugadores cegados: ${S.killBlind} de ${S.kills} (${pc(S.killBlind,S.kills)}); cegados por su propio equipo: ${S.deathBlindByMate}`);
console.log(`Bajas hechas por un jugador cegado: ${S.blindKiller} ${JSON.stringify(S.bkw||{})} · fotogramas cegado y disparando: ${S.blindSee}`);
