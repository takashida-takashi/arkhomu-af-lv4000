const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium, firefox, webkit } = require('playwright');
const repo = path.resolve(__dirname,'../..'), vue = fs.readFileSync(path.join(path.dirname(require.resolve('@vue/runtime-dom/package.json')),'dist/runtime-dom.global.prod.js'),'utf8')+';const Vue=VueRuntimeDOM;';
function mount(mode, mobile, count = 46) {
  const { createApp, h, ref, computed, watch, reactive } = Vue;
  const wide = mode === 'new' && !mobile, picked = ref(''), nativePage = ref(1), nativeOrder = ref('rank');
  const rows = Array.from({ length: count }, (_, i) => ({ id: 'af-' + i, m_items: { name_key: 'AF ' + i, rank: count>100&&i%5===0?8:10 },
    _artifact: { level: 3000, rank: count>100&&i%5===0?8:10, prefix: '錬成の', params: {}, traits: [{ key: 'add_drop', value: count>100?(i%17===0||i===10000?2:.1):(i+1)/10 }] } }));
  rows.splice(3, 0, { id: 'wood', m_items: { name_key: '木材', rank: 1 } });
  const result = reactive({ dungeon:{is_guild:true},guildBatch:{dungeons:[{key:'A',status:'cleared',items:rows.slice(0,25),resources:[]},{key:'B',status:'lost',items:rows.slice(25),resources:[]}]}, summary: { items: rows, totalExp: 300, totalGold: 1000, battleWin: 100, battleLose: 0,
    resources: [{ type: 'enhance_preserve_potion2', amount: 1 }] }, consumedSeconds: 6000, resultRunId: 'fixture-only' });
  const flags = new Map();let singleWrites=0, bulkWrites=0, maxBulk=0, renders=0, owned=Array.from({length:count>100?50000:count},(_,i)=>({id:'af-'+i,_artifact:{is_favorite:false}}));
  const favorites={getArtifactFavorite:item=>flags.get(item.id)??item._artifact.is_favorite,
    setArtifactFavoriteLocal(id,value){singleWrites++;flags.set(id,value);owned=owned.map(item=>item.id===id?{...item,_artifact:{is_favorite:value}}:item);},
    setArtifactFavoritesLocal(ids,value){bulkWrites++;maxBulk=Math.max(maxBulk,ids.length);const set=new Set(ids);for(const id of ids)flags.set(id,value);owned=owned.map(item=>set.has(item.id)?{...item,_artifact:{is_favorite:value}}:item);}};
  window.favoriteCount = () => flags.size;
  window.fixtureState=()=>({singleWrites,bulkWrites,maxBulk,renders,favorites:result.summary.items.filter(item=>item._artifact?.is_favorite).length,sourceItems:result.summary.items.length,hits:result.summary.items.filter(item=>item._artifact?.traits[0]?.value>=1).map(item=>item.id)});
  const Cell = { __name: mode === 'flex' ? 'FlexItemCell' : 'ItemCell', props: ['item'], setup(p) {
    return () => h('div', { class: 'item-cell fixture-card ' + (p.item._artifact ? 'artifact-item-cell ' + (wide ? 'rs-loot-af--wide' : '') : ''),
      'data-id': p.item.id, onClick: () => picked.value = p.item.id }, [
      h('span', { class: mode === 'new' && p.item._artifact ? 'rs-loot-af__info' : '' }, [
        h('span', { class: mode === 'new' ? 'rs-loot-af__name' : 'artifact-name' }, p.item.m_items.name_key),
        h('b', { class: 'rs-loot-af__lv' }, 'Lv3000'), h('span', { class: 'rs-loot-af__stars' }, '◆◆◆◆◇')])]);
  } };
  const Loot = { __name: 'ResultLootSection', props: ['items', 'page', 'totalPages', 'allItems'], emits: ['prev', 'next'], setup(p, { emit }) {
    return () => h('section', { 'data-testid': 'result-loot' }, [h('div', { class: 'rs-plate' }, [h('span', '手に入れた物'),
      h('div', [h('select', { 'aria-label': '本体並び順', value: nativeOrder.value, onChange: e => nativeOrder.value = e.target.value },
        [h('option', { value: 'rank' }, 'ランク順'), h('option', { value: 'name' }, '名前順')]),
        h('button', { 'aria-label': '前のページ', disabled: p.page === 1, onClick: () => emit('prev') }, '‹'),
        h('span', { id: 'page-number' }, `${p.page} / ${p.totalPages}`),
        h('button', { 'aria-label': '次のページ', disabled: p.page >= p.totalPages, onClick: () => emit('next') }, '›')])]),
      h('div', { class: 'grid ' + (wide ? 'rs-loot-grid--pc' : '') }, p.items.filter(Boolean).map(item => h(Cell, { key: item.id, item }))) ]);
  } };
  const Summary = { __name: mode === 'flex' ? 'FlexExploreSummary' : 'ExploreResultSummaryPage', props: ['kind', 'result'], setup(p) {
    const size = computed(() => mobile ? 8 : mode === 'new' ? 40 : 60), sorted = computed(() => nativeOrder.value === 'name'
      ? [...p.result.summary.items].reverse().map(item=>({...item})) : p.result.summary.items.map(item=>({...item})));
    const span = item => wide && item?._artifact ? 2 : 1;
    const pad = (used, n) => wide && n > 10 - used % 10 ? 10 - used % 10 : 0;
    const offsets = computed(() => { const e = size.value, a = []; let n = e; sorted.value.forEach((u, E) => {
      const y = span(u); let v = n + pad(n, y); if (v + y > e) { a.push(E); v = 0; } n = v + y;
    }); return a.length ? a : [0]; });
    const total = computed(() => offsets.value.length);
    watch(total, count => { if (nativePage.value > count) nativePage.value = count; });
    const paginated = computed(() => { const count = size.value, a = offsets.value;
      const entries = [...sorted.value.slice(a[nativePage.value - 1] ?? sorted.value.length, a[nativePage.value] ?? sorted.value.length)];
      if (a.length > 1) { for (let used = entries.reduce((s, item) => s + pad(s, span(item)) + span(item), 0); used < count; used++) entries.push(null); }
      return entries; });
    const present = computed(() => paginated.value.filter(Boolean));
    const back = () => { if (nativePage.value > 1) nativePage.value--; }, next = () => { if (nativePage.value < total.value) nativePage.value++; };
    const pager = () => h('div', [h('button', { 'aria-label': '前のページ', disabled: nativePage.value === 1, onClick: back }, '◀'),
      h('span', { id: 'page-number' }, `${nativePage.value} / ${total.value}`),
      h('button', { 'aria-label': '次のページ', disabled: nativePage.value >= total.value, onClick: next }, '▶')]);
    return () => { renders++;return h('article', { class: mode === 'flex' ? 'fx-summary' : '' }, [h('h2', '探索結果'),h('section',{'data-testid':'guild-batch-rows'},[h('button','Bの戦闘ログ'),h('button','Bのボスに挑み直す')]), h('p', { id: 'picked' }, picked.value),
      mode === 'new' ? h('div', [h('div', { class: 'rs-banner' }, '100勝')]) : h('p', { class: mode === 'flex' ? 'fx-summary__totals' : 'result-summary-totals' }, '100勝'),
      mode === 'new' ? h(Loot, { items: paginated.value, page: nativePage.value, totalPages: total.value, allItems: rows, onPrev: back, onNext: next }) :
        h('section', [h('div', { class: mode === 'flex' ? 'fx-summary__toolbar' : '' }, [h('h3', '手に入れた物 (47 種)'), pager()]),
          h(mode === 'flex' ? 'ul' : 'div', { class: mode === 'flex' ? 'fx-item-grid' : 'grid' },
            (mode === 'flex' ? present.value : paginated.value.filter(Boolean)).map(item => h(Cell, { key: item.id, item })))])]);};
  } };
  const app = createApp({ render: () => h('main', [h('header', { class: 'fx-topbar' }, h('button', { class: 'fx-topbar__settings' }, '設定')),
    h(Summary, { kind: 'step', result })]) });
  app.config.globalProperties.$t = key => key;
  app.config.globalProperties.$pinia = { _s: new Map([['userProfile', { isLoaded: true, profile: { id: 'fixture' } }],
    ['exploreResult', { current: { kind: 'step', result } }],['userItems',favorites]]) };
  app.mount('#__nuxt');
}
const engines = { pc: [chromium, 'chromium-1223/chrome-win64/chrome.exe'], android: [firefox, 'firefox-1538/firefox/firefox.exe'], iphone: [webkit, 'webkit-2336/Playwright.exe'] };
(async () => {
  for (const [label, [engine, exe]] of Object.entries(engines)) for (const mode of ['new']) {
    if(process.argv[2]&&({pc:'chromium',android:'firefox',iphone:'webkit'})[label]!==process.argv[2])continue;
    const mobile = label !== 'pc', engineName=({pc:'chromium',android:'firefox',iphone:'webkit'})[label], executablePath=process.env['AF_TEST_'+engineName.toUpperCase()] ?? (process.platform==='win32'?'C:/Users/mi/AppData/Local/ms-playwright/'+exe:undefined), context = await engine.launchPersistentContext('', { headless: true,
      executablePath, viewport: { width: mobile ? 390 : 1500, height: 900 },
      ...(label === 'iphone' ? { isMobile: true, hasTouch: true } : {}),
      ...(!mobile ? { channel:executablePath?undefined:'chromium', args: ['--disable-extensions-except=' + path.join(repo, 'extension'), '--load-extension=' + path.join(repo, 'extension')] } : {}) });
    try {
      const page = context.pages()[0], errors = [], writes = [];
      page.on('pageerror', e => errors.push(e.message));
      await context.addInitScript(() => {
        localStorage.setItem('hakoAf4000:autoUpdate','false');const large=location.search.includes('large');
        localStorage.setItem('hakoAf4000:settings',JSON.stringify({paging:large?'priority':'all'}));
        if(large)localStorage.setItem('hakoAf4000:explore-filter',JSON.stringify({root:{join:'and',children:[{key:'trait:add_drop',min:'100',max:''}]},useForecast:false,autoFavorite:true}));
        window.heartbeat=0;setInterval(()=>window.heartbeat++,50);
      });
      if (mobile) await context.addInitScript({ content: fs.readFileSync(path.join(repo, 'dist', label === 'iphone' ? 'safari/arkhomu-af-lv4000.user.js' : 'arkhomu-af-lv4000.user.js'), 'utf8') });
      await context.route('**/*', route => {
        if (route.request().method() !== 'GET') writes.push(route.request().url());
        return route.request().isNavigationRequest() ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:10px;background:#151020;color:white;font:14px system-ui}.grid,.fx-item-grid{display:grid;grid-template-columns:repeat(${mobile ? 3 : 10},minmax(0,1fr));gap:8px}.item-cell{position:relative;min-height:100px;border:1px solid #8060a0;min-width:0}.rs-loot-af--wide{grid-column:span 2;height:145px;display:flex;justify-content:flex-end}.rs-loot-af__info{width:56%;display:flex;flex-direction:column;min-width:0}.rs-loot-af__name{height:36px;overflow:hidden}.rs-plate{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;padding:8px}.rs-loot-af__stars{color:#ffc400}</style><div id="__nuxt"></div><script>${vue}</script><script>(${mount})(${JSON.stringify(mode)},${mobile},${new URL(route.request().url()).searchParams.has('large')?10001:46})</script>` }) : route.abort();
      });
      await page.goto('https://arkhomu.com/explore-result');
      const controls = page.locator('[data-ha4="explore-controls"]'), filter = page.locator('dialog[data-ha4-explore-filter]');
      await controls.waitFor();
      assert.equal(await controls.getByLabel('探索結果のページ表示',{exact:true}).inputValue(),'standard');
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('hakoAf4000:settings')).paging),'all','The ordinary-results preference is retained');
      assert.equal(await controls.locator('option[value="all"]').isDisabled(),true);
      await page.locator('[data-ha4="explore-analysis"]').waitFor();await page.waitForFunction(()=>document.querySelector('[data-ha4="explore-analysis-note"]')?.textContent.includes('まとめて挑戦'));
      await page.locator('[data-ha4="priority-resource-card"][data-resource="enhance_preserve_potion2"]').waitFor();
      await controls.getByLabel('探索結果のページ表示', { exact: true }).selectOption('standard');
      await controls.locator('[data-ha4="filter"]').click();
      await filter.getByLabel('一致したAFを自動でお気に入り登録', { exact: true }).uncheck();
      await filter.getByLabel('Lv4500未満を予測値で比較', { exact: true }).uncheck();
      await filter.getByLabel('拡張ソート', { exact: true }).selectOption('trait:add_drop');
      await filter.getByRole('checkbox', { name: 'ドロップ率', exact: true }).check();
      await filter.getByLabel('ドロップ率の下限', { exact: true }).fill('1');
      await filter.locator('button.ha4-primary').click();
      await page.waitForFunction(() => document.querySelector('.fixture-card')?.dataset.id === 'af-45');
      const ids = () => page.locator('.fixture-card').evaluateAll(els => els.map(el => el.dataset.id));
      const first = await ids(); assert.equal(first[0], 'af-45');
      await page.locator('[data-ha4="explore-matches"]').first().waitFor();
      assert.equal(await page.locator('[data-ha4="explore-matches"]').first().getAttribute('aria-haspopup'), 'dialog');
      if (mode === 'new' && !mobile) { assert.equal(first.length, 20); assert.equal(await page.locator('#page-number').innerText(), '1 / 3');
        assert.equal(await page.locator('.rs-loot-af__stars').first().evaluate(el => getComputedStyle(el).display), 'none');
        assert.equal(await page.locator('.rs-loot-af__info > [data-ha4="explore-card"]').count(), 20);
        assert.match(await page.locator('[data-ha4="explore-sort-value"]').first().innerText(), /460/);
      }
      const next = page.getByRole('button', { name: '次のページ', exact: true });
      if (await next.isEnabled()) { await next.click(); const second = await ids(); assert.ok(!second.some(id => first.includes(id)));
        await page.getByRole('button', { name: '前のページ', exact: true }).click(); assert.deepEqual(await ids(), first); }
      await controls.getByLabel('探索結果のページ表示', { exact: true }).selectOption('priority');
      const visited=[];
      for(let n=0;n<10;n++){
        visited.push(...await ids());if(!await next.isEnabled())break;
        const before=await page.locator('#page-number').innerText();await next.click();await page.waitForFunction(before=>document.querySelector('#page-number').textContent!==before,before);
      }
      assert.equal(visited.length,47);assert.equal(new Set(visited).size,47,'Priority subpages preserve every item exactly once');
      const previous=page.getByRole('button',{name:'前のページ',exact:true});
      while(await previous.isEnabled()){const before=await page.locator('#page-number').innerText();await previous.click();await page.waitForFunction(before=>document.querySelector('#page-number').textContent!==before,before);}
      // The card also contains a match-details button. Open the native item name.
      await page.locator('.fixture-card').first().locator('.rs-loot-af__name').click();
      await page.waitForFunction(() => document.querySelector('#picked')?.textContent === 'af-45');
      assert.equal(await page.locator('#picked').innerText(), 'af-45');
      await controls.locator('[data-ha4="filter"]').click();
      await filter.getByLabel('拡張ソート', { exact: true }).selectOption('');
      await filter.getByRole('checkbox', { name: 'ドロップ率', exact: true }).uncheck();
      await filter.getByText('プリセットを共有・取り込み', { exact: true }).click();
      await filter.getByRole('button', { name: '現在の条件をコピー', exact: true }).click();
      const shared = await filter.getByLabel('プリセットの共有テキスト', { exact: true }).inputValue();
      assert.ok(JSON.parse(shared).root);
      await filter.getByLabel('プリセットの共有テキスト', { exact: true }).evaluate((el, text) => {
        const event = new Event('paste', { bubbles: true, cancelable: true });Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });el.dispatchEvent(event);
      }, shared);
      assert.equal(await filter.isVisible(), true);
      const bounds = await filter.evaluate(el => ({ width: el.getBoundingClientRect().width, viewport: innerWidth }));
      assert.ok(bounds.width <= bounds.viewport + 1, 'Copy/paste must not widen the popup');
      await filter.locator('button.ha4-primary').click();
      await page.waitForFunction(() => !document.querySelector('[data-ha4="explore-card"]'));
      if (mode === 'new') assert.notEqual(await page.locator('.rs-loot-af__stars').first().evaluate(el => getComputedStyle(el).display), 'none');
      assert.deepEqual(writes, []);assert.deepEqual(errors, []);assert.equal(await page.locator('[data-testid="guild-batch-rows"] button').count(),2,'The native loss/retry controls survive loot filtering');
      await page.screenshot({ path: `output/playwright/explore-batch-${label}-${mode}-20261214.png` });
      console.log(label + ' ' + mode + ': current dependency graph, sort, metrics, native pagination, all items, detail and restore passed');
      await page.goto('https://arkhomu.com/explore-result?large');
      await page.waitForFunction(()=>document.querySelector('[data-ha4="explore-batch-note"]')&&!document.querySelector('[data-ha4="explore-batch-note"]').hidden);
      assert.ok(await page.locator('.fixture-card').count()<=(mobile?8:20),'Never mount 10,001 artifact cards at once');
      const tick=await page.evaluate(()=>window.heartbeat);await page.waitForFunction(tick=>window.heartbeat>=tick+6,tick);
      // Avoid walking 10,001 reactive rows four times per frame while WebKit is processing batches.
      const expected = await page.evaluate(() => fixtureState().hits.length);
      await page.waitForFunction(count => window.favoriteCount() === count, expected, { polling: 250, timeout: 60000 });
      // The 8 ms budget can yield before 100 inspected entries on slower engines.
      const stress=await page.evaluate(()=>fixtureState());assert.equal(stress.sourceItems,10002);assert.equal(stress.singleWrites,0);assert.ok(stress.bulkWrites<=stress.hits.length);assert.ok(stress.maxBulk>1&&stress.maxBulk<=100);
      assert.equal(stress.favorites, stress.hits.length, 'All matching entries are marked in the result');
      const renders=stress.renders;await page.waitForFunction(tick=>window.heartbeat>=tick+6,await page.evaluate(()=>window.heartbeat));assert.equal((await page.evaluate(()=>fixtureState())).renders,renders,'Rendering settles after favorites finish');
      const matching=new Set(stress.hits),front=[];
      for(let n=0;n<200;n++){
        const pageIds=await ids();if(pageIds.some(id=>!matching.has(id)))break;
        front.push(...pageIds);assert.equal(await next.isEnabled(),true);const before=await page.locator('#page-number').innerText();await next.click();await page.waitForFunction(before=>document.querySelector('#page-number').textContent!==before,before);
      }
      assert.equal(front.length,matching.size);assert.deepEqual(new Set(front),matching,'Every matching AF, including lower rarities and the final source entry, comes before nonmatches');assert.ok(front.includes('af-10000'));
      await page.locator('.fixture-card').first().locator('.rs-loot-af__name').click();await page.waitForFunction(()=>document.querySelector('#picked').textContent.startsWith('af-'));
      assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);console.log(label+': 10,001 AF + 50,000 owned entries, bounded DOM, bulk favorites, heartbeat, settled rendering and usable item selection passed');
    } finally { await context.close(); }
  }
})().catch(error => { console.error(error);process.exitCode = 1; });
