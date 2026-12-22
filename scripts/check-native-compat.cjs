const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const { parse } = require("acorn");
const project = path.resolve(__dirname, "..");
const origin = "https://arkhomu.com";
const valueOf = node => node?.type === "Literal" ? node.value : node?.type === "TemplateLiteral" && !node.expressions.length ? node.quasis[0].value.cooked : undefined;
function inspect(source) {
  const result = { imports: [], exports: [], components: [] };
  const pending = [parse(source, { ecmaVersion: "latest", sourceType: "module" })];
  while (pending.length) {
    const node = pending.pop();
    if (["ImportDeclaration", "ExportAllDeclaration", "ExportNamedDeclaration", "ImportExpression"].includes(node.type) && node.source) {
      const name = valueOf(node.source);if (typeof name === "string") result.imports.push(name);
    }
    if (node.type === "ExportNamedDeclaration") {
      for (const item of node.specifiers) result.exports.push(item.exported.name ?? item.exported.value);
      if (node.declaration?.id?.name) result.exports.push(node.declaration.id.name);
      for (const item of node.declaration?.declarations ?? []) if (item.id?.name) result.exports.push(item.id.name);
    }
    if (node.type === "ExportDefaultDeclaration") result.exports.push("default");
    if (node.type === "Property" && (node.key.name ?? node.key.value) === "__name") {
      const name = valueOf(node.value);if (typeof name === "string") result.components.push(name);
    }
    for (const item of Object.values(node)) {
      if (Array.isArray(item)) for (const child of item) { if (child?.type) pending.push(child); }
      else if (item?.type) pending.push(item);
    }
  }
  for (const key of Object.keys(result)) result[key] = [...new Set(result[key])];
  return result;
}
function moduleUrl(file, base, entry) {
  const url = new URL(file === "#entry" ? entry : file, base);
  if (url.origin !== origin || !/^\/_nuxt\/[\w-]+\.js$/.test(url.pathname) || url.search || url.hash) throw Error("Unexpected native module: " + file);
  return url.href;
}
function componentNames() {
  return [...new Set(fs.readdirSync(path.join(project, "extension")).filter(file => file.endsWith(".js")).flatMap(file =>
    [...fs.readFileSync(path.join(project, "extension", file), "utf8").matchAll(/["']((?:Flex)?[A-Z][A-Za-z]+(?:Panel|Modal|Screen|Dialog|Cell|Picker|Detail|Controls|Grid|List|Page|Flow|Editor|Section|Toggle))["']/g)].map(match => match[1])))];
}
async function audit({ cache, store, report = "native-compat-report.json" } = {}) {
  const checked = { checkedAt: new Date().toISOString(), errors: [] }, sources = new Map(), metadata = new Map();
  const fail = message => checked.errors.push(message);
  async function read(url) {
    if (cache) {
      const file = url === origin + "/" ? "home.html" : url.includes("/api/") ? "titles.json" : "native/" + path.basename(new URL(url).pathname);
      return fs.readFileSync(path.join(cache, file), "utf8");
    }
    const saved = store && url.startsWith(origin + "/_nuxt/") ? path.join(store, path.basename(new URL(url).pathname)) : null;
    if (saved && fs.existsSync(saved)) return fs.readFileSync(saved, "utf8");
    // Only the public page, static UI modules and public title definitions. No account or gameplay requests.
    if (url !== origin + "/" && url !== origin + "/api/chat-style/masters?v=2") moduleUrl(url, origin);
    const response = await fetch(url, { credentials: "omit", redirect: "error", signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw Error(`HTTP ${response.status}: ${url}`);
    return response.text();
  }
  try {
    const home = await read(origin + "/"), entryPath = /<script[^>]*type="module"[^>]*src="([^" ]+\.js)"/.exec(home)?.[1];
    const entry = moduleUrl(entryPath, origin), queue = [entry], seen = new Set();checked.entry = entry;
    const map = /<script[^>]*type="importmap"[^>]*>([\s\S]*?)<\/script>/.exec(home)?.[1] ?? "{}";
    const importMap = JSON.parse(map);
    if (importMap.imports?.["#entry"] && moduleUrl(importMap.imports["#entry"], origin) !== entry) fail("The #entry import map no longer matches the entry script");
    async function worker() {
      while (queue.length) {
        const url = queue.shift();if (seen.has(url)) continue;seen.add(url);
        if (seen.size > 1800) throw Error("Native module limit exceeded");
        const source = await read(url), data = inspect(source);sources.set(url, source);metadata.set(url, data);
        if (store && !cache) { fs.mkdirSync(store, { recursive: true });fs.writeFileSync(path.join(store, path.basename(new URL(url).pathname)), source); }
        for (const file of data.imports) if (file === "#entry" || /^\.\/[\w-]+\.js$/.test(file)) queue.push(moduleUrl(file, url, entry));
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
    checked.modules = sources.size;
    const names = new Set([...metadata.values()].flatMap(data => data.components)), expected = componentNames();
    checked.components = { required: expected.length, found: expected.filter(name => names.has(name)).length, missing: expected.filter(name => !names.has(name)) };
    if (checked.components.missing.length) fail("Native UI components missing: " + checked.components.missing.join(", "));
    const native = fs.readFileSync(path.join(project, "extension/party-share-main.js"), "utf8");
    const scope = { URL, AbortController, setTimeout, clearTimeout, location: { origin, href: origin + "/" },
      document: { querySelectorAll: () => [{ src: entry }], querySelector: () => ({ textContent: map }) },
      async fetch(url) { url = String(url);if (!sources.has(url)) throw Error("Reader requested an unknown module: " + url);return { ok: true, text: async () => sources.get(url) }; },
      async inspectImport(url) { return Object.fromEntries((metadata.get(url)?.exports ?? []).map(name => [name, () => ({})])); }
    };
    vm.createContext(scope);
    // Evaluate our readers, never the downloaded game code. Imported exports are inert placeholders.
    vm.runInContext(native.slice(native.indexOf("  function nativeUrl"), native.indexOf("  function bind(")).replaceAll("import(", "inspectImport("), scope);
    checked.readers = {};
    for (const name of ["loadReaders", "readTrainingFactory", "loadEffectReaders"]) try {
      const result = await scope[name]();
      if (name === "loadReaders" ? typeof result?.learned !== "function" || typeof result?.masters !== "function" : typeof result !== "function") throw Error("Required exports not found");
      checked.readers[name] = true;
    } catch (error) { checked.readers[name] = false;fail(name + ": " + error.message); }
    const extra = fs.readFileSync(path.join(project, "extension/extras-main.js"), "utf8");
    scope.AbortSignal = AbortSignal;scope.localStorage = { getItem: () => null, setItem() {} };
    scope.document.querySelector = () => ({ src: entry });
    vm.runInContext(extra.slice(extra.indexOf("  const gameUpdateCacheKey"), extra.indexOf('  document.addEventListener("hako-af:read-game-build"')), scope);
    checked.gameUpdate = await scope.readGameUpdate("audit");
    if (!checked.gameUpdate) fail("Official update history can no longer be read");
    const masters = JSON.parse(await read(origin + "/api/chat-style/masters?v=2"));
    if (!Array.isArray(masters.titles)) throw Error("Invalid public title master");
    vm.runInContext(fs.readFileSync(path.join(project, "extension/hidden-titles.js"), "utf8"), scope);
    const titles = masters.titles.filter(row => row.hidden || row.category === "hidden"), known = scope.hakoAfHiddenTitles;
    checked.titles = { total: masters.titles.length, hidden: titles.length,
      missing: titles.filter(row => !known.some(old => old.id === row.id)).map(row => ({ id: row.id, label: row.label })),
      removed: known.filter(row => !titles.some(now => now.id === row.id)).map(row => row.id),
      renamed: known.filter(row => titles.some(now => now.id === row.id && now.label !== row.label)).map(row => row.id) };
    if (checked.titles.missing.length || checked.titles.removed.length || checked.titles.renamed.length) fail("Hidden title definitions changed");
  } catch (error) { fail(error.message); }
  fs.mkdirSync(path.dirname(path.resolve(report)), { recursive: true });fs.writeFileSync(report, JSON.stringify(checked, null, 2) + "\n");
  return checked;
}
module.exports = { inspect, moduleUrl, componentNames, audit };
if (require.main === module) {
  const arg = name => { const index = process.argv.indexOf(name);return index < 0 ? undefined : process.argv[index + 1]; };
  if (process.argv.includes("--entry-key")) {
    fetch(origin + "/", { credentials: "omit", redirect: "error", signal: AbortSignal.timeout(20_000) }).then(async response => {
      if (!response.ok) throw Error("Entry page unavailable");
      const entry = /<script[^>]*type="module"[^>]*src="([^" ]+\.js)"/.exec(await response.text())?.[1];
      console.log(path.basename(new URL(moduleUrl(entry, origin)).pathname));
    }).catch(error => { console.error(error);process.exitCode = 1; });
  } else audit({ cache: arg("--cache"), store: arg("--store"), report: arg("--report") }).then(result => {
    console.log(JSON.stringify(result, null, 2));process.exitCode = result.errors.length ? 1 : 0;
  }).catch(error => { console.error(error);process.exitCode = 1; });
}
