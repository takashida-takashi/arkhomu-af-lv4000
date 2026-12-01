const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert/strict");
class CustomEvent extends Event { constructor(type, options) { super(type); this.detail = options?.detail; } }
const source = file => fs.readFileSync(path.join(__dirname, "../extension", file), "utf8");
const core = { buildId: "current", monsters: [{ id: "fox" }], skills: [{ id: "a" }], passives: [{ id: "p" }],
  "skill-categories": { labels: { explorer: "探索" } }, "skill-tags": { labels: { fire: "炎" } } };

function context(options = {}) {
  let now = 100_000, open = options.closed !== true, anchor = false, route = options.route ?? "/", nativePanel;
  const calls = [], statuses = [], stores = new Map(), storage = new Map();
  const profile = { $config: { public: { buildId: "current" } }, $pinia: { _s: stores } };
  const button = (label, action) => ({ textContent: label, disabled: false, closest: () => null, getClientRects: () => [1], click: action });
  const launch = button("アーティファクト 184,896", () => { calls.push("native-artifacts"); anchor = true; options.onLaunch?.(); });
  const all = button("全件", () => {
    calls.push("native-all");
    stores.get("userItems").isArtifactsLoaded = true;
  });
  nativePanel = { querySelectorAll: () => [all] };
  const root = { __vue_app__: { config: { globalProperties: profile } }, querySelectorAll: () => options.noLaunch ? [] : [launch] };
  const document = new EventTarget();
  document.addEventListener("hako-af:planner-native-status", event => statuses.push(event.detail));
  document.getElementById = () => root;
  document.querySelector = selector => selector.startsWith("dialog") ? open ? {} : null : anchor ? { closest: () => nativePanel } : null;
  const scope = { document, CustomEvent, console, location: { get pathname() { return route; } },
    localStorage: { getItem: key => storage.get(key) ?? null },
    Date: { now: () => now }, setTimeout: callback => setTimeout(() => { now += 400; callback(); }, 0), clearTimeout,
    fetch: () => { throw Error("Extension must not fetch data"); } };
  vm.createContext(scope); vm.runInContext(source("planner-native-main.js"), scope);
  const api = scope.hakoAfPlannerNative;
  if (!options.noRouter) profile.$router = { async push(target) {
    calls.push("navigate:" + target.path); route = target.path;
    stores.set("encyclopediaSettings", { setActiveTab(tab) {
      calls.push("native-tab:" + tab);
      if (options.noData) return;
      for (const [kind, value] of Object.entries(core)) if (kind !== "buildId") {
        const url = { "skill-categories": "/api/skills/categories", "skill-tags": "/api/skills/tags" }[kind] ?? `/api/${kind}/masters`;
        api.observe(url, Promise.resolve(value));
      }
    } });
  } };
  return { api, scope, stores, storage, profile, calls, statuses, close: () => { open = false; }, root };
}

(async () => {
  const warm = context({ closed: true }); warm.storage.set("hakoAf4000:planner-levels:notice", JSON.stringify({ targets: {} }));
  assert.equal(await warm.api.prepareCatalog(() => { throw Error("Already acquired"); }, core), core);
  assert.deepEqual(warm.calls, []);

  const cold = context();
  const read = async () => cold.api.merge(null, "current");
  const results = await Promise.all([cold.api.prepareCatalog(read), cold.api.prepareCatalog(read)]);
  for (const result of results) assert.equal(result["skill-tags"].labels.fire, "炎");
  assert.deepEqual(cold.calls, ["navigate:/encyclopedia", "native-tab:skill"], "Concurrent readers share one native view");
  assert.equal(cold.api.merge(null, "different"), null, "No cross-build master reuse");
  const merged = cold.api.merge({ buildId: "old", items: [{ id: "stale" }] }, "current");
  assert.equal(merged.items, undefined, "Do not combine data from different game builds");
  assert.equal(cold.api.merge(merged, "current"), merged, "Unchanged reads preserve catalog identity");
  cold.api.observe("/api/user/private", Promise.resolve([{ id: "private" }]));
  await Promise.resolve(); assert.equal(Object.keys(cold.api.merge(null, "current")).includes("private"), false);

  const cancelled = context({ noData: true });
  await cancelled.api.prepareCatalog(async () => { cancelled.close(); return null; });
  assert.equal(cancelled.calls.length, 2, "Closing stops data waits without further native operations");
  const missing = context({ noRouter: true }); assert.equal(await missing.api.prepareCatalog(async () => null), undefined);
  assert.deepEqual(missing.calls, []);
  const hanging = context(); hanging.profile.$router.push = () => new Promise(() => {});
  assert.equal(await hanging.api.prepareCatalog(async () => null), undefined, "A stalled native navigation is bounded");

  const artifacts = context({ route: "/encyclopedia" });
  const items = { isArtifactsLoaded: false, fetchArtifacts() { throw Error("Do not call the native store loader directly"); } };
  artifacts.stores.set("userItems", items);
  assert.equal(await artifacts.api.prepareArtifacts(items), true);
  assert.deepEqual(artifacts.calls, ["navigate:/", "native-artifacts", "native-all"]);
  assert.equal(await artifacts.api.prepareArtifacts(items), true);
  assert.equal(artifacts.calls.length, 3, "Reuse a previously acquired full inventory without reopening the UI");
  const stalled = context({ noLaunch: true }); stalled.stores.set("userItems", { isArtifactsLoaded: false });
  assert.equal(await stalled.api.prepareArtifacts(stalled.stores.get("userItems")), false);
  assert.deepEqual(stalled.calls, [], "Unknown UI shapes do not trigger other buttons or loaders");
  assert.match(stalled.statuses.at(-1), /本体のAF画面/);

  // The existing native fetch observer can provide a read-only in-memory fallback when IndexedDB is denied.
  cold.scope.indexedDB = { open() { throw Error("denied"); } };
  vm.runInContext(source("training-sources-main.js"), cold.scope);
  const fallback = await cold.scope.hakoAfTrainingSources.readMasters("current");
  assert.equal(fallback.monsters[0].id, "fox"); assert.equal(fallback.skills[0].id, "a");
  assert.doesNotMatch(source("training-sources-main.js"), /\bfetch\s*\(/, "Master data reads cannot initiate API requests");
  assert.doesNotMatch(source("training-preview-main.js"), /\bstore\.fetchArtifacts\s*\(/);
  assert.doesNotMatch(source("market-snapshot.js"), /\$fetch\s*\(\s*["']\/api\/skill-levels\/notice["']/);
  console.log("Planner native data: acquired-cache reuse, native encyclopedia/AF views, passive master capture, build isolation, concurrency, cancellation, bounded fallback and no direct data API/store calls passed.");
})().catch(error => { console.error(error); process.exitCode = 1; });
