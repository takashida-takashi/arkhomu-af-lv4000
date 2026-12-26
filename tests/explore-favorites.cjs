const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const tasks = new Map();let sequence = 0;
const scope = { performance: { now: () => 0 }, setTimeout: callback => { tasks.set(++sequence, callback);return sequence; }, clearTimeout: id => tasks.delete(id) };
vm.createContext(scope);vm.runInContext(fs.readFileSync(path.join(__dirname, "../extension/explore-favorites.js"), "utf8"), scope);
const tick = () => { const [id, callback] = tasks.entries().next().value ?? [];if (callback) { tasks.delete(id);callback(); } };
const drain = () => { let count = 0;while (tasks.size && count++ < 1000) tick();assert.equal(tasks.size, 0); };
const af = (id, hit = true) => ({ id, hit, _artifact: { is_favorite: false } });
function fixture(items, extra = []) {
  const calls = [], flags = new Map(), warnings = [];let changed = 0, live = true;
  const store = { getArtifactFavorite: item => flags.get(item.id) ?? item._artifact.is_favorite,
    setArtifactFavoriteLocal(id, value) { calls.push([id, value]);flags.set(id, value); } };
  const context = { source: {}, plan: {}, revision: 0, owner: "owner", store, inputs: [items, extra], enabled: true,
    valid: () => live, matches: item => item.hit };
  const controller = scope.hakoAfExploreFavorites.create(() => changed++, error => warnings.push(error));
  return { controller, context, calls, flags, warnings, get changed() { return changed; }, live(value) { live = value; } };
}
const entries = [af("match"), af("false", false), af("unknown", null), { id: "normal", hit: true },
  af("already"), af("native-override"), { ...af(""), id: "" }];
const basic = fixture(entries, [entries[0], af("boss-first-clear"), af("boss-clear")]);
entries[4]._artifact.is_favorite = true;basic.flags.set("native-override", true);
basic.controller.update(basic.context);drain();
assert.deepEqual(basic.calls, [["match", true], ["boss-first-clear", true], ["boss-clear", true]]);
assert.equal(entries[0]._artifact.is_favorite, true);assert.equal(basic.changed, 1);
basic.controller.update({ ...basic.context });drain();assert.equal(basic.calls.length, 3, "Repeated scans do not register twice");
basic.flags.set("match", false);entries[0]._artifact.is_favorite = false;
basic.controller.update({ ...basic.context, plan: {} });drain();assert.equal(basic.calls.length, 3, "Respect a manual removal in the same result");
basic.controller.update({ ...basic.context, enabled: false });drain();assert.equal(entries[4]._artifact.is_favorite, true, "OFF never removes a favorite");

const batched = fixture(Array.from({ length: 55 }, (_, i) => af("batch-" + i)));
batched.controller.update(batched.context);tick();assert.equal(batched.calls.length, 20, "Work yields between batches");
batched.controller.update({ ...batched.context, enabled: false });drain();assert.equal(batched.calls.length, 20, "OFF cancels queued work");
batched.controller.update(batched.context);drain();assert.equal(batched.calls.length, 55);assert.equal(new Set(batched.calls.map(call => call[0])).size, 55);
batched.context.inputs[0].push(af("late-item"));batched.controller.update({ ...batched.context });drain();assert.equal(batched.calls.at(-1)[0], "late-item");

const stale = fixture([af("old-result")]);stale.controller.update(stale.context);stale.live(false);drain();assert.equal(stale.calls.length, 0);
stale.live(true);stale.controller.update(stale.context);drain();assert.equal(stale.calls.length, 1, "Returning after a cancelled view resumes safely");
for (const override of [{ enabled: false }, { owner: null }, { source: null }, { store: {} }]) {
  const off = fixture([af("disabled")]);off.controller.update({ ...off.context, ...override });drain();assert.deepEqual(off.calls, []);
}
const stopped = fixture([af("cancelled")]);stopped.controller.update(stopped.context);stopped.controller.stop();drain();assert.deepEqual(stopped.calls, []);
const changing = fixture([af("no-hit", false)]);changing.controller.update(changing.context);drain();changing.context.inputs[0][0].hit = true;
changing.controller.update({ ...changing.context, revision: 1 });drain();assert.equal(changing.calls.length, 1, "New forecast revisions are re-evaluated");
const failing = fixture([af("storage-failed"), af("not-attempted")]);
failing.context.store.setArtifactFavoriteLocal = () => { throw Error("storage full"); };
failing.controller.update(failing.context);drain();failing.controller.update({ ...failing.context });drain();assert.equal(failing.warnings.length, 1, "Failures do not create retry storms");
assert.equal(failing.context.inputs[0][0]._artifact.is_favorite, false);
const disposed = fixture([af("disposed"), af("remaining")]);
disposed.context.excluded = new Set(["disposed"]);disposed.controller.update(disposed.context);drain();
assert.deepEqual(disposed.calls, [["remaining", true]], 'Bulk-disposed result cards must not be saved as favorites');
const duringDisposal = fixture([af("later-disposed")]);duringDisposal.controller.update(duringDisposal.context);
duringDisposal.controller.update({ ...duringDisposal.context, excluded: new Set(["later-disposed"]) });drain();
assert.deepEqual(duringDisposal.calls, [], 'A replaced native disposal set invalidates queued work');
const bulk = fixture(Array.from({ length: 10000 }, (_, i) => af('bulk-' + i))), bulkCalls = [];
bulk.context.store.setArtifactFavoritesLocal = (ids, value) => { bulkCalls.push([...ids]);for (const id of ids) bulk.flags.set(id, value); };
bulk.controller.update(bulk.context);tick();assert.equal(bulkCalls.length, 1);assert.equal(bulkCalls[0].length, 100);
bulk.controller.update({ ...bulk.context, enabled: false });drain();assert.equal(bulkCalls.length, 1, 'Bulk work remains cancellable');
bulk.controller.update(bulk.context);drain();assert.equal(bulkCalls.length, 100);assert.equal(bulk.calls.length, 0, 'The native inventory is updated once per batch, never per item');
assert.equal(new Set(bulkCalls.flat()).size, 10000);assert.ok(bulk.context.inputs[0].every(item => item._artifact.is_favorite));
const rejected = fixture([af('no-bulk-retry')]);let bulkFailures = 0;
rejected.context.store.setArtifactFavoritesLocal = () => { bulkFailures++;throw Error('unavailable'); };
rejected.controller.update(rejected.context);drain();rejected.controller.update({ ...rejected.context });drain();
assert.equal(bulkFailures, 1);assert.equal(rejected.warnings.length, 1);
console.log("Explore favorites: true matches only, full result and boss rewards, native overrides, deduplication, manual removals, batched cancellation, account/view guards, revisions and bounded failure passed.");
