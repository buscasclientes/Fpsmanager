// Balance de skills: node tools/test_balance_skills.js [escala]   (escala=1 por defecto; 0.3 para prueba rapida)
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM;
const SC=+process.argv[2]||1;
const FAV=['awp','ak47','ak47','ak47','ak47'];
function team(name,base,over){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=(over&&over[k]!=null)?over[k]:base);
 return{id:name,name,tag:name,players:FAV.map((f,i)=>({id:name+i,nick:name+i,sk:Object.assign({},sk),favW:f,specials:[],talents:{},pp:0,traits:[]})),tac:{}};}
// juega N partidos; devuelve estadisticas desde el punto de vista del equipo 0
// Alterna que equipo ocupa el slot 0 (el que empieza de T) para anular el sesgo de lado inicial; todo se reporta desde A (mk0).
function run(N,mk0,mk1){
 const r={n:N,mw:0,rt:0,T:0,CT:0,s0:0,s1:0,sh:[]};
 for(let i=0;i<N;i++){const sw=i%2===1;const A=mk0(),B=mk1();const M=new CM.Match({map:CM.MAPS.dust2,teams:sw?[B,A]:[A,B]});
  while(!M.over){const x=M.playRound(false);r.rt++;r[x.winSide]++;}
  const ia=sw?1:0;if(M.winner===ia)r.mw++;r.s0+=M.score[ia];r.s1+=M.score[1-ia];r.sh.push(M.score[ia]/(M.score[0]+M.score[1]));}
 return r;}
function ci(k,n){const p=k/n,h=1.96*Math.sqrt(p*(1-p)/n);return [100*p,100*Math.max(0,p-h),100*Math.min(1,p+h)];}
// IC95 de % de rondas de A usando el partido como unidad (las rondas de un partido estan correlacionadas por forma/dia de equipo)
function cci(r){const n=r.sh.length,m=r.sh.reduce((a,b)=>a+b,0)/n,v=r.sh.reduce((a,b)=>a+(b-m)*(b-m),0)/(n-1),h=1.96*Math.sqrt(v/n);return [100*m,100*(m-h),100*(m+h)];}
function f(c){return c[0].toFixed(1)+'% [IC95 '+c[1].toFixed(1)+'-'+c[2].toFixed(1)+']';}
// tiempo por partido
let t0=Date.now();run(3,()=>team('A',60),()=>team('B',60));const per=(Date.now()-t0)/3;
console.log('Tiempo por partido: '+per.toFixed(0)+' ms  (escala N='+SC+')');
const budget=420000; // ms objetivo
// plan: espejo 3 niveles + skills(8)+2 aim + curva 6 = 19 experimentos
const NM=Math.max(10,Math.round(40*SC)),NS=Math.max(10,Math.round(90*SC)),NA=Math.max(10,Math.round(60*SC)),NC=Math.max(10,Math.round(50*SC));
console.log('Partidos: espejo '+NM+', skills '+NS+', curva aim '+NA+', curva nivel '+NC+' (se alterna el slot de salida para anular el sesgo de lado inicial; IC95 de rondas por partido como unidad)\n');
console.log('=== 1. TEST ESPEJO (equipos identicos, sin rasgos ni especiales) ===');
const mir={};
for(const L of [30,60,90]){const r=run(NM,()=>team('A',L),()=>team('B',L));mir[L]=r;
 // lado: contamos rondas ganadas por T vs CT totales (cada equipo juega ambos lados por igual)
 console.log('Nivel '+L+': victorias de partido eq0 '+f(ci(r.mw,r.n))+' | rondas T '+f(ci(r.T,r.rt))+' | rondas CT '+f(ci(r.CT,r.rt))+' | marcador medio '+(r.s0/r.n).toFixed(1)+'-'+(r.s1/r.n).toFixed(1)+' ('+(r.rt/r.n).toFixed(1)+' rondas/partido)');}
console.log('\n=== 2. EFECTO POR SKILL (A: skill=80 resto 60, vs B todo 60) ===');
const sres={};
for(const k of CM.SKILL_KEYS){const r=run(NS,()=>team('A',60,{[k]:80}),()=>team('B',60));sres[k]=r;
 const tot=r.s0+r.s1;console.log(k.padEnd(6)+' rondas A '+f(cci(r))+' | partidos A '+f(ci(r.mw,r.n)));}
console.log('\n--- Curva de aim (resto 60) ---');
for(const v of [70,80,100]){const r=sres.aim&&v===80?sres.aim:run(NA,()=>team('A',60,{aim:v}),()=>team('B',60));const tot=r.s0+r.s1;
 console.log('aim='+v+' rondas A '+f(cci(r))+' | partidos A '+f(ci(r.mw,r.n)));}
console.log('\n=== 3. CURVA DE NIVEL (todo L vs todo 60) ===');
let prev=null;const flags=[];
for(const L of [40,50,60,70,80,90]){const r=run(NC,()=>team('A',L),()=>team('B',60));const tot=r.s0+r.s1,c=cci(r);
 let note='';if(prev!==null&&c[0]<prev){note='  <-- NO MONOTONO';flags.push(L);}
 console.log('L='+L+' rondas A '+f(c)+' | partidos A '+f(ci(r.mw,r.n))+note);prev=c[0];}
console.log(flags.length?'\nAVISO: pasos no monotonos en '+flags:'\nCurva monotona OK.');
console.log('\nTiempo total: '+((Date.now()-t0)/1000).toFixed(0)+' s');
