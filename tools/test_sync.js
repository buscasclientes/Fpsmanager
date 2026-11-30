// Comprueba que una táctica propia se ejecuta: llegada/salida de sincro, espera, granadas y posición final
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM;
const W=(k,p,x)=>Object.assign({k,p},x||{});
const plan={id:'c1',name:'Prueba B Túneles',side:'T',buy:'any',w:1,custom:true,site:'B',players:[
 {wps:[W('move',[16,51]),W('sync',[11,34],{nade:{k:'smoke',p:[17,14]}}),W('hold',[9,8],{site:1})]},
 {wps:[W('move',[15,52]),W('sync',[12,36],{nade:{k:'flash',p:[10,10]}}),W('hold',[13,14],{site:1})]},
 {wps:[W('move',[18,52]),W('sync',[11,38]),W('hold',[6,10],{site:1})]},
 {wps:[W('move',[17,51]),W('sync',[12,40]),W('hold',[15,7],{site:1})]},
 {wps:[W('move',[20,51]),W('wait',[11,44],{t:10}),W('hold',[11,41])]}]};
function pl(i){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=60);return{id:'p'+i+Math.random(),nick:'J'+(i+1),sk,favW:'ak47',specials:[],talents:{},pp:0};}
// CT pasivos lejos (para ver la ejecución sin interferencias)
const ctPlan={id:'far',name:'lejos',side:'CT',buy:'any',w:1,players:[0,1,2,3,4].map(()=>({wps:[{p:[33,6],k:'hold'}]}))};
const M=new CM.Match({map:CM.MAPS.dust2,teams:[{id:'A',name:'A',tag:'A',players:[0,1,2,3,4].map(pl),tac:{T:[plan],CT:ctPlan?[ctPlan]:[],eco:'normal'}},{id:'B',name:'B',tag:'B',players:[0,1,2,3,4].map(pl),tac:{T:[plan],CT:[ctPlan],eco:'normal'}}]});
M.round=2;M.resetMoney(10000);
const r=M.playRound(true);
const at=(a,f)=>[r.frames[f].a[a*6],r.frames[f].a[a*6+1]];
for(let a=0;a<5;a++){const wps=plan.players[a].wps;let line='J'+(a+1)+': ';
 wps.forEach((w,i)=>{let arr=null,dep=null;for(let f=0;f<r.frames.length;f++){const [x,y]=at(a,f);const d=Math.hypot(x-w.p[0]-.5,y-w.p[1]-.5);if(arr===null&&d<0.3)arr=r.frames[f].t;else if(arr!==null&&dep===null&&d>0.6){dep=r.frames[f].t;break;}}
  line+=`${w.k}(${w.p}) llega ${arr}s${w.k!=='hold'?' sale '+dep+'s':''} | `;});
 const fin=at(a,r.frames.length-1);line+='final ('+fin.map(v=>v.toFixed(1))+')';console.log(line);}
console.log('Granadas:',r.events.filter(e=>e.k==='throw').map(e=>`${e.n} por J${e.a+1} t=${e.t} -> (${e.x},${e.y})`).join(' · '));
console.log('Plant:',r.events.filter(e=>e.k==='plant').map(e=>`J${e.a+1} en ${e.site} t=${e.t} (${e.x.toFixed(1)},${e.y.toFixed(1)})`).join(''),'· resultado',r.winSide,r.reasonTxt);
