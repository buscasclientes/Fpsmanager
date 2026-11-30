const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math,Date,JSON,Object,Array,Uint8Array,Int32Array};ctx.globalThis=ctx;vm.createContext(ctx);
['util','data','maps','engine'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/'+f+'.js'),'utf8'),ctx,{filename:f}));
const CM=ctx.CM;
function pl(l,i){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=l);return{id:'p'+i+Math.random(),nick:'n'+i,sk,favW:'ak47',specials:[],talents:{},pp:0};}
function team(l,n){return{id:n,name:n,tag:n,players:[0,1,2,3,4].map(i=>pl(l,i)),tac:{}};}
for(const [a,b] of [[33,30],[35,30],[40,30],[55,50],[60,50],[85,80]]){let w=0,rw=0,rt=0;const N=+process.argv[2]||16;
 for(let i=0;i<N;i++){const M=new CM.Match({map:CM.MAPS.dust2,teams:i%2?[team(a,'A'),team(b,'B')]:[team(b,'B'),team(a,'A')]});M.simulateRest();const ai=i%2?0:1;if(M.winner===ai)w++;rw+=M.score[ai];rt+=M.score[0]+M.score[1];}
 console.log(a+' vs '+b+': partidos '+w+'/'+N+'  rondas '+(rw/rt*100).toFixed(0)+'%');}
