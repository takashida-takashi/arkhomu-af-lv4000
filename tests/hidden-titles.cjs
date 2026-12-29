const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert/strict");
const scope = {};vm.createContext(scope);vm.runInContext(fs.readFileSync(path.join(__dirname, "../extension/hidden-titles.js"), "utf8"), scope);
const titles = scope.hakoAfHiddenTitles;
assert.equal(new Set(titles.map(row => row.id)).size, titles.length);
for (const row of titles) { assert.ok(row.label && row.conditionText && row.color && row.theme);assert.equal(row.hidden, true);assert.equal(row.unlocked, false); }
assert.equal(titles.filter(row => row.id.startsWith("abyss_hell_")).length, 7);
assert.ok(titles.filter(row => row.id.startsWith("abyss_hell_")).every(row => row.conditionText.includes("地獄のボス")));
assert.match(titles.find(row => row.id === "slot_king_hit_30000").conditionText, /30,000/);
assert.match(titles.find(row => row.id === "slot_king_true_ending").conditionText, /真エンディング/);
assert.match(titles.find(row => row.id === "slot_scoop_hit_30000").conditionText, /スコップ物語で一撃 30,000 枚/);
assert.match(titles.find(row => row.id === "slot_scoop_ending").conditionText, /スコップ物語でエンディング/);
assert.ok(!titles.some(row => row.id === "hidden_rollback_veteran"));
console.log("Hidden titles: abyss and Homunculus King additions, complete locked descriptions, unique IDs and withdrawn-title exclusion passed.");
