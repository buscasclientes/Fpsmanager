const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine','game','club'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM;const S=CM.newGame('Test Clan','TST');
CM.setStaff(S,'coach',1);
const seasons=+process.argv[2]||3;const t0=Date.now();
const u=()=>CM.teamPlayers(S,S.userId);
function snap(){return u().map(p=>`${p.nick}(${p.age}) TS${CM.totalSkill(p)} L${p.lvl}`).join(', ');}
console.log('Inicio:',snap(),'dinero',S.money);
while(S.season<=seasons){
 if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}
 const s0=S.season;const r=CM.advanceDay(S);if(r.blocked){console.log('BLOCK',r.blocked);break;}
 if(S.season!==s0){console.log(`Fin T${s0}: div ${CM.DIVS[S.league.div].n} dinero ${S.money} mp ${S.mp.toFixed(0)}`);console.log('   ',S.inbox.find(m=>m.t.startsWith('Fin')).x);console.log('   ',snap());}
}
const tab=CM.sortedTable(S);console.log('ms total',Date.now()-t0,'save KB',(JSON.stringify(S).length/1024).toFixed(0));
console.log('fin finanzas última semana',JSON.stringify(S.fin[S.fin.length-1]));
