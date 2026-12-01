// Efecto de cada instrucción del coach: equipo A (con instrucción) vs equipo B (libres), mismo nivel.
// node tools/test_coach.js [partidos]
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM, N=+process.argv[2]||30;
function pl(i){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=60);return{id:'p'+i+Math.random(),nick:'n'+i,sk,favW:i%5==0?'awp':'ak47',specials:[],talents:{},pp:0};}
function team(n){return{id:n,name:n,tag:n,user:true,players:[0,1,2,3,4].map(pl),tac:{}};}
for(const st of Object.keys(CM.COACH)){
  let R=0,W=0,dur=0,fk=0,peek=0,trade=0,nades=0,save=0,ret=0,callOk=0,callN=0;
  for(let i=0;i<N;i++){const M=new CM.Match({map:CM.MAPS.dust2,teams:[team('A'),team('B')]});M.coach[0]=st;
    while(!M.over){ if(st==='normal'&&M.round%3===2){M.coachSite[0]=M.round%2?'A':'B';}
      const want=M.coachSite[0]; const r=M.playRound(false);R++;if(r.winTeam===0)W++;dur+=r.dur;
      if(want){callN++;const aT=r.tI===0; const site=aT?r.site:null; if(aT? r.planT && (r.callT===want):(r.callC===want))callOk++;}
      const mine=a=>r.agents[a].ti===0;
      const ks=r.events.filter(e=>e.k==='kill'); if(ks.length&&mine(ks[0].a))fk++;
      r.events.forEach(e=>{if(e.k==='call'&&mine(e.a)){if(e.c==='peek')peek++;if(e.c==='trade')trade++;if(e.c==='save')save++;if(e.c==='retreat')ret++;} if(e.k==='throw'&&e.a!=null&&mine(e.a))nades++;});}}
  console.log(st.padEnd(7),'rondas ganadas',(W/R*100).toFixed(1)+'%','| 1ª baja',(fk/R*100).toFixed(0)+'%','| dur',(dur/R).toFixed(1)+'s','| peeks/r',(peek/R).toFixed(2),'trades/r',(trade/R).toFixed(2),'granadas/r',(nades/R).toFixed(2),'salvar/r',(save/R).toFixed(2),'retiradas/r',(ret/R).toFixed(2),callN?('| llamadas cumplidas '+callOk+'/'+callN):'');
}
