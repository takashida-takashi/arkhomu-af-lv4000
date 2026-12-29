const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const manifest = require("../../extension/manifest.json");

async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => route.fulfill({ contentType: "text/html", body: '<div id="__nuxt"></div>' }));
    await page.goto(manifest.host_permissions[0].replace("*", "items"));
    await page.evaluate(() => {
      navigator.clipboard.writeText = async text => { window.copied = text; };
    });
    for (const file of manifest.content_scripts.find(entry => entry.js.includes("content.js")).js) {
      if (file === "desktop-update.js") continue;
      await page.addScriptTag({ path: path.resolve(__dirname, "../../extension", file) });
    }
    const sum = page.locator('[data-ha4="detail-sum"]');
    const conversion = "アーティファクト変換率";
    const drop = "ドロップ率";
    for (const flex of [false, true]) {
      const tag = flex ? "dt" : "span", value = flex ? "dd" : "span";
      const row = (label, stars, rate) =>
        `<div><${tag}>${label}<span>${stars}</span></${tag}><${value}>+${rate}%</${value}></div>`;
      const hero = `<div class="${flex ? "fx-item__hero--artifact" : "artifact-detail-shell"}"><span class="artifact-name">AF Lv4500</span></div>`;
      const rows = row("会心威力", "★3.9", "411.43") + row(conversion, "★4.9", "410.09") + row(drop, "★5.2", "345.62");
      const section = flex ? `<section class="fx-item__section"><h4>特性</h4><dl>${rows}</dl></section>`
        : `<div class="item-detail-section"><h3>特性</h3><div>${rows}</div></div>`;
      await page.locator("#__nuxt").evaluate((root, html) => { root.innerHTML = html; },
        `<div class="${flex ? "fx-item-detail" : "item-detail-panel"}">${hero}${section}</div>`);
      await sum.waitFor({ timeout: 4000 });
      assert.match(await sum.innerText(), /：755\.71%$/);
      await page.locator(".artifact-name").evaluate(el => { el.textContent = "AF Lv4000"; });
      await page.locator('[data-ha4="copy-forecast"]').click({ timeout: 4000 });
      const copied = await page.evaluate(() => window.copied);
      assert.match(copied, /アーティファクト変換率\+[\d.]+%★★★★ /);
      assert.match(copied, /ドロップ率\+[\d.]+%★★★★★$/);
      await page.locator(".artifact-name").evaluate(el => { el.textContent = "AF Lv4500"; });
      await page.locator("h3 + div, h4 + dl").evaluate((el, html) => { el.innerHTML = html; }, row(drop, "★★★★★", "345.62"));
      await page.waitForFunction(() => document.querySelector('[data-ha4="detail-sum"]')?.textContent.endsWith("：345.62%"), null, { timeout: 4000 });
      await page.locator("#__nuxt").evaluate(root => root.replaceChildren());
    }
    assert.deepEqual(errors, []);
    console.log("Classic and flex AF detail sums, decimal stars, forecast copy and switching passed.");
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
