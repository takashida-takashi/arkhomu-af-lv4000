const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert/strict");
const html = fs.readFileSync(path.join(__dirname, "../calculator/index.html"), "utf8");
const start = html.indexOf("    function parseText(text) {"), end = html.indexOf("    function forecastMetricText", start);
assert.ok(start > 0 && end > start);
const scope = {};vm.createContext(scope);vm.runInContext(html.slice(start, end), scope);
const head = "【幸運の【裏】能面 Lv4474】パワー1,677\nステータス: 体力+64.51%★ / 魔防+64.51%★ / 速度+148.93%★★★★\n";
const traits = "特性: 運+3902★★ / 命中+117.08%★★★★ / アーティファクト変換率+352.94%★★★★★";
const shared = "\n[AF:12345678-1234-1234-1234-123456789abc]";
const plain = data => JSON.parse(JSON.stringify(data));
for (const ending of ["", shared, shared + "\r\n"]) {
  const parsed = scope.parseText(head + traits + ending);
  assert.equal(parsed.stats.length, 3);assert.equal(parsed.traits.length, 3);
  assert.equal(parsed.traits[2].name, "アーティファクト変換率");assert.equal(parsed.traits[2].value, 352.94);
  assert.equal(parsed.traits[2].stars, 5);assert.equal(parsed.passive, "");
}
const passive = head + traits + "\n付与パッシブ: 天空王の神杖";
assert.deepEqual(plain(scope.parseText(passive + shared)), plain(scope.parseText(passive)), "Share IDs must not contaminate passive names");
assert.equal(scope.parseText(head.trimEnd() + shared).stats.at(-1).name, "速度", "A copy with only parameters preserves its last row");
assert.equal(scope.parseText("【連撃の剣 Lv1000】パワー100\n特性: 追加ヒット数+2回★★" + shared).traits[0].fixed, true);
console.log("Calculator copy: native AF share IDs, no-passive final OP, passive names, parameter-only copies, CRLF and fixed hits passed.");
