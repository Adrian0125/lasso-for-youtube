// Boots the router with every registered feature.
(function () {
  const YTX = globalThis.YTX;
  const router = YTX.router.createRouter({ getUrl: () => new URL(location.href) });
  for (const feature of YTX.features ?? []) router.register(feature);
  document.addEventListener("yt-navigate-finish", () => router.handleNavigation());
  router.handleNavigation();
})();
