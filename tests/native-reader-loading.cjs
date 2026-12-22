const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path"), assert = require("node:assert/strict");
const source = fs.readFileSync(path.join(__dirname, "../extension/party-share-main.js"), "utf8");
const readers = source.slice(source.indexOf("  function nativeUrl"), source.indexOf("  function bind("))
  .replaceAll("import(", "mockImport(");

async function check(quote, sharedEntry) {
  const origin = "https://arkhomu.com", entry = origin + "/_nuxt/entry.js", requests = [], imported = [];
  const q = value => quote + value + quote;
  const files = {
    "/_nuxt/entry.js": ["flex-party", "monsters", "skill-level-notice"].map((name, i) =>
      `{name:${q(name)},path:PATH,component:()=>lazy(()=>import(${q("./page" + i + ".js")}))}`).join(","),
    "/_nuxt/page0.js": `import{c as controller}from"./party.js";const {currentPartyKey:key}=controller();`,
    "/_nuxt/party.js": `import{l as learned,m as masters}from"${sharedEntry ? "#entry" : "./helpers.js"}";const {getActiveSkills:a}=learned(),{getActiveSkill:b}=masters();`,
    "/_nuxt/page1.js": `const detail=()=>import(${q("./detail.js")});`,
    "/_nuxt/detail.js": `import{c as controller}from"./monster.js";const local=controller(props),{effectiveTrainingBonus:bonus}=local;`,
    "/_nuxt/monster.js": `import{t as training}from"${sharedEntry ? "#entry" : "./helpers.js"}";const {deployBonus:b}=training();`,
    "/_nuxt/page2.js": `import{e as effects}from"./effects.js";`,
    "/_nuxt/effects.js": `import{f as formatter}from"${sharedEntry ? "#entry" : "./helpers.js"}";const {formatPassiveSkillEffects:format}=formatter();`
  };
  const helpers = {l: () => "learned", m: () => "masters", t: () => "training", f: () => "formatter"};
  const context = {URL, AbortController, setTimeout, clearTimeout, location:{origin, href:origin + "/monsters"},
    document:{querySelectorAll: () => [{src:entry}], querySelector: () => ({textContent:JSON.stringify({imports:{"#entry":"/_nuxt/entry.js"}})})},
    async fetch(url, options) { const key = new URL(url).pathname;requests.push(key);assert.ok(key in files, "Only known native modules are requested");assert.equal(options.credentials, "omit");return {ok:true,text:async () => files[key]}; },
    async mockImport(url) { imported.push(url);return helpers; }
  };
  vm.createContext(context);vm.runInContext(readers, context);
  const tools = await context.loadReaders();assert.equal(tools.learned(), "learned");assert.equal(tools.masters(), "masters");
  assert.equal((await context.readTrainingFactory())(), "training");assert.equal((await context.loadEffectReaders())(), "formatter");
  assert.ok(imported.every(url => url === origin + "/_nuxt/" + (sharedEntry ? "entry.js" : "helpers.js")));
  assert.equal(requests.some(url => url.startsWith("/api/")), false);
  for (const value of ["https://elsewhere.test/_nuxt/entry.js", "#other", "./entry.js?x", "./entry.js#x", "./${entry}.js"]) {
    assert.throws(() => context.nativeUrl(value, entry), /Unexpected/);
  }
  context.document.querySelector = () => ({textContent:'{"imports":{"#entry":"https://elsewhere.test/_nuxt/entry.js"}}'});
  assert.throws(() => context.nativeUrl("#entry", entry), /Unexpected/);
}
(async () => {
  for (const quote of ['"', "'", "`"]) for (const entry of [false, true]) await check(quote, entry);
  console.log("Native readers: old/current route quoting, entry import map, party skills, training, effect formatting and module URL restrictions passed.");
})().catch(error => { console.error(error);process.exitCode = 1; });
