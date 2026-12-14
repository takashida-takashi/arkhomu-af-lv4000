const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../extension/content.js"), "utf8");
let writes = 0, attributes = 0, queries = 0, scans = 0, saved = 0, stopped = 0;
class Select {
  constructor() { this.dataset = new Proxy({ ha4NativeSort: "inventory" }, { set(target, key, value) { attributes++;target[key] = value;return true; } });this.current = "ha4_rate_sum";this.firstElementChild = {}; }
  get value() { return this.current; }
  set value(value) { writes++;this.current = value; }
  querySelector() { queries++;return this.firstElementChild; }
  closest() { return null; }
}
const select = new Select(), editing = new WeakSet(), restored = new WeakMap([[select, "inventory"]]), choices = new Map([["inventory", { key: "ha4_rate_sum" }]]);
const scope = { HTMLSelectElement: Select, nativeSortEditing: editing, restoredNativeSorts: restored, nativeChoices: choices,
  NATIVE_SUM: "ha4_rate_sum", OP_STAR: "op_star:", starSortOptions: [], SCOPES: new Set(["inventory"]),
  sentStarSorts: new Map(), nativeMetric: key => ({ key }), extensionSort: key => key === "ha4_rate_sum" || key?.startsWith("op_star:"),
  modes: new Map([["inventory", { sortKey: "power" }]]), saveNativePreferences: () => saved++, requestScan: () => scans++,
  document: { dispatchEvent() { throw Error("Unchanged scans must not dispatch sort events"); } } };
vm.createContext(scope);
vm.runInContext(source.slice(source.indexOf("  function nativeSortSelect("), source.indexOf("  function setGridPlan(")) +
  source.slice(source.indexOf("  function finishNativeSortInteraction("), source.indexOf('  for (const name of ["pointerdown"')) +
  source.slice(source.indexOf("  function nativeSortChanged("), source.indexOf('  document.addEventListener("input", nativeSortChanged')) +
  "globalThis.api = {nativeSortSelect, configureNativeSort, configureNativeForecast, nativeSortChanged, finishNativeSortInteraction};", scope);
for (let i = 0; i < 20; i++) scope.api.configureNativeSort(select, "inventory", {});
assert.equal(writes, 0, "Repeated scans must not assign the same select value");assert.equal(attributes, 0, "Repeated scans must not rewrite select attributes");
editing.add(select);select.current = "stat_spd";const before = queries;
for (let i = 0; i < 20; i++) scope.api.configureNativeSort(select, "inventory", {});
assert.equal(queries, before, "An active picker keeps its option tree untouched");assert.equal(select.value, "stat_spd", "Do not overwrite a pending user selection");
const event = type => ({ type, target: select, stopImmediatePropagation() { stopped++; } });
scope.api.nativeSortChanged(event("input"));assert.equal(editing.has(select), true);
scope.api.nativeSortChanged(event("change"));assert.equal(editing.has(select), false);assert.equal(choices.get("inventory").key, "stat_spd");
scope.api.configureNativeSort(select, "inventory", {});assert.equal(select.value, "stat_spd");assert.equal(writes, 0);assert.equal(saved, 1);assert.equal(scans, 1);
select.current = "ha4_rate_sum";editing.add(select);scope.api.nativeSortChanged(event("change"));assert.equal(stopped, 1);assert.equal(editing.has(select), false);
select.current = "power";scope.api.configureNativeSort(select, "inventory", {});assert.equal(select.value, "ha4_rate_sum");assert.equal(writes, 1, "Restore an actually changed extension sort once after commit");
scope.api.configureNativeSort(select, "inventory", {});assert.equal(writes, 1);
editing.add(select);scope.api.finishNativeSortInteraction(event("focusout"));assert.equal(editing.has(select), false);
scope.nativeText = el => el?.textContent ?? "";
const modern = { querySelector: key => key === 'select[aria-label="並び順"]' ? select : null };
assert.equal(scope.api.nativeSortSelect(modern), select, "The current standalone native sort must be found without a label wrapper");
const auto = { closest: () => ({ textContent: "自動セット" }) }, legacy = { closest: () => ({ textContent: "並び順" }) };
assert.equal(scope.api.nativeSortSelect({ querySelector: () => null, querySelectorAll: () => [auto, legacy] }), legacy, "Legacy labels remain supported without using the auto-set dropdown");
const host = { label: null, querySelectorAll() { return this.label ? [this.label] : []; }, querySelector() { return this.label; } };
const standalone = new Select();standalone.parentElement = host;standalone.after = label => { host.label = label; };
restored.set(standalone, "inventory");
scope.node = () => ({ dataset: {}, append(input) { this.firstElementChild = input; } });
scope.document.createElement = () => ({ addEventListener(type, action) { this[type] = action; } });
scope.getTarget = () => 4500;
scope.isMarketList = () => false;
const state = { nativeForecast: true };scope.api.configureNativeSort(standalone, "inventory", state);
assert.ok(host.label, "Forecast checkbox is inserted after a standalone select");assert.equal(host.label.firstElementChild.checked, true);
host.label.firstElementChild.checked = false;host.label.firstElementChild.change();assert.equal(state.nativeForecast, false, "Standalone checkbox updates and saves the same native-sort preference");
choices.clear();scope.savedNativeChoices = new Map();
const foldedHost = { ...host, label: null }, foldedButton = { tagName: "BUTTON", textContent: "並び順・絞り込み", parentElement: foldedHost,
  after(label) { foldedHost.label = label; } };
const foldedControls = { dataset: { ha4ListScope: "inventory", ha4SortKey: "trait:add_drop" }, querySelector: () => null,
  querySelectorAll: key => key === "button" ? [foldedButton] : [] };
scope.document.querySelector = key => key === 'select[data-ha4-sort-scope="inventory"]' ? standalone : null;
assert.equal(scope.api.nativeSortSelect(foldedControls), standalone, "A teleported native picker is located by its own sort scope");
for (let i = 0; i < 5; i++) scope.api.configureNativeSort(null, "inventory", state, foldedControls);
assert.equal(choices.get("inventory").key, "trait:add_drop", "A folded toolbar reads the native choice even before its picker opens");
assert.ok(foldedHost.label, "Forecast checkbox is visible beside the folded toolbar button");
foldedHost.label.firstElementChild.checked = true;foldedHost.label.firstElementChild.change();assert.equal(state.nativeForecast, true);
choices.clear();scope.savedNativeChoices.set("inventory", "ha4_rate_sum");scope.api.configureNativeSort(null, "inventory", state, foldedControls);
assert.equal(choices.get("inventory").key, "ha4_rate_sum", "A saved extension-only sort survives reload while the picker is still folded");
let removedFolded = 0;
scope.isDisplayed = () => true;
const expandedControls = { ...foldedControls, contains: () => true,
  querySelectorAll: key => key === "button" ? [foldedButton] : key === '[data-ha4-folded-forecast]' ? [{ remove() { removedFolded++; } }] : [] };
scope.api.configureNativeSort(standalone, "inventory", state, expandedControls);
assert.equal(removedFolded, 1, "An expanded inline picker removes the redundant checkbox beside its fold button");
scope.isDisplayed = () => false;scope.api.configureNativeSort(standalone, "inventory", state, expandedControls);
assert.equal(removedFolded, 1, "A hidden inline picker retains its usable folded-toolbar checkbox");
const nestedLabel = { dataset: { scope: "inventory" }, firstElementChild: {} };
let visibleFoldedLabel;
const nestedHost = { querySelectorAll: () => [], querySelector: selector => selector.startsWith(":scope > ") ? null : nestedLabel };
scope.api.configureNativeForecast({ tagName: "BUTTON", parentElement: nestedHost, after(label) { visibleFoldedLabel = label; } }, "inventory", state);
assert.ok(visibleFoldedLabel && visibleFoldedLabel !== nestedLabel, "A folded toolbar must not reuse the checkbox nested inside its hidden detail row");
const readerSource = fs.readFileSync(path.join(__dirname, "../extension/read-af.js"), "utf8"), reader = {};
vm.createContext(reader);vm.runInContext(readerSource.slice(readerSource.indexOf("  function nativeSortKey("), readerSource.indexOf("  function elementRoots(")), reader);
const traitStore = { getSortKey: () => "trait", getArtifactTraitSortKey: scope => scope === "artifact-equip" ? "add_drop" : "add_artifact_rate" };
assert.equal(reader.nativeSortKey(traitStore, "artifact-equip"), "trait:add_drop", "The native trait sort stores its mode and selected trait separately");
assert.equal(reader.nativeSortKey(traitStore, "artifact-enhance"), "trait:add_artifact_rate", "Read the trait for the same scope as the toolbar");
assert.equal(reader.nativeSortKey({ getSortKey: () => "stat_hp" }, "artifact-equip"), "stat_hp");
assert.equal(reader.nativeSortKey({ getSortKey: () => "trait:add_drop" }, "artifact-equip"), "trait:add_drop", "Already encoded legacy keys remain intact");
assert.equal(reader.nativeSortKey(undefined, "artifact-equip"), undefined);
console.log("Native sort stability: no duplicate writes, no mutations during selection, input/change separation, committed-choice precedence, one-time restoration and blur release passed.");
