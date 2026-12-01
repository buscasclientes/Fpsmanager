// Pruebas del sistema de patrocinio: firma, cobro, caducidad, rescisión, cooldown, re-tirada de ofertas y saneado de partidas.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine','game','club','brand'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM;let fails=0,n=0;
function ok(c,m){n++;if(!c){fails++;console.log('FALLO:',m);}else console.log('ok  ',m);}
function game(){const S=CM.newGame('Test','TST');S.money=500000;return S;}
function week(S){ // avanza hasta el siguiente cierre semanal (juega los partidos de liga)
  const t0=S.day;
  do{ if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}
      const r=CM.advanceDay(S); if(r.blocked)throw new Error(r.blocked);
  }while(S.day%7!==1&&S.day!==1);
}
const sum=(S,cat)=>S.fin.length?S.fin[S.fin.length-1].inc[cat]||0:0;

// --- marcas ficticias y logos
{
  const S=game();
  ok(CM.SPONSOR_NAMES.every(x=>CM.SPONSOR_INFO[x]&&CM.SPONSOR_INFO[x].desc&&CM.SPONSOR_INFO[x].slogan&&CM.SPONSOR_INFO[x].sector),'todas las marcas tienen ficha');
  const a=CM.sponsorLogo('Cursorix',40);ok(a===CM.sponsorLogo('Cursorix',40)&&a.indexOf('<svg')===0&&a!==CM.sponsorLogo('Burgata',40),'logo determinista y distinto por marca');
  ok(CM.SPONSOR_NAMES.concat(['a','Zz','Ñandú']).every(x=>/^<svg/.test(CM.sponsorLogo(x,40))),'logo válido para todas las marcas');
  ok(!/<script|onerror/i.test(CM.sponsorLogo('<script>x',40)),'logo escapa el nombre');
}
// --- firma y cobro
{
  const S=game();S.staff.pr=3;CM.setStaff(S,'pr',3);
  ok(S.offers.length===4,'RR.PP. 3 → 4 ofertas');
  const o=S.offers[0];ok(o.weeks>=1&&o.weeks<=4&&o.exp===7,'oferta con duración y caducidad');
  ok(CM.signSponsor(S,o.id)===null&&S.sponsors.length===1,'firma ok');
  const sp=S.sponsors[0];ok(sp.left===sp.weeks&&sp.missions.length===3&&sp.missions.every(m=>m.base===0),'contrato con semanas y 3 misiones');
  ok(CM.signSponsor(S,o.id)==='Oferta no disponible.','no se puede firmar dos veces la misma oferta');
  week(S);
  ok(S.fin[S.fin.length-1].inc['Patrocinio']===sp.fee,'cobro semanal = cuota ('+sp.fee+')');
  ok(S.sponsors.length===0||S.sponsors[0].left===sp.weeks-1,'semanas restantes bajan');
}
// --- caducidad natural
{
  const S=game();CM.setStaff(S,'pr',1);
  const o=S.offers.find(x=>x.weeks===1)||S.offers[0];o.weeks=1;
  CM.signSponsor(S,o.id);const nm=o.name;
  week(S);
  ok(S.sponsors.length===0,'contrato de 1 semana termina');
  ok(S.inbox.some(m=>m.t==='Contrato terminado'&&m.x.indexOf(nm)>=0),'mensaje de fin de contrato');
}
// --- máximo 3 y oferta caducada
{
  const S=game();S.staff.pr=5;CM.refreshOffers(S);
  ok(S.offers.length===6,'RR.PP. 5 → 6 ofertas');
  const ids=S.offers.map(o=>o.id);
  CM.signSponsor(S,ids[0]);CM.signSponsor(S,ids[1]);CM.signSponsor(S,ids[2]);
  ok(S.sponsors.length===3&&CM.signSponsor(S,ids[3])==='Máximo 3 patrocinadores a la vez.','máximo 3 patrocinadores');
  const S2=game();S2.staff.pr=2;CM.refreshOffers(S2);const o2=S2.offers[0];S2.day=9;
  ok(/caducado/.test(CM.signSponsor(S2,o2.id)),'oferta caducada rechazada');
}
// --- rescisión, penalización y cooldown
{
  const S=game();CM.setStaff(S,'pr',2);const o=S.offers[0];const nm=o.name;o.weeks=4;
  CM.signSponsor(S,o.id);const sp=S.sponsors[0];sp.left=sp.weeks=4;
  const pen=CM.sponsorPenalty(sp);ok(pen===Math.round(sp.fee*3/50)*50,'penalización 3× con ≥3 semanas');
  ok(CM.sponsorPenalty({fee:1000,left:1})===2000&&CM.sponsorPenalty({fee:1000,left:2})===2500,'2× / 2,5× con 1 / 2 semanas');
  S.money=pen-1;ok(/Necesitas/.test(CM.cancelSponsor(S,sp.id))&&S.sponsors.length===1,'sin saldo no se puede rescindir');
  S.money=-5000;ok(/Necesitas/.test(CM.cancelSponsor(S,sp.id)),'saldo negativo no permite rescindir');
  S.money=pen+10;ok(CM.cancelSponsor(S,sp.id)===null&&S.sponsors.length===0&&S.money===10,'rescisión cobra la penalización');
  ok(!S.offers.some(x=>x.name===nm),'la marca rescindida desaparece de las ofertas');
  ok(CM.sponsorCooldown(S,nm)>0,'cooldown activo');
  // intento de re-firmar manipulando la oferta
  S.offers.push({id:'o1-0-9',name:nm,fee:9999,weeks:4,s:S.season,exp:7});
  ok(/no volverá a negociar/.test(CM.signSponsor(S,'o1-0-9')),'cooldown bloquea re-firma');
  week(S);ok(!S.offers.some(x=>x.name===nm),'tras 1 semana sigue bloqueada');
}
// --- re-tirada de ofertas con RR.PP.
{
  const S=game();CM.setStaff(S,'pr',2);const snap=JSON.stringify(S.offers.map(o=>[o.name,o.weeks]));
  let same=true;for(let i=0;i<10;i++){CM.setStaff(S,'pr',1);CM.setStaff(S,'pr',2);if(JSON.stringify(S.offers.map(o=>[o.name,o.weeks]))!==snap)same=false;}
  ok(same,'subir/bajar RR.PP. no cambia las ofertas');
  CM.setStaff(S,'pr',5);
  const first=S.offers.slice(0,3).map(o=>o.name).join();CM.setStaff(S,'pr',2);
  ok(S.offers.map(o=>o.name).join()===first,'los primeros huecos son siempre las mismas marcas');
  CM.signSponsor(S,S.offers[0].id);CM.setStaff(S,'pr',0);CM.setStaff(S,'pr',3);
  ok(S.offers.length===3,'firmar y bajar/subir RR.PP. no repone la oferta firmada (3 de 4 restantes)');
}
// --- misiones: no cuentan lo acumulado antes de firmar
{
  const S=game();CM.setStaff(S,'pr',2);S.wk.winMatches=50;S.wk.kills=999;S.wk.scrims=50;S.wk.winRounds=999;S.wk.gainSP=99;S.wk.streams=99;S.wk.interviews=9;
  const o=S.offers[0];CM.signSponsor(S,o.id);const m0=S.money;CM.checkMissions(S);
  ok(S.money===m0&&S.sponsors[0].missions.every(m=>!m.done),'firmar a mitad de semana no regala misiones ya acumuladas');
  const m=S.sponsors[0].missions[0];S.wk[m.k]+=m.x;CM.checkMissions(S);CM.checkMissions(S);
  ok(m.done&&S.money===m0+m.reward,'misión se paga una sola vez');
}
// --- baja por parte del patrocinador
{
  const S=game();CM.setStaff(S,'pr',2);const o=S.offers[0];o.weeks=4;CM.signSponsor(S,o.id);const nm=o.name;
  S.sponsors[0].weeks=S.sponsors[0].left=4;S.sponsors[0].paid=1;S.sponsors[0].fails=2;S.sponsors[0].missions.forEach(m=>m.x=99999);
  week(S);
  ok(S.sponsors.length===0&&S.inbox.some(m=>m.t==='Patrocinador se marcha'),'3 semanas sin misiones → el patrocinador se marcha');
  ok(CM.sponsorCooldown(S,nm)>0,'y queda en cooldown');
  const S2=game();CM.setStaff(S2,'pr',2);S2.loseStreak=4;ok(/derrotas/.test(CM.signSponsor(S2,S2.offers[0].id)),'racha de derrotas impide firmar');
}
// --- saneado de partidas manipuladas
{
  const S=game();CM.setStaff(S,'pr',2);CM.signSponsor(S,S.offers[0].id);
  const bad=JSON.parse(JSON.stringify(S));
  bad.sponsors[0].fee=99999999;bad.sponsors[0].left=500;bad.sponsors[0].weeks=-3;bad.sponsors[0].missions[0].reward=1e9;bad.sponsors[0].missions[0].x=0;bad.sponsors[0].missions[1].k='hack';
  bad.sponsors.push({name:'Fake Corp',fee:1e6},{name:bad.sponsors[0].name,fee:5000},{name:'Memorix',fee:NaN,left:'x'},{name:'Cursorix',fee:900},{name:'Burgata',fee:900});
  bad.offers=[{id:'x',name:'Evil',fee:1e9,weeks:99,s:1,exp:9999}];bad.sponsorCd={Cursorix:1e12};bad.staff.pr=99;bad.loseStreak='a';bad.wk={winMatches:1e12,x:'y'};
  const d=CM.sanitizeSave(bad);
  ok(d.sponsors.length===3,'máximo 3 contratos y sin duplicados/desconocidos ('+d.sponsors.map(x=>x.name)+')');
  const s0=d.sponsors[0];
  ok(s0.fee>0&&s0.fee<=40000,'cuota acotada ('+s0.fee+')');
  ok(s0.left>=1&&s0.left<=4&&s0.weeks>=s0.left&&s0.weeks<=12,'semanas acotadas');
  ok(s0.missions.length===2&&s0.missions.every(m=>m.reward<=Math.round(s0.fee*0.6)+50&&m.x>=1),'misiones: inválidas fuera, recompensa/objetivo acotados');
  ok(d.offers.every(o=>o.name!=='Evil'&&o.fee<40000),'ofertas regeneradas, no leídas del archivo');
  ok(d.staff.pr===5&&d.loseStreak===0&&d.wk.winMatches===100000&&d.wk.x===undefined,'staff/racha/contadores acotados');
  ok(d.sponsorCd.Cursorix<=d.season*28+28+28,'cooldown acotado');
  // partida antigua con marcas reales
  const old=JSON.parse(JSON.stringify(S));old.sponsors[0].name='Quanta Headsets';delete old.sponsors[0].weeks;delete old.sponsors[0].left;
  const d2=CM.sanitizeSave(old);ok(d2.sponsors[0].name==='Sonexa Audio'&&d2.sponsors[0].left>=1,'partida antigua migrada a marca ficticia con semanas');
}
console.log(fails?`\n${fails} FALLOS de ${n}`:`\nTodo OK (${n})`);process.exit(fails?1:0);
