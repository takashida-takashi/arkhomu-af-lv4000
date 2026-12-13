const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../extension/gacha-sets.js"), "utf8").replace(/\r\n/g, "\n");
const exposed = source.replace("return {\n      readClassic", "return { setup,\n      readClassic");
assert.notEqual(source, exposed);
for (const layout of ["ArtifactGachaPanel", "FlexArtifactGacha"]) for (const extraArgument of ["", ", !filters.value"]) {
  const scope = { Event, document: { addEventListener() {}, dispatchEvent() {} } };
  vm.createContext(scope);vm.runInContext(exposed, scope);
  let project, triggers = 0, calls = 0, plan = { enabled: true }, favorites = "first";
  const original = [{ id: "raw-first" }, { id: "forecast-first" }], projected = [...original].reverse();
  const candidates = { _value: original, fn: `()=>store.getSortedItems("artifact-gacha"${extraArgument}).filter(item=>!item._artifact.is_equipped)`, dep: { trigger() { triggers++; } } };
  const unrelated = { _value: original, fn: '()=>store.getSortedItems("artifact-enhance", false)', dep: { trigger() {} } };
  const cart = { _value: [], fn: "()=>storage.value?Array.from(stored.value).map(a=>rows.value.get(a)).filter(Boolean):Array.from(picked.value).map(a=>store.getArtifactById(a)).filter(a=>!!a)" };
  const api = scope.hakoAfGachaSets.start({ dependencies: () => [unrelated, candidates, cart],
    readThrough(ref, action) { assert.equal(ref, candidates);project = action;return true; },
    currentPlan: () => plan, favoriteSignature: () => favorites,
    project(items) { assert.equal(items, original);calls++;return { items: projected }; } });
  const state = api.setup({ type: { __name: layout } }, {}, () => 1, layout === "FlexArtifactGacha" ? original : undefined);
  assert.ok(state, `${layout} must bind the native candidates with ${extraArgument || "one argument"}`);
  assert.equal(state.candidates, candidates);if (state.classic) assert.equal(state.cartItems, cart);
  assert.equal(triggers, 1);assert.equal(project(original), projected);assert.equal(project(original), projected);assert.equal(calls, 1);
  favorites = "changed";project(original);assert.equal(calls, 2, "Favorite changes invalidate the cached projection");
  plan = { enabled: false };assert.equal(project(original), original, "Disabling the extension returns the native list");
}
console.log("Gacha native binding: current and legacy signatures, classic and flex, cart recognition, cached projection, favorite changes and native fallback passed.");
