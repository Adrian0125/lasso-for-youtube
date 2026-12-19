// Pure selection state with shift-click ranges. Keys are setVideoIds.
(function () {
  function createSelection() {
    const selected = new Set();
    const listeners = new Set();
    let anchor = null;

    function notify() {
      for (const fn of listeners) fn(selected.size);
    }

    function setMany(keys, on) {
      let changed = false;
      for (const key of keys) {
        if (on && !selected.has(key)) { selected.add(key); changed = true; }
        if (!on && selected.delete(key)) changed = true;
      }
      return changed;
    }

    return {
      has: (key) => selected.has(key),
      get size() { return selected.size; },
      keys: () => [...selected],
      click(key, { shift = false, order = [] } = {}) {
        const on = !selected.has(key);
        const from = shift && anchor !== null ? order.indexOf(anchor) : -1;
        const to = order.indexOf(key);
        const range = from !== -1 && to !== -1
          ? order.slice(Math.min(from, to), Math.max(from, to) + 1)
          : [key];
        anchor = key;
        if (setMany(range, on)) notify();
      },
      removeKeys(keys) {
        if (setMany(keys, false)) notify();
      },
      clear() {
        anchor = null;
        if (selected.size === 0) return;
        selected.clear();
        notify();
      },
      onChange(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
    };
  }

  const api = { createSelection };
  if (typeof module !== "undefined") module.exports = api;
  else (globalThis.YTX ??= {}).selection = api;
})();
