const assert = require("node:assert/strict");
const path = require("node:path");
const engine = process.argv[2] || "chromium";
const extension = path.resolve(__dirname, "../../extension");

async function test() {
  const browser = await require("playwright")[engine].launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    await page.route("**/*", route => route.fulfill({ contentType: "text/html; charset=utf-8", body: '<main id="__nuxt"></main>' }));
    await page.goto(require("../../extension/manifest.json").host_permissions[0].replace("*", "mating"));
    await page.addStyleTag({ path: path.join(extension, "style.css") });
    for (const file of ["feature-names.js", "forecast.js", "artifact-effects.js", "list-rules.js", "extras-main.js", "early-ui.js"]) {
      await page.addScriptTag({ path: path.join(extension, file) });
    }
    await page.evaluate(() => {
      const enabled = key => !window.off?.includes(key);
      const node = (tag, role, label) => {
        const el = document.createElement(tag);
        el.dataset.ha4 = role;
        el.textContent = label || "";
        return el;
      };
      const ui = globalThis.hakoAfEarlyUI;
      const reader = globalThis.hakoAfExtrasMain;
      window.draw = (stage = "RevealGachaStage") => {
        ui.reset();
        const grid = document.querySelector(".rv-grid,.fx-agreveal__grid,.multi-result-grid");
        if (grid) {
          const props = { ...window.outcome, modelValue: true, resultItems: [] };
          const owner = reader.gachaStage(stage, props);
          if (owner?.report) reader.readGachaResult(owner, grid);
        }
        ui.finish(enabled, "/mating", node);
      };
      document.querySelector("main").innerHTML = `
        <div class="transmuter-pc-lg" style="height:680px;width:1280px">
          <div><button>アイテム錬金</button></div>
          <div class="flex-row"><section class="w-4/12"><div class="transmuter-recipe-scroll">レシピ</div></section>
            <section class="w-8/12"><input value="4"></section></div>
          <div class="shrink-0"><div><div><h2>進行中 12/12</h2><button>一括回収</button></div><div class="grid grid-cols-5"></div></div></div>
        </div>
        <div><section></section><section id="parents" style="height:870px;display:flex;flex-direction:column">
          <div class="min-h-[460px] flex-row" style="min-height:460px"><div></div><div><div class="mating-pred-pc"></div></div></div>
          <div class="select-none flex-grow" style="flex-grow:1"><div class="list-scrollbar"></div></div>
        </section><section></section></div>
        <div class="rv-gacha-many"><div class="rv-gacha-many__chips">レア 2</div>
          <div class="rv-gacha-many__scroll"><div class="rv-grid"></div></div>
        </div>`;
      window.outcome = {
        rewards: [{kind:"item",itemId:12,amount:2}, {kind:"artifact"}, {kind:"item",itemId:12,amount:15},
          {kind:"gold",amount:3000}, {kind:"gold",amount:5000}, {kind:"item",itemId:12,amount:2,customTraits:[{}]}],
        resultLabels: ["ガラス ×2", "砂の指輪 Lv3500", "ガラス ×15", "3,000 Gold", "5,000 Gold", "ガラス（特性付き） ×2"]
      };
      for (const label of outcome.resultLabels) {
        const card = document.createElement("button");
        card.className = "rv-card rv-card--revealed";
        card.textContent = label;
        card.onclick = () => { window.opened = label; };
        document.querySelector(".rv-grid").append(card);
      }
      draw("RevealTicketStage");
    });
    const bar = page.locator('[data-ha4="gacha-report"]');
    assert.equal(await bar.count(), 0, "Ticket draws are excluded");
    const display = () => page.locator(".transmuter-pc-lg").evaluate(el => getComputedStyle(el).display);
    const parentHeight = () => page.locator("#parents > :first-child").evaluate(el => el.offsetHeight);
    assert.equal(await display(), "grid");
    assert.ok(await parentHeight() < 400);
    await page.setViewportSize({ width: 390, height: 820 });
    assert.equal(await display(), "block");
    assert.equal(await parentHeight(), 460);
    await page.setViewportSize({ width: 1440, height: 860 });
    await page.evaluate(() => {
      document.querySelector(".transmuter-pc-lg").append(document.createElement("aside"));
      document.querySelector("#parents").firstElementChild.classList.remove("min-h-[460px]");
      draw();
    });
    assert.equal(await page.locator("[data-ha4-room]").count(), 0, "Official layout change removes both overrides");
    assert.equal(await page.locator("input").inputValue(), "4");
    await bar.locator("summary").click();
    const totals = await bar.innerText();
    assert.match(totals, /ガラス\s*×17/);
    assert.match(totals, /8,000G/);
    assert.match(totals, /ガラス（特性付き）\s*×2/);
    await bar.getByRole("button", { name: "AF 1" }).click();
    assert.equal(await page.locator(".rv-card:visible").count(), 1);
    await page.locator(".rv-card:visible").click();
    assert.equal(await page.evaluate(() => window.opened), "砂の指輪 Lv3500");
    await page.evaluate(() => {
      draw();
      const tabs = document.createElement("button");
      tabs.textContent = "種類別";
      document.querySelector(".rv-gacha-many").prepend(tabs);
      draw();
    });
    assert.equal(await bar.getByRole("button").count(), 0);
    assert.equal(await page.locator(".rv-card:visible").count(), 6);
    assert.equal(await bar.locator("summary").count(), 1);
    await page.evaluate(() => {
      document.querySelector(".rv-gacha-many").insertAdjacentHTML("afterbegin", "<h3>獲得アイテム集計</h3>");
      draw();
    });
    assert.equal(await bar.count(), 0);
    await page.evaluate(() => {
      document.querySelector(".rv-gacha-many").innerHTML = '<div class="rv-gacha-many__chips"></div><div class="rv-grid rv-grid--mass"></div>';
      const grid = document.querySelector(".rv-grid");
      grid.innerHTML = '<div class="rv-card rv-card--revealed"></div>'.repeat(4);
      draw();
    });
    assert.equal(await bar.locator("summary").count(), 0, "Respect native stacks");
    assert.equal(await bar.getByRole("button", { name: "すべて 4" }).count(), 1);
    for (const [stage, className, html] of [
      ["FlexArtifactGachaReveal", "fx-agreveal__grid", '<li><button class="fx-agreveal__card--revealed"></button></li>'],
      ["ArtifactGachaRevealModal", "multi-result-grid", '<button class="multi-result-card is-revealed"></button>']
    ]) {
      await page.evaluate(([stage, className, html]) => {
        document.querySelector(".rv-gacha-many").innerHTML = '<div class="' + className + '">' + html.repeat(6) + '</div>';
        draw(stage);
        draw(stage);
      }, [stage, className, html]);
      assert.equal(await bar.count(), 1);
      await bar.getByRole("button", { name: "アイテム 3" }).click();
      assert.equal(await page.locator("." + className + " > :visible").count(), 3);
      await page.evaluate(stage => { window.off = ["gachaReport"]; draw(stage); window.off = []; }, stage);
      assert.equal(await page.locator("[data-ha4-result-out]").count(), 0);
      assert.equal(await bar.count(), 0);
    }
    // Exercise the actual Vue reader and content pass, including late native controls.
    const integration = await browser.newPage();
    integration.on("pageerror", err => errors.push(err.message));
    await integration.route("**/*", route => route.fulfill({ contentType: "text/html; charset=utf-8", body: '<div id="__nuxt"></div>' }));
    const manifest = require("../../extension/manifest.json");
    await integration.goto(manifest.host_permissions[0].replace("*", "items"));
    await integration.evaluate(() => {
      const root = document.getElementById("__nuxt");
      root.innerHTML = '<div class="rv-gacha-many"><div class="rv-gacha-many__chips"></div><div class="rv-gacha-many__scroll"><div class="rv-grid"><div class="rv-card rv-card--revealed">AF</div><div class="rv-card rv-card--sealed">?</div></div></div></div>';
      const props = { modelValue: true, rewards: [{kind:"artifact"}, {kind:"item",itemId:4,amount:30}],
        resultItems:[{},{}], resultLabels:["石の指輪 Lv500", "木材 ×30"] };
      const el = root.querySelector(".rv-grid");
      root._vnode = { component: { type:{ __name:"RevealGachaStage" }, props, subTree:{type:"div", el, children:[]} } };
    });
    await integration.addStyleTag({ path: path.join(extension, "style.css") });
    for (const entry of manifest.content_scripts) {
      if (entry.js?.length === 1) continue;
      for (const file of entry.js ?? []) if (file !== "desktop-update.js") {
        await integration.addScriptTag({path:path.join(extension, file)});
      }
    }
    const report = integration.locator('[data-ha4="gacha-report"]');
    assert.equal(await report.count(), 0, "Don't expose unopened rewards");
    await integration.evaluate(() => {
      const el = document.querySelector(".rv-card--sealed");
      el.classList.replace("rv-card--sealed","rv-card--revealed");
      el.textContent = "木材";
    });
    await report.waitFor({timeout:4000});
    await report.getByRole("button", {name:"AF 1"}).click({timeout:4000});
    assert.equal(await integration.locator(".rv-card:visible").count(), 1);
    await integration.evaluate(() => {
      document.querySelector(".rv-gacha-many").insertAdjacentHTML("afterbegin", "<button>種類別</button><h3>獲得内訳</h3>");
    });
    await report.waitFor({state:"detached",timeout:4000});
    assert.equal(await integration.locator(".rv-card:visible").count(), 2);
    assert.deepEqual(errors, []);
    console.log(engine + ": recipe and mating layout guards, AF rewards, native stacks, detail clicks and native takeover passed");
  } finally {
    await browser.close();
  }
}
test().catch(error => { console.error(error); process.exitCode = 1; });
