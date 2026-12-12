const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const scope = {};vm.createContext(scope);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../extension/feature-names.js'), 'utf8'), scope);
const { modeOf, settingsContext } = scope.hakoAfSkillIdentity, plain = x => JSON.parse(JSON.stringify(x));
const root = mode => ({ closest: () => null, querySelector: () => ({ getAttribute: () => mode }) });
for (const mode of ['pve', 'pvp', 'official']) assert.equal(modeOf(root(mode)), mode);
assert.equal(modeOf(null), 'pve');
const stored = { user_monster_id: 'one', reserved_skills: ['p:pve'], disabled_passives: ['pve'],
  pvp_skill_set: { reserved_skills: ['p:pvp'], skill_order: { passive: ['b', 'a'], active: [] }, skill_priorities: { move: 0 } } };
const original = JSON.stringify(stored), seeded = [], settings = {
  reservedSkills: { 'one::official': new Set(['p:official']) }, disabledPassives: {}, skillOrders: {},
  getReservedSkills(key) { return this.reservedSkills[key]; },
  hasDirtySettings(key) { return key === 'one::official' && seeded.length > 0; },
  seedOfficialSkillSet(id, from) { seeded.push([id, from]); },
  seedPvpSkillSetFromPve(id) { seeded.push([id]); }
};
assert.equal(settingsContext(stored, settings).key, 'one');
assert.equal(settingsContext(stored, settings, 'pvp').key, 'one::pvp');
assert.deepEqual(plain(settingsContext(stored, settings, 'official').monster.reserved_skills), ['p:pvp'], 'Unset official inherits the effective Maou set');
assert.equal(settingsContext(stored, settings, 'official').monster.skill_priorities.move, 0);
assert.equal(seeded.length, 0, 'Read-only sharing never seeds settings');
const write = settingsContext(stored, settings, 'official', true);
assert.equal(write.key, 'one::official');assert.deepEqual(seeded, [['one', 'one::pvp']]);
assert.deepEqual(plain(write.monster.reserved_skills), ['p:official'], 'Set-backed native overrides become serialized arrays');
assert.equal(settingsContext(stored, settings, 'official', true).key, 'one::official');assert.equal(seeded.length, 1);
assert.deepEqual(plain(settingsContext({ t_user_monsters: stored }, settings, 'official').monster.t_user_monsters.reserved_skills), ['p:official']);
assert.equal(settingsContext(stored, {}, 'official', true), null, 'Unsupported native writers cannot fall back to overwriting PvE');
assert.equal(JSON.stringify(stored), original, 'Source records and other battle modes stay unchanged');
const dedicated = { ...stored, official_skill_set: { reserved_skills: ['p:db'], disabled_passives: ['db'] } };
assert.deepEqual(plain(settingsContext(dedicated, null, 'official').monster.reserved_skills), ['p:db']);
assert.deepEqual(plain(settingsContext({ ...stored, pvp_skill_set: null }, null, 'official').monster.reserved_skills), ['p:pve']);
const nested = { closest:()=>({ querySelector:()=>null, parentElement:{closest:()=>root('official')} }) };
assert.equal(modeOf(nested),'official','A header font wrapper must not hide the surrounding battle-mode switch');
scope.document={addEventListener(){}};
let sharing=fs.readFileSync(path.join(__dirname,'../extension/party-share-main.js'),'utf8');
sharing=sharing.replace('getEffectReaders, readSimulatorMember };','getEffectReaders, readSimulatorMember, monsterSnapshot };');
vm.runInContext(sharing,scope);
const unwrap=m=>m.t_user_monsters??m, skills={
  getSkillReserveState:m=>({reservedKeys:new Set(unwrap(m).reserved_skills??[])}),
  getActiveSkills:()=>[{id:'move',name_key:'move'}],
  getPassiveSkills:m=>['pve','pvp','official'].map(id=>({id,name_key:id,_userDisabled:unwrap(m).disabled_passives?.includes(id)}))
}, masters={getActiveSkill:()=>null,getPassiveSkill:()=>null};
const snapshot=mode=>scope.hakoAfPartyShareMain.monsterSnapshot(stored,skills,masters,settings,x=>x,undefined,mode);
assert.equal(snapshot('pve').active.length,1);
assert.equal(snapshot('pvp').active.length,0,'A shared PvP route respects that set\'s disabled priority');
assert.equal(snapshot('official').passive.find(s=>s.name==='official').reserved,true);
assert.equal(snapshot('pvp').passive.find(s=>s.name==='pvp').reserved,true);
assert.equal(JSON.stringify(stored),original,'Sharing never edits the native monster');
console.log('Native skill sets: PvE/Maou/official, inheritance, draft overrides, nested records, copy safety and isolated writes passed.');
