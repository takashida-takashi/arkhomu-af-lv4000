const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),plain=value=>JSON.parse(JSON.stringify(value));
const source=read('expedition-main.js'),scope={};vm.createContext(scope);
vm.runInContext(source.slice(source.indexOf('  const stats ='),source.indexOf('  function findComputed('))+';globalThis.api={firstTripMinutes,totalMinutes,repeatBudget,maximize,objective};',scope);
const {firstTripMinutes,totalMinutes,repeatBudget,maximize,objective}=scope.api;
assert.equal(firstTripMinutes(6,6,{},0,1),30);assert.equal(firstTripMinutes(6,6,{},1,1),27);
assert.equal(totalMinutes(30,3),120);assert.equal(repeatBudget({open:true,gateLevel:1,passActive:true}),240);
assert.equal(repeatBudget({open:false,gateLevel:5}),0);assert.equal(objective({minutes:0,stat:'hp'}),null);
const duration=(sum,high)=>10+sum+high,weights=[1,0,0,0,0,0,0];
const food=(id,rank,amount,hp,spd)=>({id,rank,amount,values:[hp,0,0,0,0,spd,0]});
const cases=[{foods:[food('a',1,8,5,0),food('b',2,4,8,1),food('c',4,2,20,0)],minutes:60,gate:60,minimums:[0,0,0,0,0,0,0]},
 {foods:[food('a',1,4,5,0),food('b',2,6,8,2),food('c',4,2,20,0)],minutes:60,gate:50,minimums:[10,0,0,0,0,4,0]},
 {foods:[food('a',1,8,1.5,.5),food('b',2,4,2.25,1),food('c',4,2,5.5,0)],minutes:60,gate:60,minimums:[5,0,0,0,0,1,0]}];
for(const c of cases){
 const foods=c.foods.map(f=>({...f,value:f.values.reduce((sum,n,i)=>sum+n*weights[i],0)}));
 let best=-1;
 for(let trips=1;trips<=48;trips++)for(let a=0;a<=2;a++)for(let b=0;b<=2-a;b++)for(let d=0;d<=2-a-b;d++){
  const counts=[a,b,d];if(!a&&!b&&!d||counts.some((n,i)=>n*trips>foods[i].amount))continue;
  const chosen=foods.flatMap((f,i)=>Array(counts[i]).fill(f)),elapsed=totalMinutes(duration(chosen.reduce((n,f)=>n+f.rank,0),Math.max(...chosen.map(f=>f.rank))),trips);
  if(elapsed>(trips===1?c.minutes:Math.min(c.minutes,c.gate)))continue;
  const gains=Array.from({length:7},(_,i)=>Math.floor(chosen.reduce((n,f)=>n+f.values[i],0)*trips+1e-9));
  if(gains.some((n,i)=>n<c.minimums[i]))continue;best=Math.max(best,gains.reduce((n,v,i)=>n+v*weights[i],0));
 }
 const generator=maximize(foods,2,c.minutes,c.gate,duration,{weights,minimums:c.minimums});let step;do{step=generator.next();}while(!step.done);
 const result=step.value;assert.equal(result?.gain??-1,best,'Planner agrees with exhaustive feasible combinations');
 if(result){assert.ok(result.foods.length<=2);for(const f of result.foods)assert.ok(result.foods.filter(other=>other.id===f.id).length*result.trips<=f.amount);assert.ok(result.gains.every((n,i)=>n>=c.minimums[i]));}
}
const rewards=read('dungeon-rewards-main.js'),context={};vm.createContext(context);
vm.runInContext(rewards.slice(rewards.indexOf('  const fallbackLabels'),rewards.indexOf('  function startScan('))+';globalThis.model=model;',context);
const dungeons=[{id:'plus',name:'黒字',floors:[{floor:1,boss_unlock_count:30,rewards:[{condition:'first_clear',resources:[{type:'stamina_potion',amount:4}]},{condition:'clear',resources:[{type:'stamina_potion',amount:99}]}]}]},
 {id:'minus',floors:[{floor:1,boss_unlock_count:60,rewards:[{condition:'first_clear',resources:[{type:'stamina_potion',amount:1}]}]}]},
 {id:'guild',is_guild:true,floors:[]}];
const parties={isLoaded:true,ownerUserId:'owner',parties:[{party_index:1,dungeon_progress:{plus:{byDifficulty:{1:{floors:{1:{cleared:true}}}}}}}]};
const report=plain(context.model(dungeons,parties,'owner',1,key=>key));assert.equal(report.dungeons.length,2);
assert.deepEqual(report.dungeons[0].modes[0].floors[0],{floor:1,wins:30,potions:4,net:10,claimed:true,unlocked:true});
assert.equal(report.dungeons[0].modes[1].floors[0].claimed,false);assert.equal(report.dungeons[0].modes[1].floors[0].unlocked,true);
assert.equal(report.dungeons[1].modes[0].floors[0].net,-50);
assert.equal(context.model(dungeons,parties,'different',1,key=>key).ready,false,'Never reuse another player\'s first-clear history');
console.log('Expedition and rewards: time/repeats, exhaustive optimality, stock limits, multiple minimums, fractional bonuses, first-clear-only potions, balances, unlocks and account isolation passed.');
