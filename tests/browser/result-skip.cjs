const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),engines=require('playwright');
const repo=path.resolve(__dirname,'../..'),vue=fs.readFileSync(path.join(path.dirname(require.resolve('@vue/runtime-dom/package.json')),'dist/runtime-dom.global.prod.js'),'utf8');
function fixture(mode,skip){return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="__nuxt"></div><script>${vue}</script><script>
const {h,ref,createApp}=VueRuntimeDOM,summary=ref(false);window.jumps=0;
const result={dungeon:{is_guild:false},summary:{items:[],resources:[],totalGold:0,totalExp:0,battleWin:1,battleLose:0}};
const store={current:{kind:'boss',result},totalPages:2,getPageKind:n=>n===2?'result_summary':'battle'};
const Summary={__name:${JSON.stringify(mode==='flex'?'FlexExploreSummary':'ExploreResultSummaryPage')},props:['kind','result'],setup:p=>()=>h('section',[h('div',{class:'result-summary-totals'},'戦果まとめ'),h('button',{onClick:()=>summary.value=false},'戦闘ログを見る')])};
const rootClass=${JSON.stringify(mode==='flex'?'fx-result':'explore-result-page')};
const app=createApp({render:()=>h('main',{class:rootClass},summary.value?h(Summary,{kind:'boss',result}):[h('h1','ボス戦のログ'),h('button',{...${JSON.stringify(mode==='classic'?{title:'リザルト'}:mode==='flex'?{class:'fx-result__to-summary'}:{})},onClick:()=>{jumps++;summary.value=true;}},'リザルト')])});
app.config.globalProperties.$pinia={_s:new Map([['exploreResult',store]])};app.mount('#__nuxt');
</script>`;}
async function run(engine){
 const pc=engine==='chromium',executablePath=process.env['AF_TEST_'+engine.toUpperCase()],context=await engines[engine].launchPersistentContext('',{headless:true,executablePath,viewport:{width:pc?1280:390,height:844},hasTouch:!pc,...(engine==='webkit'?{isMobile:true}:{}),...(pc?{channel:executablePath?undefined:'chromium',args:['--disable-extensions-except='+path.join(repo,'extension'),'--load-extension='+path.join(repo,'extension')]}:{})});
 try{
  await context.addInitScript(()=>{localStorage.setItem('hakoAf4000:autoUpdate','false');localStorage.setItem('hakoAf4000:settings',JSON.stringify({features:{skipExploreLogs:!location.search.includes('skip=off')}}));});
  if(!pc)await context.addInitScript({content:fs.readFileSync(path.join(repo,'dist',engine==='webkit'?'safari/arkhomu-af-lv4000.user.js':'arkhomu-af-lv4000.user.js'),'utf8')});
  const page=context.pages()[0],errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',route=>{if(route.request().method()!=='GET')writes.push(route.request().url());const u=new URL(route.request().url());return route.request().isNavigationRequest()?route.fulfill({contentType:'text/html; charset=utf-8',body:fixture(u.searchParams.get('mode'),u.searchParams.get('skip'))}):route.abort();});
  for(const mode of ['classic','compact','flex']){
   await page.goto('https://arkhomu.com/explore-result?mode='+mode);await page.locator('.result-summary-totals').waitFor();assert.equal(await page.evaluate(()=>jumps),1);
   await page.getByRole('button',{name:'戦闘ログを見る',exact:true}).click();await page.getByText('ボス戦のログ',{exact:true}).waitFor();
   await page.evaluate(()=>document.dispatchEvent(new Event('hako-af:power-ready')));await page.getByRole('button',{name:'リザルト',exact:true}).waitFor();assert.equal(await page.evaluate(()=>jumps),1,'Do not skip logs manually reopened after the summary');
   await page.goto('https://arkhomu.com/explore-result?mode='+mode+'&skip=off');await page.getByText('ボス戦のログ',{exact:true}).waitFor();await page.evaluate(()=>document.dispatchEvent(new Event('hako-af:power-ready')));assert.equal(await page.evaluate(()=>jumps),0,'The standalone skip setting stays effective');
   assert.deepEqual(errors,[]);console.log(engine+' '+mode+': current result navigation skips boss logs, respects OFF and preserves manual log review');
  }
  assert.deepEqual(writes,[],'No combat or gameplay requests');
 }catch(error){console.error(await context.pages()[0].evaluate(()=>({text:document.body.innerText,jumps:window.jumps,settings:localStorage.getItem('hakoAf4000:settings')})));console.error(await context.pages()[0].evaluate(()=>document.querySelector('#__nuxt')?.innerHTML));throw error;}finally{await context.close();}
}
run(process.argv[2]||'chromium').catch(error=>{console.error(error);process.exitCode=1;});
