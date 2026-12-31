(() => {
  "use strict";

  // Only take over the known space-constrained PC layouts. A new pane, a native
  // layout control, or a change to the original size constraints opts out.
  const recipeRoot = ".transmuter-pc-lg";
  const matingRoot = ".mating-pred-pc";
  const grids = ".rv-grid,.multi-result-grid,.fx-agreveal__grid";
  const reports = new Map();
  const pending = new Map();
  const marked = new Map();

  function hasLayoutSwitch(el) {
    return Array.from(el.querySelectorAll("button,select,[role=tab],[role=switch]")).some(control =>
      /3列|三列|横並び|レイアウト|一覧を広|一覧を展開|表示領域|表示件数|一覧の高さ|表示切替|表示切り替え|コンパクト表示/.test(
        [control.title, control.getAttribute("aria-label"), control.textContent].join(" ")));
  }

  function recipeLayout(root) {
    const [tabs, body, jobs] = root.children;
    if (root.children.length !== 3 || root.matches(".transmuter-new-body,.grid,.flex-row") || !tabs.querySelector("button") ||
        !body.matches(".flex-row") || body.matches(".grid") || body.children.length !== 2 ||
        !body.firstElementChild.matches("section.w-4\\/12") || !body.lastElementChild.matches("section.w-8\\/12") ||
        !body.firstElementChild.querySelector(".transmuter-recipe-scroll") ||
        !jobs.matches(".shrink-0") || !jobs.querySelector(":scope > div > .grid.grid-cols-5") ||
        !jobs.querySelector("h2")?.textContent.includes("進行中")) return false;
    return !root.querySelector('[aria-label*="レイアウト"],[aria-label*="表示切替"],[data-layout],.ui-guide-pulse') && !hasLayoutSwitch(tabs);
  }

  function matingLayout(prediction) {
    const section = prediction.closest("section");
    if (!section || section.children.length !== 2 || section.parentElement?.querySelectorAll(":scope > section").length !== 3) return null;
    const [parents, inventory] = section.children;
    if (hasLayoutSwitch(parents) || !parents.contains(prediction) || !parents.classList.contains("min-h-[460px]") ||
        !parents.matches(".flex-row") || !inventory.matches(".select-none.flex-grow") ||
        !inventory.querySelector(".list-scrollbar") || section.querySelector('[aria-label*="一覧の高さ"],[aria-label*="レイアウト"],[aria-expanded][aria-controls*="parent"]')) return null;
    return section;
  }

  function layout(enabled, route) {
    const next = new Map();
    if (enabled("recipeColumns")) {
      for (const root of document.querySelectorAll(recipeRoot)) if (recipeLayout(root)) next.set(root, "recipes");
    }
    if (enabled("matingList") && route === "/mating") {
      for (const prediction of document.querySelectorAll(matingRoot)) {
        const section = matingLayout(prediction);
        if (section) next.set(section, "parents");
      }
    }
    for (const el of marked.keys()) if (!next.has(el)) {
      el.removeAttribute("data-ha4-room");
      marked.delete(el);
    }
    for (const [el, kind] of next) if (el.dataset.ha4Room !== kind) {
      el.dataset.ha4Room = kind;
      marked.set(el, kind);
    }
  }

  const types = new Map([
    ["artifact", "AF"], ["item", "アイテム"], ["resource", "資源"], ["gold", "ゴールド"],
    ["egg", "卵"], ["recipe", "レシピ"], ["permanent_skill", "永久スキル"], ["skin", "スキン"]
  ]);
  const amountText = n => n.toLocaleString("ja-JP", { maximumFractionDigits: 8 });
  function summarize(rows) {
    const groups = new Map();
    rows.forEach(({ kind, label, key, amount, special }, i) => {
      if (!groups.has(kind)) groups.set(kind, { title: types.get(kind) ?? "その他", count: 0, entries: new Map() });
      const group = groups.get(kind);
      group.count++;
      const skill = kind === "permanent_skill";
      const name = kind === "gold" ? "ゴールド" : skill ? label.replace(/・Pt[\d,]+）$/, "）") :
        label.replace(/\s*[×x]\s*[\d,]+$/, "").replace(/\s+Lv[\d,]+$/, "");
      // Distinct rolls retain their individual stats in the native cards.
      const id = special ? i : key ?? name;
      let entry = group.entries.get(id);
      if (!entry) {
        entry = { name, total: 0, unit: kind === "gold" ? "G" : skill ? "Pt" : kind === "artifact" ? "個" : "" };
        group.entries.set(id, entry);
      }
      entry.total += amount;
    });
    return groups;
  }

  function official(root) {
    const actions = root.querySelectorAll('button,select,[role="tab"],[role="group"],[role="tablist"],summary,h2,h3,h4,[aria-label]');
    let filter = !!root.querySelector('[data-reward-filter],[data-result-filter],[class*="__filters"],[class*="__categories"]');
    let totals = !!root.querySelector('[data-reward-summary],[data-result-summary],[class*="__totals"],[class*="__summary"]');
    for (const el of actions) {
      if (el.closest('[data-ha4],.rv-card,.fx-agreveal__card,.multi-result-card,.rv-grid,.multi-result-grid,.fx-agreveal__grid')) continue;
      const label = [el.getAttribute("aria-label"), el.title, el.textContent].filter(Boolean).join(" ").trim();
      if (/(?:種類別|種別|カテゴリ|報酬の種類|種類で絞|結果を絞|結果フィルタ|報酬フィルタ)/.test(label) ||
          el.matches("button,[role=tab]") && /^(AF|アイテム|資源|レシピ|永久スキル)(?:$|[ （(\d])/.test(label)) filter = true;
      if (/集計|獲得内訳|獲得(?:品|アイテム|報酬)(?:の)?(?:合計|一覧|まとめ)|報酬内訳/.test(label)) totals = true;
    }
    return { filter, totals };
  }

  function clearFilter(grid) {
    for (const card of grid.querySelectorAll(":scope > [data-ha4-result-out]")) card.removeAttribute("data-ha4-result-out");
  }

  function mount(grid, rows, kinds, filter, totals, node) {
    const groups = summarize(rows);
    const cards = Array.from(grid.children);
    // Null slots are native headings. Only retain a heading when every card
    // beneath it matches: its original count would be wrong for a partial group.
    const sections = [];
    kinds.forEach((kind, index) => {
      if (kind === null) sections.push({ index, kinds: new Set() });
      else sections.at(-1)?.kinds.add(kind);
    });
    const bar = node("div", "gacha-report");
    bar.addEventListener("click", event => event.stopPropagation());
    const choices = new Map();
    const list = node("div", "reward-list");
    function select(key) {
      for (const [id, button] of choices) button.setAttribute("aria-pressed", String(id === key));
      cards.forEach((card, index) => {
        card.toggleAttribute("data-ha4-result-out", !!key && kinds[index] !== key);
      });
      for (const section of sections) {
        const complete = section.kinds.size === 1 && section.kinds.has(key);
        cards[section.index].toggleAttribute("data-ha4-result-out", !!key && !complete);
      }
      for (const entry of list.children) entry.hidden = !!key && entry.dataset.kind !== key;
      if (grid.parentElement.classList.contains("rv-gacha-many__scroll")) grid.parentElement.scrollTop = 0;
    }
    if (filter && groups.size > 1) {
      const tabs = node("div", "reward-tabs");
      tabs.setAttribute("role", "group");
      tabs.setAttribute("aria-label", "拡張 AFガチャ結果の種類");
      for (const [id, name, count] of [["", "すべて", rows.length], ...Array.from(groups, ([k, g]) => [k, g.title, g.count])]) {
        const button = node("button", "reward-type", name + " " + amountText(count));
        button.type = "button";
        button.setAttribute("aria-pressed", String(!id));
        button.addEventListener("click", () => select(id));
        choices.set(id, button);
        tabs.append(button);
      }
      bar.append(tabs);
    }
    if (totals) {
      const detail = node("details", "reward-totals");
      detail.append(node("summary", "reward-heading", "獲得内訳（" + amountText(rows.length) + "件）"), list);
      for (const [kind, group] of groups) {
        const block = node("section", "reward-group");
        block.dataset.kind = kind;
        block.append(node("strong", "reward-title", group.title + " " + amountText(group.count) + "件"));
        for (const { name, total, unit } of group.entries.values()) {
          const line = node("div", "reward-row");
          line.append(node("span", "reward-name", name), node("b", "reward-count", (unit ? "" : "×") + amountText(total) + unit));
          block.append(line);
        }
        list.append(block);
      }
      bar.append(detail);
    }
    if (!bar.childElementCount) return null;
    // Keep the in-game buttons and their native listeners, order and item references.
    grid.before(bar);
    return bar;
  }

  document.addEventListener("hako-af:gacha-result", event => {
    if (!(event.target instanceof Element) || !event.target.matches(grids) || typeof event.detail !== "string") return;
    pending.set(event.target, event.detail);
  });

  function finish(enabled, route, node) {
    layout(enabled, route);
    for (const [grid, entry] of reports) {
      if (!pending.has(grid) || !enabled("gachaReport")) {
        clearFilter(grid);
        entry.bar.remove();
        reports.delete(grid);
      }
    }
    if (!enabled("gachaReport")) return;
    for (const [grid, detail] of pending) {
      const root = grid.closest('[role="dialog"],.rv-gacha-many,.fx-agreveal__multi') ?? grid.parentElement;
      if (!root || !grid.isConnected) continue;
      const native = official(root);
      const filter = !native.filter;
      const totals = !native.totals;
      const former = reports.get(grid);
      if (former && former.detail === detail && former.bar.parentElement === grid.parentElement &&
          former.filter === filter && former.totals === totals &&
          former.first === grid.firstElementChild && former.last === grid.lastElementChild) continue;
      if (former) {
        clearFilter(grid);
        former.bar.remove();
        reports.delete(grid);
      }
      if (!filter && !totals) continue;
      let rows, kinds;
      try { ({ rows, kinds } = JSON.parse(detail)); } catch { continue; }
      if (!Array.isArray(rows) || !Array.isArray(kinds) || kinds.length !== grid.childElementCount ||
          kinds.some(kind => kind !== null && typeof kind !== "string") ||
          rows.some(row => typeof row?.kind !== "string" || typeof row.label !== "string" || !Number.isFinite(row.amount))) continue;
      const bar = mount(grid, rows, kinds, filter, totals, node);
      if (bar) reports.set(grid, { bar, detail, filter, totals, first: grid.firstElementChild, last: grid.lastElementChild });
    }
  }
  globalThis.hakoAfEarlyUI = { roots: [recipeRoot, matingRoot, grids].join(","), reset: () => pending.clear(), finish };
})();
