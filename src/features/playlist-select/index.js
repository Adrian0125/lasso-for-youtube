// Feature: select several playlist videos and remove them in one click.
(function () {
  const YTX = globalThis.YTX ?? {};
  let session = null; // { selection, ui } while running

  function plural(n) {
    return `${n} video${n === 1 ? "" : "s"}`;
  }

  async function removeSelected(current) {
    const { selection, ui } = current;
    const keys = selection.keys();
    if (!keys.length) return;
    // Snapshot now: navigating away mid-request clears the UI's maps.
    const actionMap = new Map(keys.map((k) => [k, ui.actionFor(k)]));
    ui.setBusy(true);
    const result = await YTX.api.removeInChunks({
      setVideoIds: keys,
      pauseMs: 500,
      send: YTX.api.createSender({ playlistId: current.playlistId, actionFor: (k) => actionMap.get(k) }),
    });
    YTX.ui.markRemoved(result.removed); // even if we navigated away: Back may show the cached page
    if (session !== current) return;
    const hidden = ui.hideRows(result.removed);
    ui.decrementCount(hidden.length);
    ui.setBusy(false);
    selection.removeKeys(hidden);
    if (!result.error) ui.toast(`Removed ${plural(result.removed.length)}`);
    else if (result.removed.length) ui.toast(`Removed ${result.removed.length} of ${keys.length}. ${result.error.message}`);
    else ui.toast(result.error.message);
    if (result.error) console.error("[YTX] remove failed", result.error);
  }

  const feature = {
    name: "playlist-select",
    matches: (url) => url.pathname === "/playlist" && url.searchParams.has("list"),
    start() {
      const selection = YTX.selection.createSelection();
      const playlistId = new URL(location.href).searchParams.get("list");
      const current = { selection, ui: null, playlistId };
      current.ui = YTX.ui.createPlaylistUI({
        selection,
        playlistId,
        onRemove: () => removeSelected(current).catch((err) => {
          console.error("[YTX] remove crashed", err);
          if (session === current) { current.ui.setBusy(false); current.ui.toast(err.message); }
        }),
      });
      session = current;
      current.ui.start();
    },
    stop() {
      if (!session) return;
      session.ui.stop();
      session.selection.clear();
      session = null;
    },
  };

  if (typeof module !== "undefined") module.exports = { feature };
  else (YTX.features ??= []).push(feature);
  globalThis.YTX = YTX;
})();
