const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const engines = require("playwright");
const project = path.resolve(__dirname, "../.."), origin = "https://arkhomu.com";
const vue = fs.readFileSync(path.join(path.dirname(require.resolve("@vue/runtime-dom/package.json")), "dist/runtime-dom.global.prod.js"), "utf8");
const assets = {
  "/_nuxt/entry.js": 'export const l=()=>({getActiveSkills:m=>m.mockActive,getPassiveSkills:m=>m.mockPassive}),m=()=>({isLoaded:{value:true},getActiveSkill:id=>({id,name_key:id}),getPassiveSkill:id=>({id,name_key:id})}),t=()=>({deployBonus:{value:{params:{hp:10}}}});export const routes=[{name:`flex-party`,component:()=>import(`./party-page.js`)},{name:`monsters`,component:()=>import(`./monsters.js`)}];',
  "/_nuxt/party-page.js": 'import{c as controller}from"./party.js";const {currentPartyKey:key}=controller();',
  "/_nuxt/party.js": 'import{l as learned,m as masters}from"#entry";const {getActiveSkills:a}=learned(),{getActiveSkill:b}=masters();',
  "/_nuxt/monsters.js": 'const detail=()=>import(`./detail.js`);',
  "/_nuxt/detail.js": 'import{c as controller}from"./monster.js";const {effectiveTrainingBonus:b}=controller();',
  "/_nuxt/monster.js": 'import{t as training}from"#entry";const {deployBonus:b}=training();'
};
function fixture(classic) {
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>body{font:14px sans-serif}button,input{margin:4px;padding:6px}article{max-width:600px}
  article.flex-col{display:flex;flex-direction:column;height:340px;gap:12px}
  article.flex-col>header{flex:none}article.flex-col>.custom-scrollbar{height:500px;overflow-y:auto}</style>
  <script type="importmap">{"imports":{"#entry":"/_nuxt/entry.js"}}</script><div id="__nuxt"></div>
  <script>${vue}</script><script>
  const Vue=VueRuntimeDOM,{h,ref,reactive,createApp}=Vue,classic=${classic},mode=ref('pve');
  const member=reactive({user_monster_id:'owned',monster_id:'test',level:100,generation_value:100,m_monsters:{id:'test',rank:3,name_key:'TEST'},mockActive:[{id:'A'}],mockPassive:[{id:'B'}],permanent_skills:[]});
  const Toggle={__name:'SkillReserveToggle',props:['name','reserved'],setup:p=>()=>h('button',{class:'skill-reserve-toggle',role:'switch','aria-checked':p.reserved},p.name)};
  const Editor={__name:'FlexMonsterSkillEditor',props:['groups','api','reserveEnabled','pending'],setup:p=>()=>h('div',{class:'fx-skedit'},p.groups.flatMap(g=>[...g.inUse,...g.reserved].map(item=>h('div',{'data-fx-drag-id':g.type+':'+item.id},h(Toggle,{name:p.api.name(g.type,item),reserved:g.reserved.includes(item)})))))};
  const Detail={__name:classic?'MonsterDetailPanel':'FlexMonsterDetail',props:['monster','maskSkills'],setup:()=>()=>h(Vue.Fragment,[h('article',{class:classic?'detail-pc-fonts flex-col':'fx-mdetail'},[
    h('header',{class:classic?'detail-pc-fonts':'fx-mdetail__head'},h('h2','個体詳細')),h('div',{'data-skill-set-switch':''},['pve','pvp','official'].map(key=>h('button',{'data-skill-set-mode':key,'aria-pressed':mode.value===key,onClick:()=>mode.value=key},key))),
    classic?h('div',{class:'custom-scrollbar'},['A','B'].map((id,index)=>h('section',{class:'w-full'},[h('div',{class:'skill-header'},[h('span',index?'パッシブ':'アクティブ'),h('img',{class:'skill-header-icon',src:'/skill'+index+'.png'})]),h(Toggle,{name:id,reserved:mode.value==='official'?index===1:mode.value==='pvp'?index===0:false})])))
      :h(Editor,{reserveEnabled:true,pending:false,groups:[{type:'active',inUse:mode.value==='pvp'?[]:[{id:'A'}],reserved:mode.value==='pvp'?[{id:'A'}]:[]},{type:'passive',inUse:mode.value==='official'?[]:[{id:'B'}],reserved:mode.value==='official'?[{id:'B'}]:[]}],api:{name:(_,item)=>item.id,canReserve:()=>true}}),h('p','体力 1,234')])])};
  const Slots={__name:classic?'PartyFormationPanel':'FlexPartySlots',props:['party','currentPartyIndex'],setup:()=>()=>h('section',classic?[h('div',{role:'region','aria-label':'パーティ'},h('div',h('button','編成操作')))]:['前衛'])};
  const app=createApp({render:()=>h('main',[h('header',{class:'fx-topbar'},h('button',{class:'fx-topbar__settings'},'設定')),h(Detail,{monster:member,maskSkills:false}),
    classic?h(Slots,{party:[member,null,null,null,null,null],currentPartyIndex:1}):h('section',{class:'fx-party__panel','aria-label':'探索の編成'},[h(Slots,{party:[member,null,null,null,null,null]}),h('div',{class:'fx-party__actions'},h('button','編成操作'))])])});
  app.config.globalProperties.$t=x=>x;app.config.globalProperties.$pinia={_s:new Map([['userMonsters',{monsters:[member]}],['userProfile',{isLoaded:true,profile:{id:'owner'}}]])};app.mount('#__nuxt');window.original=JSON.stringify(member);window.unchanged=()=>JSON.stringify(member)===window.original;
  </script><script type="module" src="/_nuxt/entry.js"></script>`;
}
async function run(name) {
  assert.ok(["chromium", "firefox", "webkit"].includes(name));
  const mobile = name !== "chromium", executablePath = process.env["AF_TEST_" + name.toUpperCase()];
  const context = await engines[name].launchPersistentContext("", { headless: true, executablePath,
    viewport: { width: mobile ? 390 : 1280, height: 844 }, hasTouch: mobile, ...(name === "webkit" ? { isMobile: true } : {}),
    ...(!mobile ? { channel: executablePath ? undefined : "chromium", args: ["--disable-extensions-except=" + path.join(project, "extension"), "--load-extension=" + path.join(project, "extension")] } : {}) });
  try {
    await context.addInitScript(() => { localStorage.setItem("hakoAf4000:autoUpdate", "false");const write = navigator.clipboard.writeText.bind(navigator.clipboard);navigator.clipboard.writeText = async text => { await write(text);window.testCopiedText = text; }; });
    if (mobile) await context.addInitScript({ content: 'window.GM={getValue:async(k,f)=>f,setValue:async()=>{}};\n' +
      fs.readFileSync(path.join(project, "dist", name === "webkit" ? "safari/arkhomu-af-lv4000.user.js" : "arkhomu-af-lv4000.user.js"), "utf8") });
    if (!mobile) await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
    const requests = [], errors = [], page = context.pages()[0];page.setDefaultTimeout(12_000);page.on("pageerror", error => errors.push(error.message));
    await context.route("**/*", route => { const request = route.request(), url = new URL(request.url());requests.push(request.method() + " " + url.pathname);
      if (url.origin !== origin) return route.abort();
      if (assets[url.pathname]) return route.fulfill({ contentType: "text/javascript", body: assets[url.pathname] });
      if (request.isNavigationRequest()) return route.fulfill({ contentType: "text/html; charset=utf-8", body: fixture(url.searchParams.has("classic")) });
      return route.abort();
    });
    async function copied() { return name === "webkit" ? page.evaluate(() => window.testCopiedText) : page.evaluate(() => navigator.clipboard.readText()); }
    for (const classic of [true, false]) {
      await page.goto(origin + "/monsters" + (classic ? "?classic" : ""));
      const mother = page.getByRole("button", { name: "世代上げ母体に指定", exact: true });
      await mother.waitFor();
      if (classic) {
        const panel = page.locator("article");
        for (const label of ["世代上げ母体に指定", "拡張育成ルートを読み込む", "この個体を共有", "拡張コピー", "この個体をシミュレート"]) {
          const control = panel.getByRole("button", { name: label, exact: true });
          await control.waitFor();
          assert.ok(await control.evaluate(button => {
            const rect = button.getBoundingClientRect(), detail = button.closest("article");
            return rect.top >= detail.querySelector("header").getBoundingClientRect().bottom &&
              rect.bottom <= Math.min(detail.getBoundingClientRect().bottom, detail.querySelector(".custom-scrollbar").getBoundingClientRect().top);
          }), label + " must fit between the header and native tabs");
        }
      }
      await mother.click();
      await page.getByRole("button", { name: "世代上げ母体の指定を解除" }).click();
      await mother.waitFor();
      for (const mode of ["pve", "pvp", "official"]) {
        await page.getByRole("button", { name: mode, exact: true }).click();
        await page.getByLabel("プリセット名", { exact: true }).fill(mode + "保存");
        await page.getByRole("button", { name: "現在の控えを保存", exact: true }).click();
        const layout = (classic ? "classic" : "editor") + (mode === "pve" ? "" : ":" + mode), key = "hakoAf4000:skill-presets:" + JSON.stringify(["owner", "owned", layout]);
        await page.waitForFunction(({ key, mode }) => JSON.parse(localStorage.getItem(key) || "[]").some(row => row.label === mode + "保存"), { key, mode });
      }
      assert.equal(await page.locator('[data-ha4="skill-presets"] [data-ha4-stat-member]').count(), 0, "Copy controls stay outside the extension preset toolbar");
      const modal = page.getByRole("dialog", { name: "拡張編成共有", exact: true });
      for (const label of ["拡張編成共有", "この個体を共有"]) {
        await page.getByRole("button", { name: label, exact: true }).click();
        await modal.getByRole("button", { name: "共有リンクをコピー", exact: true }).click();
        await modal.getByRole("status").filter({ hasText: /共有リンクをコピーしました/ }).waitFor();
        assert.ok((await copied()).startsWith(origin + "/#ha4-party="));
        await modal.getByRole("button", { name: "閉じる", exact: true }).click();
      }
      await page.getByRole("button", { name: "拡張コピー", exact: true }).click();await page.getByRole("button", { name: "拡張コピーしました", exact: true }).waitFor();
      const text = await copied();assert.match(text, /^【はこホム拡張ステータス v1】\r?\n/);
      const data = JSON.parse(text.slice(text.indexOf("\n") + 1));assert.equal(data.format, "hako-stat-v1");assert.equal(data.training.params.hp, 10);
      assert.equal(await page.evaluate(() => window.unchanged()), true, "Copy and presets never alter the native monster record");
      assert.deepEqual(errors, []);console.log(name + (classic ? " classic" : " flex") + ": immediate mode presets, stable header, party/individual links and stat copy passed");
    }
    assert.equal(requests.some(request => request.startsWith("POST ") || request.includes("/api/")), false, "Only isolated fixtures are requested");
  } finally { await context.close(); }
}
run(process.argv[2] ?? "chromium").catch(error => { console.error(error);process.exitCode = 1; });
