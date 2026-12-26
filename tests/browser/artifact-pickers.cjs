const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), engines = require('playwright');
const repo = path.resolve(__dirname, '../..');
const vue = fs.readFileSync(path.join(path.dirname(require.resolve('@vue/runtime-dom/package.json')), 'dist/runtime-dom.global.prod.js'), 'utf8');
function mount(flex, auction, mobile) {
  const { createApp, h, ref, computed, watch, Fragment, Teleport } = VueRuntimeDOM;
  const tab = ref('deposit'), page = ref(1), picked = ref(''), open = ref(false), sort = ref('recent'), epoch = ref(1);
  const rows = Array.from({ length: 75 }, (_, i) => ({ id: 'af-' + i, m_items: { name_key: 'AF ' + i, rank: 8 }, _artifact: {
    level: i === 74 ? 4000 : 1000, rank: 8, prefix: '錬成の', params: {}, traits: [{ key: 'add_drop', value: (i + 1) / 100 }], is_favorite: i === 7
  } }));
  const original = JSON.stringify(rows), selected = new Set(); let transfers = 0;
  const store = { currentCategoryKey: 'artifact', getSortedItems: () => sort.value === 'name' ? [...rows].reverse() :
      sort.value === 'trait:add_drop' ? [...rows].sort((a,b)=>b._artifact.traits[0].value-a._artifact.traits[0].value) : rows,
    isArtifactKept: item => item._artifact.is_favorite, getSortKey: () => sort.value, setSortKey: key => sort.value = key };
  const scope = computed(() => auction ? 'market-auction-create' : 'artifact-storage-' + tab.value);
  const Sort = { __name: flex ? 'FlexArtifactSortSelect' : 'ArtifactSortSelect', props: ['sortScope', 'storageOrder'], setup: () => () => h('select', {
    'aria-label': '並び順', value: sort.value, onChange: e => sort.value = e.target.value
  }, [h('option', { value: 'recent' }, '新しい順'), h('option', { value: 'name' }, '名前順'), h('option', { value: 'trait:add_drop' }, 'ドロップ率の高い順')]) };
  const Controls = { __name: flex ? 'FlexArtifactListControls' : 'ItemSortControls', props: ['sortScope', 'storageOrder'], setup: p => () => h(Fragment, [
    h('div', { class: flex ? 'fx-alist-controls' : 'native-controls' }, [h('input', { placeholder: '名前で検索' }),
      mobile ? h('button', { onClick: () => open.value = true }, '並び順・絞り込み') : h('label', ['並び順', h(Sort, { sortScope: p.sortScope })])]),
    mobile && open.value ? h(Teleport, { to: 'body' }, h('div', { role: 'dialog', 'aria-label': '本体の並び順', class: 'native-dialog' }, [
      h('label', ['並び順', h(Sort, { sortScope: p.sortScope })]), h('button', { onClick: () => open.value = false }, '本体を閉じる')])) : null
  ]) };
  const Cell = { __name: flex ? 'FlexItemCell' : 'ItemCell', props: ['item'], setup: p => () => h('button', {
    class: flex ? 'fx-item-cell--artifact' : 'artifact-item-cell', 'data-id': p.item.id, onClick: () => { picked.value = p.item.id;selected.add(p.item.id); }
  }, h('span', { class: flex ? 'fx-item-cell__name' : 'artifact-name' }, p.item.m_items.name_key + ' Lv' + p.item._artifact.level)) };
  const Grid = { __name: 'FlexArtifactGrid', props: ['items', 'pageSize'], setup: p => {
    const count = computed(() => Math.max(1, Math.ceil(p.items.length / p.pageSize)));
    watch(count, n => { if (page.value > n) page.value = n; });
    return () => h('div', { class: 'fx-agrid' }, [h('div', { class: 'grid' }, p.items.slice((page.value - 1) * p.pageSize, page.value * p.pageSize)
      .map(item => h('div', { class: 'fx-agrid__cell', key: item.id }, [h(Cell, { item }), h('span', { class: 'fx-agrid__power' }, '100')]))), h('b', { id: 'grid-pages' }, page.value + ' / ' + count.value)]);
  } };
  const Modal = { __name: 'BaseModal', setup: (_, { slots }) => () => h(Teleport, { to: 'body' }, slots.default()) };
  const Owner = { __name: auction ? flex ? 'FlexMarketAuctionCreate' : 'MarketArtifactAuction' : flex ? 'FlexArtifactStorageDialog' : 'ArtifactStorageModal', setup: () => {
    let unrelated = computed(() => 0);
    for (let i=0;i<260;i++) { const previous=unrelated;unrelated=computed(()=>previous.value+1); }
    const eligible = computed(() => store.getSortedItems('market-auction-create').filter(item => !store.isArtifactKept(item)));
    const deposit = computed(() => store.getSortedItems('artifact-storage-deposit').filter(item => !!item._artifact));
    const serverPage = ref(rows.slice(0, 24)), loaded = computed(() => epoch.value === 1 ? serverPage.value : []);
    const full = () => auction ? eligible.value : deposit.value;
    const totalPages = computed(() => !auction && tab.value === 'withdraw' ? 4 : Math.max(1, Math.ceil(full().length / 12)));
    watch(totalPages, n => { if (page.value > n) page.value = n; });
    const pageItems = computed(() => auction || tab.value === 'deposit' ? full().slice((page.value - 1) * 12, page.value * 12) : loaded.value);
    window.fixture = { unchanged: () => JSON.stringify(rows) === original, state: () => ({ picked: picked.value, selected: [...selected], transfers, page: page.value }),
      next: () => { page.value++;if (tab.value === 'withdraw') serverPage.value = rows.slice(24, 48); }, empty: () => { epoch.value = 0; } };
    return () => h(Modal, null, { default: () => h('section', { class: flex ? auction ? 'fx-auction-create' : 'fx-stor' : 'modal-content' }, [
      h('h2', auction ? 'オークションへ出品' : 'アーティファクト保管庫'), !auction ? h('nav', ['deposit', 'withdraw'].map(key => h('button', { onClick: () => { tab.value = key;page.value = 1;sort.value = 'recent'; } }, key === 'deposit' ? '預ける' : '引き出す'))) : null,
      h(Controls, { sortScope: scope.value, storageOrder: tab.value === 'withdraw' ? sort.value : undefined }),
      flex ? h(Grid, { key: tab.value, items: auction || tab.value === 'deposit' ? full() : loaded.value, pageSize: 12 }) : h('div', { class: 'grid' }, pageItems.value.map(item => h('div', { key: item.id, class: 'relative' }, h(Cell, { item })))),
      h('div', [h('button', { onClick: () => page.value = Math.max(1, page.value - 1) }, '前のページ'), h('span', { id: 'pages' }, page.value + ' / ' + totalPages.value),
        h('button', { onClick: () => fixture.next(), disabled: page.value >= totalPages.value }, '次のページ')]),
      h('button', { onClick: () => { for (const item of full()) selected.add(item.id); } }, '上限まで選ぶ'),
      h('button', { onClick: () => transfers++ }, '確定'),h('span',{hidden:true},String(unrelated.value))]) });
  } };
  const app = createApp({ render: () => h(Owner) });
  app.config.globalProperties.$pinia = { _s: new Map([['userItems', store]]) };app.config.globalProperties.$t = key => key;app.mount('#__nuxt');
}
function html(flex, auction, mobile) {
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#211c30;color:white;font:14px sans-serif;margin:8px}button,input,select{padding:6px;max-width:100%}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}.relative{position:relative}.native-dialog{position:fixed;inset:10px;background:#211c30;z-index:1000}.modal-content,.fx-stor,.fx-auction-create{max-width:800px}button{overflow-wrap:anywhere}</style><div id="__nuxt"></div><script>' + vue + '</script><script>(' + mount.toString() + ')(' + [flex, auction, mobile].join(',') + ')</script>';
}
async function run(engine) {
  const mobile = engine !== 'chromium', executablePath = process.env['AF_TEST_' + engine.toUpperCase()];
  const context = await engines[engine].launchPersistentContext('', { headless: true, executablePath, viewport: { width: mobile ? 390 : 1280, height: 844 }, hasTouch: mobile,
    ...(engine === 'webkit' ? { isMobile: true } : {}), ...(!mobile ? { channel: executablePath ? undefined : 'chromium', args: ['--disable-extensions-except=' + path.join(repo, 'extension'), '--load-extension=' + path.join(repo, 'extension')] } : {}) });
  try {
    await context.addInitScript(() => localStorage.setItem('hakoAf4000:autoUpdate', 'false'));
    if (mobile) await context.addInitScript({ content: fs.readFileSync(path.join(repo, 'dist', engine === 'webkit' ? 'safari/arkhomu-af-lv4000.user.js' : 'arkhomu-af-lv4000.user.js'), 'utf8') });
    const page = context.pages()[0], errors = [], requests = [];page.on('pageerror', e => errors.push(e.message));
    let mode = {};await context.route('**/*', route => { requests.push(route.request().method() + ' ' + route.request().url());return route.request().isNavigationRequest() ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html(mode.flex, mode.auction, mobile) }) : route.abort(); });
    for (const flex of [false, true]) for (const auction of [true, false]) {
      mode = { flex, auction };await page.goto('https://arkhomu.com/' + (auction ? 'market' : 'items') + '?fixture=' + flex);
      const scope = auction ? 'auction-sell' : 'storage-deposit', root = page.locator('[data-ha4-picker="' + scope + '"]');
      await root.getByRole('button', { name: /^拡張フィルター?$/ }).waitFor();
      await page.waitForFunction(() => document.querySelector('[data-ha4-picker-bound]'));
      const forecast = root.getByRole('checkbox', { name: '予測値順', exact: true });await forecast.check();
      if (mobile) await root.getByRole('button', { name: '並び順・絞り込み', exact: true }).click();
      const sort = mobile ? page.getByRole('dialog', { name: '本体の並び順' }).getByRole('combobox', { name: '並び順' }) : root.getByRole('combobox', { name: '並び順' });
      await sort.selectOption('trait:add_drop');if (mobile) await page.getByRole('button', { name: '本体を閉じる' }).click();
      await page.waitForFunction(() => document.querySelector('[data-ha4-picker-card] [data-id]')?.getAttribute('data-id') === 'af-73');
      await forecast.uncheck();await page.waitForFunction(() => document.querySelector('[data-ha4-picker-card] [data-id]')?.getAttribute('data-id') === 'af-74');
      await forecast.check();await page.waitForFunction(() => document.querySelector('[data-ha4-picker-card] [data-id]')?.getAttribute('data-id') === 'af-73');
      await root.getByRole('button', { name: '次のページ', exact: true }).click();
      await root.getByRole('button', { name: /^拡張フィルター?$/ }).click();
      const dialog = page.locator('[data-ha4="filter-popup"]');await dialog.getByPlaceholder('パラメータ・特性を検索').fill('ドロップ');
      await dialog.getByRole('checkbox', { name: /^ドロップ率/ }).check();
      await dialog.locator('input[type="number"]').first().fill('180');
      await dialog.getByRole('button', { name: '閉じる', exact: true }).last().click();
      await page.waitForFunction(() => Number(document.querySelector('#pages').textContent.split('/')[1]) <= 2);
      await root.getByRole('button', { name: '上限まで選ぶ', exact: true }).click();
      assert.deepEqual((await page.evaluate(() => fixture.state())).selected.sort(), ['af-69', 'af-70', 'af-71', 'af-72', 'af-73'], 'The native select-all uses only the filtered candidates');
      assert.equal(await page.evaluate(() => fixture.unchanged()), true);
      if (!auction) {
        await root.getByRole('button', { name: '引き出す', exact: true }).click();
        const withdraw = page.locator('[data-ha4-picker="storage-withdraw"]');await withdraw.getByRole('button', { name: /^拡張フィルター?$/ }).waitFor();
        assert.equal(await page.locator('#pages').textContent(), '1 / 4', 'Keep the native server page count');
        await withdraw.getByRole('button', { name: '次のページ' }).click();assert.equal((await page.evaluate(() => fixture.state())).page, 2);
        await withdraw.getByRole('button', { name: '預ける', exact: true }).click();await root.getByRole('checkbox', { name: '予測値順' }).waitFor();assert.equal(await root.getByRole('checkbox', { name: '予測値順' }).isChecked(), true);
      }
      assert.equal((await page.evaluate(() => fixture.state())).transfers, 0);assert.deepEqual(errors, []);
      console.log(engine + ' ' + (flex ? 'flex' : 'classic') + ' ' + (auction ? 'auction seller' : 'storage') + ': native paging, full candidate forecast/filter, scoped preferences and native actions preserved');
      await page.evaluate(() => { for (const key of Object.keys(localStorage)) if (/artifact-(sort|filter):/.test(key)) localStorage.removeItem(key); });
    }
    assert.equal(requests.some(request => !request.startsWith('GET ') || request.includes('/api/artifacts/storage/list')), false, 'No extra storage API or gameplay writes');
  } catch (error) {
    console.error(await context.pages()[0].evaluate(() => ({ text: document.body.innerText.slice(-4000), cards: [...document.querySelectorAll('[data-ha4-picker-card] [data-id]')].map(el => el.dataset.id) })));
    throw error;
  } finally { await context.close(); }
}
run(process.argv[2] || 'chromium').catch(error => { console.error(error);process.exitCode = 1; });
