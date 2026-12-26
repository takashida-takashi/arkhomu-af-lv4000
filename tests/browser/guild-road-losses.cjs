const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),engines=require('playwright');
const repo=path.resolve(__dirname,'../..'),vue=fs.readFileSync(path.join(path.dirname(require.resolve('@vue/runtime-dom/package.json')),'dist/runtime-dom.global.prod.js'),'utf8');
function fixture(name){return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#201a30;color:white;font:14px sans-serif;margin:8px}button{padding:8px}main{max-width:700px}</style><div id="__nuxt"></div><script>${vue}</script><script>
const {h,ref,createApp}=VueRuntimeDOM;
window.revisions={road:2,'road:2':2,boss:2,stop:2};
window.$fetch=async()=>({rows:Object.entries(revisions).map(([id,revision])=>({guild_id:id==='road:2'?'road':id,slot:id==='road:2'?2:1,published_revision:revision,published:{mobEnemies:[],bossEnemies:[]}}))});
function seedMetadata(){$fetch('/api/guild-dungeons/browse',{query:{sort:'new'}});document.dispatchEvent(new Event('hako-af:read-list'));if(!document.querySelector('[data-ha4-guild-road-losses]')?.getAttribute('data-ha4-guild-road-losses').includes('"revision":2'))setTimeout(seedMetadata,20);}seedMetadata();
const result={guildBatch:{dungeons:[{key:'road',name:'道中1',guildName:'ギルド',status:'gaveUp',wins:20,bossWins:60,bossLost:false},{key:'road:2',name:'道中2',guildName:'ギルド',status:'gaveUp',wins:10,bossWins:60,bossLost:false},{key:'unknown',name:'公開情報なし',status:'gaveUp',wins:0,bossWins:60,bossLost:false},{key:'boss',name:'ボス敗北',status:'lost',wins:60,bossWins:60,bossLost:true},{key:'stop',name:'途中停止',status:'left',wins:30,bossWins:60,bossLost:false}]},dungeon:{is_guild:true},summary:{items:[],battleWin:100,battleLose:10,totalExp:0,totalGold:0,resources:[]}};
window.retryCount=0;
const Summary={__name:${JSON.stringify(name)},props:['result','kind'],setup:p=>()=>h('article',[${name==='ExploreResultSummaryPage' ? "h('div',[h('div',{class:'rs-banner'},'戦果まとめ')])" : "h('div',{class:'"+(name==='FlexExploreSummary'?'fx-summary__totals':'result-summary-totals')+"'},'戦果まとめ')"},h('button',{onClick:()=>window.retryCount++},'ボスに挑み直す')])};
createApp({render:()=>h('main',[h(Summary,{result,kind:'step'}),h('div',{'data-ha4-guild-filter-list':''},h('div',h('select',{'aria-label':'並び順'},h('option','標準順'))))])}).mount('#__nuxt');
window.showCandidates=()=>{document.querySelector('[data-ha4-guild-filter-list]').setAttribute('data-ha4-guild-batch',JSON.stringify({id:99,rows:['road','road:2','boss','stop'].map(id=>({id,revision:revisions[id],name:id,guild:'ギルド'}))}));document.dispatchEvent(new Event('hako-af:guild-filter-data'));};
window.revise=async()=>{revisions.road=3;await $fetch('/api/guild-dungeons/browse',{query:{sort:'new'}});showCandidates();};
</script>`;}
async function run(engine){
 const mobile=engine!=='chromium',executablePath=process.env['AF_TEST_'+engine.toUpperCase()],context=await engines[engine].launchPersistentContext('',{headless:true,executablePath,viewport:{width:mobile?390:1280,height:844},hasTouch:mobile,...(engine==='webkit'?{isMobile:true}:{}),...(!mobile?{channel:executablePath?undefined:'chromium',args:['--disable-extensions-except='+path.join(repo,'extension'),'--load-extension='+path.join(repo,'extension')]}:{})});
 try{
  await context.addInitScript(()=>localStorage.setItem('hakoAf4000:autoUpdate','false'));
  if(mobile)await context.addInitScript({content:fs.readFileSync(path.join(repo,'dist',engine==='webkit'?'safari/arkhomu-af-lv4000.user.js':'arkhomu-af-lv4000.user.js'),'utf8')});
  const page=context.pages()[0],errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',route=>{if(route.request().method()!=='GET')writes.push(route.request().url());return route.request().isNavigationRequest()?route.fulfill({contentType:'text/html; charset=utf-8',body:fixture(new URL(route.request().url()).searchParams.get('name'))}):route.abort();});
  for(const name of ['ResultSummaryPage','ExploreResultSummaryPage','FlexExploreSummary']){
   await page.goto('https://arkhomu.com/explore-result?name='+name);
   const panel=page.locator('[data-ha4="guild-road-losses"]');await panel.locator('summary').click();
   await page.waitForFunction(()=>[...document.querySelectorAll('[data-ha4="guild-road-losses"] label')].some(el=>el.textContent.startsWith('道中1')&&!el.querySelector('input').disabled));
   assert.equal(await panel.getByRole('checkbox').count(),3);assert.equal(await panel.getByRole('checkbox',{name:/公開情報なし/}).isDisabled(),true);
   assert.equal(await panel.getByText('ボス敗北',{exact:true}).count(),0);assert.equal(await panel.getByText('途中停止',{exact:true}).count(),0);
   const apply=panel.getByRole('button',{name:'選んだギルダンを非表示',exact:true});
   await panel.getByRole('checkbox',{name:/^道中2/}).uncheck();await panel.getByRole('checkbox',{name:/^道中1/}).uncheck();assert.equal(await apply.isEnabled(),false);
   await panel.getByRole('checkbox',{name:/^道中1/}).check();await apply.click();await panel.getByText(/1件を個別非表示/).waitFor();
   assert.equal(await panel.getByRole('checkbox',{name:/^道中1/}).isDisabled(),true);
   const hidden=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('hakoAf4000:guild-dungeon-filter-state')).hiddenDungeons);
   assert.deepEqual((await hidden()).map(row=>row.id),['road']);
   await page.getByRole('button',{name:'ボスに挑み直す',exact:true}).click();assert.equal(await page.evaluate(()=>retryCount),1);
   await page.evaluate(()=>showCandidates());
   await page.waitForFunction(()=>{const plan=document.querySelector('[data-ha4-guild-batch]')?.textContent;return plan?.includes('3件');});
   await page.getByRole('button',{name:'表示設定',exact:true}).click();
   await page.getByRole('button',{name:'個別非表示（1件）',exact:true}).click();
   const manager=page.getByRole('dialog',{name:'非表示のギルダン',exact:true});await manager.getByRole('button',{name:'再表示',exact:true}).click();assert.deepEqual(await hidden(),[]);
   await manager.getByRole('button',{name:'閉じる',exact:true}).click();await page.getByRole('dialog',{name:'ギルダンの表示設定',exact:true}).getByRole('button',{name:'閉じる',exact:true}).click();
   await panel.getByRole('checkbox',{name:/^道中2/}).uncheck();await panel.getByRole('checkbox',{name:/^道中1/}).check();await apply.click();
   await page.evaluate(()=>revise());await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('hakoAf4000:guild-dungeon-filter-state')).hiddenDungeons.length);
   await page.getByText(/更新があったため非表示を解除/).waitFor();
   await page.waitForFunction(()=>![...document.querySelectorAll('[data-ha4="guild-road-losses"] label')].some(el=>el.textContent.startsWith('道中1')));
   const box=await panel.boundingBox();if(box)assert.ok(box.x>=0&&box.x+box.width<=(mobile?391:1281));
   assert.deepEqual(errors,[]);await page.evaluate(()=>localStorage.removeItem('hakoAf4000:guild-dungeon-filter-state'));
   console.log(engine+' '+name+': road-only candidates, selection, persistence, native retry, batch exclusion, manual restore and revision restoration passed');
  }
  assert.deepEqual(writes,[],'No gameplay requests');
 }catch(error){const page=context.pages()[0];console.error('Fixture state',await page.evaluate(()=>({text:document.querySelector('[data-ha4="guild-road-losses"]')?.textContent,stored:localStorage.getItem('hakoAf4000:guild-dungeon-filter-state')})));await page.screenshot({path:'output/playwright/road-loss-'+engine+'-failure.png'});throw error;}finally{await context.close();}
}
run(process.argv[2]||'chromium').catch(error=>{console.error(error);process.exitCode=1;});
