const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert/strict");
const source = fs.readFileSync(path.join(__dirname, "../extension/extras-main.js"), "utf8");
const code = source.slice(source.indexOf("  const gameUpdateCacheKey"), source.indexOf('  document.addEventListener("hako-af:read-game-build"'));
async function check(files) {
  const requests = [], saved = new Map(), entry = "https://arkhomu.com/_nuxt/entry.js";
  const scope = { URL, AbortSignal, location: { origin: "https://arkhomu.com" }, document: { querySelector: () => ({ src: entry }) },
    localStorage: { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) },
    async fetch(url, options) { requests.push(String(url));assert.equal(new URL(url).origin, "https://arkhomu.com");assert.ok(!String(url).includes("/api/"));return { ok: files[String(url)] != null, text: async () => files[String(url)] }; }
  };
  vm.createContext(scope);vm.runInContext(code, scope);
  const result = await scope.readGameUpdate("build");
  if (result) { const count = requests.length;assert.equal((await scope.readGameUpdate("build")).date, result.date);assert.equal(requests.length, count, "Reuse history for the same build"); }
  return { result, requests };
}
(async () => {
  for (const quote of ['"', "'", "`"]) {
    const q = text => quote + text + quote;
    const old = await check({ "https://arkhomu.com/_nuxt/entry.js": `var n=[{date:${q("2026-12-20-02")},items:[{cat:${q("ui")},text:${q("更新")}}]}],total=309,cats=[${["important", "content", "bugfix", "balance", "ui", "other"].map(q)}];` });
    assert.equal(old.result.count, 309);assert.equal(old.result.date, "2026-12-20-02");
    const files = {
      "https://arkhomu.com/_nuxt/entry.js": `{name:${q("flex-patch-notes")},component:()=>import(${q("./page.js")})}`,
      "https://arkhomu.com/_nuxt/page.js": `const remaining=()=>Math.max(0,2-shown.value);async function load(){let{PATCH_NOTES:notes}=await import(${q("./history.js")});}`,
      "https://arkhomu.com/_nuxt/history.js": `throw Error("Never execute game code");var notes=[{date:${q("2026-12-20-02")},items:[]},{date:${q("2026-12-19-01")},items:[]}];export{notes as PATCH_NOTES};`
    };
    const current = await check(files);assert.equal(current.result.count, 2);assert.equal(current.result.date, "2026-12-20-02");assert.equal(current.requests.length, 3);
    files["https://arkhomu.com/_nuxt/page.js"] = files["https://arkhomu.com/_nuxt/page.js"].replace("0,2-", "0,3-");
    assert.equal((await check(files)).result, undefined, "Do not show a count inconsistent with the full history");
  }
  assert.equal((await check({ "https://arkhomu.com/_nuxt/entry.js": "no history" })).result, undefined);
  console.log("Official update history: inline/lazy modules, three quote styles, full-count validation, cache and no game-code execution passed.");
})().catch(error => { console.error(error);process.exitCode = 1; });
