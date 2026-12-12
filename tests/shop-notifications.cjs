const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path"), assert = require("node:assert/strict");
const source = fs.readFileSync(path.join(__dirname, "../extension/extras-main.js"), "utf8"), records = [];
const start = source.indexOf("  function shopStockMessage"), end = source.indexOf("  const homeObserverNames", start);
const scope = { options: { home: true }, appProperties: () => ({ $pinia: { _s: new Map() } }), accountReports: () => "test",
  nextMidnight: () => Date.now() + 86400000, npcStockCycle: 14400000, dayMs: 86400000, jstOffset: 32400000,
  reportLinks: {}, rememberAlert: (...args) => records.push(args) };
vm.createContext(scope);vm.runInContext(source.slice(start, end), scope);
const chip = (state, text) => ({ getAttribute: () => state, textContent: text });
const card = stock => ({ textContent: stock?.textContent ?? "", matches: () => true,
  querySelector: selector => selector.includes("data-shop-stock") ? stock : null,
  querySelectorAll: () => [] });
let cards = [card(chip("left", "在庫 26")), card(chip("out", "在庫 0")), card(chip("left", "今日あと 3 / 5"))];
const selected = { textContent: "通常ショップ" };
const el = { textContent: "次の入れ替えまで 3:59:52", hasAttribute: () => true, querySelector: () => null,
  querySelectorAll: selector => selector === "button.shadow-inner" ? [selected] : selector === ".shop-cell-nolp" ? cards.map(c => ({ closest: () => c })) :
    selector.startsWith("[role=") ? cards : [] };
const instance = { props: {} };
scope.observeAlertPage("ShopNpcModal", instance, el);
assert.equal(records.at(-1)[1], "npcNormal");assert.match(records.at(-1)[3], /2種類/);
assert.ok(records.at(-1)[7] > Date.now() + 3 * 3600000, "Use the actual new reset label");
cards = cards.map(() => card(chip("out", "今日の上限")));
scope.observeAlertPage("ShopNpcModal", instance, el);assert.equal(records.at(-1)[3], "", "All exhausted rows clear the normal-shop notification");
for (const name of ["GuildShopView", "GuildMemberShopView"]) {
  scope.observeAlertPage(name, instance, el);assert.equal(records.at(-1)[3], "", "Guild stock uses native exhausted markers");
}
cards = [{ querySelector: () => null, querySelectorAll: () => [{ childElementCount: 0, textContent: "のこり 7" }] }];
scope.observeAlertPage("ShopNpcModal", instance, el);assert.match(records.at(-1)[3], /1種類/, "Keep legacy normal shops compatible");
let spans = [{ childElementCount: 0, textContent: "今日あと 2 / 4" }], exhausted = [];
const exchange = { querySelectorAll: selector => selector === "span" ? spans : selector === "li[data-limit]" ? exhausted : [] };
for (const name of ["FlexShopMarkExchange", "ShopMarkExchangeClassic", "FlexShopMedalExchange", "ShopMedalExchangeClassic"]) {
  spans = [{ childElementCount: 0, textContent: "今日あと 2 / 4" }];exhausted = [{}];
  scope.observeAlertPage(name, instance, exchange);assert.match(records.at(-1)[3], /1種/);
  spans = [];exhausted = [{}, {}];scope.observeAlertPage(name, instance, exchange);
  assert.equal(records.at(-1)[3], "", name + " clears once every limited row is exhausted");
  const count = records.length;spans = [];exhausted = [];
  scope.observeAlertPage(name, instance, exchange);assert.equal(records.length, count, "An unloaded exchange is not treated as completed");
}
console.log("Shop notifications: new/legacy NPC stock, rotation labels, zero stock, guild cart markers and classic/Flex medal/mark exhaustion passed.");
