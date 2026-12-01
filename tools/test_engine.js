// Pruebas del motor sin navegador: node tools/test_engine.js [partidos]
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM;
// conectividad de puntos del mapa
for(const id in CM.MAPS){const d=CM.MAPS[id],m=CM.compileMap(d);let bad=[];
 for(const k in d.pts){const p=d.pts[k];if(!CM.isFloor(m,p[0],p[1]))bad.push(k+' no suelo');else if(CM.pathDist(m,p[0],p[1],d.pts.A[0],d.pts.A[1])>=1e9)bad.push(k+' aislado');}
 console.log('Mapa',id,bad.length?bad:'OK');}
function pl(lvl,i,fav){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=Math.max(5,Math.min(100,lvl+CM.gauss()*6)));return{id:'p'+Math.random(),nick:'n'+i,sk,favW:fav||'ak47',specials:[],talents:{},pp:0};}
function team(lvl,n){return{id:n,name:n,tag:n,players:[0,1,2,3,4].map(i=>pl(lvl,i,i==0?'awp':null)),tac:{}};}
const N=+process.argv[2]||6;let res={},t0=Date.now(),rounds=0,reasons={},sides={T:0,CT:0},kills=0,dur=0;
for(const [la,lb] of [[60,60],[70,50],[80,40]]){let wa=0;
 for(let i=0;i<N;i++){const M=new CM.Match({map:CM.MAPS.dust2,teams:[team(la,'A'),team(lb,'B')]});
  while(!M.over){const r=M.playRound(i===0&&la===60);rounds++;reasons[r.reason]=(reasons[r.reason]||0)+1;if(la===lb)sides[r.winSide]++;kills+=r.events.filter(e=>e.k==='kill').length;dur+=r.dur;
   if(i===0&&la===60&&M.round<=3)console.log('R'+r.r,r.planT,'vs',r.planC,'->',r.winSide,r.reasonTxt,'t='+r.dur.toFixed(1),'frames',r.frames.length);}
  if(M.winner===0)wa++; if(i===0)console.log(la,'vs',lb,'marcador',M.score.join('-'));}
 res[la+'v'+lb]=wa+'/'+N;}
console.log('victorias equipo A',res);console.log('razones',reasons,'lados (solo 60v60)',sides,'T '+Math.round(100*sides.T/Math.max(1,sides.T+sides.CT))+' %','bajas/ronda',(kills/rounds).toFixed(2),'dur media',(dur/rounds).toFixed(1),'s');
console.log('ms por partido',((Date.now()-t0)/(N*3)).toFixed(0));
