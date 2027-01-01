const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), engines = require('playwright');
const repo = path.resolve(__dirname, '../..');
const html = `<!doctype html><meta charset="utf-8"><style>
html{--layout-scale:0.778543}*{box-sizing:border-box}body{margin:0}.shell{height:100vh;display:flex;flex-direction:column;overflow:hidden}header{height:64px;flex:none}main{flex:1;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center}.fixed-layout-container{width:1920px;height:1016px;flex:none;transform:scale(var(--layout-scale));transform-origin:center}.content-scroll{height:300px;overflow:auto}.content-scroll>div{height:1000px}#chip{height:25px;flex:none}
</style><div id="__nuxt"><div class="shell"><header>標準ヘッダー</header><div id="chip" data-ha4="daily-balance">日次収支</div><main><div class="fixed-layout-container"><h1>画面の先頭</h1><div class="content-scroll"><div><input id="draft" value="入力途中の内容"/></div></div><div style="position:absolute;bottom:0">画面の末尾</div></div></main></div></div>`;
async function run(engine) {
 const executablePath = process.env['AF_TEST_' + engine.toUpperCase()], pc = engine === 'chromium';
 const context = await engines[engine].launchPersistentContext('', { headless: true, executablePath, viewport: { width: 1920, height: 855 }, ...(pc ? { channel: executablePath ? undefined : 'chromium', args: ['--disable-extensions-except=' + path.join(repo,'extension'), '--load-extension=' + path.join(repo,'extension')] } : {}) });
 try {
  await context.addInitScript(() => localStorage.setItem('hakoAf4000:autoUpdate','false'));
  if (!pc) await context.addInitScript({ content: fs.readFileSync(path.join(repo,'dist',engine === 'webkit' ? 'safari/arkhomu-af-lv4000.user.js' : 'arkhomu-af-lv4000.user.js'),'utf8') });
  const page=context.pages()[0], errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html; charset=utf-8',body:html}):route.abort());
  await page.goto('https://arkhomu.com/');await page.waitForFunction(()=>document.querySelector('main[data-ha4-fit-canvas]'));
  const geometry=()=>page.evaluate(()=>{const main=document.querySelector('main'),canvas=main.firstElementChild,a=main.getBoundingClientRect(),b=canvas.getBoundingClientRect();return{scroll:main.scrollTop,left:main.scrollLeft,top:b.top-a.top,bottom:b.bottom-a.bottom,scale:getComputedStyle(canvas).getPropertyValue('--layout-scale'),inner:document.querySelector('.content-scroll').scrollTop,draft:document.querySelector('#draft').value};});
  let result=await geometry();assert.ok(result.top>=-1&&result.bottom<=1,'Both ends fit below the daily balance');
  await page.evaluate(()=>{document.querySelector('.content-scroll').scrollTop=150;document.querySelector('main').scrollTop=69;});
  await page.waitForFunction(()=>document.querySelector('main').scrollTop===0);result=await geometry();assert.equal(result.inner,150,'Keep the real content scroller');assert.equal(result.draft,'入力途中の内容');
  await page.setViewportSize({width:1600,height:800});await page.waitForFunction(()=>Number(document.querySelector('main').style.getPropertyValue('--ha4-layout-scale'))<0.75);result=await geometry();assert.ok(result.top>=-1&&result.bottom<=1);
  await page.evaluate(()=>{document.documentElement.classList.add('layout-unscaled');document.dispatchEvent(new Event('hako-af:power-ready'));});
  await page.waitForFunction(()=>!document.querySelector('main').hasAttribute('data-ha4-fit-canvas'));assert.equal(Number.parseFloat((await geometry()).scale),0.778543,'Keep the native unscaled mode');
  await page.evaluate(()=>{document.querySelector('main').style.overflow='auto';document.querySelector('main').scrollTop=40;document.dispatchEvent(new Event('hako-af:power-ready'));});
  await page.waitForFunction(()=>!document.querySelector('main').hasAttribute('data-ha4-fixed-viewport'));
  assert.equal(await page.locator('#draft').inputValue(),'入力途中の内容');
  await page.evaluate(() => {
    const root = document.querySelector('.fixed-layout-container');
    root.setAttribute('data-home-tutorial-root', '');
    const column = document.createElement('div');
    column.className = 'flex flex-col';
    column.style.cssText = 'width:1100px;height:380px';
    column.innerHTML = '<nav class="home-notice-bar home-notice-bar--green"><button>正月イベント 01/04 23:59まで開催</button></nav>' +
      '<nav class="home-notice-bar home-notice-bar--green"><button>クリスマスイベント 受け取り 01/31 23:59まで</button></nav>' +
      '<nav aria-label="国のお知らせ"><ul><li>国のお知らせ</li></ul></nav><section class="home-facility-menu" style="min-height:0;flex:1"></section>';
    root.append(column);
    const style = document.createElement('style');
    style.textContent = '.flex {display:flex;flex-direction:column;gap:16px}.home-notice-bar--green {display:flex;width:100%;padding:6px 12px}.home-notice-bar--green button{min-height:36px}';
    document.head.append(style);
  });
  const menu = page.locator('.home-facility-menu');
  await page.waitForFunction(() => {
    const bars = document.querySelectorAll('.home-notice-bar--green');
    return bars[0].offsetTop === bars[1].offsetTop && bars[0].offsetLeft < bars[1].offsetLeft;
  });
  assert.ok(await menu.evaluate(el => el.offsetHeight >= 260 && el.offsetWidth === 1100));
  await page.locator('.home-notice-bar--green').first().evaluate(el => el.remove());
  await page.waitForFunction(() => document.querySelector('.home-notice-bar--green').offsetWidth === 1100);
  assert.deepEqual(errors,[]);
  console.log(engine+': fixed canvas fits the actual viewport; hidden outer scroll resets while content scroll, drafts, unscaled mode and normal scrolling stay intact');
 }finally{await context.close();}
}
run(process.argv[2]||'chromium').catch(error=>{console.error(error);process.exitCode=1;});
