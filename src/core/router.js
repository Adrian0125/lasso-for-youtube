// Feature registry + lifecycle on YouTube's SPA navigation.
(function () {
  function createRouter({ getUrl }) {
    const features = [];
    const running = new Map(); // feature -> href it was started for

    function safe(feature, method) {
      try {
        feature[method]();
        return true;
      } catch (err) {
        console.error(`[YTX] ${feature.name}.${method} failed`, err);
        return false;
      }
    }

    function handleNavigation() {
      const url = getUrl();
      for (const feature of features) {
        const wants = feature.matches(url);
        const startedFor = running.get(feature);
        if (startedFor !== undefined && (!wants || startedFor !== url.href)) {
          safe(feature, "stop");
          running.delete(feature);
        }
        if (wants && !running.has(feature) && safe(feature, "start")) {
          running.set(feature, url.href);
        }
      }
    }

    return {
      features,
      register(feature) { features.push(feature); },
      handleNavigation,
    };
  }

  const api = { createRouter };
  if (typeof module !== "undefined") module.exports = api;
  else (globalThis.YTX ??= {}).router = api;
})();
