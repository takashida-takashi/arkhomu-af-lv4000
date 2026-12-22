const assert = require("node:assert/strict");
const { inspect, moduleUrl } = require("../scripts/check-native-compat.cjs");
const source = 'throw Error("never execute");import{x}from"#entry";import{y}from"./helper.js";export{x as value};const a=()=>import(`./detail.js`);const b={__name:`FlexMonsterDetail`};const text="./not-an-import.js";';
const result = inspect(source);
assert.deepEqual(new Set(result.imports), new Set(["#entry", "./helper.js", "./detail.js"]));
assert.deepEqual(result.exports, ["value"]);assert.deepEqual(result.components, ["FlexMonsterDetail"]);
assert.equal(moduleUrl("#entry", "https://arkhomu.com/_nuxt/helper.js", "https://arkhomu.com/_nuxt/entry.js"), "https://arkhomu.com/_nuxt/entry.js");
for (const url of ["https://example.com/_nuxt/file.js", "./file.js?q=1", "./file.js#x", "../api/user.js"]) assert.throws(() => moduleUrl(url, "https://arkhomu.com/_nuxt/entry.js"), /Unexpected/);
console.log("Native audit: static imports/exports/components, no guessed dependencies, no execution and same-origin module limits passed.");
