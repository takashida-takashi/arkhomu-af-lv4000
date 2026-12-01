const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert/strict");

// Mirrors the live classic/new/flex slot and handler interfaces. No game API is used.
function fixture(options = {}) {
  const state = { prepared: 0, requests: 0, events: 0, final: false, unused: false, trim: false,
    screen: "candidate", painted: [], forgotten: new Set(), selected: new Set(), calls: [], ...options };
  const button = { isConnected: true };
  let queued = false;
  const paint = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; state.painted.push(state.screen); }); } };
  const node = (type, props = {}, children = [], key) => ({ type, props, children, key });
  const action = (label, onClick, disabled = false) => node("button", { onClick, disabled }, label);
  const finish = () => {
    state.calls.push("execute");
    if (state.favorite) { state.screen = "favorite-warning"; paint(); return; }
    if (state.requests) throw Error("Duplicate execution");
    state.requests++; state.screen = "pending"; paint();
  };
  const ctx = { hasEnoughGoldForFusion: true, confirmInheritSelection: finish,
    get newUiTrimPending() { return state.trim; },
    get parentPresetFeedback() { return state.presetWarning ? { skippedCount: 1 } : null; },
    get isInheritSelectionOverLimit() { return !!state.overlimit; },
    get lockedForgetConflictMessage() { return state.locked ? "locked" : ""; },
    get isSavingInheritanceLocks() { return !!state.saving; },
    get inheritanceLockSelectionChanged() { return !!state.lockChanged; }
  };
  const prepare = () => {
    state.calls.push("prepare"); state.prepared++;
    state.trim = !!state.needsTrim; state.screen = state.trim ? "trim" : "selection";
    ctx.isInheritanceMode = true; ctx.selectedCandidateId = state.otherCandidate ? "different" : "child";
    paint();
  };
  const advance = () => {
    state.calls.push("confirm");
    if (state.hasUnused) { state.unused = true; state.screen = "unused"; }
    else { state.final = true; state.screen = "confirmation"; }
    paint();
  };
  const inherited = key => node("div", { class: "bg-background border rounded transition-colors overflow-hidden " +
      (state.selected.has(key) ? "border-secondary bg-secondary/10" : state.selected.size >= 1 && !state.forgotten.size ? "opacity-60" : "border-gray-700") }, [
    node("div", { onClick: () => { state.selected.add(key); } }, [node("span", { class: "font-bold break-words" }, "同名")])
  ], key);
  const automatic = (key, name) => node("div", { class: "bg-emerald-950/30 border rounded overflow-hidden" }, [
    node("input", { type: "checkbox", checked: state.forgotten.has(key), onChange: () => {
      if (state.forgotten.has(key)) state.forgotten.delete(key); else state.forgotten.add(key);
    } }), node("span", { class: "font-bold break-words" }, name)
  ], "auto-" + key);
  const modal = (heading, content, footer) => ({ props: options.layout === "flex" ? { title: heading() } : {}, children: {
    ...(options.layout === "flex" ? {} : { header: () => [node("h3", {}, heading())] }),
    default: content, ...(footer ? { footer } : {})
  } });
  const trimFooter = () => [action("次へ（継承選択）", () => {
    state.calls.push("trim"); state.trim = false; state.screen = "selection"; paint();
  }, !state.needsTrim || state.invalidTrim)];
  const trimModal = modal(() => "永久化スキルを選別", () => [
    node("input", { type: "checkbox", checked: !!state.needsTrim }),
    ...(options.layout === "flex" ? [] : trimFooter())
  ], options.layout === "flex" ? trimFooter : null);
  const selectionModal = modal(() => state.final ? "合成内容の最終確認" : "継承するスキル / パッシブを選択", () => [
    ...(state.final ? [] : [automatic("p:locked", "保持"), automatic("p:unwanted", "不要"), inherited("s:same"), inherited("p:same")]),
    state.final ? action("この内容で合成する", finish, state.overlimit || state.locked || state.saving || state.lockChanged) :
      action("内容を確認 →", advance, state.overlimit || state.locked)
  ]);
  const unusedModal = modal(() => state.warningTitle ?? "継承枠が余っています", () => [action("このまま進む", () => {
    state.calls.push("unused"); state.final = true; state.screen = "confirmation"; paint();
  })]);
  const result = modal(() => "合成中", () => []);
  const trigger = node("button", { onClick: prepare, disabled: !!state.disabled }, "継承"); trigger.el = button;
  const page = { type: { __name: options.layout === "flex" ? "FlexMatingPage" : "mating" }, subTree: node("div", {},
    [trigger, trimModal, result, ...(options.layout === "flex" ? [] : [selectionModal, unusedModal])]) };
  const instance = options.sibling ? { subTree: node("section"), parent: page } : page;
  const event = { preventDefault() { state.events++; }, stopImmediatePropagation() { state.events++; } };
  return { state, ctx: options.layout === "classic" ? undefined : ctx, candidateId: "child", button, event, instance };
}

async function tests() {
  const scope = { queueMicrotask, console }; vm.createContext(scope);
  for (const file of ["feature-names.js", "mating-shortcut.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../extension", file), "utf8"), scope);
  const run = scope.hakoAfMatingShortcut.run;
  for (const layout of ["classic", "new", "flex"]) for (const needsTrim of [false, true]) for (const hasUnused of [false, true]) {
    const f = fixture({ layout, needsTrim, hasUnused, sibling: layout === "flex" });
    assert.equal(run(f), true); assert.equal(f.state.prepared, 1); assert.equal(f.state.requests, 1);
    assert.equal(f.state.events, 2); assert.equal(f.state.screen, "pending");
    await Promise.resolve(); assert.deepEqual(f.state.painted, ["pending"], "Intermediate state must never reach a paint");
    assert.equal(f.state.calls.includes("trim"), needsTrim);
    if (layout !== "classic") assert.deepEqual(f.state.calls, needsTrim ? ["prepare", "trim", "execute"] : ["prepare", "execute"], "Structured native execution needs no confirm-screen handlers");
  }
  for (const layout of ["classic", "new", "flex"]) {
    for (const flag of ["overlimit", "locked", "saving", "lockChanged", "invalidTrim"]) {
      const f = fixture({ layout, [flag]: true, needsTrim: flag === "invalidTrim" });
      run(f); assert.equal(f.state.requests, 0, `${layout}: ${flag} must keep manual controls`);
      assert.match(f.state.screen, /^(selection|trim|confirmation)$/);
    }
    const favorite = fixture({ layout, favorite: true }); run(favorite);
    assert.equal(favorite.state.requests, 0); assert.equal(favorite.state.screen, "favorite-warning", "Native favorite confirmation must remain manual");
    const unsupported = fixture({ layout }); unsupported.instance.subTree.children = [];
    assert.equal(run(unsupported), false); assert.equal(unsupported.state.events, 0);
    const disabled = fixture({ layout, disabled: true }); assert.equal(run(disabled), false); assert.equal(disabled.state.events, 0);
  }
  for (const flag of ["presetWarning", "otherCandidate"]) {
    const f = fixture({ layout: "new", [flag]: true }); run(f); assert.equal(f.state.requests, 0);
  }
  const poor = fixture({ layout: "flex" }); poor.ctx.hasEnoughGoldForFusion = false; run(poor); assert.equal(poor.state.requests, 0);
  const bulk = fixture({ layout: "classic" });
  bulk.bulk = (ctx, legacy) => legacy({ skills: new Set(["同名【パッシブ】"]), locked: new Set(["p:locked"]) });
  run(bulk);
  assert.deepEqual([...bulk.state.forgotten], ["p:unwanted"], "Keep native locked skills while freeing unwanted automatic skills");
  assert.deepEqual([...bulk.state.selected], ["p:same"], "Same-name active/passive skills remain distinct");
  assert.equal(bulk.state.requests, 1);
  eligibility();
  console.log("Mating shortcut: classic/new/flex, optional trim and unused warnings, one-frame result, native guards, favorites, fallback and typed route bulk selection passed.");
}

function eligibility() {
  const listeners = new Map(), calls = [];
  const mother = { user_monster_id: "mother", generation_value: 5000 }, donor = { user_monster_id: "donor", generation_value: 1 };
  const document = { addEventListener(type, listener) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(listener); },
    querySelectorAll: () => [], getElementById: () => ({ __vue_app__: { config: { globalProperties: { $pinia: { _s: new Map([["userMonsters", { monsters: [mother, donor] }]]) } } } } }) };
  class Element { closest(selector) { return selector === "button" ? this : null; } matches() { return false; } getClientRects() { return [1]; } }
  const button = new Element(); button.isConnected = true; button.textContent = "このホムンクルスを継承生成する";
  const scope = { document, window: {}, Element, location: { pathname: "/mating" }, console,
    localStorage: { getItem: () => "on" }, hakoAfMatingShortcut: { run: value => calls.push(value) } };
  vm.createContext(scope);
  for (const file of ["feature-names.js", "training-routes-main.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../extension", file), "utf8"), scope);
  const emit = (type, event) => { for (const listener of listeners.get(type) ?? []) listener(event); };
  const config = (mothers = ["mother"], enabled = true) => emit("hako-af:training-routes", { detail: JSON.stringify({ routes: [], bindings: [], mothers, enabled }) });
  const read = scope.hakoAfTrainingRoutesMain;
  const instance = {}; read.read("mating", instance, {}, { getClientRects: () => [1] }); read.legacyMating(["mother", "donor"]);
  const click = trusted => emit("click", { target: button, isTrusted: trusted });
  config(); click(true); assert.equal(calls.length, 1); assert.equal(calls[0].instance, instance);
  click(false); assert.equal(calls.length, 1, "Synthetic input cannot start the shortcut");
  for (const value of [1000, null]) { donor.generation_value = value; click(true); }
  assert.equal(calls.length, 1, "Unknown or high-generation materials require the ordinary screen");
  donor.generation_value = 1; config(["mother", "donor"]); click(true); assert.equal(calls.length, 1, "Never shortcut two designated mothers");
  config([], true); click(true); config(["mother"], false); click(true); assert.equal(calls.length, 1);
  config(); scope.location.pathname = "/monsters"; click(true); assert.equal(calls.length, 1);
  scope.location.pathname = "/mating"; button.textContent = "このホムンクルスを生み出す"; click(true); assert.equal(calls.length, 1, "Ordinary synthesis is not shortened");
}
module.exports = { fixture };
if (require.main === module) tests().catch(error => { console.error(error); process.exitCode = 1; });
