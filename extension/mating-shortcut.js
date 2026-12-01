(() => {
  "use strict";

  // Read the game's live slots without mounting any intermediate screen. Slot functions
  // retain their native Vue rendering context and recalculate disabled states on each read.
  function* nodes(root) {
    const pending = Array.isArray(root) ? [...root].reverse() : [root];
    while (pending.length) {
      const node = pending.pop();
      if (!node || typeof node !== "object") continue;
      yield node;
      if (Array.isArray(node.children)) pending.push(...[...node.children].reverse());
      else if (node.component?.subTree) pending.push(node.component.subTree);
    }
  }

  const text = node => typeof node === "string" ? node : Array.isArray(node) ? node.map(text).join("") :
    typeof node?.children === "string" ? node.children : Array.isArray(node?.children) ? text(node.children) :
      typeof node?.children?.default === "function" ? text(node.children.default()) : "";
  const callable = handler => typeof handler === "function" || Array.isArray(handler) && handler.length > 0 && handler.every(item => typeof item === "function");
  const invoke = (handler, event) => {
    for (const callback of Array.isArray(handler) ? handler : [handler]) {
      const result = callback(event);
      if (result?.catch) result.catch(error => console.warn("[はこホム拡張] 継承処理", error));
    }
  };

  function read(instance, button) {
    const modals = [], seen = new Set();
    let prepare;
    for (let owner = instance, depth = 0; owner && depth < 12; owner = owner.parent, depth++) {
      if (owner.isUnmounted) break;
      for (const node of nodes(owner.subTree)) {
        if (!prepare && (node.el ?? node.component?.subTree?.el) === button && callable(node.props?.onClick) && !node.props.disabled) prepare = node.props.onClick;
        if (seen.has(node) || typeof node.children?.default !== "function" ||
            typeof node.children?.header !== "function" && typeof node.props?.title !== "string") continue;
        seen.add(node);
        modals.push(node);
      }
      if (["mating", "FlexMatingPage"].includes(owner.type?.__name)) break;
    }
    const modal = heading => modals.find(node => heading.test((typeof node.children.header === "function" ?
      text(node.children.header()) : node.props.title).trim()));
    const contents = heading => {
      const slots = modal(heading)?.children;
      return [slots?.default(), slots?.footer?.()].flat().filter(Boolean);
    };
    const action = (heading, label) => [...nodes(contents(heading))].find(node => callable(node.props?.onClick) &&
      !node.props.disabled && node.props["aria-disabled"] !== "true" && text(node).trim() === label)?.props.onClick;
    const pendingTrim = () => [...nodes(contents(/^永久化スキルを選別$/))].some(node =>
      node.type === "input" && node.props?.type === "checkbox" && node.props.checked);
    return { contents, action, prepare, pendingTrim, supported: !!modal(selection), result: !!modal(/^合成(?:中|成功)$/) };
  }

  const selection = /^(?:継承するスキル \/ パッシブを選択|合成内容の最終確認)$/;
  function legacyBulk(native, scope, identity) {
    const rows = () => [...nodes(native.contents(selection))].filter(node => typeof node.key === "string" &&
      /^(?:auto-)?[sp]:/.test(node.key) && /(?:bg-background|bg-emerald-950\/30)/.test(node.props?.class ?? ""));
    const wanted = row => {
      const label = [...nodes(row)].find(node => /\bfont-bold\b/.test(node.props?.class ?? "") && /\bbreak-words\b/.test(node.props?.class ?? ""));
      const name = text(label).trim();
      return name && !/^[？?]/.test(name) && identity.matches(scope.skills, name, identity.kind(row.key.replace(/^auto-/, "")));
    };
    for (const row of rows().filter(row => row.key.startsWith("auto-"))) {
      const input = [...nodes(row)].find(node => node.type === "input" && node.props?.type === "checkbox");
      const desired = !!wanted(row);
      if (input && !input.props.disabled && (desired || !scope.locked?.has(row.key.slice(5))) &&
          input.props.checked === desired && callable(input.props.onChange)) invoke(input.props.onChange);
    }
    // Refresh after every change: the game's point/slot validators depend on earlier choices.
    for (const key of rows().filter(row => !row.key.startsWith("auto-")).map(row => row.key)) {
      const row = rows().find(row => row.key === key);
      if (!row || !wanted(row) || /(?:opacity-60|\bborder-secondary\b)/.test(row.props.class)) continue;
      const handler = row.children?.find(node => callable(node.props?.onClick))?.props.onClick;
      if (handler) invoke(handler);
    }
  }

  function run({ instance, button, event, ctx, candidateId, bulk }) {
    if (!instance || instance.isUnmounted || !button?.isConnected) return false;
    let native;
    try { native = read(instance, button); } catch { return false; }
    const { prepare } = native;
    if (!(ctx ? native.result && typeof ctx.confirmInheritSelection === "function" : native.supported) || !prepare) return false;
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      invoke(prepare, event);
      if (ctx && (ctx.isSynthesizing || ctx.pendingMatingRequestId || !ctx.isInheritanceMode ||
          candidateId && String(ctx.selectedCandidateId) !== candidateId)) return true;
      const trim = native.action(/^永久化スキルを選別$/, "次へ（継承選択）");
      if (trim && (!ctx || ctx.newUiTrimPending)) invoke(trim);
      if (!ctx && !trim && native.pendingTrim()) return true;
      if (ctx?.newUiTrimPending) return true;
      if (ctx && (ctx.isSavingInheritanceLocks || ctx.inheritanceLockSelectionChanged || ctx.lockedForgetConflictMessage ||
          ctx.parentPresetFeedback?.skippedCount > 0 || ctx.parentPresetFeedback?.capacityOmissions?.length)) return true;
      bulk?.(ctx, scope => legacyBulk(native, scope, globalThis.hakoAfSkillIdentity));
      if (ctx) {
        if (ctx.hasEnoughGoldForFusion !== true || ctx.isInheritSelectionOverLimit || ctx.lockedForgetConflictMessage ||
            ctx.isSavingInheritanceLocks || ctx.inheritanceLockSelectionChanged || ctx.parentPresetFeedback?.capacityOmissions?.length ||
            typeof ctx.confirmInheritSelection !== "function") return true;
        ctx.confirmInheritSelection();
      } else {
        const advance = native.action(selection, "内容を確認 →");
        if (!advance) return true;
        invoke(advance);
        let finish = native.action(selection, "この内容で合成する");
        if (!finish) {
          const unused = native.action(/^(?:継承枠が余っています|継承スキルが引き継がれません)$/, "このまま進む");
          if (unused) invoke(unused);
          finish = native.action(selection, "この内容で合成する");
        }
        if (finish) invoke(finish);
      }
    } catch (error) {
      // Leave the native selection/warning screen usable if the game changes shape.
      console.warn("[はこホム拡張] 継承画面の省略を中断しました", error);
    }
    return true;
  }

  globalThis.hakoAfMatingShortcut = { run };
})();
