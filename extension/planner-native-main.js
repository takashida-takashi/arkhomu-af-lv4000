(() => {
  "use strict";
  if (globalThis.hakoAfFrameContext?.active === false) return;
  const hash = "#ha4-training-planner";
  const endpoints = new Map([
    ["/api/monsters/masters", "monsters"], ["/api/skills/masters", "skills"], ["/api/passives/masters", "passives"],
    ["/api/items/masters", "items"], ["/api/skills/categories", "skill-categories"], ["/api/skills/tags", "skill-tags"],
    ["/api/monsters/categories", "monster-categories"], ["/api/races", "races"], ["/api/config/game", "game-config"]
  ]);
  const properties = () => document.getElementById("__nuxt")?.__vue_app__?.config?.globalProperties;
  const build = () => properties()?.$config?.public?.buildId ?? properties()?.$nuxt?.$config?.public?.buildId ?? globalThis.__NUXT__?.config?.public?.buildId;
  const store = name => properties()?.$pinia?._s?.get(name);
  const active = () => !!document.querySelector('dialog[data-ha4="training-planner"][open]');
  const home = () => /^\/(?:f\/?|)$/.test(location.pathname);
  const encyclopedia = () => /^\/(?:f\/)?encyclopedia\/?$/.test(location.pathname);
  const pause = () => new Promise(resolve => setTimeout(resolve, 400));
  const status = message => document.dispatchEvent(new CustomEvent("hako-af:planner-native-status", { detail: message }));
  let observed, observedBuild, job;

  function observe(url, response) {
    const kind = endpoints.get(url);
    if (!kind) return;
    const requestedBuild = build();
    Promise.resolve(response).then(value => {
      if (requestedBuild !== build() || !(Array.isArray(value) || ["skill-categories", "skill-tags", "races"].includes(kind) &&
          value?.labels && !Array.isArray(value.labels) || kind === "game-config" && value?.stats)) return;
      if (observedBuild !== requestedBuild) observed = null;
      observedBuild = requestedBuild;
      (observed ??= {})[kind] = value;
    }).catch(() => {});
  }

  function merge(data, buildId) {
    if (!observed || observedBuild !== buildId) return data;
    if (data?.buildId !== buildId) data = null;
    let result = data;
    for (const [kind, value] of Object.entries(observed)) {
      if (result?.[kind] === value) continue;
      if (result === data) result = { ...data, buildId };
      result[kind] = value;
    }
    return result;
  }

  async function navigate(path) {
    const router = properties()?.$router ?? properties()?.$nuxt?.$router;
    if (!active() || typeof router?.push !== "function") return false;
    let timer;
    try {
      return await Promise.race([Promise.resolve(router.push({ path, hash })).then(() => active()),
        new Promise(resolve => { timer = setTimeout(() => resolve(false), 12_000); })]);
    } finally { clearTimeout(timer); }
  }

  const coreReady = data => ["monsters", "skills", "passives"].every(kind => data?.[kind]?.length);
  const catalogReady = data => coreReady(data) && !!data["skill-categories"]?.labels && !!data["skill-tags"]?.labels;

  async function prepareCatalog(read, data) {
    let levels;
    try { levels = JSON.parse(localStorage.getItem("hakoAf4000:planner-levels:notice"))?.targets; } catch { /* Let the native view load it. */ }
    if (catalogReady(data) && levels) return data;
    if (job) { await job; data = await read(); if (catalogReady(data)) return data; }
    if (!active()) return data;
    const task = (async () => {
      status("本体のスキル図鑑を開いて読み込み中…");
      if (!encyclopedia() && !await navigate("/encyclopedia")) return data;
      const deadline = Date.now() + 25_000;
      let switched = false;
      do {
        if (!active() || !encyclopedia()) return data;
        const settings = store("encyclopediaSettings");
        if (!switched && typeof settings?.setActiveTab === "function") {
          settings.setActiveTab("skill");
          switched = true;
        }
        data = await read();
        if (catalogReady(data)) return data;
        await pause();
      } while (Date.now() < deadline);
      status("本体のスキル図鑑で読み込みを確認し、再読み込みしてください。");
      return data;
    })();
    job = task;
    try { return await task; } finally { if (job === task) job = null; }
  }

  function nativeButton(root, label) {
    return [...(root?.querySelectorAll("button") ?? [])].find(button => {
      const caption = button.querySelector?.(".home-facility-label__name")?.textContent.trim() ?? button.textContent.trim();
      const matches = caption === label || label === "アーティファクト" && caption.startsWith(label) && /^[\s\d,]+$/.test(caption.slice(label.length));
      return matches && !button.disabled && !button.closest('[data-ha4="training-planner"],[data-ha4="planner-af-dialog"]') && button.getClientRects().length;
    });
  }

  async function prepareArtifacts(items) {
    if (items?.isArtifactsLoaded) return true;
    if (job) { await job; if (items?.isArtifactsLoaded) return true; }
    if (!active() || !items) return false;
    const task = (async () => {
      status("本体のAF画面を開いて所持AFを読み込み中…");
      if (!home() && !await navigate("/")) return false;
      const deadline = Date.now() + 60_000;
      let opened = false, all = false, panelSeenAt;
      do {
        if (!active() || !home() || store("userItems") !== items) return false;
        if (items.isArtifactsLoaded) return true;
        const anchor = document.querySelector('[data-artifact-equip-inventory],#fx-artifact-list-title');
        const panel = anchor?.closest('[data-base-modal-root],[role="dialog"]');
        if (panel && !panelSeenAt) panelSeenAt = Date.now();
        if (!opened && !anchor) {
          const launch = nativeButton(document.getElementById("__nuxt"), "アーティファクト");
          if (launch) { opened = true; launch.click(); }
        }
        if (!all && panel && Date.now() - panelSeenAt >= 400) {
          const control = nativeButton(panel, "全件");
          if (control) { all = true; control.click(); }
        }
        await pause();
      } while (Date.now() < deadline);
      status("本体のAF画面で全件の読み込みを確認し、再読み込みしてください。");
      return false;
    })();
    job = task;
    try { return await task; } finally { if (job === task) job = null; }
  }

  globalThis.hakoAfPlannerNative = { observe, merge, prepareCatalog, prepareArtifacts };
})();
