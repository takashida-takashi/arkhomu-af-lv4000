const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../extension'),scope={};vm.createContext(scope);
for(const file of ['forecast.js','artifact-effects.js','list-rules.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),scope);
const rules=scope.hakoAfListRules,effects=scope.hakoAfEffects;
let checked=0,snapshots=0;
Object.assign(scope,{currentExplore:{},explorePlan:{enabled:true,root:{join:'and',children:[{key:'trait:add_drop',min:'100',max:''}]},useForecast:false,candidates:'first',paging:'priority',groups:{af12:{order:1,page:1},af10:{order:2,page:1},af8:{order:5,page:3}},itemPriorities:[]},powerConfig:null,
 favoriteSignature:rules.favoriteSignature,viewRule:plan=>{const rule=rules.viewRule(plan);return {...rule,check(...args){checked++;return rule.check(...args);}};},
 snapshot:artifact=>{snapshots++;return effects.readSnapshot(artifact);},cachedPower:()=>null,dropMetrics:rules.dropMetrics,orderItems:rules.orderItems,
 extras:{exploreGroup:(item,groups,priorities)=>rules.dropGroup(item,{},groups,priorities,'')},measure:()=>null});
scope.view=scope.currentExplore;scope.view.batched=true;
const source=fs.readFileSync(path.join(root,'read-af.js'),'utf8'),start=source.indexOf('    const project = source =>',source.indexOf('  function exploreView'));
vm.runInContext(source.slice(start,source.indexOf('    const nativeSorted',start)).replace('const project =','globalThis.project ='),scope);
const items=Array.from({length:10001},(_,i)=>({id:String(i),m_items:{rank:i%5===0?8:i%4===0?12:10},_artifact:{rank:i%5===0?8:i%4===0?12:10,level:3000,params:{},traits:[{key:'add_drop',value:i%17===0||i===10000?2:.1}]}}));
const expected=new Set(items.filter(item=>item._artifact.traits[0].value===2).map(item=>item.id)),original=JSON.stringify(items);
const result=scope.project(items),ids=result.pages.flat().map(item=>item.id);
assert.equal(checked,10001);assert.equal(snapshots,10001,'Every AF is evaluated before pagination, including the last entry');
assert.equal(ids.length,10001);assert.equal(new Set(ids).size,10001);assert.ok(ids.slice(0,expected.size).every(id=>expected.has(id)));assert.ok(ids.slice(expected.size).every(id=>!expected.has(id)));
assert.ok(ids.indexOf('10000')<expected.size);assert.ok(ids.indexOf('0')<expected.size,'Lower-rarity matching AF precede unmatched high-rarity AF');
scope.project(items);assert.equal(checked,10001,'Stable projection is cached');
scope.explorePlan={...scope.explorePlan,candidates:'only'};const only=scope.project(items).items.map(item=>item.id);assert.equal(only.length,expected.size);assert.ok(only.every(id=>expected.has(id)));assert.equal(checked,20002);
assert.equal(JSON.stringify(items),original,'Filtering and paging never modify the native rewards');
console.log('Large result: all 10,001 AF checked, exact global match prefix across rarities/pages, final-entry hit, candidates-only, cache and unchanged rewards passed.');
