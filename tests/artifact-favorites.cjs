const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const scope = {};vm.createContext(scope);
for (const file of ["forecast.js", "artifact-effects.js", "list-rules.js", "filter-popup.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../extension", file), "utf8"), scope);
const { readSnapshot, optionFor } = scope.hakoAfEffects;
const { dropMetrics, viewRule, metricValue, favoriteSignature } = scope.hakoAfListRules;
const parse = scope.hakoAfFilterPopup.parseSharedPreset;
const exclude = { key: "not_favorite", min: "", max: "", stars: "" };
const make = (favorite, drop = 2) => dropMetrics(readSnapshot({ level: 1000, params: {}, prefix: "真・錬成の",
  traits: [{ key: "add_drop", value: drop }], ...(favorite == null ? {} : { is_favorite: favorite }) }));
const check = (item, children, join = "and", minimum = 2) => viewRule({
  root: { join, minimum, children }, useForecast: true, kept: [], showUnknown: false
}).check(item);
const favorite = make(true), ordinary = make(false), defaultState = make(undefined);
assert.equal(check(favorite, [exclude]).show, false);
for (const item of [ordinary, defaultState]) {
  assert.equal(check(item, [exclude]).show, true);
  assert.equal(metricValue(item, item.metrics.get("not_favorite"), true), 1, "Favorite state is independent of level forecasting");
}
assert.equal(check(dropMetrics(null), [exclude]).result, null, "Missing AF details remain unverified");
assert.equal(check(favorite, []).show, true, "Existing filters do not implicitly exclude favorites");
const drop = { key: "trait:add_drop", min: "200", max: "", stars: "" };
assert.equal(check(favorite, [exclude, drop]).show, false);
assert.equal(check(ordinary, [exclude, drop]).show, true);
assert.equal(check(make(false, 0), [exclude, drop]).show, false);
assert.equal(check(favorite, [exclude, drop], "or").show, true, "OR semantics are preserved");
assert.equal(check(favorite, [exclude, drop], "count", 2).show, false);
assert.equal(check(ordinary, [{ join: "or", children: [drop, { key: "variant:goku" }] }, exclude]).show, true);
const input = { format: "hako-af-filter", version: 2, name: "お気に入り以外", sortKey: "not_favorite", root: {
  join: "and", children: [exclude, drop], sectionPage: "素材候補"
} };
const restored = parse(JSON.stringify(input));
assert.equal(restored.sortKey, "", "A boolean exclusion is not a numeric sort");
assert.equal(restored.root.sectionPage, "素材候補");
assert.equal(check(favorite, restored.root.children).show, false);
assert.equal(check(ordinary, restored.root.children).show, true);
assert.equal(optionFor("not_favorite").label, "お気に入りを除外");
assert.equal(optionFor("not_favorite").kind, "flag");assert.equal(optionFor("not_favorite").sortable, false);
assert.throws(() => parse(JSON.stringify({ ...input, root: { join: "and", children: [{ ...exclude, absent: true }] } })));
const old = { ...input, version: 1, root: { join: "and", children: [drop] } };
assert.equal(parse(JSON.stringify(old)).root.children[0].min, "200");
const live = [{ id: "one", _artifact: { is_favorite: false } }];
const before = favoriteSignature(live, input.root);live[0]._artifact.is_favorite = true;
assert.notEqual(favoriteSignature(live, input.root), before, "In-place favorite updates invalidate projections");
assert.equal(favoriteSignature(null, old.root), undefined, "Other filters do not scan favorite state");
console.log("AF favorite exclusion: native favorite states, forecasts, unknown data, nested AND/OR/count, saved/shared presets and legacy conditions passed.");
