// Reads YouTube's playlist row renderer data. The only file that knows Polymer internals.
(function () {
  const MAX_DEPTH = 25;

  // Collects every playlistEditEndpoint under node (depth-limited, cycle-safe).
  function findEditEndpoints(node, depth = 0, seen = new Set(), out = []) {
    if (!node || typeof node !== "object" || depth > MAX_DEPTH || seen.has(node)) return out;
    seen.add(node);
    if (node.playlistEditEndpoint && typeof node.playlistEditEndpoint === "object") out.push(node.playlistEditEndpoint);
    for (const value of Object.values(node)) findEditEndpoints(value, depth + 1, seen, out);
    return out;
  }

  const isRemove = (a) => a && typeof a.action === "string" && a.action.startsWith("ACTION_REMOVE_VIDEO");

  // Only the row's own ⋮ menu counts, and only edits aimed at this playlist.
  function extractRowInfo(data, { playlistId } = {}) {
    const obj = data && typeof data === "object" ? data : {};
    const ownSetVideoId = typeof obj.setVideoId === "string" ? obj.setVideoId : null;
    const candidates = findEditEndpoints(obj.menu)
      .filter((ep) => !playlistId || ep.playlistId === undefined || ep.playlistId === playlistId)
      .flatMap((ep) => (Array.isArray(ep.actions) ? ep.actions : []))
      .filter(isRemove);
    const found = candidates.find((a) => ownSetVideoId && a.setVideoId === ownSetVideoId) ?? candidates[0];
    const removeAction = found ? structuredClone(found) : null;
    const setVideoId = ownSetVideoId ?? removeAction?.setVideoId ?? null;
    return {
      videoId: typeof obj.videoId === "string" ? obj.videoId : null,
      setVideoId,
      removeAction,
      removable: setVideoId !== null && removeAction !== null,
    };
  }

  // A BY_VIDEO_ID removal takes every copy of that video, so their rows go too.
  function expandRemoved({ removedKeys, entries }) {
    const out = new Set(removedKeys);
    const goneVideos = new Set(
      entries
        .filter((e) => out.has(e.key) && e.action?.action === "ACTION_REMOVE_VIDEO_BY_VIDEO_ID")
        .map((e) => e.action.removedVideoId ?? e.videoId),
    );
    for (const e of entries) if (goneVideos.has(e.videoId)) out.add(e.key);
    return [...out];
  }

  function getRowData(el) {
    if (!el) return null;
    return el.data ?? el.__data?.data ?? el.polymerController?.data ?? null;
  }

  const api = { extractRowInfo, getRowData, expandRemoved };
  if (typeof module !== "undefined") module.exports = api;
  else (globalThis.YTX ??= {}).rowData = api;
})();
