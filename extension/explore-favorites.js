(() => {
  "use strict";
  if (globalThis.hakoAfFrameContext?.active === false) return;
  function create(changed, warn = error => console.warn("[はこホム拡張] 探索結果のお気に入り登録に失敗しました", error)) {
    const handled = new WeakMap();
    let current, timer;
    function stop() { clearTimeout(timer);timer = undefined;current = undefined; }
    function update(next) {
      if (!next?.enabled || !next.source || typeof next.source !== "object" || !next.owner || !next.valid() ||
          typeof next.store?.setArtifactFavoriteLocal !== "function") { stop();return; }
      if (current && ["source", "plan", "revision", "owner", "store", "excluded"].every(key => current[key] === next[key]) &&
          current.inputs.length === next.inputs.length && current.inputs.every((items, index) => items === next.inputs[index]) &&
          current.size === next.inputs.reduce((sum, items) => sum + items.length, 0)) return;
      stop();current = next;next.size = next.inputs.reduce((sum, items) => sum + items.length, 0);
      let seen = handled.get(next.source);
      if (!seen || seen.owner !== next.owner) { seen = { owner: next.owner, ids: new Set() };handled.set(next.source, seen); }
      const queued = new Set(), items = next.inputs.flat().filter(item => {
        if (typeof item?.id !== "string" || !item.id || !item._artifact || seen.ids.has(item.id) || queued.has(item.id)) return false;
        queued.add(item.id);return true;
      });
      let index = 0;
      function step() {
        timer = undefined;
        if (current !== next) return;
        if (!next.valid()) { stop();return; }
        const started = performance.now();let count = 0, updated = false;
        try {
          while (index < items.length && count++ < 20 && (count === 1 || performance.now() - started < 8)) {
            if (current !== next || !next.valid()) break;
            const item = items[index++];
            if (next.excluded?.has(String(item.id)) || next.store.isArtifactFavoriteUpdating?.(item.id)) continue;
            if (next.matches(item) !== true) continue;
            seen.ids.add(item.id);
            if (next.store.getArtifactFavorite?.(item) ?? item._artifact.is_favorite) continue;
            next.store.setArtifactFavoriteLocal(item.id, true);
            item._artifact = { ...item._artifact, is_favorite: true };
            updated = true;
          }
        } catch (error) { index = items.length;warn(error); }
        if (updated) changed();
        if (current === next) {
          if (!next.valid()) stop();
          else if (index < items.length) timer = setTimeout(step, 0);
        }
      }
      timer = setTimeout(step, 0);
    }
    return { update, stop };
  }
  globalThis.hakoAfExploreFavorites = { create };
})();
