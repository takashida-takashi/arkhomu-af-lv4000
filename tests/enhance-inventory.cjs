const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../extension/extras-main.js'), 'utf8');
const start = source.indexOf('  function readEnhanceEstimate('), end = source.indexOf('  function appProperties(', start);
let resource = 12, counts = { enhance_preserve_potion: 9, enhance_preserve_potion2: 4 }, result;
const read = new Function('appProperties', 'readMarketPrices', 'publish', source.slice(start, end) + '\nreturn readEnhanceEstimate;')(
  () => ({ $pinia: { _s: new Map([['userItems', { getOwnedItemCount: id => counts[id] }]]) } }),
  () => new Map(), (_anchor, _name, value) => { result = value; });
const item = { source_item_id:'test', m_items:{rank:1}, _artifact:{level:100,rarities:{}} },
  config = { shop:{basePrice:{rankPrices:{1:10}}}, artifact:{enhance:{},param:{}} },
  profile = { profile:{building_upgrades:[]}, getResource:()=>resource };
read({}, {item,translate:x=>x}, config, profile);
assert.equal(result.potionOwned,21);assert.equal(result.potion2Owned,4);
resource=0;read({}, {item,translate:x=>x}, config, profile);assert.equal(result.potionOwned,9);
counts={};resource=3;read({}, {item,translate:x=>x}, config, profile);assert.equal(result.potionOwned,3);assert.equal(result.potion2Owned,0);
assert.ok(Number.isFinite(result.potionOwned));
console.log('Enhancement inventory: resource plus native item stock, potion2 and pre-migration resource-only accounts passed.');
