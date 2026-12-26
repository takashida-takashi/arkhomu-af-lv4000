const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const layouts=new Map([['road',{revision:2}],['road:2',{revision:7}]]),saved=new Map([['cached',{revision:3}]]),scope={hakoAfGuildBrowseLayouts:layouts,hakoAfGuildLineups:{latest:id=>saved.get(id)}};
vm.createContext(scope);vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/guild-dungeon-main.js'),'utf8'),scope);
const read=scope.hakoAfGuildDungeonMain.roadLosses,plain=value=>JSON.parse(JSON.stringify(value));
const road={key:'road',name:'道中で打ち切り',guildName:'ギルド',status:'gaveUp',wins:20,bossWins:60,bossLost:false};
const batch={dungeons:[road,{...road,key:'road:2'}, {...road,key:'cached'}, {...road,key:'unknown'}, {...road,key:'boss',status:'lost',bossLost:true,wins:60},
 {...road,key:'cleared',status:'cleared',wins:60}, {...road,key:'stopped',status:'left'}, {...road,key:'error',status:'refused'},
 {...road,key:'inconsistent',wins:60}, {...road,key:'unknown-loss',bossLost:undefined}, {...road,key:'malformed',wins:'20'}, road]};
const original=JSON.stringify(batch),rows=plain(read(batch));
assert.deepEqual(rows.map(row=>[row.id,row.revision]),[['road',2],['road:2',7],['cached',3],['unknown',null]]);
assert.deepEqual(rows[0],{id:'road',revision:2,name:'道中で打ち切り',guild:'ギルド'});
assert.deepEqual(plain(read(null)),[]);assert.deepEqual(plain(read({dungeons:[null,{}, {...road,key:''}]})),[]);
assert.equal(JSON.stringify(batch),original,'The saved native result must remain unchanged');
assert.equal(plain(read({dungeons:[{...road,revision:1}]}))[0].revision,1,'An explicit result revision preserves the battle baseline');
vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/guild-dungeon-hidden.js'),'utf8'),scope);
const store=scope.hakoAfGuildDungeonHidden.createStore();for(const row of rows)store.hide(row);
assert.deepEqual([...store.hidden.keys()],['road','road:2','cached']);assert.equal(store.has({id:'boss'}),false);
store.observe([{id:'road',revision:3}]);assert.equal(store.has({id:'road'}),false);assert.equal(store.has({id:'road:2'}),true);
const attributes=new Map(),anchor={getAttribute:key=>attributes.get(key),setAttribute:(key,value)=>attributes.set(key,value),removeAttribute:key=>attributes.delete(key)};
scope.document={dispatchEvent:()=>{}};scope.Event=function(type){this.type=type;};
const result={guildBatch:{dungeons:[road,{...road,key:'unknown'}]}};
scope.hakoAfGuildDungeonMain.readResult(anchor,result);assert.equal(JSON.parse(attributes.get('data-ha4-guild-road-losses'))[0].revision,2);
layouts.set('road',{revision:3});scope.hakoAfGuildDungeonMain.readResult(anchor,result);
assert.deepEqual(JSON.parse(attributes.get('data-ha4-guild-road-losses')).map(row=>row.id),['unknown'],'Updated dungeons cannot be excluded from an obsolete loss');
layouts.set('unknown',{revision:4});scope.hakoAfGuildDungeonMain.readResult(anchor,result);assert.equal(JSON.parse(attributes.get('data-ha4-guild-road-losses'))[0].revision,4,'Missing metadata can arrive later without extra requests');
scope.hakoAfGuildDungeonMain.readResult(anchor,{guildBatch:{dungeons:[]}});assert.equal(attributes.has('data-ha4-guild-road-losses'),false);
console.log('Road loss candidates: confirmed road give-up only, boss losses and incomplete/error runs excluded, separate slots, revisions, deduplication, unknown metadata, untouched result and update restoration passed.');
