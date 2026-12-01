(() => {
  "use strict";
  if (globalThis.hakoAfFrameContext?.active === false) return;
  const clean = text => typeof text === "string" ? text.normalize("NFKC").trim().slice(0, 48) : "";
  function createStore(saved) {
    let categories = [], selected = "";
    const assignments = new Map();
    function load(value = {}) {
      value ??= {};
      categories = [];assignments.clear();
      const source = Array.isArray(value.guildTags) ? value.guildTags : [
        { id: "clover", name: "クローバーを使う" }, { id: "no-clover", name: "クローバーを使わない" }
      ];
      for (const tag of source.slice(0, 100)) if (typeof tag?.id === "string" && /^[\w-]{1,80}$/.test(tag.id) &&
        tag.id !== "untagged" && clean(tag.name) && !categories.some(row => row.id === tag.id || row.name === clean(tag.name))) {
        categories.push({ id: tag.id, name: clean(tag.name) });
      }
      for (const entry of Array.isArray(value.guildTagAssignments) ? value.guildTagAssignments.slice(0, 2000) : []) {
        if (!Array.isArray(entry) || typeof entry[0] !== "string" || !entry[0] || entry[0].length > 200 || !Array.isArray(entry[1])) continue;
        const ids = [...new Set(entry[1])].filter(id => categories.some(tag => tag.id === id));
        if (ids.length) assignments.set(entry[0], ids);
      }
      selected = value.guildTagSelected === "untagged" || categories.some(tag => tag.id === value.guildTagSelected) ? value.guildTagSelected : "";
    }
    load(saved);
    return { assignments, load, get categories() { return categories; }, get selected() { return selected; },
      select(id) { selected = id === "untagged" || categories.some(tag => tag.id === id) ? id : ""; },
      matches(id) { const tags = assignments.get(id) ?? [];return !selected || (selected === "untagged" ? !tags.length : tags.includes(selected)); },
      set(id, tag, checked) {
        if (typeof id !== "string" || !id || id.length > 200 || !categories.some(row => row.id === tag) ||
          assignments.size >= 2000 && !assignments.has(id)) return false;
        const next = new Set(assignments.get(id));if (checked) next.add(tag);else next.delete(tag);
        if (next.size) assignments.set(id, [...next]);else assignments.delete(id);return true;
      },
      add(name) {
        name = clean(name);if (!name || categories.length >= 100 || categories.some(tag => tag.name === name)) return false;
        categories.push({ id: "tag-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9), name });return true;
      },
      rename(id, name) {
        name = clean(name);const tag = categories.find(row => row.id === id);
        if (!tag || !name || categories.some(row => row.id !== id && row.name === name)) return false;
        tag.name = name;return true;
      },
      remove(id) {
        categories = categories.filter(tag => tag.id !== id);
        for (const [key, ids] of assignments) { const next = ids.filter(tag => tag !== id);if (next.length) assignments.set(key, next);else assignments.delete(key); }
        if (selected === id) selected = "";
      },
      serialize: () => ({ guildTags: categories, guildTagAssignments: [...assignments], guildTagSelected: selected })
    };
  }
  function controls(store, changed) {
    const bars = new Map(), headings = new Map();
    let dialog;
    const el = (tag, kind, text) => { const node = document.createElement(tag);if (kind) node.dataset.ha4 = kind;if (text) node.textContent = text;return node; };
    const button = (text, action) => { const node = el("button", "guild-tag-action", text);node.type = "button";node.addEventListener("click", event => { event.preventDefault();event.stopPropagation();action(); });return node; };
    function open(title) {
      dialog?.close();dialog = el("dialog", "guild-tag-dialog");dialog.setAttribute("aria-label", title);
      const head = el("header");head.append(el("h2", null, title), button("閉じる", () => dialog?.close()));dialog.append(head);
      const current = dialog;current.addEventListener("close", () => { current.remove();if (dialog === current) dialog = null; });
      document.body.append(dialog);return current;
    }
    function manage() {
      const current = open("ギルダンのタグ管理"), body = el("div", "guild-tag-fields"), status = el("p", "guild-tag-status");status.setAttribute("role", "status");
      const input = el("input");input.placeholder = "新しいタグ名";input.setAttribute("aria-label", "新しいタグ名");input.maxLength = 48;
      const add = () => { if (!store.add(input.value)) { status.textContent = "別のタグ名を入力してください（最大100件）。";return; }input.value = "";status.textContent = "";changed();render(); };
      const form = el("div", "guild-tag-row");form.append(input, button("追加", add));input.addEventListener("keydown", event => { if (event.key === "Enter" && !event.isComposing) { event.preventDefault();add(); } });
      function render() {
        body.replaceChildren(...store.categories.map(tag => {
          const row = el("div", "guild-tag-row"), name = el("input");name.value = tag.name;name.maxLength = 48;name.setAttribute("aria-label", tag.name + "のタグ名");
          row.append(name, button("保存", () => { if (!store.rename(tag.id, name.value)) { status.textContent = "空欄や重複した名前には変更できません。";return; }status.textContent = "保存しました。";changed();render(); }),
            button("削除", () => { if (!confirm(`タグ「${tag.name}」と、そのタグの割り当てを削除しますか？`)) return;store.remove(tag.id);changed();render(); }));return row;
        }));
      }
      current.append(form, body, status);render();current.showModal();input.focus();
    }
    function selectedRow(heading, fallback) {
      const area = heading.closest('[data-base-modal-root],dialog') ?? heading.closest(".fx-dungeon") ?? document.getElementById("__nuxt");
      const selected = area?.querySelector('[data-ha4-guild-filter-row]:has(> button[aria-pressed="true"])');
      let row;try { row = JSON.parse(selected?.getAttribute("data-ha4-guild-filter-row")); } catch { /* Use the last observed selection. */ }
      return row?.id ? row : fallback;
    }
    function toolbar(parent, rows, options) {
      let ui = bars.get(parent);
      if (!ui) {
        const root = el("div", "guild-tags"), tabs = el("div", "guild-tag-tabs");tabs.setAttribute("role", "tablist");tabs.setAttribute("aria-label", "ギルダンのタグ");
        const manageButton = button("タグ管理", manage);root.append(tabs);(options ?? root).append(manageButton);parent.append(root);ui = { root, tabs, buttons: new Map() };bars.set(parent, ui);
        tabs.addEventListener("keydown", event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          const buttons = [...tabs.querySelectorAll("button")], index = buttons.indexOf(document.activeElement);if (index < 0) return;
          event.preventDefault();event.stopPropagation();const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
          buttons[next].click();buttons[next].focus();
        });
      }
      const definitions = [{ id: "", name: "すべて" }, { id: "untagged", name: "未分類" }, ...store.categories], ids = new Set(definitions.map(tag => tag.id));
      for (const [id, node] of ui.buttons) if (!ids.has(id)) { node.remove();ui.buttons.delete(id); }
      const counts = new Map(definitions.map(tag => [tag.id, 0]));
      for (const id of new Set(rows.map(row => row.id))) {
        counts.set("", counts.get("") + 1);const tags = store.assignments.get(id) ?? [];
        for (const tag of tags.length ? tags : ["untagged"]) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
      for (const tag of definitions) {
        let node = ui.buttons.get(tag.id);
        if (!node) { node = button("", () => { store.select(tag.id);changed(); });node.setAttribute("role", "tab");ui.buttons.set(tag.id, node);ui.tabs.append(node); }
        const text = `${tag.name} ${counts.get(tag.id)}件`;if (node.textContent !== text) node.textContent = text;
        node.setAttribute("aria-selected", String(store.selected === tag.id));node.tabIndex = store.selected === tag.id ? 0 : -1;
      }
      if (ui.selected !== store.selected) {
        ui.selected = store.selected;
        const tab = ui.buttons.get(store.selected)?.getBoundingClientRect(), box = ui.tabs.getBoundingClientRect();
        if (tab) ui.tabs.scrollLeft += tab.left < box.left ? tab.left - box.left : tab.right > box.right ? tab.right - box.right : 0;
      }
    }
    function scan(enabled) {
      for (const [parent, ui] of bars) if (!enabled || !parent.isConnected) { ui.root.remove();bars.delete(parent); }
      const active = new Set();
      if (enabled) for (const heading of document.querySelectorAll("[data-ha4-guild-selected]")) {
        if (!heading.getClientRects().length) continue;let row;try { row = JSON.parse(heading.getAttribute("data-ha4-guild-selected")); } catch { continue; }
        if (!row?.id) continue;row = selectedRow(heading, row);active.add(heading);let ui = headings.get(heading);
        if (!ui) {
          const node = el("fieldset", "guild-tag-selected");node.append(el("legend", null, "タグ"));node.setAttribute("aria-label", "選択したギルダンのタグ");
          const fields = el("div", "guild-tag-checkboxes");node.append(fields, button("タグ管理", manage));
          node.addEventListener("click", event => event.stopPropagation());
          heading.after(node);ui = { node, fields, checks: new Map() };headings.set(heading, ui);
        }
        ui.row = row;
        const signature = JSON.stringify(store.categories);
        if (ui.signature !== signature) {
          ui.signature = signature;ui.checks.clear();ui.fields.replaceChildren();
          for (const tag of store.categories) {
            const label = el("label"), input = el("input");input.type = "checkbox";
            input.addEventListener("change", () => {
              const current = selectedRow(heading, ui.row);
              const checked = current.id === ui.row.id ? input.checked : !store.assignments.get(current.id)?.includes(tag.id);
              if (store.set(current.id, tag.id, checked)) { input.checked = checked;changed(); }
            });
            label.append(input, tag.name);ui.fields.append(label);ui.checks.set(tag.id, input);
          }
        }
        for (const [id, input] of ui.checks) input.checked = store.assignments.get(row.id)?.includes(id) ?? false;
      }
      for (const [heading, ui] of headings) if (!active.has(heading)) { ui.node.remove();headings.delete(heading); }
      if (!enabled || !bars.size) dialog?.close();
    }
    return { toolbar, scan };
  }
  globalThis.hakoAfGuildDungeonTags = { createStore, controls };
})();
