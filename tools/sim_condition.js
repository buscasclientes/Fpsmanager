// Simula una temporada con distintos hábitos de entrenamiento y mide energía, forma, progreso, sobrecargas y victorias.
// node tools/sim_condition.js [temporadas]
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine','game','club'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM;
const HAB={
  suave:p=>{p.int='light';},
  normal:p=>{p.int='normal';},
  intensa:p=>{p.int='hard';},
  descanso:p=>{p.act='rest';p.room=null;},
  listo:p=>{ if(CM.enOf(p)<35){p.act='rest';} else {p.int=CM.enOf(p)>=55?'hard':'normal'; if(p.act!=='train'&&p._room){CM.assignRoom(CM._S,p.id,p._room,p._focus);}} },
  stream:p=>{p.act='stream';p.room=null;}
};
const seasons=+process.argv[2]||1;
console.log('hábito    | energía media (mín) | forma media | puntos skill | sobrecargas | % victorias liga | días <50 energía');
for(const h in HAB){
  let tot={en:0,min:100,fm:0,n:0,low:0,inj:0,w:0,g:0,sk0:0,sk1:0};
  for(let rep=0;rep<3;rep++){
    const S=CM.newGame('Sim','SIM');CM._S=S;
    const u=()=>CM.teamPlayers(S,S.userId).filter(p=>!p.academy);
    u().forEach(p=>{p._room=p.room;p._focus=p.focus;});
    tot.sk0+=u().reduce((s,p)=>s+CM.totalSkill(p),0);
    const s0=S.season;
    while(S.season<s0+seasons){
      u().forEach(p=>{ if(p.inj) return; if(p.act==='rest'&&p._room&&h!=='descanso'&&h!=='stream'){CM.assignRoom(S,p.id,p._room,p._focus);} HAB[h](p); });
      if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');tot.g++;const ut=M.teams[0].user?0:1;if(M.winner===ut)tot.w++;}
      const injBefore=u().filter(p=>p.inj).length;
      const r=CM.advanceDay(S);if(r.blocked)break;
      u().forEach(p=>{tot.en+=CM.enOf(p);tot.fm+=CM.fmOf(p);tot.n++;tot.min=Math.min(tot.min,CM.enOf(p));if(CM.enOf(p)<50)tot.low++;});
      (S.inbox||[]).slice(0,8).forEach(m=>{});
      tot.inj+=Math.max(0,u().filter(p=>p.inj).length-injBefore);
    }
    tot.sk1+=u().reduce((s,p)=>s+CM.totalSkill(p),0);
  }
  const days=tot.n/5;
  console.log(h.padEnd(9),'|',(tot.en/tot.n).toFixed(0).padStart(4),'(',tot.min.toFixed(0).padStart(3),')       |',(tot.fm/tot.n).toFixed(0).padStart(5),'      |',((tot.sk1-tot.sk0)/3).toFixed(0).padStart(6),'      |',(tot.inj/3).toFixed(1).padStart(5),'      |',(tot.w/tot.g*100).toFixed(0).padStart(5),'          |',(tot.low/tot.n*100).toFixed(0)+'%');
}
