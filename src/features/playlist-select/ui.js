// DOM layer for playlist multi-select: checkboxes, select-mode click capture, panel, toast.
// YouTube enforces Trusted Types: build DOM with createElement/textContent only.
(function () {
  const ROW = "ytd-playlist-video-renderer";
  const ROOT = 'ytd-browse[page-subtype="playlist"]';
  // Watch later uses the first side panel, playlists you create use the second.
  // Both can be in the page at once with one hidden.
  const HEADERS = [
    { header: "ytd-playlist-header-renderer", host: "div.thumbnail-and-metadata-wrapper" },
    { header: "yt-page-header-renderer", host: ".ytPageHeaderViewModelHeadlineInfo:has(> yt-flexible-actions-view-model)" },
  ];
  const COUNT_RE = /^([\d.,\s]+)\s+videos?$/i;

  // Survives stop/start: YouTube can keep the playlist page alive and show it again on Back.
  const removedKeys = new Set();

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function markRemoved(keys) {
    for (const key of keys) removedKeys.add(key);
  }

  // An open ⋮ menu: Esc should close it, not clear the selection.
  function menuOpen() {
    return [...document.querySelectorAll("tp-yt-iron-dropdown")].some((d) => d.getClientRects().length > 0);
  }

  function isTyping(target) {
    return !!target?.closest?.('input, textarea, [contenteditable=""], [contenteditable="true"]');
  }

  function createPlaylistUI({ selection, onRemove, playlistId }) {
    const { extractRowInfo, getRowData } = globalThis.YTX.rowData;
    const infoCache = new WeakMap(); // row -> { data, info }
    const actions = new Map(); // key -> removeAction
    const byKey = new Map(); // key -> row element (may be stale: check dataset)
    const pending = new Set(); // rows to sync next frame
    let fullSync = false;
    let shown = new Set(); // keys rendered as selected
    let root = null;
    let observer = null;
    let rootPoll = null;
    let frame = 0;
    let panel = null;
    let removeBtn = null;
    let clearBtn = null;
    let toastEl = null;
    let toastTimer = 0;
    let busy = false;
    let offChange = null;

    function rowInfo(row) {
      const data = getRowData(row);
      const cached = infoCache.get(row);
      if (cached && cached.data === data) return cached.info;
      const info = extractRowInfo(data, { playlistId });
      infoCache.set(row, { data, info });
      return info;
    }

    function rows() {
      return root ? [...root.querySelectorAll(ROW)] : [];
    }

    // Resolves the row's key from its current data (YouTube may reuse row elements).
    function keyOf(row) {
      const info = rowInfo(row);
      if (!info.removable) {
        delete row.dataset.ytxKey;
        return null;
      }
      const key = info.setVideoId;
      row.dataset.ytxKey = key;
      actions.set(key, info.removeAction);
      byKey.set(key, row);
      return key;
    }

    function rowFor(key) {
      const row = byKey.get(key);
      return row?.isConnected && row.dataset.ytxKey === key ? row : null;
    }

    function currentKeys() {
      return rows().map(keyOf).filter((k) => k && !removedKeys.has(k));
    }

    function syncRow(row) {
      const key = keyOf(row);
      const check = row.querySelector(":scope .ytx-check");
      if (!key) {
        row.classList.remove("ytx-selected", "ytx-removed");
        check?.remove();
        return;
      }
      row.classList.toggle("ytx-removed", removedKeys.has(key));
      const selected = selection.has(key);
      row.classList.toggle("ytx-selected", selected);
      let box = check;
      if (!box) {
        const thumb = row.querySelector("ytd-thumbnail");
        if (!thumb) return;
        box = el("div", "ytx-check");
        box.setAttribute("role", "checkbox");
        box.setAttribute("aria-label", "Select video");
        thumb.append(box);
      }
      box.setAttribute("aria-checked", String(selected));
    }

    // The side panel on screen, as { header, host }, or null.
    function sidePanel() {
      for (const { header, host } of HEADERS) {
        const shown = [...(root?.querySelectorAll(header) ?? [])].find((h) => h.getClientRects().length > 0);
        if (shown) return { header: shown, host: shown.querySelector(host) };
      }
      return null;
    }

    function ensurePanel() {
      if (!panel) {
        panel = el("div", "ytx-actions");
        removeBtn = el("button", "ytx-btn ytx-remove");
        clearBtn = el("button", "ytx-btn ytx-clear", "Clear");
        removeBtn.type = clearBtn.type = "button";
        removeBtn.addEventListener("click", () => { if (!busy) onRemove(); });
        clearBtn.addEventListener("click", () => { if (!busy) selection.clear(); });
        panel.append(removeBtn, clearBtn);
        renderPanel();
      }
      const host = sidePanel()?.host ?? null;
      const parent = host ?? document.body;
      panel.classList.toggle("ytx-floating", !host);
      if (panel.parentElement !== parent) parent.append(panel);
    }

    function renderPanel() {
      if (!removeBtn) return;
      removeBtn.textContent = busy ? "Removing…" : `Remove ${selection.size} selected`;
      removeBtn.disabled = clearBtn.disabled = busy;
    }

    function sync() {
      frame = 0;
      if (!root) return;
      const targets = fullSync ? rows() : [...pending].filter((r) => r.isConnected);
      fullSync = false;
      pending.clear();
      for (const row of targets) syncRow(row);
      ensurePanel();
    }

    function scheduleSync() {
      if (!frame) frame = requestAnimationFrame(sync);
    }

    // Only rows touched by a mutation get re-synced; long playlists stay cheap.
    function onMutations(records) {
      for (const rec of records) {
        const row = rec.target.closest?.(ROW);
        if (row) pending.add(row);
        for (const node of rec.addedNodes) {
          if (node.nodeType !== 1 || row) continue;
          if (node.matches(ROW)) pending.add(node);
          else if (node.firstElementChild) node.querySelectorAll(ROW).forEach((r) => pending.add(r));
        }
      }
      scheduleSync();
    }

    function onSelectionChange(size) {
      document.documentElement.classList.toggle("ytx-select-mode", size > 0);
      const now = new Set(selection.keys());
      const changed = [...shown].filter((k) => !now.has(k)).concat([...now].filter((k) => !shown.has(k)));
      shown = now;
      for (const key of changed) {
        const row = rowFor(key);
        if (!row) continue;
        const selected = now.has(key);
        row.classList.toggle("ytx-selected", selected);
        row.querySelector(":scope .ytx-check")?.setAttribute("aria-checked", String(selected));
      }
      if (size > 0) ensurePanel(); // the side panel may have appeared since the last sync
      renderPanel();
    }

    function onClick(e) {
      const row = e.target?.closest?.(ROW);
      if (!row || !root?.contains(row)) return;
      if (e.target.closest("#menu")) return;
      const onCheck = !!e.target.closest(".ytx-check");
      if (selection.size === 0 && !onCheck) return;
      // From here on nothing in a row opens a video, removable or not.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type !== "click" || busy) return;
      const key = keyOf(row);
      if (!key) return;
      selection.click(key, { shift: e.shiftKey, order: e.shiftKey ? currentKeys() : [] });
    }

    function onKeyDown(e) {
      if (e.key !== "Escape" || selection.size === 0 || busy || isTyping(e.target) || menuOpen()) return;
      selection.clear();
    }

    function attach(found) {
      root = found;
      observer = new MutationObserver(onMutations);
      observer.observe(root, { childList: true, subtree: true });
      fullSync = true;
      sync();
    }

    return {
      start() {
        offChange = selection.onChange(onSelectionChange);
        document.addEventListener("click", onClick, true);
        document.addEventListener("auxclick", onClick, true);
        document.addEventListener("keydown", onKeyDown, true);
        const found = document.querySelector(ROOT);
        if (found) return attach(found);
        let tries = 0;
        rootPoll = setInterval(() => {
          const r = document.querySelector(ROOT);
          if (r || ++tries > 40) {
            clearInterval(rootPoll);
            rootPoll = null;
            if (r) attach(r);
          }
        }, 250);
      },

      stop() {
        offChange?.();
        document.removeEventListener("click", onClick, true);
        document.removeEventListener("auxclick", onClick, true);
        document.removeEventListener("keydown", onKeyDown, true);
        observer?.disconnect();
        if (rootPoll) clearInterval(rootPoll);
        if (frame) cancelAnimationFrame(frame);
        clearTimeout(toastTimer);
        document.querySelectorAll(".ytx-check, .ytx-actions, .ytx-toast").forEach((n) => n.remove());
        document.querySelectorAll(".ytx-selected").forEach((n) => n.classList.remove("ytx-selected"));
        document.documentElement.classList.remove("ytx-select-mode");
        root = observer = panel = removeBtn = clearBtn = toastEl = null;
        actions.clear();
        byKey.clear();
        pending.clear();
        shown = new Set();
      },

      actionFor: (key) => actions.get(key),

      setBusy(value) {
        busy = value;
        renderPanel();
      },

      // Hides removed rows (plus other copies a BY_VIDEO_ID removal took). Returns every hidden key.
      hideRows(keys) {
        const entries = rows().map((row) => {
          const key = keyOf(row);
          const info = rowInfo(row);
          return { key, videoId: info.videoId, action: info.removeAction };
        }).filter((e) => e.key);
        const all = globalThis.YTX.rowData.expandRemoved({ removedKeys: keys, entries });
        markRemoved(all);
        for (const key of all) rowFor(key)?.classList.add("ytx-removed");
        return all;
      },

      decrementCount(n) {
        if (!n || !root) return;
        try {
          const header = sidePanel()?.header;
          if (!header) return;
          // Deepest element whose whole text reads like "1,234 videos".
          const match = [...header.querySelectorAll("*")].reverse().find((node) => COUNT_RE.test(node.textContent.trim()));
          if (!match) return;
          const walker = document.createTreeWalker(match, NodeFilter.SHOW_TEXT);
          for (let t = walker.nextNode(); t; t = walker.nextNode()) {
            const m = t.nodeValue.match(/\d[\d.,\s]*/);
            if (!m) continue;
            const current = Number(m[0].replace(/\D/g, ""));
            const next = Math.max(0, current - n).toLocaleString(document.documentElement.lang || undefined);
            t.nodeValue = t.nodeValue.replace(m[0].trimEnd(), next);
            return;
          }
        } catch (err) {
          console.warn("[YTX] could not update video count", err);
        }
      },

      toast(message) {
        clearTimeout(toastTimer);
        toastEl?.remove();
        toastEl = el("div", "ytx-toast", message);
        toastEl.setAttribute("role", "status");
        document.body.append(toastEl);
        toastTimer = setTimeout(() => { toastEl?.remove(); toastEl = null; }, 4000);
      },
    };
  }

  const api = { createPlaylistUI, markRemoved };
  if (typeof module !== "undefined") module.exports = api;
  else (globalThis.YTX ??= {}).ui = api;
})();
