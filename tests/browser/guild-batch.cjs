const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), engines = require('playwright');
const project = path.resolve(__dirname, '../..'), origin = 'https://arkhomu.com';
const vue = fs.readFileSync(path.join(path.dirname(require.resolve('@vue/runtime-dom/package.json')), 'dist/runtime-dom.global.prod.js'), 'utf8');
function fixture(classic) { return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{font:14px sans-serif;background:#201a30;color:white}button,select{padding:8px}li{padding:5px} [data-base-modal-root]{max-height:90vh;overflow:auto} </style><div id="__nuxt"></div><script>${vue}</script><script>
const {h,ref,computed,createApp}=VueRuntimeDOM;
const data=ref([['A',1,40,14],['B',1,30,14],['B',2,20,14],['C',1,10,12],['D',1,5,null],['E',1,1,14]].map(([id,slot,fee,difficulty],index)=>({id:id+slot,guildId:id,slot,is_guild:true,name:id+slot,guildName:'guild'+id,
 summary:{name:id+slot,entryFee:fee,specialEntryFee:fee,specialToday:false,todayClosed:false,mobDifficulty:difficulty,bossDifficulty:14,nationId:1},detail:{revision:1}})));
const sort=ref('native'),sortedEntries=computed(()=>sort.value==='fee_low'?[...data.value].sort((a,b)=>a.summary.entryFee-b.summary.entryFee):data.value);
const guild={sortedEntries,sort},show=ref(true),loading=ref(true),picked=ref([]);
const candidates=computed(()=>{const rows=sortedEntries.value.map(entry=>({key:entry.slot>1?entry.guildId+':'+entry.slot:entry.guildId,guildId:entry.guildId,slot:entry.slot,name:entry.name,fee:entry.summary.entryFee,stocks:2,cleared:entry.guildId!=='E',exiting:false,session:entry.guildId==='A'?{id:'session-A'}:null,revision:entry.detail.revision}));return {active:rows.filter(x=>x.session),open:rows.filter(x=>!x.session)};});
const all=computed(()=>[...candidates.value.active,...candidates.value.open]),groups=computed(()=>[{id:'active',name:'挑戦中',rows:candidates.value.active},{id:'open',name:'挑戦できるダンジョン',rows:candidates.value.open}].filter(g=>g.rows.length));
const chosen=computed(()=>all.value.filter(x=>picked.value.includes(x.key))),totals=computed(()=>chosen.value.reduce((a,x)=>({count:a.count+1,fee:a.fee+x.fee,stocks:a.stocks+x.stocks}),{count:0,fee:0,stocks:0}));
const canPick=row=>row.key!=='E',toggle=row=>{if(canPick(row))picked.value=picked.value.includes(row.key)?picked.value.filter(x=>x!==row.key):[...picked.value,row.key]};
const Modal={__name:'BaseModal',setup:(p,{slots})=>()=>h('div',slots.default())};
const Batch={__name:${JSON.stringify(classic ? 'GuildDungeonBatchModal' : 'ExploreGuildDungeonBatchModal')},props:['modelValue','guild'],setup:p=>()=>p.modelValue?h(Modal,{'data-base-modal-root':'',role:'dialog','aria-label':'まとめて挑戦'},{default:()=>[h('div',{class:'batch-scroll'},[h('div',h('select',{'aria-label':'並び順',value:sort.value,onChange:e=>sort.value=e.target.value},[h('option',{value:'native'},'標準順'),h('option',{value:'fee_low'},'入場料の安い順')])),...(loading.value?[]:groups.value).map(g=>h('section',{key:g.id},[h('h4',{class:'gdb-head'},[h('input',{type:'checkbox','aria-label':g.name+'を選択',onChange:()=>g.rows.filter(canPick).forEach(row=>{if(!picked.value.includes(row.key))picked.value.push(row.key)})}),g.name+' '+g.rows.length]),h('ul',g.rows.map(row=>h('li',{key:row.key,'data-key':row.key},h('label',[h('input',{type:'checkbox',checked:picked.value.includes(row.key),disabled:!canPick(row),'aria-label':row.name,onChange:()=>toggle(row)}),row.name+' '+row.fee+'G']))))]))]),h('div',{class:'gdb-foot'},[h('output',JSON.stringify(totals.value)),h('button',{disabled:!totals.value.count,onClick:()=>window.testStart=chosen.value.map(x=>x.key)},totals.value.count+'か所に挑戦する'),h('button',{onClick:()=>show.value=false},'やめる')])]}):null};
const app=createApp({render:()=>h('main',[h(Batch,{modelValue:show.value,guild}),h('button',{onClick:()=>show.value=true},'まとめて挑戦を開く')])});app.config.globalProperties.$t=x=>x;app.config.globalProperties.$pinia={_s:new Map()};app.mount('#__nuxt');
setTimeout(()=>{picked.value=all.value.filter(row=>row.key!=='E').map(row=>row.key);loading.value=false;},250);
window.batchState=()=>({keys:all.value.map(x=>x.key),chosen:chosen.value.map(x=>x.key),totals:totals.value,original:data.value.map(x=>x.id),picked:picked.value});window.revise=()=>{data.value.find(x=>x.guildId==='B'&&x.slot===1).detail.revision=2;document.dispatchEvent(new Event('hako-af:guild-filter-data'));};
</script>`; }
async function run(name) {
 const mobile=name!=='chromium',executablePath=process.env['AF_TEST_'+name.toUpperCase()],context=await engines[name].launchPersistentContext('',{headless:true,executablePath,viewport:{width:mobile?390:1280,height:844},hasTouch:mobile,...(name==='webkit'?{isMobile:true}:{}),...(!mobile?{channel:executablePath?undefined:'chromium',args:['--disable-extensions-except='+path.join(project,'extension'),'--load-extension='+path.join(project,'extension')]}:{})});
 try {
  await context.addInitScript(()=>{localStorage.setItem('hakoAf4000:autoUpdate','false');if(!localStorage.getItem('hakoAf4000:guild-dungeon-filter-state'))localStorage.setItem('hakoAf4000:guild-dungeon-filter-state',JSON.stringify({format:'hako-guild-dungeon-filter',version:2,root:{join:'and',children:[]},hiddenDungeons:[{id:'B',revision:1,name:'B1',guild:'guildB'}],guildTagAssignments:[['B:2',['clover']],['D',['clover']]]}));});
  if(mobile)await context.addInitScript({content:'window.GM={getValue:async(k,f)=>f,setValue:async()=>{}};\n'+fs.readFileSync(path.join(project,'dist',name==='webkit'?'safari/arkhomu-af-lv4000.user.js':'arkhomu-af-lv4000.user.js'),'utf8')});
  const page=context.pages()[0],errors=[],requests=[];page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',r=>{requests.push(r.request().method()+' '+r.request().url());return r.request().isNavigationRequest()?r.fulfill({contentType:'text/html; charset=utf-8',body:fixture(new URL(r.request().url()).searchParams.has('classic'))}):r.abort();});
  async function expect(keys,selected=keys.filter(x=>x!=='E')){try{await page.waitForFunction(keys=>JSON.stringify(batchState().keys)===JSON.stringify(keys),keys);}catch(e){console.log('failure',name,keys,await page.evaluate(()=>({state:batchState(),batch:document.querySelector('[data-ha4-guild-batch]')?.getAttribute('data-ha4-guild-batch')})),errors);throw e;}const state=await page.evaluate(()=>batchState());await page.waitForFunction(selected=>JSON.stringify(batchState().chosen)===JSON.stringify(selected),selected);assert.deepEqual((await page.evaluate(()=>batchState())).chosen,selected);assert.equal(state.original.length,6);return state;}
  async function importRule(root,unknown=false){
   await page.locator('[data-ha4="guild-filter-toolbar"]').getByRole('button',{name:/^拡張フィルタ/}).click();
   const popup=page.getByRole('dialog',{name:'ギルドダンジョンの拡張フィルタ'}),text=popup.getByLabel('プリセットの共有テキスト',{exact:true});
   if(!await text.isVisible())await popup.getByText('プリセットを共有・取り込み',{exact:true}).click();
   await text.fill(JSON.stringify({format:'hako-guild-dungeon-filter',version:2,root,showUnknown:unknown}));
   await popup.getByRole('button',{name:'共有テキストを反映',exact:true}).click();await popup.getByRole('button',{name:'閉じる',exact:true}).last().click();
  }
  for(const classic of [true,false]){
   await page.goto(origin+'/?'+(classic?'classic':''));
   const initial=await expect(['A','B:2','C','D','E']);assert.deepEqual(initial.totals,{count:4,fee:75,stocks:8});
   await page.getByRole('checkbox',{name:'E1',exact:true}).waitFor();assert.equal(await page.getByRole('checkbox',{name:'E1',exact:true}).isDisabled(),true);
   await importRule({join:'and',children:[{key:'mobDifficulty',value:'13',comparison:'min'}]});await expect(['A','B:2','E']);
   await page.getByRole('button',{name:'表示設定',exact:true}).click();await page.getByRole('button',{name:'未確認 1件も表示',exact:true}).click();await page.getByRole('dialog',{name:'ギルダンの表示設定'}).getByRole('button',{name:'閉じる',exact:true}).click();await expect(['A','B:2','D','E']);
   await page.getByRole('tab',{name:/^クローバーを使う /}).click();await expect(['B:2','D']);
   await page.getByRole('button',{name:'2か所に挑戦する',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.testStart),['B:2','D'],'The start handler receives only the projected queue');
   await page.getByRole('combobox',{name:'並び順',exact:true}).selectOption('fee_low');await expect(['D','B:2']);
   await page.getByRole('button',{name:'やめる',exact:true}).click();await page.getByRole('button',{name:'まとめて挑戦を開く',exact:true}).click();await expect(['D','B:2']);
   await page.getByRole('tab',{name:/^すべて /}).click();await importRule({join:'and',children:[]});await expect(['A','E','D','C','B:2']);
   await page.evaluate(()=>revise());await expect(['A','E','D','C','B:2','B']);await page.getByText(/更新.*非表示を解除/).waitFor();
   await importRule({join:'and',children:[{key:'name',value:'該当なしの検索'}]});await expect([],[]);assert.equal(await page.getByRole('button',{name:'0か所に挑戦する',exact:true}).isEnabled(),false);
   await importRule({join:'and',children:[]});await expect(['A','E','D','C','B:2','B']);
   await page.reload();await expect(['A','B','B:2','C','D','E']);assert.deepEqual(errors,[]);console.log(name+' '+(classic?'classic':'flex')+': batch exclusions, duplicate slots, totals, unknowns, tags, sort, reopen and revision restoration passed');
   await page.evaluate(()=>localStorage.removeItem('hakoAf4000:guild-dungeon-filter-state'));
  }
  assert.ok(!requests.some(x=>x.startsWith('POST ')||x.includes('/api/')),'No gameplay or extra data requests');
 }finally{await context.close();}
}
run(process.argv[2]??'chromium').catch(e=>{console.error(e);process.exitCode=1;});
