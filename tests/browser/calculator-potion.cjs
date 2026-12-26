const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),engines=require('playwright'),repo=path.resolve(__dirname,'../..');
async function run(engine){
 const executablePath=process.env['AF_TEST_'+engine.toUpperCase()],mobile=engine!=='chromium',context=await engines[engine].launchPersistentContext('',{headless:true,executablePath,viewport:{width:mobile?390:1280,height:844},hasTouch:mobile,...(engine==='webkit'?{isMobile:true}:{}),...(engine==='chromium'?{channel:executablePath?undefined:'chromium'}:{})});
 try{
  const page=context.pages()[0],errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',route=>{requests.push(route.request().method()+' '+route.request().url());const file=new URL(route.request().url()).pathname.endsWith('/data.js')?'data.js':'index.html';return route.fulfill({contentType:file.endsWith('.js')?'text/javascript':'text/html; charset=utf-8',body:fs.readFileSync(path.join(repo,'calculator',file),'utf8')});});
  await page.goto('https://calculator.example/calculator/');
  assert.equal(await page.locator('#enhancePotion').isChecked(),false);assert.equal(await page.locator('#enhancePotionKind').isVisible(),false);assert.equal(await page.locator('#enhancePotionKindLabel').isVisible(),false);
  await page.locator('#rawText').fill('【生命の【裏】ミメシアソード Lv4000】パワー5,030\nステータス: 体力+758.30%★★★★★ / 物攻+661.24%★★★★\n特性: 運+4496★★★★');
  await page.waitForFunction(()=>document.querySelector('#expectedMaterialCount').textContent.startsWith('約'));const baseline=await page.locator('#expectedMaterialCount').textContent();
  await page.locator('#enhancePotion').check();await page.locator('#enhancePotionKind').selectOption('2:0');
  await page.waitForFunction(()=>document.querySelector('#potionEstimate').textContent.startsWith('強化補助薬2：期待値'));
  const counts=[];
  for(const mode of ['2:0','2:1','2:2']){
   const previous=await page.locator('#expectedMaterialCount').textContent();await page.locator('#enhancePotionKind').selectOption(mode);
   if(mode!=='2:0')await page.waitForFunction(value=>document.querySelector('#expectedMaterialCount').textContent!==value,previous);
   await page.waitForFunction(()=>document.querySelector('#potionEstimate').textContent.startsWith('強化補助薬2：期待値'));
   const text=await page.locator('#potionEstimate').textContent();assert.match(text,/強化補助薬2：期待値 約[\d,]+個／約90%到達 [\d,]+個/);
   assert.equal(await page.getByText(/NaN|Infinity/).count(),0);counts.push(text);
  }
  assert.notEqual(counts[0],counts[2],'Changing material amounts changes the medicine estimate');
  await page.locator('#enhancePotion').uncheck();await page.waitForFunction(value=>document.querySelector('#expectedMaterialCount').textContent===value,baseline);
  assert.equal(await page.locator('#enhancePotionKind').isVisible(),false);assert.deepEqual(errors,[]);
  const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));assert.ok(width.scroll<=width.viewport+1,'The new controls fit a phone viewport');
  assert.equal(requests.some(r=>!r.startsWith('GET ')),false);console.log(engine+': calculator potion2 x1/x2/x3, immediate recalculation, medicine counts, default OFF, restoration and responsive layout passed');
 }finally{await context.close();}
}
run(process.argv[2]||'chromium').catch(error=>{console.error(error);process.exitCode=1;});
